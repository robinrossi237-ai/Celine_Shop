import { Router } from "express";
import { db, productsTable, productVariantsTable, productImagesTable } from "@workspace/db";
import { eq, sql, ilike, or, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";
import {
  GetProductsQueryParams,
  GetProductsResponse,
  CreateProductBody,
  CreateProductResponse,
  SearchProductsQueryParams,
  SearchProductsResponse,
  GetProductParams,
  GetProductResponse,
  UpdateProductParams,
  UpdateProductBody,
  UpdateProductResponse,
  DeleteProductParams,
  DeleteProductResponse,
  AddProductVariantParams,
  AddProductVariantBody,
  AddProductVariantResponse,
  AddProductImageParams,
  AddProductImageBody,
  AddProductImageResponse,
} from "@workspace/api-zod";
import { logAuditEvent } from "../lib/audit";

const router = Router();
const authUserId = (req: unknown) => (req as { authUser?: { id: number } }).authUser?.id ?? null;

function parseId(raw: string | string[]): number {
  const str = Array.isArray(raw) ? raw[0] : raw;
  return parseInt(str, 10);
}

function normalizeCategories(input: unknown, fallback?: string | null): string[] {
  const values = Array.isArray(input) ? input : typeof input === "string" ? input.split(",") : [];
  const cleaned = values.map((value) => String(value).trim()).filter(Boolean);
  if (cleaned.length > 0) return Array.from(new Set(cleaned));
  if (fallback && String(fallback).trim()) return [String(fallback).trim()];
  return [];
}

async function getFullProduct(id: number) {
  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, id)).limit(1);
  if (!product) return null;

  const variants = await db.select().from(productVariantsTable).where(eq(productVariantsTable.productId, id));
  const images = await db.select().from(productImagesTable).where(eq(productImagesTable.productId, id));
  const totalStock = variants.reduce((sum, v) => sum + v.quantity, 0);

  return {
    ...(() => {
      const { reference: _reference, ...rest } = product;
      return rest;
    })(),
    purchasePrice: Number(product.purchasePrice),
    salePrice: Number(product.salePrice),
    previousSalePrice: product.previousSalePrice === null ? null : Number(product.previousSalePrice),
    createdAt: product.createdAt.toISOString(),
    categories: product.categories ?? [],
    variants,
    images,
    totalStock,
  };
}

function auditProductSnapshot(product: Awaited<ReturnType<typeof getFullProduct>>) {
  if (!product) return null;
  return {
    id: product.id,
    name: product.name,
    category: product.category,
    categories: product.categories,
    salePrice: product.salePrice,
    previousSalePrice: product.previousSalePrice,
    totalStock: product.totalStock,
    variants: product.variants.map((variant) => ({
      id: variant.id,
      color: variant.color,
      size: variant.size,
      quantity: variant.quantity,
    })),
    images: product.images.map((image) => ({
      id: image.id,
      url: image.url,
      isPrimary: image.isPrimary,
    })),
  };
}

