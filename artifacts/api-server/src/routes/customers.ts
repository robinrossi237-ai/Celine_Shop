import { Router } from "express";
import { db, customersTable, salesTable, saleItemsTable, productVariantsTable, productsTable } from "@workspace/db";
import { eq, ilike, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";
import { logAuditEvent } from "../lib/audit";
import {
  GetCustomersQueryParams,
  GetCustomersResponse,
  CreateCustomerBody,
  CreateCustomerResponse,
  GetCustomerParams,
  GetCustomerResponse,
  UpdateCustomerParams,
  UpdateCustomerBody,
  UpdateCustomerResponse,
  DeleteCustomerParams,
  DeleteCustomerResponse,
} from "@workspace/api-zod";

const router = Router();

function parseId(raw: string | string[]): number {
  const str = Array.isArray(raw) ? raw[0] : raw;
  return parseInt(str, 10);
}

router.get("/customers", requireAuth, async (req, res): Promise<void> => {
  const parsed = GetCustomersQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { search, page = 1, limit = 20 } = parsed.data;
  const offset = (page - 1) * limit;

  const whereClause = search ? ilike(customersTable.name, `%${search}%`) : undefined;

  const [countResult] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(customersTable)
    .where(whereClause);

  const rows = await db
    .select()
    .from(customersTable)
    .where(whereClause)
    .orderBy(sql`${customersTable.createdAt} desc`)
    .limit(limit)
    .offset(offset);

  const customerIds = rows.map((r) => r.id);
  const stats =
    customerIds.length > 0
      ? await db
          .select({
            customerId: salesTable.customerId,
            totalPurchases: sql<number>`count(*)::int`,
            totalSpent: sql<number>`sum(${salesTable.total}::numeric)::float`,
          })
          .from(salesTable)
          .where(sql`${salesTable.customerId} = ANY(${sql.raw(`ARRAY[${customerIds.join(",")}]`)}::int[])`)
          .groupBy(salesTable.customerId)
      : [];

  const statsByCustomer = new Map(stats.map((s) => [s.customerId, s]));

  const customers = rows.map((c) => {
    const s = statsByCustomer.get(c.id);
    return {
      id: c.id,
      name: c.name,
      phone: c.phone ?? null,
      whatsapp: c.whatsapp ?? null,
      notes: c.notes ?? null,
      totalPurchases: s?.totalPurchases ?? 0,
      totalSpent: Number(s?.totalSpent ?? 0),
      recentSales: [],
      createdAt: c.createdAt.toISOString(),
    };
  });

  res.json(GetCustomersResponse.parse({ customers, total: countResult?.count ?? 0, page, limit }));
});

router.post("/customers", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateCustomerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [customer] = await db
    .insert(customersTable)
    .values({
      name: parsed.data.name,
      phone: parsed.data.phone ?? null,
      whatsapp: parsed.data.whatsapp ?? null,
      notes: parsed.data.notes ?? null,
    })
    .returning();

  await logAuditEvent({
    entityType: "customer",
    entityId: customer.id,
    action: "create",
    afterData: customer,
  });

  res.status(201).json(
    CreateCustomerResponse.parse({
      ...customer,
      phone: customer.phone ?? null,
      whatsapp: customer.whatsapp ?? null,
      notes: customer.notes ?? null,
      totalPurchases: 0,
      totalSpent: 0,
      recentSales: [],
      createdAt: customer.createdAt.toISOString(),
    }),
  );
});

