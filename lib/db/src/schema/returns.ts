import { pgTable, serial, integer, numeric, text, timestamp } from "drizzle-orm/pg-core";
import { salesTable, saleItemsTable } from "./sales";
import { usersTable } from "./users";

export const returnsTable = pgTable("returns", {
  id: serial("id").primaryKey(),
  saleId: integer("sale_id").notNull().references(() => salesTable.id),
  total: numeric("total", { precision: 10, scale: 2 }).notNull(),
  reason: text("reason"),
  createdBy: integer("created_by").references(() => usersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const returnItemsTable = pgTable("return_items", {
  id: serial("id").primaryKey(),
  returnId: integer("return_id").notNull().references(() => returnsTable.id, { onDelete: "cascade" }),
  saleItemId: integer("sale_item_id").notNull().references(() => saleItemsTable.id),
  quantity: integer("quantity").notNull(),
  total: numeric("total", { precision: 10, scale: 2 }).notNull(),
});
