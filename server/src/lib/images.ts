import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { env, features } from "../env.js";
import { ApiError, badRequest } from "./http.js";

export const UPLOAD_DIR = path.resolve("uploads");
export const usesLocalUploads = !features.cloudinary && env.NODE_ENV !== "production";

if (features.cloudinary) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

/** Reads the real file type from its first bytes. The name and declared type can both be faked. */
function detectType(b: Buffer): "jpg" | "png" | "webp" | null {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "jpg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "webp";
  return null;
}

export async function storeImage(buffer: Buffer, folder: string): Promise<string> {
  const type = detectType(buffer);
  if (!type) throw badRequest("Upload a JPG, PNG or WebP image.");

  if (features.cloudinary) {
    return new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          { folder: `abar/${folder}`, resource_type: "image", transformation: { width: 1600, height: 1600, crop: "limit", quality: "auto" } },
          (error, result) => {
            if (result) return resolve(result.secure_url);
            console.error("Cloudinary upload failed", error?.message);
            reject(new ApiError(502, "The image could not be uploaded. Please try again.", "UPLOAD_FAILED"));
          },
        )
        .end(buffer);
    });
  }

  if (!usesLocalUploads) throw new ApiError(503, "Image uploads have not been set up yet.", "UPLOADS_NOT_CONFIGURED");
  // Development without Cloudinary keys: keep files on disk so every form still works.
  await mkdir(UPLOAD_DIR, { recursive: true });
  const name = `${randomUUID()}.${type}`;
  await writeFile(path.join(UPLOAD_DIR, name), buffer);
  return `${env.SERVER_URL}/uploads/${name}`;
}