router.get("/customers/:id", requireAuth, async (req, res): Promise<void> => {
  const parsed = GetCustomerParams.safeParse({ id: parseId(req.params.id) });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [customer] = await db
    .select()
    .from(customersTable)
    .where(eq(customersTable.id, parsed.data.id))
    .limit(1);

  if (!customer) {
    res.status(404).json({ error: "Cliente introuvable" });
    return;
  }

  const [statsResult] = await db
    .select({
      totalPurchases: sql<number>`count(*)::int`,
      totalSpent: sql<number>`coalesce(sum(${salesTable.total}::numeric), 0)::float`,
    })
    .from(salesTable)
    .where(eq(salesTable.customerId, parsed.data.id));

  const recentSalesRows = await db
    .select({
      id: salesTable.id,
      total: salesTable.total,
      soldAt: salesTable.soldAt,
      quantity: sql<number>`sum(${saleItemsTable.quantity})::int`,
      productName: sql<string>`string_agg(${productsTable.name}, ', ')`,
      variantLabel: sql<string>`string_agg(${productVariantsTable.color} || ' ' || ${productVariantsTable.size}, ', ')`,
    })
    .from(salesTable)
    .leftJoin(saleItemsTable, eq(saleItemsTable.saleId, salesTable.id))
    .leftJoin(productVariantsTable, eq(saleItemsTable.variantId, productVariantsTable.id))
    .leftJoin(productsTable, eq(productVariantsTable.productId, productsTable.id))
    .where(eq(salesTable.customerId, parsed.data.id))
    .groupBy(salesTable.id)
    .orderBy(sql`${salesTable.soldAt} desc`)
    .limit(10);

  const recentSales = recentSalesRows.map((s) => ({
    id: s.id,
    productName: s.productName ?? "Article",
    variantLabel: s.variantLabel ?? "",
    quantity: s.quantity ?? 0,
    total: Number(s.total),
    soldAt: s.soldAt.toISOString(),
    customerName: customer.name,
  }));

  res.json(
    GetCustomerResponse.parse({
      id: customer.id,
      name: customer.name,
      phone: customer.phone ?? null,
      whatsapp: customer.whatsapp ?? null,
      notes: customer.notes ?? null,
      totalPurchases: statsResult?.totalPurchases ?? 0,
      totalSpent: Number(statsResult?.totalSpent ?? 0),
      recentSales,
      createdAt: customer.createdAt.toISOString(),
    }),
  );
});

router.put("/customers/:id", requireAuth, async (req, res): Promise<void> => {
  const idParsed = UpdateCustomerParams.safeParse({ id: parseId(req.params.id) });
  const bodyParsed = UpdateCustomerBody.safeParse(req.body);
  if (!idParsed.success || !bodyParsed.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }

  const data = bodyParsed.data;
  const updateData: Record<string, unknown> = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.phone !== undefined) updateData.phone = data.phone;
  if (data.whatsapp !== undefined) updateData.whatsapp = data.whatsapp;
  if (data.notes !== undefined) updateData.notes = data.notes;

  const [updated] = await db
    .update(customersTable)
    .set(updateData)
    .where(eq(customersTable.id, idParsed.data.id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Cliente introuvable" });
    return;
  }

  await logAuditEvent({
    entityType: "customer",
    entityId: updated.id,
    action: "update",
    afterData: updated,
  });

  res.json(
    UpdateCustomerResponse.parse({
      ...updated,
      phone: updated.phone ?? null,
      whatsapp: updated.whatsapp ?? null,
      notes: updated.notes ?? null,
      totalPurchases: 0,
      totalSpent: 0,
      recentSales: [],
      createdAt: updated.createdAt.toISOString(),
    }),
  );
});

router.delete("/customers/:id", requireAuth, async (req, res): Promise<void> => {
  const parsed = DeleteCustomerParams.safeParse({ id: parseId(req.params.id) });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [current] = await db.select().from(customersTable).where(eq(customersTable.id, parsed.data.id)).limit(1);
  await db.delete(customersTable).where(eq(customersTable.id, parsed.data.id));
  if (current) {
    await logAuditEvent({
      entityType: "customer",
      entityId: parsed.data.id,
      action: "delete",
      beforeData: current,
    });
  }
  res.json(DeleteCustomerResponse.parse({ message: "Cliente supprimée" }));
});

export default router;
