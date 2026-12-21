import { Router } from "express";
import { aiRouter } from "../modules/ai/ai.routes.js";
import { adminCategoryRouter } from "../modules/admin/category.routes.js";
import { adminStoreRouter } from "../modules/admin/store.routes.js";
import { adminManagerRouter } from "../modules/admin/manager.routes.js";
import { adminStatsRouter } from "../modules/admin/stats.routes.js";
import { adminTransactionRouter } from "../modules/admin/transaction.routes.js";
import { cartRouter } from "../modules/cart/cart.routes.js";
import { managerOrderRouter } from "../modules/manager/order.routes.js";
import { managerProductRouter } from "../modules/manager/product.routes.js";
import { managerStatsRouter } from "../modules/manager/stats.routes.js";
import { managerStoreRouter } from "../modules/manager/store.routes.js";
import { orderRouter } from "../modules/orders/order.routes.js";
import { customerRouter } from "../modules/customer/stats.routes.js";
import { paymentsRouter } from "../modules/payments/payments.routes.js";
import { publicRouter } from "../modules/public/public.routes.js";
import { profileRouter } from "../modules/public/profile.routes.js";
import { uploadRouter } from "../modules/uploads/upload.routes.js";

export const apiRouter = Router();

apiRouter.use("/", publicRouter);
apiRouter.use("/ai", aiRouter);
apiRouter.use("/admin/categories", adminCategoryRouter);
apiRouter.use("/admin/stores", adminStoreRouter);
apiRouter.use("/admin/managers", adminManagerRouter);
apiRouter.use("/admin/stats", adminStatsRouter);
apiRouter.use("/admin/transactions", adminTransactionRouter);
apiRouter.use("/manager/stats", managerStatsRouter);
apiRouter.use("/manager/products", managerProductRouter);
apiRouter.use("/manager/orders", managerOrderRouter);
apiRouter.use("/manager/store", managerStoreRouter);
apiRouter.use("/cart", cartRouter);
apiRouter.use("/orders", orderRouter);
apiRouter.use("/customer", customerRouter);
apiRouter.use("/payments", paymentsRouter);
apiRouter.use("/profile", profileRouter);
apiRouter.use("/uploads", uploadRouter);

