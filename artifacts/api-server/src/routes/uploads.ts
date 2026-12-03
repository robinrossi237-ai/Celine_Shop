import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { eq } from "drizzle-orm";
import { db, productImagesTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth.js";

const router = Router();

const UPLOADS_DIR = path.join(process.cwd(), "public", "uploads");
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function sanitizeFolderName(raw: unknown) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return "";
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const category = sanitizeFolderName(req.query.category);
    const dest = category ? path.join(UPLOADS_DIR, category) : UPLOADS_DIR;
    fs.mkdirSync(dest, { recursive: true });
    cb(null, dest);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;
    cb(null, unique);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/") || file.mimetype.startsWith("video/")) {
      cb(null, true);
      return;
    }
    cb(new Error("Seules les images ou vidéos sont acceptées"));
  },
});

router.post("/products/:id/images/upload", requireAuth, upload.array("images", 10), async (req, res): Promise<any> => {
  const productId = Number(req.params.id);
  const files = req.files as Express.Multer.File[];

  if (!files || files.length === 0) {
    return res.status(400).json({ error: "Aucun média reçu" });
  }

  const existingCount = await db.select({ id: productImagesTable.id }).from(productImagesTable).where(eq(productImagesTable.productId, productId));

  const inserted = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const category = sanitizeFolderName(req.query.category);
    const url = category ? `/api/uploads/${category}/${file.filename}` : `/api/uploads/${file.filename}`;
    const isPrimary = existingCount.length === 0 && i === 0;
    const [img] = await db
      .insert(productImagesTable)
      .values({ productId, url, isPrimary, mediaType: file.mimetype.startsWith("video/") ? "video" : "image" })
      .returning();
    inserted.push(img);
  }

  res.status(201).json(inserted);
});

router.get("/uploads/:category/:filename", async (req, res): Promise<any> => {
  const file = path.join(UPLOADS_DIR, req.params.category, req.params.filename);
  if (!fs.existsSync(file)) return res.status(404).json({ error: "Fichier introuvable" });
  res.sendFile(file);
});

router.get("/uploads/:filename", async (req, res): Promise<any> => {
  const file = path.join(UPLOADS_DIR, req.params.filename);
  if (!fs.existsSync(file)) return res.status(404).json({ error: "Fichier introuvable" });
  res.sendFile(file);
});

export default router;
