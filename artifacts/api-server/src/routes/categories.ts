import { Router } from "express";
import { eq } from "drizzle-orm";
import { categoriesTable, db } from "@workspace/db";
import { requireAuth } from "../middlewares/auth.js";

const router = Router();

router.get("/categories", requireAuth, async (_req, res): Promise<void> => {
  const categories = await db.select().from(categoriesTable).orderBy(categoriesTable.name);
  res.json(categories);
});

router.post("/categories", requireAuth, async (req, res): Promise<void> => {
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  if (!name) { res.status(400).json({ error: "Le nom de la catégorie est requis" }); return; }
  try {
    const [category] = await db.insert(categoriesTable).values({ name }).returning();
    res.status(201).json(category);
  } catch (error: any) {
    if (error.code === "23505") { res.status(409).json({ error: "Cette catégorie existe déjà" }); return; }
    throw error;
  }
});

router.delete("/categories/:id", requireAuth, async (req, res): Promise<void> => {
  await db.delete(categoriesTable).where(eq(categoriesTable.id, Number(req.params.id)));
  res.json({ success: true });
});

export default router;