router.get("/products", requireAuth, async (req, res): Promise<void> => {
  const parsed = GetProductsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { search, category, collection, page = 1, limit = 24 } = parsed.data;
  const offset = (page - 1) * limit;

  const conditions = [];
  if (search) {
    conditions.push(
      or(
        ilike(productsTable.name, `%${search}%`),
        ilike(productsTable.category, `%${search}%`),
        ilike(sql`array_to_string(${productsTable.categories}, ' ')`, `%${search}%`),
        ilike(productsTable.collection, `%${search}%`),
      ),
    );
  }
  if (category) conditions.push(sql`${productsTable.categories} && ARRAY[${category}]::text[]`);
  if (collection) conditions.push(ilike(productsTable.collection, `%${collection}%`));

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countResult] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(productsTable)
    .where(whereClause);

  const rows = await db
    .select()
    .from(productsTable)
    .where(whereClause)
    .orderBy(sql`${productsTable.createdAt} desc`)
    .limit(limit)
    .offset(offset);

  const productIds = rows.map((r) => r.id);

  const variants =
    productIds.length > 0
      ? await db
          .select()
          .from(productVariantsTable)
          .where(sql`${productVariantsTable.productId} = ANY(${sql.raw(`ARRAY[${productIds.join(",")}]`)}::int[])`)
      : [];

  const images =
    productIds.length > 0
      ? await db
          .select()
          .from(productImagesTable)
          .where(sql`${productImagesTable.productId} = ANY(${sql.raw(`ARRAY[${productIds.join(",")}]`)}::int[])`)
      : [];

  const variantsByProduct = new Map<number, typeof variants>();
  const imagesByProduct = new Map<number, typeof images>();
  for (const v of variants) {
    if (!variantsByProduct.has(v.productId)) variantsByProduct.set(v.productId, []);
    variantsByProduct.get(v.productId)!.push(v);
  }
  for (const img of images) {
    if (!imagesByProduct.has(img.productId)) imagesByProduct.set(img.productId, []);
    imagesByProduct.get(img.productId)!.push(img);
  }

  const products = rows.map((p) => {
    const { reference: _reference, ...product } = p;
    const pvs = variantsByProduct.get(p.id) ?? [];
    return {
      ...product,
      purchasePrice: Number(p.purchasePrice),
      salePrice: Number(p.salePrice),
      previousSalePrice: p.previousSalePrice === null ? null : Number(p.previousSalePrice),
      createdAt: p.createdAt.toISOString(),
      categories: p.categories ?? [],
      variants: pvs,
      images: imagesByProduct.get(p.id) ?? [],
      totalStock: pvs.reduce((s, v) => s + v.quantity, 0),
    };
  });

  res.json(
    GetProductsResponse.parse({
      products,
      total: countResult?.count ?? 0,
      page,
      limit,
    }),
  );
});

router.get("/products/search", requireAuth, async (req, res): Promise<void> => {
  const parsed = SearchProductsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { q, limit = 10 } = parsed.data;

  const rows = await db
    .select()
    .from(productsTable)
    .where(
      or(
        ilike(productsTable.name, `%${q}%`),
        ilike(productsTable.category, `%${q}%`),
      ),
    )
    .limit(limit);

  const productIds = rows.map((r) => r.id);
  const variants =
    productIds.length > 0
      ? await db
          .select()
          .from(productVariantsTable)
          .where(sql`${productVariantsTable.productId} = ANY(${sql.raw(`ARRAY[${productIds.join(",")}]`)}::int[])`)
      : [];
  const images =
    productIds.length > 0
      ? await db
          .select()
          .from(productImagesTable)
          .where(
            sql`${productImagesTable.productId} = ANY(${sql.raw(`ARRAY[${productIds.join(",")}]`)}::int[]) AND ${productImagesTable.isPrimary} = true`,
          )
      : [];

  const variantsByProduct = new Map<number, typeof variants>();
  const imageByProduct = new Map<number, string>();
  for (const v of variants) {
    if (!variantsByProduct.has(v.productId)) variantsByProduct.set(v.productId, []);
    variantsByProduct.get(v.productId)!.push(v);
  }
  for (const img of images) {
    imageByProduct.set(img.productId, img.url);
  }

  const result = rows.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    categories: p.categories ?? [],
    salePrice: Number(p.salePrice),
    previousSalePrice: p.previousSalePrice === null ? null : Number(p.previousSalePrice),
    imageUrl: imageByProduct.get(p.id) ?? null,
    variants: variantsByProduct.get(p.id) ?? [],
  }));

  res.json(SearchProductsResponse.parse(result));
});

router.get("/products/:id", requireAuth, async (req, res): Promise<void> => {
  const parsed = GetProductParams.safeParse({ id: parseId(req.params.id) });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const product = await getFullProduct(parsed.data.id);
  if (!product) {
    res.status(404).json({ error: "Produit introuvable" });
    return;
  }

  res.json(GetProductResponse.parse(product));
});

