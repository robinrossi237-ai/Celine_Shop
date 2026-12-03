import { Router } from "express";
import { db, salesTable, saleItemsTable, productVariantsTable, productsTable, customersTable, productImagesTable } from "@workspace/db";
import { sql, desc, eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";
import {
  GetDashboardStatsResponse,
  GetRecentSalesResponse,
  GetLowStockProductsResponse,
  GetTopProductsResponse,
  GetSalesChartResponse,
} from "@workspace/api-zod";

const router = Router();

router.get("/dashboard/stats", requireAuth, async (req, res): Promise<void> => {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const startOfWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  const [todayStats] = await db
    .select({
      count: sql<number>`count(*)::int`,
      revenue: sql<number>`coalesce(sum(${salesTable.total}::numeric), 0)::float`,
    })
    .from(salesTable)
    .where(sql`${salesTable.soldAt} >= ${startOfToday}::timestamptz`);

  const [weekStats] = await db
    .select({
      count: sql<number>`count(*)::int`,
      revenue: sql<number>`coalesce(sum(${salesTable.total}::numeric), 0)::float`,
    })
    .from(salesTable)
    .where(sql`${salesTable.soldAt} >= ${startOfWeek}::timestamptz`);

  const [monthStats] = await db
    .select({
      count: sql<number>`count(*)::int`,
      revenue: sql<number>`coalesce(sum(${salesTable.total}::numeric), 0)::float`,
    })
    .from(salesTable)
    .where(sql`${salesTable.soldAt} >= ${startOfMonth}::timestamptz`);

  const [profitData] = await db
    .select({
      profit: sql<number>`coalesce(sum((${saleItemsTable.unitPrice}::numeric - ${saleItemsTable.unitCost}::numeric) * ${saleItemsTable.quantity}), 0)::float`,
    })
    .from(saleItemsTable)
    .innerJoin(salesTable, sql`${saleItemsTable.saleId} = ${salesTable.id}`)
    .innerJoin(productVariantsTable, sql`${saleItemsTable.variantId} = ${productVariantsTable.id}`)
    .innerJoin(productsTable, sql`${productVariantsTable.productId} = ${productsTable.id}`)
    .where(sql`${salesTable.soldAt} >= ${startOfMonth}::timestamptz`);

  const [productCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(productsTable);

  const [stockValue] = await db
    .select({
      value: sql<number>`coalesce(sum(${productsTable.purchasePrice}::numeric * ${productVariantsTable.quantity}), 0)::float`,
    })
    .from(productVariantsTable)
    .innerJoin(productsTable, sql`${productVariantsTable.productId} = ${productsTable.id}`);

  const [lowStock] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(productVariantsTable)
    .where(sql`${productVariantsTable.quantity} > 0 AND ${productVariantsTable.quantity} <= 3`);

  const [customerCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(customersTable);

  res.json(
    GetDashboardStatsResponse.parse({
      salesToday: todayStats?.count ?? 0,
      salesWeek: weekStats?.count ?? 0,
      salesMonth: monthStats?.count ?? 0,
      revenueToday: Number(todayStats?.revenue ?? 0),
      revenueWeek: Number(weekStats?.revenue ?? 0),
      revenueMonth: Number(monthStats?.revenue ?? 0),
      profitMonth: Number(profitData?.profit ?? 0),
      totalProducts: productCount?.count ?? 0,
      stockValue: Number(stockValue?.value ?? 0),
      lowStockCount: lowStock?.count ?? 0,
      totalCustomers: customerCount?.count ?? 0,
    }),
  );
});

router.get("/dashboard/recent-sales", requireAuth, async (req, res): Promise<void> => {
  const recentSales = await db
    .select({
      id: salesTable.id,
      total: salesTable.total,
      soldAt: salesTable.soldAt,
      customerId: salesTable.customerId,
      customerName: customersTable.name,
      quantity: sql<number>`sum(${saleItemsTable.quantity})::int`,
      productName: sql<string>`string_agg(${productsTable.name}, ', ')`,
      variantLabel: sql<string>`string_agg(${productVariantsTable.color} || ' ' || ${productVariantsTable.size}, ', ')`,
    })
    .from(salesTable)
    .leftJoin(customersTable, eq(salesTable.customerId, customersTable.id))
    .leftJoin(saleItemsTable, eq(saleItemsTable.saleId, salesTable.id))
    .leftJoin(productVariantsTable, eq(saleItemsTable.variantId, productVariantsTable.id))
    .leftJoin(productsTable, eq(productVariantsTable.productId, productsTable.id))
    .groupBy(salesTable.id, customersTable.name)
    .orderBy(desc(salesTable.soldAt))
    .limit(10);

  const result = recentSales.map((s) => ({
    id: s.id,
    productName: s.productName ?? "Article",
    variantLabel: s.variantLabel ?? "",
    quantity: s.quantity ?? 0,
    total: Number(s.total),
    soldAt: s.soldAt.toISOString(),
    customerName: s.customerName ?? null,
  }));

  res.json(GetRecentSalesResponse.parse(result));
});

router.get("/dashboard/low-stock", requireAuth, async (req, res): Promise<void> => {
  const lowStockItems = await db
    .select({
      productId: productsTable.id,
      productName: productsTable.name,
      color: productVariantsTable.color,
      size: productVariantsTable.size,
      quantity: productVariantsTable.quantity,
      imageUrl: productImagesTable.url,
    })
    .from(productVariantsTable)
    .innerJoin(productsTable, eq(productVariantsTable.productId, productsTable.id))
    .leftJoin(
      productImagesTable,
      sql`${productImagesTable.productId} = ${productsTable.id} AND ${productImagesTable.isPrimary} = true`,
    )
    .where(sql`${productVariantsTable.quantity} <= 3`)
    .orderBy(productVariantsTable.quantity)
    .limit(20);

  const result = lowStockItems.map((item) => ({
    productId: item.productId,
    productName: item.productName,
    variantLabel: `${item.color} - ${item.size}`,
    quantity: item.quantity,
    imageUrl: item.imageUrl ?? null,
  }));

  res.json(GetLowStockProductsResponse.parse(result));
});

router.get("/dashboard/top-products", requireAuth, async (req, res): Promise<void> => {
  const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();

  const topProducts = await db
    .select({
      productId: productsTable.id,
      productName: productsTable.name,
      totalSold: sql<number>`sum(${saleItemsTable.quantity})::int`,
      revenue: sql<number>`sum(${saleItemsTable.total}::numeric)::float`,
      imageUrl: productImagesTable.url,
    })
    .from(saleItemsTable)
    .innerJoin(salesTable, eq(saleItemsTable.saleId, salesTable.id))
    .innerJoin(productVariantsTable, eq(saleItemsTable.variantId, productVariantsTable.id))
    .innerJoin(productsTable, eq(productVariantsTable.productId, productsTable.id))
    .leftJoin(
      productImagesTable,
      sql`${productImagesTable.productId} = ${productsTable.id} AND ${productImagesTable.isPrimary} = true`,
    )
    .where(sql`${salesTable.soldAt} >= ${startOfMonth}::timestamptz`)
    .groupBy(productsTable.id, productsTable.name, productImagesTable.url)
    .orderBy(sql`sum(${saleItemsTable.quantity}) desc`)
    .limit(5);

  const result = topProducts.map((p) => ({
    productId: p.productId,
    productName: p.productName,
    totalSold: p.totalSold ?? 0,
    revenue: Number(p.revenue ?? 0),
    imageUrl: p.imageUrl ?? null,
  }));

  res.json(GetTopProductsResponse.parse(result));
});

router.get("/dashboard/sales-chart", requireAuth, async (req, res): Promise<void> => {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const chartData = await db
    .select({
      date: sql<string>`date(${salesTable.soldAt} AT TIME ZONE 'UTC')::text`,
      revenue: sql<number>`sum(${salesTable.total}::numeric)::float`,
      count: sql<number>`count(*)::int`,
    })
    .from(salesTable)
    .where(sql`${salesTable.soldAt} >= ${thirtyDaysAgo}::timestamptz`)
    .groupBy(sql`date(${salesTable.soldAt} AT TIME ZONE 'UTC')`)
    .orderBy(sql`date(${salesTable.soldAt} AT TIME ZONE 'UTC')`);

  const result = chartData.map((d) => ({
    date: d.date,
    revenue: Number(d.revenue ?? 0),
    count: d.count ?? 0,
  }));

  res.json(GetSalesChartResponse.parse(result));
});

export default router;
