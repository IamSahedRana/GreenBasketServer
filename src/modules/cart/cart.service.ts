import mongoose from "mongoose";
import { AppError } from "../../lib/errors.js";
import { fromCents, toCents } from "../../lib/money.js";
import { toProductDTO } from "../../lib/product-dto.js";
import { calculateTotals } from "../../lib/pricing.js";
import { CartModel } from "../../models/cart.model.js";
import { ProductModel } from "../../models/product.model.js";
import { StoreModel } from "../../models/store.model.js";

type CartProduct = {
  _id: unknown;
  name: string;
  description: string;
  image: string;
  unit: string;
  price: number;
  discountPrice?: number | null;
  effectivePrice: number;
  stock: number;
  isDeleted: boolean;
  storeId: { _id: unknown; name: string; slug: string; isActive?: boolean } | unknown;
  categoryId: { _id: unknown; name: string; slug: string } | unknown;
  createdAt?: Date;
};

function asStoreRef(store: unknown) {
  const s = store as { _id?: unknown; name?: string; isActive?: boolean } | null;
  if (!s || !s._id) return null;
  return { _id: String(s._id), name: s.name ?? "" };
}

export async function getCart(userId: string) {
  const cart = await CartModel.findOne({ userId }).lean();
  if (!cart || cart.items.length === 0) {
    // clean empty cart store
    if (cart && cart.items.length === 0) {
      await CartModel.updateOne({ _id: cart._id }, { $set: { items: [] } });
    }
    return { store: null, items: [], subtotal: 0, discount: 0, deliveryCharge: 0, total: 0 };
  }

  const productIds = cart.items.map((i) => i.productId);
  const products = await ProductModel.find({ _id: { $in: productIds } })
    .populate("storeId", "name slug isActive")
    .populate("categoryId", "name slug")
    .lean();
  const byId = new Map(products.map((p) => [String(p._id), p as unknown as CartProduct]));

  const storeDoc = await StoreModel.findById(cart.storeId, { name: 1, isActive: 1 }).lean();
  const storeActive = storeDoc?.isActive === true;

  let changed = false;
  const items: Array<{
    product: ReturnType<typeof toProductDTO>;
    quantity: number;
    lineTotal: number;
    unavailable: boolean;
    note?: string;
  }> = [];

  for (const item of cart.items) {
    const product = byId.get(String(item.productId));
    if (!product) {
      // product missing: skip from response but mark changed to clean up
      changed = true;
      continue;
    }
    const store = product.storeId as { _id?: unknown; name?: string; slug?: string; isActive?: boolean };
    const productStoreActive = store?.isActive !== false;
    const outOrDeleted = product.isDeleted || product.stock <= 0 || !productStoreActive || !storeActive;
    let quantity = item.quantity;
    let note: string | undefined;
    let unavailable = false;

    if (outOrDeleted) {
      unavailable = true;
    } else if (quantity > product.stock) {
      quantity = product.stock;
      note = `Only ${product.stock} left in stock. Quantity adjusted.`;
      // persist adjustment
      await CartModel.updateOne(
        { userId, "items.productId": item.productId },
        { $set: { "items.$.quantity": quantity } },
      );
    }

    const dto = toProductDTO(product as never);
    const lineTotal = unavailable ? 0 : fromCents(toCents(product.effectivePrice) * quantity);
    items.push({ product: dto, quantity, lineTotal, unavailable, ...(note ? { note } : {}) });
  }

  if (changed) {
    // remove missing products
    const validIds = new Set(products.map((p) => String(p._id)));
    await CartModel.updateOne(
      { userId },
      { $pull: { items: { productId: { $nin: [...validIds].map((id) => new mongoose.Types.ObjectId(id)) } } } },
    );
  }

  const purchasable = items.filter((i) => !i.unavailable);
  const totals = calculateTotals(
    purchasable.map((i) => ({
      price: i.product.price,
      effectivePrice: i.product.effectivePrice,
      quantity: i.quantity,
    })),
  );

  return {
    store: asStoreRef(storeDoc),
    items,
    ...totals,
  };
}

export async function addCartItem(
  userId: string,
  input: { productId: string; quantity: number; replace?: boolean },
) {
  if (!mongoose.isValidObjectId(input.productId)) {
    throw new AppError(400, "Invalid product.");
  }

  const product = await ProductModel.findById(input.productId)
    .populate("storeId", "name slug isActive")
    .lean();
  if (!product || product.isDeleted) {
    throw new AppError(404, "Product not found.");
  }
  const store = product.storeId as unknown as { _id: unknown; name: string; isActive?: boolean };
  if (!store?.isActive) {
    throw new AppError(400, "This store is not available.");
  }
  if (product.stock <= 0) {
    throw new AppError(400, "This product is out of stock.");
  }

  const qty = Math.min(input.quantity, 999);
  const cart = await CartModel.findOne({ userId });

  if (cart && cart.items.length > 0 && String(cart.storeId) !== String(store._id)) {
    if (!input.replace) {
      const existingStore = await StoreModel.findById(cart.storeId, { name: 1 }).lean();
      const fromName = existingStore?.name ?? "another store";
      throw Object.assign(
        new AppError(409, `Your cart has items from ${fromName}. Replace it with items from ${store.name}?`, "DIFFERENT_STORE"),
      );
    }
    cart.storeId = product.storeId as never;
    cart.items = [] as never;
  }

  const targetCart =
    cart ?? new CartModel({ userId, storeId: store._id, items: [] });

  if (!cart && targetCart.isNew) {
    targetCart.storeId = store._id as never;
  }

  const existing = targetCart.items.find((i) => String(i.productId) === String(product._id));
  const newQty = (existing?.quantity ?? 0) + qty;
  if (newQty > product.stock) {
    throw new AppError(400, `Only ${product.stock} left in stock`);
  }

  if (existing) {
    existing.quantity = newQty;
  } else {
    targetCart.items.push({ productId: product._id as never, quantity: qty } as never);
  }

  // ensure storeId set (for new cart or after replace)
  targetCart.storeId = store._id as never;
  await targetCart.save();

  return getCart(userId);
}

export async function updateCartItem(userId: string, productId: string, quantity: number) {
  if (!mongoose.isValidObjectId(productId)) throw new AppError(400, "Invalid product.");
  const cart = await CartModel.findOne({ userId });
  if (!cart) throw new AppError(404, "Cart not found.");

  const item = cart.items.find((i) => String(i.productId) === productId);
  if (!item) throw new AppError(404, "Item not found in cart.");

  const product = await ProductModel.findById(productId, { stock: 1, isDeleted: 1 }).lean();
  if (!product || product.isDeleted) throw new AppError(400, "This product is no longer available.");
  if (product.stock <= 0) throw new AppError(400, "This product is out of stock.");
  if (quantity > product.stock) throw new AppError(400, `Only ${product.stock} left in stock`);

  item.quantity = quantity;
  await cart.save();
  return getCart(userId);
}

export async function removeCartItem(userId: string, productId: string) {
  if (!mongoose.isValidObjectId(productId)) throw new AppError(400, "Invalid product.");
  const cart = await CartModel.findOne({ userId });
  if (!cart) return getCart(userId);
  cart.items = cart.items.filter((i) => String(i.productId) !== productId) as never;
  await cart.save();
  return getCart(userId);
}

export async function clearCart(userId: string) {
  await CartModel.findOneAndUpdate({ userId }, { $set: { items: [] } });
  return { store: null, items: [], subtotal: 0, discount: 0, deliveryCharge: 0, total: 0 };
}
