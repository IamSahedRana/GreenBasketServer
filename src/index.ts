import express from "express";
import cors from "cors";
import helmet from "helmet";
import { toNodeHandler } from "better-auth/node";
import { env } from "./config/env.js";
import { auth } from "./lib/auth.js";
import { ensureDb } from "./middleware/ensure-db.js";
import { errorHandler } from "./middleware/error-handler.js";
import { notFound } from "./middleware/not-found.js";
import { webhook } from "./modules/payments/payments.controller.js";
import { apiRouter } from "./routes/index.js";

const app = express();

app.use(helmet());

app.post("/api/payments/webhook", express.raw({ type: "application/json" }), webhook);

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  }),
);

app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json({ limit: "1mb" }));
app.use(ensureDb);

app.get("/api/health", (_req, res) => {
  res.json({ success: true, data: { status: "ok" } });
});

app.use("/api", apiRouter);

app.use(notFound);
app.use(errorHandler);

export default app;

if (!process.env.VERCEL) {
  app.listen(env.PORT, () => {
    console.log(`GreenBasket server listening on port ${env.PORT}`);
  });
}
