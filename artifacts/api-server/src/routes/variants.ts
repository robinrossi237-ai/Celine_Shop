import { Router } from "express";
import { db, productVariantsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";
import { UpdateVariantParams, UpdateVariantBody, UpdateVariantResponse, DeleteVariantParams, DeleteVariantResponse } from "@workspace/api-zod";

const router = Router();

function parseId(raw: string | string[]): number {
  const str = Array.isArray(raw) ? raw[0] : raw;
  return parseInt(str, 10);
}

router.put("/variants/:id", requireAuth, async (req, res): Promise<void> => {
  const idParsed = UpdateVariantParams.safeParse({ id: parseId(req.params.id) });
  const bodyParsed = UpdateVariantBody.safeParse(req.body);
  if (!idParsed.success || !bodyParsed.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }

  const updateData: Record<string, unknown> = {};
  const data = bodyParsed.data;
  if (data.color !== undefined) updateData.color = data.color;
  if (data.size !== undefined) updateData.size = data.size;
  if (data.quantity !== undefined) updateData.quantity = data.quantity;

  const [variant] = await db
    .update(productVariantsTable)
    .set(updateData)
    .where(eq(productVariantsTable.id, idParsed.data.id))
    .returning();

  if (!variant) {
    res.status(404).json({ error: "Variante introuvable" });
    return;
  }

  res.json(UpdateVariantResponse.parse(variant));
});

router.delete("/variants/:id", requireAuth, async (req, res): Promise<void> => {
  const parsed = DeleteVariantParams.safeParse({ id: parseId(req.params.id) });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  await db.delete(productVariantsTable).where(eq(productVariantsTable.id, parsed.data.id));
  res.json(DeleteVariantResponse.parse({ message: "Variante supprimée" }));
});

export default router;
