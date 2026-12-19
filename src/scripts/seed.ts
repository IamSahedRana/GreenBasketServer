import "dotenv/config";
import mongoose from "mongoose";
import { connectDb } from "../config/db.js";
import { connectMongoClient } from "../config/mongo-client.js";
import { auth } from "../lib/auth.js";
import { slugify } from "../lib/slug.js";
import { CategoryModel } from "../models/category.model.js";
import { StoreModel } from "../models/store.model.js";
import { ProductModel } from "../models/product.model.js";
import { UserModel } from "../models/user.model.js";

const reset = process.argv.includes("--reset");

const categories = [
  { name: "Fruits", image: "https://loremflickr.com/600/600/fruits?lock=1" },
  { name: "Vegetables", image: "https://loremflickr.com/600/600/vegetables?lock=2" },
  { name: "Dairy & Eggs", image: "https://loremflickr.com/600/600/dairy?lock=3" },
  { name: "Meat & Fish", image: "https://loremflickr.com/600/600/meat?lock=4" },
  { name: "Bakery", image: "https://loremflickr.com/600/600/bakery?lock=5" },
  { name: "Beverages", image: "https://loremflickr.com/600/600/beverages?lock=6" },
  { name: "Snacks", image: "https://loremflickr.com/600/600/snacks?lock=7" },
  { name: "Household", image: "https://loremflickr.com/600/600/household?lock=8" },
];

const stores = [
  { name: "Fresh Harvest Mart", description: "Fresh produce and daily essentials from local farms.", address: "12 Green Lane, Springfield", logo: "https://loremflickr.com/400/400/grocery-store?lock=11", managerEmail: "manager1@greenbasket.test" },
  { name: "City Daily Needs", description: "Your neighborhood stop for everyday groceries.", address: "45 Market Street, Springfield", logo: "https://loremflickr.com/400/400/market?lock=12", managerEmail: "manager2@greenbasket.test" },
  { name: "Green Valley Organics", description: "Organic picks and wholesome pantry staples.", address: "78 Valley Road, Springfield", logo: "https://loremflickr.com/400/400/organic-store?lock=13", managerEmail: "manager3@greenbasket.test" },
];

type ProductSeed = { name: string; category: string; store: string; description: string; image: string; unit: "kg"|"g"|"litre"|"ml"|"pc"|"dozen"|"pack"; price: number; discountPrice?: number; stock: number };

