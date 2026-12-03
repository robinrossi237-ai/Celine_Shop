import { Router } from "express";
import { db, salesTable, saleItemsTable, productVariantsTable, productsTable, productImagesTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";
import {
  GetSalesReportQueryParams,
  GetSalesReportResponse,
  GetProductsReportQueryParams,
  GetProductsReportResponse,
  GetStockReportResponse,
} from "@workspace/api-zod";

const router = Router();

function getPeriodDates(period: string, startDate?: string | Date, endDate?: string | Date) {
  const now = new Date();
  let start: Date;
  let end: Date = now;

  if (startDate && endDate) {
    const startValue = startDate instanceof Date ? startDate.toISOString().slice(0, 10) : startDate;
    const endValue = endDate instanceof Date ? endDate.toISOString().slice(0, 10) : endDate;
    return { start: new Date(startValue), end: new Date(endValue + "T23:59:59Z") };
  }

  switch (period) {
    case "day":
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      break;
    case "week":
      start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case "year":
      start = new Date(now.getFullYear(), 0, 1);
      break;
    default: // month
      start = new Date(now.getFullYear(), now.getMonth(), 1);
  }

  return { start, end };
}

router.get("/reports/sales", requireAuth, async (req, res): Promise<void> => {
  const parsed = GetSalesReportQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { period = "month", startDate, endDate } = parsed.data;
  const { start, end } = getPeriodDates(period, startDate, endDate);

  const [summary] = await db
    .select({
      totalSales: sql<number>`count(*)::int`,
      totalRevenue: sql<number>`coalesce(sum(${salesTable.total}::numeric), 0)::float`,
      avgOrderValue: sql<number>`coalesce(avg(${salesTable.total}::numeric), 0)::float`,
    })
    .from(salesTable)
    .where(sql`${salesTable.soldAt} >= ${start.toISOString()}::timestamptz AND ${salesTable.soldAt} <= ${end.toISOString()}::timestamptz`);

  const [profitResult] = await db
    .select({
      profit: sql<number>`coalesce(sum((${saleItemsTable.unitPrice}::numeric - ${saleItemsTable.unitCost}::numeric) * ${saleItemsTable.quantity}), 0)::float`,
    })
    .from(saleItemsTable)
    .innerJoin(salesTable, eq(saleItemsTable.saleId, salesTable.id))
    .innerJoin(productVariantsTable, eq(saleItemsTable.variantId, productVariantsTable.id))
    .innerJoin(productsTable, eq(productVariantsTable.productId, productsTable.id))
    .where(sql`${salesTable.soldAt} >= ${start.toISOString()}::timestamptz AND ${salesTable.soldAt} <= ${end.toISOString()}::timestamptz`);

  const chartData = await db
    .select({
      date: sql<string>`date(${salesTable.soldAt} AT TIME ZONE 'UTC')::text`,
      revenue: sql<number>`sum(${salesTable.total}::numeric)::float`,
      count: sql<number>`count(*)::int`,
    })
    .from(salesTable)
    .where(sql`${salesTable.soldAt} >= ${start.toISOString()}::timestamptz AND ${salesTable.soldAt} <= ${end.toISOString()}::timestamptz`)
    .groupBy(sql`date(${salesTable.soldAt} AT TIME ZONE 'UTC')`)
    .orderBy(sql`date(${salesTable.soldAt} AT TIME ZONE 'UTC')`);

  res.json(
    GetSalesReportResponse.parse({
      period,
      startDate: start.toISOString().split("T")[0],
      endDate: end.toISOString().split("T")[0],
      totalSales: summary?.totalSales ?? 0,
      totalRevenue: Number(summary?.totalRevenue ?? 0),
      totalProfit: Number(profitResult?.profit ?? 0),
      avgOrderValue: Number(summary?.avgOrderValue ?? 0),
      data: chartData.map((d) => ({
        date: d.date,
        revenue: Number(d.revenue ?? 0),
        count: d.count ?? 0,
      })),
    }),
  );
});

router.get("/reports/products", requireAuth, async (req, res): Promise<void> => {
  const parsed = GetProductsReportQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { period = "month" } = parsed.data;
  const { start, end } = getPeriodDates(period);

  const performance = await db
    .select({
      productId: productsTable.id,
      productName: productsTable.name,
      category: productsTable.category,
      unitCost: sql<number>`avg(${saleItemsTable.unitCost}::numeric)::float`,
      imageUrl: productImagesTable.url,
      totalSold: sql<number>`sum(${saleItemsTable.quantity})::int`,
      revenue: sql<number>`sum(${saleItemsTable.total}::numeric)::float`,
    })
    .from(saleItemsTable)
    .innerJoin(salesTable, eq(saleItemsTable.saleId, salesTable.id))
    .innerJoin(productVariantsTable, eq(saleItemsTable.variantId, productVariantsTable.id))
    .innerJoin(productsTable, eq(productVariantsTable.productId, productsTable.id))
    .leftJoin(
      productImagesTable,
      sql`${productImagesTable.productId} = ${productsTable.id} AND ${productImagesTable.isPrimary} = true`,
    )
    .where(sql`${salesTable.soldAt} >= ${start.toISOString()}::timestamptz AND ${salesTable.soldAt} <= ${end.toISOString()}::timestamptz`)
    .groupBy(productsTable.id, productsTable.name, productsTable.category, productImagesTable.url)
    .orderBy(sql`sum(${saleItemsTable.quantity}) desc`);

  const mapped = performance.map((p) => ({
    productId: p.productId,
    productName: p.productName,
    category: p.category,
    totalSold: p.totalSold ?? 0,
    revenue: Number(p.revenue ?? 0),
    profit: Number(p.revenue ?? 0) - Number(p.unitCost) * (p.totalSold ?? 0),
    imageUrl: p.imageUrl ?? null,
  }));

  res.json(
    GetProductsReportResponse.parse({
      period,
      topSellers: mapped.slice(0, 10),
      worstSellers: [...mapped].reverse().slice(0, 10),
    }),
  );
});

router.get("/reports/stock", requireAuth, async (req, res): Promise<void> => {
  const [totals] = await db
    .select({
      totalProducts: sql<number>`count(distinct ${productsTable.id})::int`,
      totalStock: sql<number>`coalesce(sum(${productVariantsTable.quantity}), 0)::int`,
      totalValue: sql<number>`coalesce(sum(${productsTable.purchasePrice}::numeric * ${productVariantsTable.quantity}), 0)::float`,
      lowStockCount: sql<number>`count(case when ${productVariantsTable.quantity} > 0 and ${productVariantsTable.quantity} <= 3 then 1 end)::int`,
      outOfStockCount: sql<number>`count(case when ${productVariantsTable.quantity} = 0 then 1 end)::int`,
    })
    .from(productVariantsTable)
    .innerJoin(productsTable, eq(productVariantsTable.productId, productsTable.id));

  const byCategory = await db
    .select({
      category: productsTable.category,
      productCount: sql<number>`count(distinct ${productsTable.id})::int`,
      totalStock: sql<number>`coalesce(sum(${productVariantsTable.quantity}), 0)::int`,
      stockValue: sql<number>`coalesce(sum(${productsTable.purchasePrice}::numeric * ${productVariantsTable.quantity}), 0)::float`,
    })
    .from(productVariantsTable)
    .innerJoin(productsTable, eq(productVariantsTable.productId, productsTable.id))
    .groupBy(productsTable.category)
    .orderBy(sql`coalesce(sum(${productVariantsTable.quantity}), 0) desc`);

  res.json(
    GetStockReportResponse.parse({
      totalProducts: totals?.totalProducts ?? 0,
      totalStock: totals?.totalStock ?? 0,
      totalValue: Number(totals?.totalValue ?? 0),
      lowStockCount: totals?.lowStockCount ?? 0,
      outOfStockCount: totals?.outOfStockCount ?? 0,
      byCategory: byCategory.map((c) => ({
        category: c.category,
        productCount: c.productCount ?? 0,
        totalStock: c.totalStock ?? 0,
        stockValue: Number(c.stockValue ?? 0),
      })),
    }),
  );
});

export default router;
