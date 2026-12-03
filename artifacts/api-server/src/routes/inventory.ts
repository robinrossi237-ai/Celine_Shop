import { Router } from "express";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import {
  db,
  productVariantsTable,
  productsTable,
  stockMovementsTable,
  usersTable,
} from "@workspace/db";
import { requireAuth, type AuthPayload } from "../middlewares/auth";

const router = Router();

const userId = (req: unknown) => (req as { authUser?: AuthPayload }).authUser?.id ?? null;

async function changeStock(
  variantId: number,
  quantityChange: number,
  type: "receive" | "adjustment",
  reason: string | null,
  notes: string | null,
  createdBy: number | null,
) {
  if (!Number.isInteger(quantityChange) || quantityChange === 0) {
    throw new Error("La quantité doit être un entier non nul.");
  }

  return db.transaction(async (tx) => {
    const [variant] = await tx
      .select()
      .from(productVariantsTable)
      .where(eq(productVariantsTable.id, variantId))
      .for("update");

    if (!variant) {
      throw new Error("Variante introuvable.");
    }

    const quantityAfter = variant.quantity + quantityChange;
    if (quantityAfter < 0) {
      throw new Error("Cette opération créerait un stock négatif.");
    }

    await tx
      .update(productVariantsTable)
      .set({ quantity: quantityAfter })
      .where(eq(productVariantsTable.id, variantId));

    const [movement] = await tx
      .insert(stockMovementsTable)
      .values({
        variantId,
        type,
        quantityChange,
        quantityBefore: variant.quantity,
        quantityAfter,
        reason,
        notes,
        createdBy,
      })
      .returning();

    return movement;
  });
}

router.get("/inventory/variants", requireAuth, async (req, res): Promise<void> => {
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const lowStockOnly = req.query.lowStockOnly === "true";

  const conditions = [];
  if (search) {
    conditions.push(
      or(
        ilike(productsTable.name, `%${search}%`),
        ilike(productsTable.category, `%${search}%`),
        ilike(productVariantsTable.color, `%${search}%`),
        ilike(productVariantsTable.size, `%${search}%`),
      ),
    );
  }
  if (lowStockOnly) {
    conditions.push(sql`${productVariantsTable.quantity} <= 5`);
  }

  const rows = await db
    .select({
      id: productVariantsTable.id,
      productId: productsTable.id,
      productName: productsTable.name,
      category: productsTable.category,
      color: productVariantsTable.color,
      size: productVariantsTable.size,
      quantity: productVariantsTable.quantity,
      purchasePrice: productsTable.purchasePrice,
      salePrice: productsTable.salePrice,
    })
    .from(productVariantsTable)
    .innerJoin(productsTable, eq(productVariantsTable.productId, productsTable.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(productVariantsTable.quantity), productsTable.name, productVariantsTable.color, productVariantsTable.size);

  res.json(
    rows.map((row) => ({
      ...row,
      purchasePrice: Number(row.purchasePrice),
      salePrice: Number(row.salePrice),
      stockValue: Number(row.purchasePrice) * row.quantity,
      lowStock: row.quantity > 0 && row.quantity <= 5,
      outOfStock: row.quantity === 0,
    })),
  );
});

router.get("/stock-movements", requireAuth, async (req, res): Promise<void> => {
  const variantId = req.query.variantId ? Number(req.query.variantId) : undefined;
  const productId = req.query.productId ? Number(req.query.productId) : undefined;
  const type = typeof req.query.type === "string" && req.query.type ? req.query.type : undefined;
  const limit = req.query.limit ? Math.min(500, Math.max(1, Number(req.query.limit))) : 100;

  const conditions = [];
  if (variantId) conditions.push(eq(stockMovementsTable.variantId, variantId));
  if (productId) conditions.push(eq(productVariantsTable.productId, productId));
  if (type) conditions.push(eq(stockMovementsTable.type, type));

  const movements = await db
    .select({
      id: stockMovementsTable.id,
      variantId: stockMovementsTable.variantId,
      type: stockMovementsTable.type,
      quantityChange: stockMovementsTable.quantityChange,
      quantityBefore: stockMovementsTable.quantityBefore,
      quantityAfter: stockMovementsTable.quantityAfter,
      reason: stockMovementsTable.reason,
      notes: stockMovementsTable.notes,
      createdAt: stockMovementsTable.createdAt,
      saleId: stockMovementsTable.saleId,
      productId: productsTable.id,
      productName: productsTable.name,
      category: productsTable.category,
      color: productVariantsTable.color,
      size: productVariantsTable.size,
      createdByName: usersTable.name,
    })
    .from(stockMovementsTable)
    .innerJoin(productVariantsTable, eq(stockMovementsTable.variantId, productVariantsTable.id))
    .innerJoin(productsTable, eq(productVariantsTable.productId, productsTable.id))
    .leftJoin(usersTable, eq(stockMovementsTable.createdBy, usersTable.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(stockMovementsTable.createdAt))
    .limit(limit);

  res.json(
    movements.map((movement) => ({
      ...movement,
      createdAt: movement.createdAt.toISOString(),
    })),
  );
});

router.post("/variants/:id/receive", requireAuth, async (req, res): Promise<void> => {
  const variantId = Number(req.params.id);
  const quantity = Number(req.body.quantity);

  if (!Number.isInteger(variantId) || !Number.isInteger(quantity) || quantity <= 0) {
    res.status(400).json({ error: "Une quantité positive entière est requise." });
    return;
  }

  try {
    const movement = await changeStock(
      variantId,
      quantity,
      "receive",
      req.body.reason?.trim() || "Réception de stock",
      req.body.notes?.trim() || null,
      userId(req),
    );
    res.status(201).json({
      ...movement,
      createdAt: movement.createdAt.toISOString(),
    });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Réception impossible." });
  }
});

router.post("/variants/:id/adjustments", requireAuth, async (req, res): Promise<void> => {
  const variantId = Number(req.params.id);
  const quantityChange = Number(req.body.quantityChange);

  if (!Number.isInteger(variantId) || !Number.isInteger(quantityChange) || quantityChange === 0) {
    res.status(400).json({ error: "Une variation entière non nulle est requise." });
    return;
  }

  try {
    const movement = await changeStock(
      variantId,
      quantityChange,
      "adjustment",
      req.body.reason?.trim() || "Ajustement manuel",
      req.body.notes?.trim() || null,
      userId(req),
    );
    res.status(201).json({
      ...movement,
      createdAt: movement.createdAt.toISOString(),
    });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Ajustement impossible." });
  }
});

export default router;