router.post("/products", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateProductBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const data = parsed.data;
  const categories = normalizeCategories((data as { categories?: unknown }).categories, data.category);
  const salePrice = Number(data.salePrice);
  const purchasePrice = data.purchasePrice !== undefined ? Number(data.purchasePrice) : salePrice;

  const [product] = await db
    .insert(productsTable)
    .values({
      name: data.name,
      category: categories[0] ?? data.category ?? "Général",
      categories,
      description: data.description ?? null,
      material: data.material ?? null,
      collection: data.collection ?? null,
      season: data.season ?? null,
      purchaseDate: data.purchaseDate ? new Date(data.purchaseDate).toISOString().slice(0, 10) : null,
      arrivalDate: data.arrivalDate ? new Date(data.arrivalDate).toISOString().slice(0, 10) : null,
      purchasePrice: String(purchasePrice),
      salePrice: String(salePrice),
      previousSalePrice: null,
      location: data.location ?? null,
      notes: data.notes ?? null,
      supplierId: data.supplierId ?? null,
    })
    .returning();

  const fullProduct = await getFullProduct(product.id);
  if (fullProduct) {
    await logAuditEvent({
      entityType: "product",
      entityId: fullProduct.id,
      action: "create",
      afterData: auditProductSnapshot(fullProduct),
      createdBy: authUserId(req),
    });
  }
  res.status(201).json(CreateProductResponse.parse(fullProduct));
});

router.put("/products/:id", requireAuth, async (req, res): Promise<void> => {
  const idParsed = UpdateProductParams.safeParse({ id: parseId(req.params.id) });
  const bodyParsed = UpdateProductBody.safeParse(req.body);
  if (!idParsed.success || !bodyParsed.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }

  const id = idParsed.data.id;
  const data = bodyParsed.data;
  const [current] = await db.select().from(productsTable).where(eq(productsTable.id, id)).limit(1);
  if (!current) {
    res.status(404).json({ error: "Produit introuvable" });
    return;
  }

  const updateData: Record<string, unknown> = {};
  if (data.name !== undefined) updateData.name = data.name;
  if ((data as { categories?: unknown }).categories !== undefined) {
    const nextCategories = normalizeCategories((data as { categories?: unknown }).categories, data.category ?? current.category);
    updateData.categories = nextCategories;
    updateData.category = nextCategories[0] ?? data.category ?? current.category;
  } else if (data.category !== undefined) {
    updateData.category = data.category;
  }
  if (data.description !== undefined) updateData.description = data.description;
  if (data.material !== undefined) updateData.material = data.material;
  if (data.collection !== undefined) updateData.collection = data.collection;
  if (data.season !== undefined) updateData.season = data.season;
  if (data.purchaseDate !== undefined) updateData.purchaseDate = data.purchaseDate ? new Date(data.purchaseDate).toISOString().slice(0, 10) : null;
  if (data.arrivalDate !== undefined) updateData.arrivalDate = data.arrivalDate ? new Date(data.arrivalDate).toISOString().slice(0, 10) : null;
  if (data.purchasePrice !== undefined) updateData.purchasePrice = String(data.purchasePrice);
  if (data.salePrice !== undefined) {
    const nextSalePrice = Number(data.salePrice);
    if (Number(current.salePrice) !== nextSalePrice) {
      updateData.previousSalePrice = String(Number(current.salePrice));
    }
    updateData.salePrice = String(nextSalePrice);
  }
  if (data.location !== undefined) updateData.location = data.location;
  if (data.notes !== undefined) updateData.notes = data.notes;
  if (data.supplierId !== undefined) updateData.supplierId = data.supplierId;

  await db.update(productsTable).set(updateData).where(eq(productsTable.id, id));

  const fullProduct = await getFullProduct(id);
  if (!fullProduct) {
    res.status(404).json({ error: "Produit introuvable" });
    return;
  }

  await logAuditEvent({
    entityType: "product",
    entityId: id,
    action: "update",
    beforeData: {
      ...current,
      purchasePrice: Number(current.purchasePrice),
      salePrice: Number(current.salePrice),
      previousSalePrice: current.previousSalePrice === null ? null : Number(current.previousSalePrice),
    },
    afterData: auditProductSnapshot(fullProduct),
    createdBy: authUserId(req),
  });

  res.json(UpdateProductResponse.parse(fullProduct));
});

