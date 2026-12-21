import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import * as c from "./ai.controller.js";
import { aiChatBodySchema } from "./ai.schema.js";

export const aiRouter = Router();

aiRouter.post("/chat", validate({ body: aiChatBodySchema }), c.chat);
