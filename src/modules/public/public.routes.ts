import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import * as c from "./public.controller.js";
import { listProductsQuerySchema } from "./public.schema.js";

export const publicRouter = Router();

publicRouter.get("/categories", c.listCategories);
publicRouter.get("/stores", c.listStores);
publicRouter.get("/products", validate({ query: listProductsQuerySchema }), c.listProducts);
publicRouter.get("/products/:id", c.getProduct);
