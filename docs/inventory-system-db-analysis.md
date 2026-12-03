# Celine Shop Inventory Management System — Database Schema Analysis

## 1. Executive Summary

This project is a fashion retail inventory and sales management system built around a PostgreSQL database using Drizzle ORM. The schema is structured around the core business flow of the store:

1. Create and manage products.
2. Track variants such as color and size.
3. Record stock movements and inventory adjustments.
4. Record sales, returns, and cash closures.
5. Support basic auditability and user management.

The current design is strong in several ways:

- It supports variant-based inventory, which is essential for apparel.
- It keeps a detailed stock movement ledger, which is valuable for traceability.
- It includes audit events, sales returns, and daily closure tracking.
- It already uses transactions in the API layer for critical operations such as sales and stock changes.

However, some parts of the schema are still fairly minimal and could be improved to better support growth, operational control, and reporting.

---

## 2. Overall Architecture of the System

The database is centered around three main business domains:

- Product catalog and inventory
- Customer and sales operations
- Administrative and audit tracking

The schema is organized as follows:

- Product master data: products, categories, suppliers, product variants, product images
- Sales and stock operations: sales, sale_items, stock_movements, returns, return_items
- Operational control and user traceability: users, daily_closures, audit_events

This is a practical structure for a small to medium retail business and already covers the minimum required inventory workflow.

---

## 3. Main Tables and Their Attributes

### 3.1 users

Table purpose: stores system users and their roles.

Columns:

- id: primary key
- email: unique user login identifier
- password_hash: hashed password for authentication
- name: display name
- role: role-based access such as employee or admin
- created_at: timestamp for record creation

Why it exists:

- Enables authentication and authorization.
- Supports employee accountability by linking actions to a user.
- Provides a base for audit trails and operational traceability.

Necessity:

- Essential for any multi-user system.
- Important because inventory operations, returns, and closures should be attributed to a responsible user.

Observation:

- The current schema is simple and sufficient for a small business app.
- A future version should likely support more granular permissions such as manager, cashier, stock manager, and accountant.

---

### 3.2 suppliers

Table purpose: stores supplier information for products.

Columns:

- id: primary key
- name: supplier name
- country: supplier country
- city: supplier city
- purchase_date: date of purchase or supplier order
- order_number: supplier order reference
- cost: monetary value related to the supplier relationship
- notes: free-text notes
- created_at: timestamp

Why it exists:

- Helps connect products to their source of supply.
- Useful for purchase tracking and cost monitoring.
- Supports supplier-based reporting.

Necessity:

- Important for inventory cost management and supplier management.
- Useful for understanding where stock originates.

Observation:

- This table is useful, but it is still fairly lightweight.
- In a more mature system, it should eventually support purchase orders, payment statuses, delivery dates, and supplier performance metrics.

---

### 3.3 categories

Table purpose: stores broad product categories.

Columns:

- id: primary key
- name: unique category name
- created_at: timestamp

Why it exists:

- Keeps product classification consistent and reusable.
- Makes searching, grouping, and reporting easier.

Necessity:

- Very useful for listing products by type or department.
- Helps the UI and reports organize products logically.

Observation:

- The current implementation is simple, but the product table also contains a category field directly.
- This creates some redundancy and may lead to inconsistency over time.

---

### 3.4 products

Table purpose: the main product catalog table.

Columns:

- id: primary key
- name: product name
- reference: unique product reference
- category: primary category label
- categories: array of categories for multi-classification
- description: product description
- material: product material
- collection: collection or range name
- season: season label
- purchase_date: purchase date
- arrival_date: arrival date
- purchase_price: cost price
- sale_price: selling price
- previous_sale_price: previous sale price for price history tracking
- location: location label in the warehouse/store
- notes: additional text notes
- supplier_id: foreign key to suppliers
- created_at: creation timestamp

Why it exists:

- This is the master record for every product.
- It captures the business attributes needed for cataloging and selling items.
- It stores price and supplier context, which are important for inventory management.

Necessity:

- Essential for the system.
- Without this table, the application would not have a central product record.

Observation:

- The most important strength is that the schema captures both commercial and inventory data in one place.
- The biggest weakness is that the product model mixes catalog information and operational inventory context in a very broad table.
- The category design is a bit redundant because there is both a single category field and an array of categories.

---

### 3.5 product_variants

Table purpose: stores product variants such as color/size combinations.

Columns:

- id: primary key
- product_id: foreign key to products
- color: variant color
- size: variant size
- quantity: current stock quantity