const products: ProductSeed[] = [
  { name: "Red Apples", category: "Fruits", store: "Fresh Harvest Mart", description: "Crisp red apples, perfect for snacking and salads.", image: "https://loremflickr.com/600/600/apples?lock=101", unit: "kg", price: 3.49, discountPrice: 2.99, stock: 40 },
  { name: "Bananas", category: "Fruits", store: "Fresh Harvest Mart", description: "Sweet ripe bananas full of natural energy.", image: "https://loremflickr.com/600/600/bananas?lock=102", unit: "dozen", price: 2.79, stock: 50 },
  { name: "Oranges", category: "Fruits", store: "City Daily Needs", description: "Juicy oranges packed with vitamin C.", image: "https://loremflickr.com/600/600/oranges?lock=103", unit: "kg", price: 4.29, discountPrice: 3.79, stock: 35 },
  { name: "Strawberries", category: "Fruits", store: "Green Valley Organics", description: "Fresh strawberries with sweet, bright flavor.", image: "https://loremflickr.com/600/600/strawberries?lock=104", unit: "pack", price: 5.49, stock: 4 },
  { name: "Grapes", category: "Fruits", store: "City Daily Needs", description: "Seedless grapes, great for snacks and desserts.", image: "https://loremflickr.com/600/600/grapes?lock=105", unit: "kg", price: 4.99, stock: 28 },
  { name: "Carrots", category: "Vegetables", store: "Fresh Harvest Mart", description: "Crunchy carrots for cooking, juicing, or snacking.", image: "https://loremflickr.com/600/600/carrots?lock=106", unit: "kg", price: 1.89, stock: 60 },
  { name: "Broccoli", category: "Vegetables", store: "Green Valley Organics", description: "Fresh green broccoli florets rich in nutrients.", image: "https://loremflickr.com/600/600/broccoli?lock=107", unit: "pc", price: 2.49, discountPrice: 1.99, stock: 25 },
  { name: "Tomatoes", category: "Vegetables", store: "City Daily Needs", description: "Ripe tomatoes for salads, sauces, and sandwiches.", image: "https://loremflickr.com/600/600/tomatoes?lock=108", unit: "kg", price: 2.99, stock: 45 },
  { name: "Potatoes", category: "Vegetables", store: "Fresh Harvest Mart", description: "Versatile potatoes for everyday cooking.", image: "https://loremflickr.com/600/600/potatoes?lock=109", unit: "kg", price: 1.49, stock: 80 },
  { name: "Spinach", category: "Vegetables", store: "Green Valley Organics", description: "Tender spinach leaves, washed and ready to cook.", image: "https://loremflickr.com/600/600/spinach?lock=110", unit: "pack", price: 2.29, stock: 0 },
  { name: "Whole Milk", category: "Dairy & Eggs", store: "City Daily Needs", description: "Fresh whole milk for drinking and cooking.", image: "https://loremflickr.com/600/600/milk?lock=111", unit: "litre", price: 2.19, stock: 55 },
  { name: "Cheddar Cheese", category: "Dairy & Eggs", store: "Fresh Harvest Mart", description: "Sharp cheddar cheese block for slicing and melting.", image: "https://loremflickr.com/600/600/cheese?lock=112", unit: "pack", price: 4.79, discountPrice: 3.99, stock: 20 },
  { name: "Eggs", category: "Dairy & Eggs", store: "Green Valley Organics", description: "Farm fresh eggs, rich in protein.", image: "https://loremflickr.com/600/600/eggs?lock=113", unit: "dozen", price: 3.29, stock: 36 },
  { name: "Yogurt", category: "Dairy & Eggs", store: "City Daily Needs", description: "Creamy plain yogurt for breakfast or snacks.", image: "https://loremflickr.com/600/600/yogurt?lock=114", unit: "pc", price: 1.19, stock: 3 },
  { name: "Butter", category: "Dairy & Eggs", store: "Fresh Harvest Mart", description: "Smooth salted butter for cooking and baking.", image: "https://loremflickr.com/600/600/butter?lock=115", unit: "pack", price: 3.99, stock: 24 },
  { name: "Chicken Breast", category: "Meat & Fish", store: "City Daily Needs", description: "Lean chicken breast, great for healthy meals.", image: "https://loremflickr.com/600/600/chicken?lock=116", unit: "kg", price: 7.99, discountPrice: 6.99, stock: 18 },
  { name: "Ground Beef", category: "Meat & Fish", store: "Fresh Harvest Mart", description: "Fresh ground beef for burgers and sauces.", image: "https://loremflickr.com/600/600/beef?lock=117", unit: "kg", price: 8.49, stock: 15 },
  { name: "Salmon Fillet", category: "Meat & Fish", store: "Green Valley Organics", description: "Tender salmon fillet rich in omega-3.", image: "https://loremflickr.com/600/600/salmon?lock=118", unit: "kg", price: 12.99, discountPrice: 10.99, stock: 10 },
  { name: "Shrimp", category: "Meat & Fish", store: "City Daily Needs", description: "Cleaned shrimp, ready for quick cooking.", image: "https://loremflickr.com/600/600/shrimp?lock=119", unit: "pack", price: 9.49, stock: 0 },
  { name: "Whole Wheat Bread", category: "Bakery", store: "Fresh Harvest Mart", description: "Soft whole wheat bread baked fresh daily.", image: "https://loremflickr.com/600/600/bread?lock=120", unit: "pc", price: 2.49, stock: 30 },
  { name: "Croissants", category: "Bakery", store: "Green Valley Organics", description: "Buttery croissants with a flaky texture.", image: "https://loremflickr.com/600/600/croissant?lock=121", unit: "pack", price: 4.29, discountPrice: 3.49, stock: 16 },
  { name: "Bagels", category: "Bakery", store: "City Daily Needs", description: "Chewy bagels perfect for breakfast sandwiches.", image: "https://loremflickr.com/600/600/bagel?lock=122", unit: "pack", price: 3.59, stock: 22 },
  { name: "Muffins", category: "Bakery", store: "Fresh Harvest Mart", description: "Blueberry muffins baked with real fruit.", image: "https://loremflickr.com/600/600/muffins?lock=123", unit: "pack", price: 4.99, stock: 14 },
  { name: "Orange Juice", category: "Beverages", store: "City Daily Needs", description: "Refreshing orange juice with no added sugar.", image: "https://loremflickr.com/600/600/orange-juice?lock=124", unit: "litre", price: 3.79, discountPrice: 3.19, stock: 26 },
  { name: "Bottled Water", category: "Beverages", store: "Fresh Harvest Mart", description: "Pure drinking water in a convenient pack.", image: "https://loremflickr.com/600/600/water-bottle?lock=125", unit: "pack", price: 4.49, stock: 70 },
  { name: "Green Tea", category: "Beverages", store: "Green Valley Organics", description: "Light green tea with a clean, calming taste.", image: "https://loremflickr.com/600/600/green-tea?lock=126", unit: "pack", price: 5.29, stock: 32 },
  { name: "Coffee Beans", category: "Beverages", store: "City Daily Needs", description: "Aromatic coffee beans for a rich brew.", image: "https://loremflickr.com/600/600/coffee?lock=127", unit: "pack", price: 9.99, discountPrice: 8.49, stock: 18 },
  { name: "Potato Chips", category: "Snacks", store: "Fresh Harvest Mart", description: "Crispy potato chips with classic salted flavor.", image: "https://loremflickr.com/600/600/potato-chips?lock=128", unit: "pack", price: 2.99, stock: 44 },
  { name: "Chocolate Cookies", category: "Snacks", store: "City Daily Needs", description: "Crunchy chocolate cookies for sweet cravings.", image: "https://loremflickr.com/600/600/cookies?lock=129", unit: "pack", price: 3.49, discountPrice: 2.89, stock: 38 },
  { name: "Mixed Nuts", category: "Snacks", store: "Green Valley Organics", description: "A wholesome mix of roasted nuts.", image: "https://loremflickr.com/600/600/nuts?lock=130", unit: "pack", price: 6.99, stock: 2 },
  { name: "Granola Bars", category: "Snacks", store: "Fresh Harvest Mart", description: "Oat granola bars for quick on-the-go snacks.", image: "https://loremflickr.com/600/600/granola?lock=131", unit: "pack", price: 4.59, stock: 27 },
  { name: "Dish Soap", category: "Household", store: "City Daily Needs", description: "Effective dish soap with a fresh lemon scent.", image: "https://loremflickr.com/600/600/dish-soap?lock=132", unit: "pc", price: 2.79, stock: 33 },
  { name: "Paper Towels", category: "Household", store: "Fresh Harvest Mart", description: "Absorbent paper towels for everyday spills.", image: "https://loremflickr.com/600/600/paper-towels?lock=133", unit: "pack", price: 5.99, discountPrice: 4.99, stock: 21 },
  { name: "Laundry Detergent", category: "Household", store: "Green Valley Organics", description: "Gentle laundry detergent for clean, fresh clothes.", image: "https://loremflickr.com/600/600/detergent?lock=134", unit: "litre", price: 11.49, stock: 12 },
  { name: "Trash Bags", category: "Household", store: "City Daily Needs", description: "Durable trash bags for kitchen and home use.", image: "https://loremflickr.com/600/600/trash-bags?lock=135", unit: "pack", price: 6.49, stock: 0 },
  { name: "Brown Rice", category: "Snacks", store: "Green Valley Organics", description: "Whole grain brown rice for healthy meals.", image: "https://loremflickr.com/600/600/rice?lock=136", unit: "kg", price: 1.99, stock: 48 },
  { name: "Olive Oil", category: "Beverages", store: "Green Valley Organics", description: "Extra virgin olive oil for cooking and dressings.", image: "https://loremflickr.com/600/600/olive-oil?lock=137", unit: "litre", price: 10.99, discountPrice: 9.49, stock: 20 },
  { name: "Honey", category: "Snacks", store: "City Daily Needs", description: "Pure natural honey with a rich golden taste.", image: "https://loremflickr.com/600/600/honey?lock=138", unit: "pack", price: 7.49, stock: 5 },
  { name: "Cucumber", category: "Vegetables", store: "Fresh Harvest Mart", description: "Fresh cucumbers, cool and crisp.", image: "https://loremflickr.com/600/600/cucumber?lock=139", unit: "kg", price: 1.79, stock: 34 },
  { name: "Onions", category: "Vegetables", store: "City Daily Needs", description: "Yellow onions, a kitchen staple for every meal.", image: "https://loremflickr.com/600/600/onions?lock=140", unit: "kg", price: 1.29, stock: 65 },
];

