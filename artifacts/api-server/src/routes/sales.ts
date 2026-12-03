import { Router } from "express";
import { and, eq, sql } from "drizzle-orm";
import { db, customersTable, dailyClosuresTable, productVariantsTable, productsTable, returnItemsTable, returnsTable, saleItemsTable, salesTable, stockMovementsTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";
import { logAuditEvent } from "../lib/audit";
import { CreateSaleBody, CreateSaleResponse, DeleteSaleParams, DeleteSaleResponse, GetSaleParams, GetSaleResponse, GetSalesQueryParams, GetSalesResponse } from "@workspace/api-zod";

const router = Router();
const authUserId = (req: unknown) => (req as { authUser?: { id: number } }).authUser?.id ?? null;
const parseId = (raw: string | string[]) => parseInt(Array.isArray(raw) ? raw[0] : raw, 10);
const isDateLike = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

async function getDailySalesSummary(date: string) {
  const whereClause = sql`${salesTable.soldAt} >= ${date}::date AND ${salesTable.soldAt} < (${date}::date + interval '1 day')`;
  const rows = await db.select({
    id: salesTable.id,
    customerId: salesTable.customerId,
    discount: salesTable.discount,
    total: salesTable.total,
    notes: salesTable.notes,
    soldAt: salesTable.soldAt,
    status: salesTable.status,
    returnedTotal: salesTable.returnedTotal,
    customerName: customersTable.name,
  })
    .from(salesTable)
    .leftJoin(customersTable, eq(salesTable.customerId, customersTable.id))
    .where(whereClause)
    .orderBy(sql`${salesTable.soldAt} asc`);

  const ids = rows.map((row) => row.id);
  const allItems = ids.length ? await db.select({
    id: saleItemsTable.id,
    saleId: saleItemsTable.saleId,
    variantId: saleItemsTable.variantId,
    quantity: saleItemsTable.quantity,
    returnedQuantity: saleItemsTable.returnedQuantity,
    unitPrice: saleItemsTable.unitPrice,
    unitCost: saleItemsTable.unitCost,
    discount: saleItemsTable.discount,
    total: saleItemsTable.total,
    productName: productsTable.name,
    color: productVariantsTable.color,
    size: productVariantsTable.size,
  })
    .from(saleItemsTable)
    .innerJoin(productVariantsTable, eq(saleItemsTable.variantId, productVariantsTable.id))
    .innerJoin(productsTable, eq(productVariantsTable.productId, productsTable.id))
    .where(sql`${saleItemsTable.saleId} = ANY(${sql.raw(`ARRAY[${ids.join(",")}]`)}::int[])`) : [];

  const bySale = new Map<number, typeof allItems>();
  for (const item of allItems) {
    if (!bySale.has(item.saleId)) bySale.set(item.saleId, []);
    bySale.get(item.saleId)!.push(item);
  }

  const sales = rows.map((sale) => {
    const items = bySale.get(sale.id) ?? [];
    return {
      id: sale.id,
      customerId: sale.customerId ?? null,
      customerName: sale.customerName ?? null,
      discount: Number(sale.discount),
      total: Number(sale.total),
      returnedTotal: Number(sale.returnedTotal),
      status: sale.status,
      notes: sale.notes ?? null,
      soldAt: sale.soldAt.toISOString(),
      subtotal: items.reduce((sum, item) => sum + Number(item.unitPrice) * item.quantity, 0),
      items: items.map((item) => ({
        id: item.id,
        saleId: item.saleId,
        variantId: item.variantId,
        productName: item.productName,
        variantLabel: `${item.color} - ${item.size}`,
        quantity: item.quantity,
        returnedQuantity: item.returnedQuantity,
        unitPrice: Number(item.unitPrice),
        unitCost: Number(item.unitCost),
        discount: Number(item.discount),
        total: Number(item.total),
      })),
    };
  });

  const revenue = sales.reduce((sum, sale) => sum + Number(sale.total ?? 0), 0);
  const itemsSold = sales.reduce((sum, sale) => sum + sale.items.reduce((acc, item) => acc + item.quantity, 0), 0);
  const customerCount = new Set(sales.map((sale) => sale.customerName ?? "Client anonyme")).size;
  const perProduct = new Map<string, number>();
  for (const sale of sales) {
    for (const item of sale.items) {
      const key = item.productName || "Article";
      perProduct.set(key, (perProduct.get(key) ?? 0) + item.quantity);
    }
  }
  const best = [...perProduct.entries()].sort((a, b) => b[1] - a[1])[0] ?? null;

  return {
    sales,
    summary: {
      salesCount: sales.length,
      itemsSold,
      customerCount,
      theoreticalTotal: revenue,
      bestProductName: best?.[0] ?? null,
      bestProductQuantity: best?.[1] ?? 0,
    },
  };
}

function serializeClosure(row: typeof dailyClosuresTable.$inferSelect) {
  return {
    id: row.id,
    closureDate: row.closureDate,
    salesCount: row.salesCount,
    itemsSold: row.itemsSold,
    customerCount: row.customerCount,
    theoreticalTotal: Number(row.theoreticalTotal),
    countedCash: Number(row.countedCash),
    difference: Number(row.difference),
    bestProductName: row.bestProductName,
    bestProductQuantity: row.bestProductQuantity,
    notes: row.notes ?? null,
    createdBy: row.createdBy,
    savedAt: row.savedAt.toISOString(),
  };
}

async function getFullSale(id: number) {
  const [sale] = await db.select({
    id: salesTable.id, customerId: salesTable.customerId, discount: salesTable.discount, total: salesTable.total,
    notes: salesTable.notes, soldAt: salesTable.soldAt, status: salesTable.status, returnedTotal: salesTable.returnedTotal,
    customerName: customersTable.name,
  }).from(salesTable).leftJoin(customersTable, eq(salesTable.customerId, customersTable.id)).where(eq(salesTable.id, id)).limit(1);
  if (!sale) return null;
  const items = await db.select({
    id: saleItemsTable.id, saleId: saleItemsTable.saleId, variantId: saleItemsTable.variantId, quantity: saleItemsTable.quantity,
    returnedQuantity: saleItemsTable.returnedQuantity, unitPrice: saleItemsTable.unitPrice, unitCost: saleItemsTable.unitCost,
    discount: saleItemsTable.discount, total: saleItemsTable.total, productName: productsTable.name,
    color: productVariantsTable.color, size: productVariantsTable.size,
  }).from(saleItemsTable).innerJoin(productVariantsTable, eq(saleItemsTable.variantId, productVariantsTable.id))
    .innerJoin(productsTable, eq(productVariantsTable.productId, productsTable.id)).where(eq(saleItemsTable.saleId, id));
  const subtotal = items.reduce((sum, item) => sum + Number(item.unitPrice) * item.quantity, 0);
  return {
    id: sale.id, customerId: sale.customerId ?? null, customerName: sale.customerName ?? null, discount: Number(sale.discount), total: Number(sale.total),
    returnedTotal: Number(sale.returnedTotal), status: sale.status, notes: sale.notes ?? null, soldAt: sale.soldAt.toISOString(), subtotal,
    items: items.map((item) => ({ id: item.id, saleId: item.saleId, variantId: item.variantId, productName: item.productName,
      variantLabel: `${item.color} - ${item.size}`, quantity: item.quantity, returnedQuantity: item.returnedQuantity,
      unitPrice: Number(item.unitPrice), unitCost: Number(item.unitCost), discount: Number(item.discount), total: Number(item.total) })),
  };
}

router.get("/sales", requireAuth, async (req, res): Promise<void> => {
  const parsed = GetSalesQueryParams.safeParse(req.query);
  if (!parsed.success) return void res.status(400).json({ error: parsed.error.message });
  const { startDate, endDate, page = 1, limit = 20 } = parsed.data;
  const conditions = [];
  if (startDate) conditions.push(sql`${salesTable.soldAt} >= ${startDate}::date`);
  if (endDate) conditions.push(sql`${salesTable.soldAt} <= (${endDate}::date + interval '1 day')`);
  const whereClause = conditions.length ? and(...conditions) : undefined;
  const offset = (page - 1) * limit;
  const [countResult] = await db.select({ count: sql<number>`count(*)::int` }).from(salesTable).where(whereClause);
  const rows = await db.select({ id: salesTable.id, customerId: salesTable.customerId, discount: salesTable.discount, total: salesTable.total,
    notes: salesTable.notes, soldAt: salesTable.soldAt, status: salesTable.status, returnedTotal: salesTable.returnedTotal, customerName: customersTable.name })
    .from(salesTable).leftJoin(customersTable, eq(salesTable.customerId, customersTable.id)).where(whereClause)
    .orderBy(sql`${salesTable.soldAt} desc`).limit(limit).offset(offset);
  const ids = rows.map((row) => row.id);
  const allItems = ids.length ? await db.select({ id: saleItemsTable.id, saleId: saleItemsTable.saleId, variantId: saleItemsTable.variantId,
    quantity: saleItemsTable.quantity, returnedQuantity: saleItemsTable.returnedQuantity, unitPrice: saleItemsTable.unitPrice, unitCost: saleItemsTable.unitCost,
    discount: saleItemsTable.discount, total: saleItemsTable.total, productName: productsTable.name, color: productVariantsTable.color, size: productVariantsTable.size })
    .from(saleItemsTable).innerJoin(productVariantsTable, eq(saleItemsTable.variantId, productVariantsTable.id))
    .innerJoin(productsTable, eq(productVariantsTable.productId, productsTable.id))
    .where(sql`${saleItemsTable.saleId} = ANY(${sql.raw(`ARRAY[${ids.join(",")}]`)}::int[])`) : [];
  const bySale = new Map<number, typeof allItems>();
  for (const item of allItems) { if (!bySale.has(item.saleId)) bySale.set(item.saleId, []); bySale.get(item.saleId)!.push(item); }
  const sales = rows.map((sale) => {
    const items = bySale.get(sale.id) ?? [];
    return { id: sale.id, customerId: sale.customerId ?? null, customerName: sale.customerName ?? null, discount: Number(sale.discount), total: Number(sale.total), returnedTotal: Number(sale.returnedTotal), status: sale.status, notes: sale.notes ?? null, soldAt: sale.soldAt.toISOString(), subtotal: items.reduce((sum, item) => sum + Number(item.unitPrice) * item.quantity, 0), items: items.map((item) => ({ id: item.id, saleId: item.saleId, variantId: item.variantId, productName: item.productName, variantLabel: `${item.color} - ${item.size}`, quantity: item.quantity, returnedQuantity: item.returnedQuantity, unitPrice: Number(item.unitPrice), unitCost: Number(item.unitCost), discount: Number(item.discount), total: Number(item.total) })) };
  });
  // Keep generated clients compatible while making additional fields available to the new UI.
  res.json({ ...GetSalesResponse.parse({ sales, total: countResult?.count ?? 0, page, limit }), sales });
});

router.get("/sales/daily-closures/:date", requireAuth, async (req, res): Promise<void> => {
  const date = Array.isArray(req.params.date) ? req.params.date[0] : req.params.date;
  if (!isDateLike(date)) {
    res.status(400).json({ error: "Date invalide." });
    return;
  }

  const [closure] = await db
    .select()
    .from(dailyClosuresTable)
    .where(eq(dailyClosuresTable.closureDate, date))
    .limit(1);

  if (!closure) {
    res.status(404).json({ error: "Clôture introuvable." });
    return;
  }

  res.json({ closure: serializeClosure(closure) });
});

router.post("/sales/daily-closures", requireAuth, async (req, res): Promise<void> => {
  const date = typeof req.body?.date === "string" ? req.body.date : "";
  const countedCash = Number(req.body?.countedCash ?? 0);
  const notes = typeof req.body?.notes === "string" ? req.body.notes.trim() : "";

  if (!isDateLike(date)) {
    res.status(400).json({ error: "Date invalide." });
    return;
  }

  if (!Number.isFinite(countedCash)) {
    res.status(400).json({ error: "Montant compté invalide." });
    return;
  }

  try {
    const { summary } = await getDailySalesSummary(date);
    const difference = countedCash - summary.theoreticalTotal;
    const [saved] = await db
      .insert(dailyClosuresTable)
      .values({
        closureDate: date,
        salesCount: summary.salesCount,
        itemsSold: summary.itemsSold,
        customerCount: summary.customerCount,
        theoreticalTotal: String(summary.theoreticalTotal),
        countedCash: String(countedCash),
        difference: String(difference),
        bestProductName: summary.bestProductName,
        bestProductQuantity: summary.bestProductQuantity,
        notes: notes || null,
        createdBy: authUserId(req),
        savedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: dailyClosuresTable.closureDate,
        set: {
          salesCount: summary.salesCount,
          itemsSold: summary.itemsSold,
          customerCount: summary.customerCount,
          theoreticalTotal: String(summary.theoreticalTotal),
          countedCash: String(countedCash),
          difference: String(difference),
          bestProductName: summary.bestProductName,
          bestProductQuantity: summary.bestProductQuantity,
          notes: notes || null,
          createdBy: authUserId(req),
          savedAt: new Date(),
        },
      })
      .returning();

    res.status(201).json({
      closure: serializeClosure(saved),
      summary,
    });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Clôture impossible." });
  }
});

router.post("/sales", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateSaleBody.safeParse(req.body);
  if (!parsed.success) return void res.status(400).json({ error: parsed.error.message });
  const { items, customerId, discount = 0, notes } = parsed.data;
  const requested = new Map<number, number>();
  for (const item of items) requested.set(item.variantId, (requested.get(item.variantId) ?? 0) + item.quantity);
  try {
    const created = await db.transaction(async (tx) => {
      const stock = new Map<number, { quantity: number; salePrice: number; purchasePrice: number }>();
      for (const [variantId, quantity] of requested) {
        const [row] = await tx.select({ quantity: productVariantsTable.quantity, salePrice: productsTable.salePrice, purchasePrice: productsTable.purchasePrice })
          .from(productVariantsTable).innerJoin(productsTable, eq(productVariantsTable.productId, productsTable.id))
          .where(eq(productVariantsTable.id, variantId)).for("update");
        if (!row) throw new Error(`Variante ${variantId} introuvable.`);
        if (row.quantity < quantity) throw new Error(`Stock insuffisant pour la variante ${variantId}.`);
        stock.set(variantId, { quantity: row.quantity, salePrice: Number(row.salePrice), purchasePrice: Number(row.purchasePrice) });
      }
      const subtotal = items.reduce((sum, item) => sum + Math.max(0, stock.get(item.variantId)!.salePrice - (item.discount ?? 0)) * item.quantity, 0);
      const [sale] = await tx.insert(salesTable).values({ customerId: customerId ?? null, discount: String(discount), total: String(Math.max(0, subtotal - discount)), notes: notes ?? null }).returning();
      for (const item of items) {
        const current = stock.get(item.variantId)!;
        const lineTotal = Math.max(0, current.salePrice - (item.discount ?? 0)) * item.quantity;
        await tx.insert(saleItemsTable).values({ saleId: sale.id, variantId: item.variantId, quantity: item.quantity, unitPrice: String(current.salePrice), unitCost: String(current.purchasePrice), discount: String(item.discount ?? 0), total: String(lineTotal) });
        const quantityAfter = current.quantity - item.quantity;
        await tx.update(productVariantsTable).set({ quantity: quantityAfter }).where(eq(productVariantsTable.id, item.variantId));
        await tx.insert(stockMovementsTable).values({ variantId: item.variantId, saleId: sale.id, createdBy: authUserId(req), type: "sale", quantityChange: -item.quantity, quantityBefore: current.quantity, quantityAfter, reason: "Vente" });
      }
      return sale;
    });
    const fullSale = await getFullSale(created.id);
    if (fullSale) {
      await logAuditEvent({
        entityType: "sale",
        entityId: fullSale.id,
        action: "create",
        afterData: fullSale,
        createdBy: authUserId(req),
      });
    }
    res.status(201).json({ ...CreateSaleResponse.parse(fullSale), ...fullSale });
  } catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : "Vente impossible." }); }
});

