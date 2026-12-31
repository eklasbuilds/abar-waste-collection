import mongoose from "mongoose";
import { env } from "./env.js";

mongoose.set("strictQuery", true);
await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 });

if (!mongoose.connection.db) throw new Error("MongoDB connected without a database");
export const db = mongoose.connection.db;
