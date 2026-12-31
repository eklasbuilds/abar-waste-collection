import type { ErrorRequestHandler, RequestHandler } from "express";
import multer from "multer";
import mongoose from "mongoose";
import { ZodError } from "zod";
import { ApiError } from "../lib/http.js";

export const notFoundHandler: RequestHandler = (req) => {
  throw new ApiError(404, `No route for ${req.method} ${req.path}`, "NOT_FOUND");
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ApiError) {
    res.status(error.status).json({ message: error.message, code: error.code, errors: error.errors });
    return;
  }
  if (error instanceof ZodError) {
    const errors = Object.fromEntries(error.issues.map((i) => [i.path.join("."), i.message]));
    res.status(400).json({ message: error.issues[0]?.message ?? "Invalid input.", code: "VALIDATION", errors });
    return;
  }
  if (error instanceof multer.MulterError) {
    const message = error.code === "LIMIT_FILE_SIZE" ? "Images must be 4 MB or smaller." : "Could not read the upload.";
    res.status(400).json({ message, code: error.code });
    return;
  }
  if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
    res.status(409).json({ message: "That record already exists.", code: "DUPLICATE" });
    return;
  }
  // body-parser marks malformed or oversized JSON with its own 4xx status
  if (typeof error?.status === "number" && error.status < 500 && error.expose) {
    res.status(error.status).json({ message: "The request body could not be read.", code: "BAD_REQUEST" });
    return;
  }
  console.error(error);
  res.status(500).json({ message: "Something went wrong on our side. Please try again.", code: "INTERNAL" });
};