async function ensureUser(name: string, email: string, password: string, role: "customer" | "manager") {
  const existing = await UserModel.findOne({ email }).lean();
  if (existing) return existing;
  try {
    await auth.api.signUpEmail({ body: { name, email, password, role } });
  } catch {
    // If already exists in auth but maybe not found above, try fetch.
  }
  const user = await UserModel.findOne({ email }).lean();
  if (!user) throw new Error(`Could not create user ${email}`);
  return user;
}

async function main() {
  await Promise.all([connectDb(), connectMongoClient()]);

  if (reset) {
    await Promise.all([
      ProductModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      StoreModel.deleteMany({}),
      mongoose.connection.collection("cart").deleteMany({}).catch(() => undefined),
      mongoose.connection.collection("order").deleteMany({}).catch(() => undefined),
      mongoose.connection.collection("transaction").deleteMany({}).catch(() => undefined),
    ]);
    console.log("Reset: cleared categories, stores, products, carts, orders, transactions.");
  }

  const categoryDocs = new Map<string, string>();
  for (const c of categories) {
    const slug = slugify(c.name);
    let doc = await CategoryModel.findOne({ slug });
    if (!doc) doc = await CategoryModel.create({ name: c.name, slug, image: c.image });
    categoryDocs.set(c.name, String(doc._id));
  }

  const customer = await ensureUser("Demo Customer", "customer@greenbasket.test", "Customer@123", "customer");

  const storeDocs = new Map<string, string>();
  for (let i = 0; i < stores.length; i++) {
    const s = stores[i];
    const manager = await ensureUser(`Manager ${i + 1}`, s.managerEmail, "Manager@123", "manager");
    const slug = slugify(s.name);
    let store = await StoreModel.findOne({ slug });
    if (!store) {
      store = await StoreModel.create({ name: s.name, slug, description: s.description, address: s.address, logo: s.logo, managerId: manager._id, isActive: true });
    } else if (!store.managerId) {
      store.managerId = manager._id as never;
      await store.save();
    }
    storeDocs.set(s.name, String(store._id));
  }

  let createdProducts = 0;
  for (const p of products) {
    const exists = await ProductModel.findOne({ name: p.name, storeId: storeDocs.get(p.store) });
    if (exists) continue;
    await ProductModel.create({
      name: p.name,
      description: p.description,
      image: p.image,
      unit: p.unit,
      price: p.price,
      discountPrice: p.discountPrice ?? null,
      stock: p.stock,
      storeId: storeDocs.get(p.store),
      categoryId: categoryDocs.get(p.category),
      isDeleted: false,
    });
    createdProducts++;
  }

  console.log("Seed complete.");
  console.log(`Categories: ${categoryDocs.size}`);
  console.log(`Stores: ${storeDocs.size}`);
  console.log(`Products created: ${createdProducts} (total target ${products.length})`);
  console.log("Demo logins:");
  console.log("  Admin: use ADMIN_EMAIL / ADMIN_PASSWORD after running seed:admin");
  console.log("  Manager: manager1@greenbasket.test / Manager@123");
  console.log("  Manager: manager2@greenbasket.test / Manager@123");
  console.log("  Manager: manager3@greenbasket.test / Manager@123");
  console.log(`  Customer: customer@greenbasket.test / Customer@123 (id: ${customer._id})`);

  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
