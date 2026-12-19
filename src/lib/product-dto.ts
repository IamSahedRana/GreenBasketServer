import { toCents } from "./money.js";

type RefShape = { _id: unknown; name: string; slug: string };

type ProductLike = {
  _id: unknown;
  name: string;
  description: string;
  image: string;
  unit: string;
  price: number;
  discountPrice?: number | null;
  effectivePrice: number;
  stock: number;
  storeId: RefShape | unknown;
  categoryId: RefShape | unknown;
  createdAt?: Date;
};

function asRef(value: unknown): RefShape {
  const v = value as { _id?: unknown; name?: string; slug?: string };
  return {
    _id: v?._id ?? value,
    name: v?.name ?? "",
    slug: v?.slug ?? "",
  };
}

export function toProductDTO(product: ProductLike) {
  const discountPercent =
    product.discountPrice != null
      ? Math.round(((toCents(product.price) - toCents(product.discountPrice)) / toCents(product.price)) * 100)
      : 0;

  const availability =
    product.stock <= 0 ? "out_of_stock" : product.stock <= 5 ? "low_stock" : "in_stock";

  return {
    _id: product._id,
    name: product.name,
    description: product.description,
    image: product.image,
    unit: product.unit,
    price: product.price,
    discountPrice: product.discountPrice ?? null,
    effectivePrice: product.effectivePrice,
    discountPercent,
    stock: product.stock,
    availability,
    store: asRef(product.storeId),
    category: asRef(product.categoryId),
    createdAt: product.createdAt,
  };
}
