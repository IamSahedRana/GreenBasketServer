import type { StoreDoc } from "../models/store.model.js";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role: "customer" | "manager" | "admin";
  isActive: boolean;
  phone?: string | null;
  address?: string | null;
};

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      store?: StoreDoc;
    }
  }
}
