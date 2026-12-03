import { integer, numeric, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const dailyClosuresTable = pgTable("daily_closures", {
  id: serial("id").primaryKey(),
  closureDate: text("closure_date").notNull().unique(),
  salesCount: integer("sales_count").notNull(),
  itemsSold: integer("items_sold").notNull(),
  customerCount: integer("customer_count").notNull(),
  theoreticalTotal: numeric("theoretical_total", { precision: 12, scale: 2 }).notNull(),
  countedCash: numeric("counted_cash", { precision: 12, scale: 2 }).notNull().default("0"),
  difference: numeric("difference", { precision: 12, scale: 2 }).notNull().default("0"),
  bestProductName: text("best_product_name"),
  bestProductQuantity: integer("best_product_quantity").notNull().default(0),
  notes: text("notes"),
  createdBy: integer("created_by").references(() => usersTable.id, { onDelete: "set null" }),
  savedAt: timestamp("saved_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertDailyClosureSchema = createInsertSchema(dailyClosuresTable).omit({ id: true });
export type InsertDailyClosure = z.infer<typeof insertDailyClosureSchema>;
export type DailyClosure = typeof dailyClosuresTable.$inferSelect;
