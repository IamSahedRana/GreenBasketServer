import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env.js";
import { ensureDb } from "./middleware/ensure-db.js";
import { errorHandler } from "./middleware/error-handler.js";
import { notFound } from "./middleware/not-found.js";

const app = express();

app.use(helmet());

// Payments router will be mounted here before cors (express.urlencoded, no session).

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  }),
);

// Better Auth handler will be mounted here before express.json().

app.use(express.json({ limit: "1mb" }));
app.use(ensureDb);

app.get("/api/health", (_req, res) => {
  res.json({ success: true, data: { status: "ok" } });
});

app.use(notFound);
app.use(errorHandler);

export default app;

if (!process.env.VERCEL) {
  app.listen(env.PORT, () => {
    console.log(`GreenBasket server listening on port ${env.PORT}`);
  });
}