Why it exists:

- Apparel inventory is typically variant-based.
- A single product can have multiple inventory combinations such as red/XL, blue/M, etc.
- This table is the core of stock tracking.

Necessity:

- Absolutely necessary for a fashion inventory system.
- Without variant-level stock, the application would not be able to manage real inventory accurately.

Observation:

- This is one of the most important tables in the system.
- It should ideally enforce a uniqueness rule such as one combination per product, color, and size.
- It would also benefit from fields like reorder point, reserved quantity, and location.

---

### 3.6 product_images

Table purpose: stores product images.

Columns:

- id: primary key
- product_id: foreign key to products
- url: image storage path or URL
- is_primary: indicates whether the image is the main image
- media_type: image type, defaulting to image

Why it exists:

- Supports product display and catalog presentation.
- Enables a primary image for the UI.

Necessity:

- Useful for front-end product showcasing.
- Not strictly necessary for stock management but important for usability.

Observation:

- The schema is lightweight and fit for purpose.
- It would be stronger if it also stored upload metadata such as filename, size, and uploaded_at.

---

### 3.7 customers

Table purpose: stores customer information for sales records.

Columns:

- id: primary key
- name: customer name
- phone: phone number
- whatsapp: WhatsApp contact
- notes: any customer notes
- created_at: creation timestamp

Why it exists:

- Allows sales to be associated with a customer.
- Supports customer-based reporting and follow-up.

Necessity:

- Useful, especially for retail and repeat-business analysis.
- Not strictly mandatory for stock management, but valuable for business insight.

Observation:

- The current model is simple and practical.
- It could grow to include loyalty data, purchase history, and customer segments.

---

### 3.8 sales

Table purpose: stores each completed sale.

Columns:

- id: primary key
- customer_id: optional foreign key to customers
- discount: overall discount applied
- total: final sale total
- notes: sale notes
- status: sale status such as completed, cancelled, returned, partially_returned
- returned_total: amount returned by the customer
- sold_at: sale timestamp

Why it exists:

- Captures the actual transaction outcome.
- Links inventory movement to a business event.

Necessity:

- Core to the system.
- Without sales, the business cannot track revenue or fulfill the inventory lifecycle.

Observation:

- The current design is suitable for basic retail sales.
- It would be better if it also captured payment method, tax, cashier, and invoice information.

---

### 3.9 sale_items

Table purpose: stores the items inside each sale.

Columns:

- id: primary key
- sale_id: foreign key to sales
- variant_id: foreign key to product variants
- quantity: quantity sold
- unit_price: price per unit
- discount: line-level discount
- total: line total
- unit_cost: cost per unit
- returned_quantity: quantity returned for this item

Why it exists:

- Enables a single sale to contain multiple products and variants.
- Supports accurate revenue and margin reporting.
- Lets the system track returns at the line-item level.

Necessity:

- Very necessary.
- A sale without line items would be too abstract for inventory accounting.

Observation:

- This table is one of the most important pieces of the accounting and stock flow logic.
- It is particularly useful because it stores unit cost, which supports margin analysis.

---

### 3.10 stock_movements

Table purpose: an immutable ledger of all stock changes.

Columns:

- id: primary key
- variant_id: affected variant
- sale_id: optional link to a sale
- created_by: optional user who performed the action
- type: movement type such as receive, adjustment, sale, return, cancellation
- quantity_change: signed change amount
- quantity_before: stock before operation
- quantity_after: stock after operation
- reason: reason for movement
- notes: detail notes
- created_at: timestamp

Why it exists:

- This is the audit layer for stock.
- It allows the system to trace how stock changed over time.
- It protects the business from stock data being overwritten without trace.

Necessity:

- Extremely valuable.
- This is one of the strongest parts of the current design and should be preserved.

Observation:

- The use of an immutable ledger is a very good design decision.
- It would be even better if it also stored the source document or operation reference.

---

### 3.11 returns

Table purpose: stores a return event for a sale.

Columns:

- id: primary key
- sale_id: linked sale
- total: return amount
- reason: return reason
- created_by: user who created the return
- created_at: timestamp

Why it exists:

- Captures the financial and operational effect of returns.
- Keeps returns separate from original sales while still linked to the sale.

Necessity:

- Important for customer service and accurate financial reporting.

Observation:

- It is a good design to keep returns as their own table rather than folding them into sales.

---

### 3.12 return_items

Table purpose: stores the specific sale line items returned.

Columns:

- id: primary key
- return_id: linked return
- sale_item_id: linked original sale line item
- quantity: returned quantity
- total: monetary value of the return item

Why it exists:

- Enables partial returns and detailed return tracking.
- Allows the system to restore stock and update financials precisely.

Necessity:

- Important for accurate inventory and customer refund handling.

Observation:

- This is the correct approach for detailed refund handling.

---

### 3.13 daily_closures

Table purpose: stores daily cash and sales reconciliation records.

Columns:

- id: primary key
- closure_date: unique date for the closure
- sales_count: number of sales for the day
- items_sold: number of items sold
- customer_count: number of unique customers
- theoretical_total: expected total based on sales
- counted_cash: cash actually counted
- difference: difference between expected and counted amounts
- best_product_name: best-selling product name
- best_product_quantity: best-selling quantity
- notes: reconciliation notes
- created_by: user who created the closure
- saved_at: timestamp

Why it exists:

- Supports daily cash reconciliation.
- Helps management compare expected income with actual counted cash.

Necessity:

- Very useful for retail operations.
- Helps prevent cash mismatches and supports accountability.

Observation:

- This is a strong operational feature for a physical retail environment.

---

### 3.14 audit_events

Table purpose: stores generic audit trail events.

Columns:

- id: primary key
- entity_type: kind of entity changed
- entity_id: entity identifier
- action: action such as create, update, delete, cancel, return
- before_data: snapshot before change
- after_data: snapshot after change
- created_by: user responsible
- created_at: timestamp

Why it exists:

- Provides a general event history for the system.
- Makes debugging and internal review easier.

Necessity:

- Important for traceability and compliance.
- Especially valuable when the system is used by multiple people.

Observation:

- This is a good addition and should be kept.
- It could be expanded to include request metadata, IP address, and session identifier.

---

## 4. Relationship Map

The schema follows a clear business flow:

- Products belong to suppliers and categories.
- Products have one or many variants.
- Variants hold the real stock quantity.
- Sales reference customers and contain sale_items.
- Sale_items reference variants and therefore indirectly products.
- Sales and returns create stock movement records.
- Users are involved in both stock changes and audit events.
- Daily closures summarize sales activity by day.

This is a sensible relational model for a store that manages clothing inventory and sales.

---

## 5. What Is Already Strong in the Current Design

### 5.1 Variant-based stock tracking

This is the best feature of the schema. Fashion inventory needs variant-level stock, and this design supports it well.

### 5.2 Ledger-based stock movement history

The stock_movements table is excellent for auditability and reconciliation.

### 5.3 Sales and returns decomposition

The separation between sales, sale_items, returns, and return_items provides useful detail and operational clarity.

### 5.4 Audit trail support

The audit_events table adds a good safety layer that is often missing in small business systems.

### 5.4 Transaction-safe inventory operations

The API logic is using transactions for sales and stock adjustments, which is important for data consistency.

---

## 6. Problems, Gaps, and Design Risks

### 6.1 Category design is slightly redundant

The products table currently has both category and categories. This may cause inconsistency and confusion.

Recommendation:

- Keep one normalized category reference or use a proper join table for many-to-many categories.
- Avoid storing categories as a free-form text field when the system can benefit from a normalized model.

### 6.2 Variant uniqueness is not explicitly protected

The same product could potentially have duplicate color/size combinations.

Recommendation:

- Add a unique constraint on product_id + color + size.

### 6.3 Stock quantity is stored only as a single number

There is no separation between available stock, reserved stock, and damaged stock.

Recommendation:

- Add fields such as reserved_quantity and damaged_quantity.

### 6.4 No reorder point or minimum stock threshold

The system can show low stock, but it cannot define when stock should be reordered automatically.

Recommendation:

- Add reorder_point and max_stock columns to product_variants or products.

### 6.5 No purchase order or receiving workflow

The system can receive stock, but it does not track purchase orders or expected incoming inventory.

Recommendation:

- Introduce purchase_orders and purchase_order_items.

### 6.6 No explicit warehouse or location model

The location field is a free text field and may become messy over time.

Recommendation:

- Introduce a locations table and link variants to locations.

### 6.7 Some schema definitions and SQL files are slightly out of sync

The Drizzle schema and SQL script do not always reflect the same columns exactly.

Recommendation:

- Keep the SQL schema and ORM schema synchronized.
- Use migrations as the source of truth.

### 6.8 Missing update timestamps

Most tables do not have updated_at fields.

Recommendation:

- Add updated_at for all core tables so the system can show when records were changed.

