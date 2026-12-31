import { Router } from "express";
import { Area, Category } from "../models/catalog.js";
import { features } from "../env.js";
import { notFound } from "../lib/http.js";
import { idParams } from "../lib/schemas.js";

export const publicRoutes = Router();

publicRoutes.get("/health", (_req, res) => {
  res.json({ status: "ok", features });
});

publicRoutes.get("/categories", async (_req, res) => {
  res.json(await Category.find({ isActive: true }).sort("name").lean());
});

publicRoutes.get("/categories/:id", async (req, res) => {
  const { id } = idParams.parse(req.params);
  const category = await Category.findOne({ _id: id, isActive: true }).lean();
  if (!category) throw notFound("Category");
  res.json(category);
});

publicRoutes.get("/areas", async (_req, res) => {
  res.json(await Area.find({ isActive: true }).sort("city name").lean());
});