router.delete("/products/:id", requireAuth, async (req, res): Promise<void> => {
  const parsed = DeleteProductParams.safeParse({ id: parseId(req.params.id) });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [current] = await db.select().from(productsTable).where(eq(productsTable.id, parsed.data.id)).limit(1);
  await db.delete(productsTable).where(eq(productsTable.id, parsed.data.id));
  if (current) {
    await logAuditEvent({
      entityType: "product",
      entityId: parsed.data.id,
      action: "delete",
      beforeData: {
        ...current,
        purchasePrice: Number(current.purchasePrice),
        salePrice: Number(current.salePrice),
        previousSalePrice: current.previousSalePrice === null ? null : Number(current.previousSalePrice),
      },
      createdBy: authUserId(req),
    });
  }
  res.json(DeleteProductResponse.parse({ message: "Produit supprimé" }));
});

router.post("/products/:id/variants", requireAuth, async (req, res): Promise<void> => {
  const idParsed = AddProductVariantParams.safeParse({ id: parseId(req.params.id) });
  const bodyParsed = AddProductVariantBody.safeParse(req.body);
  if (!idParsed.success || !bodyParsed.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }

  const [variant] = await db
    .insert(productVariantsTable)
    .values({
      productId: idParsed.data.id,
      color: bodyParsed.data.color,
      size: bodyParsed.data.size ?? "unique",
      quantity: bodyParsed.data.quantity,
    })
    .returning();

  await logAuditEvent({
    entityType: "product_variant",
    entityId: variant.id,
    action: "create",
    afterData: variant,
  });

  res.status(201).json(AddProductVariantResponse.parse(variant));
});

router.post("/products/:id/images", requireAuth, async (req, res): Promise<void> => {
  const idParsed = AddProductImageParams.safeParse({ id: parseId(req.params.id) });
  const bodyParsed = AddProductImageBody.safeParse(req.body);
  if (!idParsed.success || !bodyParsed.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }

  const isPrimary = bodyParsed.data.isPrimary ?? false;

  if (isPrimary) {
    await db
      .update(productImagesTable)
      .set({ isPrimary: false })
      .where(eq(productImagesTable.productId, idParsed.data.id));
  }

  const [image] = await db
    .insert(productImagesTable)
    .values({
      productId: idParsed.data.id,
      url: bodyParsed.data.url,
      isPrimary,
    })
    .returning();

  await logAuditEvent({
    entityType: "product_image",
    entityId: image.id,
    action: "create",
    afterData: image,
  });

  res.status(201).json(AddProductImageResponse.parse(image));
});

router.put("/product-images/:id", requireAuth, async (req, res): Promise<any> => {
  const imageId = parseId(req.params.id);
  const [image] = await db.select().from(productImagesTable).where(eq(productImagesTable.id, imageId)).limit(1);
  if (!image) return res.status(404).json({ error: "Image introuvable" });
  if (req.body.isPrimary === true) {
    await db.update(productImagesTable).set({ isPrimary: false }).where(eq(productImagesTable.productId, image.productId));
  }
  const [updated] = await db.update(productImagesTable).set({ isPrimary: Boolean(req.body.isPrimary) }).where(eq(productImagesTable.id, imageId)).returning();
  await logAuditEvent({
    entityType: "product_image",
    entityId: imageId,
    action: "update",
    beforeData: image,
    afterData: updated,
  });
  res.json(updated);
});

router.delete("/product-images/:id", requireAuth, async (req, res): Promise<any> => {
  const imageId = parseId(req.params.id);
  const [image] = await db.select().from(productImagesTable).where(eq(productImagesTable.id, imageId)).limit(1);
  if (!image) return res.status(404).json({ error: "Image introuvable" });
  await db.delete(productImagesTable).where(eq(productImagesTable.id, imageId));
  // Retain one visible primary image after a deletion when images remain.
  if (image.isPrimary) {
    const [replacement] = await db.select().from(productImagesTable).where(eq(productImagesTable.productId, image.productId)).limit(1);
    if (replacement) await db.update(productImagesTable).set({ isPrimary: true }).where(eq(productImagesTable.id, replacement.id));
  }
  await logAuditEvent({
    entityType: "product_image",
    entityId: imageId,
    action: "delete",
    beforeData: image,
  });
  res.json({ message: "Image supprimée" });
});

export default router;