---

## 7. Recommended Updates for the Inventory Management System

### Priority 1 — High-value updates

#### 7.1 Add SKU and barcode support

Why:

- A SKU or barcode is essential for modern inventory systems.
- It improves scanning, reconciliation, and supplier integration.

Suggested additions:

- sku: unique text field
- barcode: optional text field

#### 7.2 Add reorder point and stock alert thresholds

Why:

- The current system can identify low stock visually, but it cannot automate replenishment planning.

Suggested additions:

- reorder_point integer
- max_stock integer
- alert_threshold integer

#### 7.3 Enforce variant uniqueness

Why:

- Avoid duplicate variant entries for the same product/color/size combination.

Suggested constraint:

- unique(product_id, color, size)

#### 7.4 Add reserved and damaged stock fields

Why:

- Inventory is not always fully available for sale.
- This improves accuracy and operational planning.

Suggested additions:

- reserved_quantity integer
- damaged_quantity integer

---

### Priority 2 — Operational workflow improvements

#### 7.5 Introduce purchase orders

Why:

- Stock receiving should be connected to ordered inventory rather than manual adjustments only.

Suggested tables:

- purchase_orders
- purchase_order_items

These would support:

- expected stock arrivals
- supplier order tracking
- invoice matching
- replenishment planning

#### 7.6 Add stock transfer support

Why:

- A store may move stock between branches or locations.

Suggested tables:

- stock_transfers
- stock_transfer_items

#### 7.7 Add supplier invoice and payment tracking

Why:

- The current design tracks cost but not the full purchasing flow.

Suggested additions:

- invoice_number
- invoice_date
- payment_status
- payment_date

---

### Priority 3 — Reporting and analytics improvements

#### 7.8 Add price history and cost history

Why:

- Price changes are important for margin analysis and audits.

Suggested tables:

- product_price_history
- product_cost_history

#### 7.9 Add inventory valuation reports

Why:

- The current dashboard already shows stock value, but a more detailed valuation model would be very useful.

Suggested reports:

- stock value by category
- stock value by supplier
- margin by product
- margin by variant

#### 7.10 Add sales forecasting and demand analysis

Why:

- Inventory planning becomes much stronger when the system can predict demand trends.

Possible future features:

- best-seller analysis
- seasonal trend analysis
- low-turnover detection

---

### Priority 4 — Data quality and scalability improvements

#### 7.11 Add updated_at columns

Why:

- Critical for troubleshooting, auditing, and synchronization tasks.

#### 7.12 Add indexes on commonly queried fields

Examples:

- products.name
- products.collection
- product_variants.product_id
- sales.sold_at
- sale_items.variant_id
- stock_movements.variant_id
- stock_movements.created_at

#### 7.13 Add soft delete support

Why:

- Prevents accidental data loss in a live retail system.

Suggested fields:

- deleted_at
- deleted_by

#### 7.14 Improve validation and constraints

Suggested checks:

- quantity must be non-negative
- price must be non-negative
- discount must be non-negative
- return quantity must not exceed sale quantity

---

## 8. Suggested Evolution Roadmap

### Phase 1 — Stabilize the core schema

- Add unique constraints for variants
- Add validation constraints for price, quantity, and discounts
- Add updated_at columns
- Synchronize Drizzle schema with SQL migrations

### Phase 2 — Improve inventory control

- Add SKU/barcode support
- Add reorder point and stock alert thresholds
- Add reserved and damaged stock fields
- Introduce location table and transfer handling

### Phase 3 — Professionalize operations

- Add purchase orders and receiving workflow
- Add supplier invoice/payment tracking
- Introduce better reporting and margin analysis

### Phase 4 — Scale for multi-store operations

- Add warehouse/store entities
- Add multi-location stock visibility
- Add transfer and replenishment workflows
- Introduce role-based approval flows for stock adjustments and returns

---

## 9. Final Assessment

The current schema is already a solid foundation for a fashion inventory and sales management system. It covers the basics well and includes several important features such as variant stock tracking, stock movement history, returns, audit logging, and daily closures.

The main improvement opportunity is not to replace the current model, but to make it more robust, normalized, and scalable. The following areas are the most important:

- normalize product/category handling
- enforce variant uniqueness
- add reorder and alert thresholds
- introduce purchase orders and suppliers workflows
- improve stock state tracking with reserved and damaged inventory
- strengthen reporting and analytics

If these improvements are implemented gradually, the system can evolve from a good small-business inventory tool into a more professional, scalable retail management platform.
