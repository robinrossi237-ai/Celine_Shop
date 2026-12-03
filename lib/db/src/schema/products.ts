import { pgTable, text, serial, timestamp, numeric, date, integer } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { suppliersTable } from "./suppliers";

export const productsTable = pgTable("products", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  reference: text("reference").unique(),
  category: text("category").notNull(),
  categories: text("categories").array().notNull().default(sql`ARRAY[]::text[]`),
  description: text("description"),
  material: text("material"),
  collection: text("collection"),
  season: text("season"),
  purchaseDate: date("purchase_date", { mode: "string" }),
  arrivalDate: date("arrival_date", { mode: "string" }),
  purchasePrice: numeric("purchase_price", { precision: 10, scale: 2 }).notNull(),
  salePrice: numeric("sale_price", { precision: 10, scale: 2 }).notNull(),
  previousSalePrice: numeric("previous_sale_price", { precision: 10, scale: 2 }),
  location: text("location"),
  notes: text("notes"),
  supplierId: integer("supplier_id").references(() => suppliersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertProductSchema = createInsertSchema(productsTable).omit({ id: true, createdAt: true });
export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Product = typeof productsTable.$inferSelect;