router.get("/sales/:id", requireAuth, async (req, res): Promise<void> => {
  const parsed = GetSaleParams.safeParse({ id: parseId(req.params.id) });
  if (!parsed.success) return void res.status(400).json({ error: "Invalid id" });
  const sale = await getFullSale(parsed.data.id);
  if (!sale) return void res.status(404).json({ error: "Vente introuvable" });
  res.json({ ...GetSaleResponse.parse(sale), ...sale });
});

router.delete("/sales/:id", requireAuth, async (req, res): Promise<void> => {
  const parsed = DeleteSaleParams.safeParse({ id: parseId(req.params.id) });
  if (!parsed.success) return void res.status(400).json({ error: "Invalid id" });
  try {
    await db.transaction(async (tx) => {
      const [sale] = await tx.select().from(salesTable).where(eq(salesTable.id, parsed.data.id)).for("update");
      if (!sale || sale.status === "cancelled") throw new Error("Cette vente ne peut pas Ãªtre annulÃ©e.");
      const items = await tx.select().from(saleItemsTable).where(eq(saleItemsTable.saleId, sale.id));
      for (const item of items) {
        const remaining = item.quantity - item.returnedQuantity;
        if (remaining <= 0) continue;
        const [variant] = await tx.select().from(productVariantsTable).where(eq(productVariantsTable.id, item.variantId)).for("update");
        if (!variant) continue;
        const quantityAfter = variant.quantity + remaining;
        await tx.update(productVariantsTable).set({ quantity: quantityAfter }).where(eq(productVariantsTable.id, variant.id));
        await tx.insert(stockMovementsTable).values({ variantId: variant.id, saleId: sale.id, createdBy: authUserId(req), type: "cancellation", quantityChange: remaining, quantityBefore: variant.quantity, quantityAfter, reason: "Annulation de vente" });
      }
      await tx.update(salesTable).set({ status: "cancelled" }).where(eq(salesTable.id, sale.id));
    });
    await logAuditEvent({
      entityType: "sale",
      entityId: parsed.data.id,
      action: "cancel",
      afterData: { status: "cancelled" },
      createdBy: authUserId(req),
    });
    res.json(DeleteSaleResponse.parse({ message: "Vente annulée et stock restauré" }));
  } catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : "Annulation impossible." }); }
});

