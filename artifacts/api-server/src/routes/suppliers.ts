import { Router } from "express";
import { db, suppliersTable } from "@workspace/db";
import { eq, ilike, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";
import { logAuditEvent } from "../lib/audit";
import {
  GetSuppliersQueryParams,
  GetSuppliersResponse,
  CreateSupplierBody,
  CreateSupplierResponse,
  GetSupplierParams,
  GetSupplierResponse,
  UpdateSupplierParams,
  UpdateSupplierBody,
  UpdateSupplierResponse,
  DeleteSupplierParams,
  DeleteSupplierResponse,
} from "@workspace/api-zod";

const router = Router();

function parseId(raw: string | string[]): number {
  const str = Array.isArray(raw) ? raw[0] : raw;
  return parseInt(str, 10);
}

function mapSupplier(s: typeof suppliersTable.$inferSelect) {
  return {
    id: s.id,
    name: s.name,
    country: s.country ?? null,
    city: s.city ?? null,
    purchaseDate: s.purchaseDate ?? null,
    orderNumber: s.orderNumber ?? null,
    cost: s.cost !== null ? Number(s.cost) : null,
    notes: s.notes ?? null,
    createdAt: s.createdAt.toISOString(),
  };
}

router.get("/suppliers", requireAuth, async (req, res): Promise<void> => {
  const parsed = GetSuppliersQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { search } = parsed.data;
  const whereClause = search ? ilike(suppliersTable.name, `%${search}%`) : undefined;

  const rows = await db
    .select()
    .from(suppliersTable)
    .where(whereClause)
    .orderBy(sql`${suppliersTable.createdAt} desc`);

  res.json(GetSuppliersResponse.parse(rows.map(mapSupplier)));
});

router.post("/suppliers", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateSupplierBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const d = parsed.data;
  const [supplier] = await db
    .insert(suppliersTable)
    .values({
      name: d.name,
      country: d.country ?? null,
      city: d.city ?? null,
      purchaseDate: d.purchaseDate ? new Date(d.purchaseDate).toISOString().slice(0, 10) : null,
      orderNumber: d.orderNumber ?? null,
      cost: d.cost !== undefined ? String(d.cost) : null,
      notes: d.notes ?? null,
    })
    .returning();

  await logAuditEvent({
    entityType: "supplier",
    entityId: supplier.id,
    action: "create",
    afterData: supplier,
  });

  res.status(201).json(CreateSupplierResponse.parse(mapSupplier(supplier)));
});

router.get("/suppliers/:id", requireAuth, async (req, res): Promise<void> => {
  const parsed = GetSupplierParams.safeParse({ id: parseId(req.params.id) });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [supplier] = await db
    .select()
    .from(suppliersTable)
    .where(eq(suppliersTable.id, parsed.data.id))
    .limit(1);

  if (!supplier) {
    res.status(404).json({ error: "Fournisseur introuvable" });
    return;
  }

  res.json(GetSupplierResponse.parse(mapSupplier(supplier)));
});

router.put("/suppliers/:id", requireAuth, async (req, res): Promise<void> => {
  const idParsed = UpdateSupplierParams.safeParse({ id: parseId(req.params.id) });
  const bodyParsed = UpdateSupplierBody.safeParse(req.body);
  if (!idParsed.success || !bodyParsed.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }

  const d = bodyParsed.data;
  const updateData: Record<string, unknown> = {};
  if (d.name !== undefined) updateData.name = d.name;
  if (d.country !== undefined) updateData.country = d.country;
  if (d.city !== undefined) updateData.city = d.city;
  if (d.purchaseDate !== undefined) updateData.purchaseDate = d.purchaseDate ? new Date(d.purchaseDate).toISOString().slice(0, 10) : null;
  if (d.orderNumber !== undefined) updateData.orderNumber = d.orderNumber;
  if (d.cost !== undefined) updateData.cost = String(d.cost);
  if (d.notes !== undefined) updateData.notes = d.notes;

  const [updated] = await db
    .update(suppliersTable)
    .set(updateData)
    .where(eq(suppliersTable.id, idParsed.data.id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Fournisseur introuvable" });
    return;
  }

  await logAuditEvent({
    entityType: "supplier",
    entityId: updated.id,
    action: "update",
    afterData: updated,
  });

  res.json(UpdateSupplierResponse.parse(mapSupplier(updated)));
});

router.delete("/suppliers/:id", requireAuth, async (req, res): Promise<void> => {
  const parsed = DeleteSupplierParams.safeParse({ id: parseId(req.params.id) });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [current] = await db.select().from(suppliersTable).where(eq(suppliersTable.id, parsed.data.id)).limit(1);
  await db.delete(suppliersTable).where(eq(suppliersTable.id, parsed.data.id));
  if (current) {
    await logAuditEvent({
      entityType: "supplier",
      entityId: parsed.data.id,
      action: "delete",
      beforeData: current,
    });
  }
  res.json(DeleteSupplierResponse.parse({ message: "Fournisseur supprimé" }));
});

export default router;
