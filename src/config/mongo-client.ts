import { MongoClient } from "mongodb";
import { env } from "./env.js";

declare global {
  var mongoClient: MongoClient | undefined;
  var mongoClientPromise: Promise<MongoClient> | undefined;
}

export const client = globalThis.mongoClient ?? new MongoClient(env.MONGODB_URI);
globalThis.mongoClient = client;

export const db = client.db();

export async function connectMongoClient() {
  if (!globalThis.mongoClientPromise) {
    globalThis.mongoClientPromise = client.connect().catch((error: unknown) => {
      globalThis.mongoClientPromise = undefined;
      throw error;
    });
  }
  await globalThis.mongoClientPromise;
  return db;
}
