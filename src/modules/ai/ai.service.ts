import { Type, type Schema } from "@google/genai";
import { generateJson } from "../../lib/gemini.js";
import { toProductDTO } from "../../lib/product-dto.js";
import { CategoryModel } from "../../models/category.model.js";
import { ProductModel } from "../../models/product.model.js";
import { StoreModel } from "../../models/store.model.js";
import {
  answerResultSchema,
  keywordResultSchema,
  type AiChatBody,
  type AnswerResult,
  type KeywordResult,
} from "./ai.schema.js";

const keywordSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    keywords: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      maxItems: "10",
    },
    intent: {
      type: Type.STRING,
      format: "enum",
      enum: ["list", "meal", "alternative", "quantity", "other"],
    },
  },
  required: ["keywords", "intent"],
};

const answerSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    reply: { type: Type.STRING },
    productIds: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      maxItems: "8",
    },
  },
  required: ["reply", "productIds"],
};

const keywordSystem =
  "Extract up to 10 grocery ingredient or product names in English from the shopper's message. " +
  "Also classify the intent as list, meal, alternative, quantity or other. " +
  "Use only common English grocery terms. Return JSON only.";

const answerSystem =
  "You are GreenBasket's grocery assistant for online shoppers. Prices are in US dollars. " +
  "Only discuss groceries, cooking, meal planning, quantities and our catalogue. " +
  "Recommend ONLY products listed in the CATALOG block, never invent products, prices or stock. " +
  "If something the user wants is out of stock or missing, say so and suggest listed alternatives. " +
  "For quantities give a practical estimate per person and unit (kg, litre, dozen, pieces). " +
  "Keep replies under 120 words, friendly, plain text with short lines. " +
  "Return JSON {reply, productIds}.";

const maxMatches = 25;
type ProductDto = ReturnType<typeof toProductDTO>;

function escapeRx(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function activeStoreIds() {
  const stores = await StoreModel.find({ isActive: true }, { _id: 1 }).lean();
  return stores.map((store) => store._id);
}

async function discountedProducts(storeIds: unknown[]) {
  const products = await ProductModel.aggregate([
    { $match: { isDeleted: false, storeId: { $in: storeIds }, stock: { $gt: 0 } } },
    {
      $addFields: {
        discountPct: {
          $cond: [
            { $gt: ["$discountPrice", null] },
            { $divide: [{ $subtract: ["$price", "$discountPrice"] }, "$price"] },
            0,
          ],
        },
      },
    },
    { $sort: { discountPct: -1, createdAt: -1 } },
    { $limit: 10 },
    { $lookup: { from: "stores", localField: "storeId", foreignField: "_id", as: "storeId" } },
    { $unwind: "$storeId" },
    { $lookup: { from: "categories", localField: "categoryId", foreignField: "_id", as: "categoryId" } },
    { $unwind: "$categoryId" },
  ]);
  return products as never[];
}

async function retrieveProducts(keywords: string[], intent: KeywordResult["intent"]) {
  const storeIds = await activeStoreIds();
  const pattern = keywords.map(escapeRx).join("|");
  const regex = pattern ? new RegExp(pattern, "i") : null;
  const categoryIds = regex
    ? (await CategoryModel.find({ name: { $regex: regex } }, { _id: 1 }).lean()).map((c) => c._id)
    : [];

  const filter = regex
    ? {
        isDeleted: false,
        storeId: { $in: storeIds },
        $or: [{ name: { $regex: regex } }, { description: { $regex: regex } }, { categoryId: { $in: categoryIds } }],
      }
    : null;

  const matches = filter
    ? await ProductModel.find(filter)
        .sort({ stock: -1, createdAt: -1 })
        .limit(maxMatches)
        .populate("storeId", "name slug")
        .populate("categoryId", "name slug")
        .lean()
    : [];

  let products = matches.map((product) => toProductDTO(product as never));

  if (intent === "alternative" && products.length > 0 && products.length < maxMatches) {
    const categoryIdsInMatches = products.map((p) => p.category._id);
    const seen = new Set(products.map((p) => String(p._id)));
    const extras = await ProductModel.find({
      isDeleted: false,
      storeId: { $in: storeIds },
      categoryId: { $in: categoryIdsInMatches },
      stock: { $gt: 0 },
      _id: { $nin: [...seen] },
    } as never)
      .sort({ effectivePrice: 1, createdAt: -1 })
      .limit(maxMatches - products.length)
      .populate("storeId", "name slug")
      .populate("categoryId", "name slug")
      .lean();
    products = products.concat(extras.map((product) => toProductDTO(product as never)));
  }

  if (products.length === 0) {
    products = (await discountedProducts(storeIds)).map((product) => toProductDTO(product));
  }

  return products;
}

function catalogueText(products: ProductDto[]) {
  return products
    .map((product) => {
      const stock = product.stock <= 0 ? "0/OUT" : product.stock <= 5 ? `${product.stock}/LOW` : `${product.stock}/IN`;
      return `- id:${String(product._id)} | ${product.name} | ${product.unit} | $${product.effectivePrice.toFixed(2)} | stock:${stock} | ${product.category.name} | ${product.store.name}`;
    })
    .join("\n");
}

export async function chat(body: AiChatBody): Promise<{ reply: string; products: ProductDto[] }> {
  const lastUser = [...body.history].reverse().find((item) => item.role === "user")?.text;
  const keywordInput = lastUser
    ? `Message: ${body.message}\nPrevious user message: ${lastUser}`
    : `Message: ${body.message}`;

  const keywords = keywordResultSchema.parse(
    await generateJson<unknown>(keywordSystem, keywordInput, keywordSchema),
  ) as KeywordResult;

  if (keywords.intent === "other" && keywords.keywords.length === 0) {
    return {
      reply: "I only help with groceries and meal planning. Ask me about products, recipes, quantities or alternatives.",
      products: [],
    };
  }

  const retrieved = await retrieveProducts(keywords.keywords, keywords.intent);
  const conversation = body.history.map((item) => `${item.role}: ${item.text}`).join("\n");
  const prompt = `CATALOG\n${catalogueText(retrieved)}\n\nCONVERSATION\n${conversation}\nuser: ${body.message}`;

  const answer = answerResultSchema.parse(
    await generateJson<unknown>(answerSystem, prompt, answerSchema),
  ) as AnswerResult;

  const byId = new Map(retrieved.map((product) => [String(product._id), product]));
  const seen = new Set<string>();
  const products: ProductDto[] = [];
  for (const id of answer.productIds) {
    const product = byId.get(id);
    if (product && !seen.has(id)) {
      seen.add(id);
      products.push(product);
    }
  }

  return { reply: answer.reply, products: products.slice(0, 8) };
}
