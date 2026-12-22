import "dotenv/config";
import mongoose from "mongoose";
import { connectDb } from "../config/db.js";
import { env } from "../config/env.js";
import { connectMongoClient } from "../config/mongo-client.js";
import { auth } from "../lib/auth.js";
import { UserModel } from "../models/user.model.js";

type CredentialAccount = { id: string };
type AdminContext = {
  password: { hash: (password: string) => Promise<string> };
  internalAdapter: {
    findCredentialAccount: (userId: string) => Promise<CredentialAccount | null>;
    updateAccount: (accountId: string, data: { password: string }) => Promise<unknown>;
    linkAccount: (data: {
      userId: string;
      providerId: string;
      accountId: string;
      password: string;
    }) => Promise<unknown>;
  };
};

async function main() {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in .env before running npm run seed:admin.");
  }

  await Promise.all([connectDb(), connectMongoClient()]);
  const ctx = (await auth.$context) as unknown as AdminContext;
  const email = env.ADMIN_EMAIL.trim().toLowerCase();

  let user = await UserModel.findOne({ email }).lean();
  if (!user) {
    try {
      await auth.api.signUpEmail({
        body: { name: "GreenBasket Admin", email, password: env.ADMIN_PASSWORD },
      });
    } catch (err) {
      throw new Error(`Could not create admin: ${err instanceof Error ? err.message : "unknown error"}`);
    }
    user = await UserModel.findOne({ email }).lean();
    if (!user) throw new Error("Admin user was not created.");
  }

  const hash = await ctx.password.hash(env.ADMIN_PASSWORD);
  const account = await ctx.internalAdapter.findCredentialAccount(String(user._id));
  if (account) {
    await ctx.internalAdapter.updateAccount(account.id, { password: hash });
  } else {
    await ctx.internalAdapter.linkAccount({
      userId: String(user._id),
      providerId: "credential",
      accountId: String(user._id),
      password: hash,
    });
  }

  await UserModel.updateOne({ _id: user._id }, { $set: { role: "admin", isActive: true } });
  console.log(`Admin ready: ${email}`);
  console.log("Use ADMIN_EMAIL / ADMIN_PASSWORD from server .env to log in.");
  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
