import { Router } from "express";
import { adminCategoryRouter } from "../modules/admin/category.routes.js";
import { adminStoreRouter } from "../modules/admin/store.routes.js";
import { adminManagerRouter } from "../modules/admin/manager.routes.js";
import { adminStatsRouter } from "../modules/admin/stats.routes.js";
import { adminTransactionRouter } from "../modules/admin/transaction.routes.js";
import { cartRouter } from "../modules/cart/cart.routes.js";
import { managerProductRouter } from "../modules/manager/product.routes.js";
import { managerStoreRouter } from "../modules/manager/store.routes.js";
import { orderRouter } from "../modules/orders/order.routes.js";
import { paymentsRouter } from "../modules/payments/payments.routes.js";
import { publicRouter } from "../modules/public/public.routes.js";
import { uploadRouter } from "../modules/uploads/upload.routes.js";

export const apiRouter = Router();

apiRouter.use("/", publicRouter);
apiRouter.use("/admin/categories", adminCategoryRouter);
apiRouter.use("/admin/stores", adminStoreRouter);
apiRouter.use("/admin/managers", adminManagerRouter);
apiRouter.use("/admin/stats", adminStatsRouter);
apiRouter.use("/admin/transactions", adminTransactionRouter);
apiRouter.use("/manager/products", managerProductRouter);
apiRouter.use("/manager/store", managerStoreRouter);
apiRouter.use("/cart", cartRouter);
apiRouter.use("/orders", orderRouter);
apiRouter.use("/payments", paymentsRouter);
apiRouter.use("/uploads", uploadRouter);
