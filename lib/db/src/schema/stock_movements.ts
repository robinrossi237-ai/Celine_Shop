import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";
import { productVariantsTable } from "./product_variants";
import { salesTable } from "./sales";
import { usersTable } from "./users";

/** Immutable ledger for every change to a variant's stock balance. */
export const stockMovementsTable = pgTable("stock_movements", {
  id: serial("id").primaryKey(),
  variantId: integer("variant_id").notNull().references(() => productVariantsTable.id),
  saleId: integer("sale_id").references(() => salesTable.id, { onDelete: "set null" }),
  createdBy: integer("created_by").references(() => usersTable.id, { onDelete: "set null" }),
  type: text("type").notNull(), // receive | adjustment | sale | return | cancellation
  quantityChange: integer("quantity_change").notNull(),
  quantityBefore: integer("quantity_before").notNull(),
  quantityAfter: integer("quantity_after").notNull(),
  reason: text("reason"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
