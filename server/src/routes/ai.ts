import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { askAssistant } from "../lib/gemini.js";
import { chatSchema } from "../lib/schemas.js";

export const aiRoutes = Router();

const chatLimit = rateLimit({
  windowMs: 5 * 60_000,
  limit: 25,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "You have sent a lot of messages. Wait a few minutes and try again.", code: "RATE_LIMITED" },
});

aiRoutes.post("/chat", chatLimit, async (req, res) => {
  const { messages } = chatSchema.parse(req.body);
  res.json({ reply: await askAssistant(messages) });
});
