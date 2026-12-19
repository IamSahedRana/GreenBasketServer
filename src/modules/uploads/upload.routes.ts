import { Router } from "express";
import multer from "multer";
import { requireAuth } from "../../middleware/require-auth.js";
import { AppError } from "../../lib/errors.js";
import { ok } from "../../lib/respond.js";
import { uploadImage } from "../../lib/imgbb.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      return cb(new AppError(400, "Only image files are allowed."));
    }
    cb(null, true);
  },
});

export const uploadRouter = Router();

uploadRouter.post("/", requireAuth, (req, res, next) => {
  upload.single("image")(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
      return next(new AppError(400, "Image must be 2 MB or smaller."));
    }
    if (err) return next(err);
    next();
  });
}, async (req, res) => {
  if (!req.file) throw new AppError(400, "Please select an image file.");
  const url = await uploadImage(req.file.buffer);
  return ok(res, { url }, undefined, "Image uploaded.");
});
