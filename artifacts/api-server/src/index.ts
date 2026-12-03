import { sql } from "drizzle-orm";
import app from "./app";
import { logger } from "./lib/logger";
import { db } from "@workspace/db";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function ensureSchema() {
  await db.execute(sql`
    ALTER TABLE IF EXISTS products
    ADD COLUMN IF NOT EXISTS categories text[] NOT NULL DEFAULT ARRAY[]::text[]
  `);
  await db.execute(sql`
    UPDATE products
    SET categories = ARRAY[category]
    WHERE (categories IS NULL OR cardinality(categories) = 0) AND category IS NOT NULL AND category <> ''
  `);
  await db.execute(sql`
    UPDATE products
    SET reference = NULL
    WHERE reference = ''
  `);
  await db.execute(sql`
    ALTER TABLE IF EXISTS product_images
    ADD COLUMN IF NOT EXISTS media_type text NOT NULL DEFAULT 'image'
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS daily_closures (
      id serial PRIMARY KEY,
      closure_date text NOT NULL UNIQUE,
      sales_count integer NOT NULL,
      items_sold integer NOT NULL,
      customer_count integer NOT NULL,
      theoretical_total numeric(12,2) NOT NULL,
      counted_cash numeric(12,2) NOT NULL DEFAULT 0,
      difference numeric(12,2) NOT NULL DEFAULT 0,
      best_product_name text,
      best_product_quantity integer NOT NULL DEFAULT 0,
      notes text,
      created_by integer REFERENCES users(id) ON DELETE SET NULL,
      saved_at timestamp with time zone NOT NULL DEFAULT now()
    )
  `);
}

async function main() {
  await ensureSchema();

  app.listen(port, (err) => {
    if (err) {
      logger.error({ err }, "Error listening on port");
      process.exit(1);
    }

    logger.info({ port }, "Server listening");
  });
}

void main();