router.post("/sales/:id/returns", requireAuth, async (req, res): Promise<any> => {
  const saleId = parseId(req.params.id);
  const requested = Array.isArray(req.body.items) ? req.body.items : [];
  if (!Number.isInteger(saleId) || requested.length === 0) return res.status(400).json({ error: "Au moins un article Ã  retourner est requis." });
  try {
    const result = await db.transaction(async (tx) => {
      const [sale] = await tx.select().from(salesTable).where(eq(salesTable.id, saleId)).for("update");
      if (!sale || sale.status === "cancelled") throw new Error("Cette vente ne peut pas Ãªtre retournÃ©e.");
      const saleItems = await tx.select().from(saleItemsTable).where(eq(saleItemsTable.saleId, saleId)).for("update");
      const byId = new Map(saleItems.map((item) => [item.id, item]));
      const validated: Array<{ item: typeof saleItems[number]; quantity: number; total: number }> = [];
      for (const entry of requested) {
        const item = byId.get(Number(entry.saleItemId)); const quantity = Number(entry.quantity);
        if (!item || !Number.isInteger(quantity) || quantity <= 0 || quantity > item.quantity - item.returnedQuantity) throw new Error("La quantitÃ© retournÃ©e est invalide.");
        validated.push({ item, quantity, total: Number(item.total) * quantity / item.quantity });
      }
      const total = validated.reduce((sum, entry) => sum + entry.total, 0);
      const [createdReturn] = await tx.insert(returnsTable).values({ saleId, total: String(total), reason: typeof req.body.reason === "string" ? req.body.reason.trim() || null : null, createdBy: authUserId(req) }).returning();
      for (const entry of validated) {
        await tx.insert(returnItemsTable).values({ returnId: createdReturn.id, saleItemId: entry.item.id, quantity: entry.quantity, total: String(entry.total) });
        await tx.update(saleItemsTable).set({ returnedQuantity: entry.item.returnedQuantity + entry.quantity }).where(eq(saleItemsTable.id, entry.item.id));
        const [variant] = await tx.select().from(productVariantsTable).where(eq(productVariantsTable.id, entry.item.variantId)).for("update");
        if (!variant) throw new Error("Variante introuvable pour le retour.");
        const quantityAfter = variant.quantity + entry.quantity;
        await tx.update(productVariantsTable).set({ quantity: quantityAfter }).where(eq(productVariantsTable.id, variant.id));
        await tx.insert(stockMovementsTable).values({ variantId: variant.id, saleId, createdBy: authUserId(req), type: "return", quantityChange: entry.quantity, quantityBefore: variant.quantity, quantityAfter, reason: typeof req.body.reason === "string" ? req.body.reason.trim() || "Retour client" : "Retour client" });
      }
      const allReturned = saleItems.every((item) => item.returnedQuantity + (validated.find((entry) => entry.item.id === item.id)?.quantity ?? 0) >= item.quantity);
      await tx.update(salesTable).set({ returnedTotal: String(Number(sale.returnedTotal) + total), status: allReturned ? "returned" : "partially_returned" }).where(eq(salesTable.id, saleId));
      return { id: createdReturn.id, total, status: allReturned ? "returned" : "partially_returned" };
    });
    await logAuditEvent({
      entityType: "sale",
      entityId: saleId,
      action: "return",
      afterData: result,
      createdBy: authUserId(req),
    });
    res.status(201).json(result);
  } catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : "Retour impossible." }); }
});

export default router;


