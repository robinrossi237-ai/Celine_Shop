#!/usr/bin/env node
/**
 * Seed script for Celine Shop Manager
 * Run: node scripts/seed.mjs
 */
import bcrypt from '/home/runner/workspace/artifacts/api-server/node_modules/bcryptjs/dist/bcrypt.js';
import pg from '/home/runner/workspace/node_modules/pg/lib/index.js';

const { Pool } = pg;

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function seed() {
  console.log('Seeding database...');

  // Admin user
  const passwordHash = await bcrypt.hash('admin123', 10);
  await pool.query(
    `INSERT INTO users (email, password_hash, name, role)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name`,
    ['admin@celineshop.com', passwordHash, 'Administratrice', 'owner']
  );
  console.log('✓ Admin user: admin@celineshop.com / admin123');

  // Supplier
  const { rows: [supplier] } = await pool.query(
    `INSERT INTO suppliers (name, country, city, notes)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT DO NOTHING
     RETURNING id`,
    ['Guangzhou Fashion Co.', 'Chine', 'Guangzhou', 'Fournisseur principal depuis 2020']
  );
  
  let supplierId = supplier?.id;
  if (!supplierId) {
    const res = await pool.query('SELECT id FROM suppliers LIMIT 1');
    supplierId = res.rows[0]?.id;
  }

  // Products with categories
  const products = [
    { name: 'Robe Satin Dorée', category: 'Robes', purchasePrice: 4500, salePrice: 9500, collection: 'Été 2025' },
    { name: 'Ensemble Tailleur Chic', category: 'Ensembles', purchasePrice: 6000, salePrice: 12000, collection: 'Printemps 2025' },
    { name: 'Jean Skinny Stretch', category: 'Jeans', purchasePrice: 2500, salePrice: 5500, collection: 'Basiques' },
    { name: 'Top Brodé Fleurs', category: 'Tops', purchasePrice: 1800, salePrice: 3800, collection: 'Été 2025' },
    { name: 'Veste Blazer Élégance', category: 'Vestes', purchasePrice: 5500, salePrice: 11000, collection: 'Automne 2025' },
    { name: 'Sac Cuir Milano', category: 'Sacs', purchasePrice: 8000, salePrice: 18000, collection: 'Luxe' },
  ];

  for (const p of products) {
    const ref = 'REF-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2,4).toUpperCase();
    const { rows: [product] } = await pool.query(
      `INSERT INTO products (name, reference, category, purchase_price, sale_price, collection, supplier_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [p.name, ref, p.category, p.purchasePrice, p.salePrice, p.collection, supplierId]
    );

    if (!product) continue;

    // Variants
    const colors = ['Noir', 'Blanc'];
    const sizes = ['S', 'M', 'L'];
    for (const color of colors) {
      for (const size of sizes) {
        await pool.query(
          `INSERT INTO product_variants (product_id, color, size, quantity) VALUES ($1, $2, $3, $4)`,
          [product.id, color, size, Math.floor(Math.random() * 8) + 1]
        );
      }
    }

    // Image placeholder
    await pool.query(
      `INSERT INTO product_images (product_id, url, is_primary) VALUES ($1, $2, $3)`,
      [product.id, `https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80`, true]
    );
  }
  console.log(`✓ ${products.length} produits créés`);

  // Customers
  const customers = [
    { name: 'Amira Benali', phone: '0555123456', whatsapp: '0555123456' },
    { name: 'Soraya Hadj', phone: '0770234567', whatsapp: '0770234567' },
    { name: 'Nadia Khelil', phone: '0661345678', whatsapp: null },
  ];

  const customerIds = [];
  for (const c of customers) {
    const { rows: [cust] } = await pool.query(
      `INSERT INTO customers (name, phone, whatsapp) VALUES ($1, $2, $3) RETURNING id`,
      [c.name, c.phone, c.whatsapp]
    );
    if (cust) customerIds.push(cust.id);
  }
  console.log(`✓ ${customers.length} clientes créées`);

  // Sample sales
  const { rows: variants } = await pool.query(
    'SELECT id FROM product_variants ORDER BY RANDOM() LIMIT 4'
  );

  if (variants.length >= 2 && customerIds.length > 0) {
    const { rows: products2 } = await pool.query('SELECT sale_price FROM products LIMIT 2');
    
    for (let i = 0; i < 3; i++) {
      const variant = variants[i % variants.length];
      const { rows: [vInfo] } = await pool.query(
        'SELECT pv.id, p.sale_price FROM product_variants pv JOIN products p ON pv.product_id = p.id WHERE pv.id = $1',
        [variant.id]
      );
      if (!vInfo) continue;

      const qty = 1;
      const unitPrice = Number(vInfo.sale_price);
      const total = unitPrice * qty;

      const { rows: [sale] } = await pool.query(
        `INSERT INTO sales (customer_id, discount, total, sold_at)
         VALUES ($1, 0, $2, NOW() - INTERVAL '${i} days')
         RETURNING id`,
        [customerIds[i % customerIds.length], total]
      );

      if (sale) {
        await pool.query(
          `INSERT INTO sale_items (sale_id, variant_id, quantity, unit_price, discount, total)
           VALUES ($1, $2, $3, $4, 0, $5)`,
          [sale.id, variant.id, qty, unitPrice, total]
        );

        await pool.query(
          'UPDATE product_variants SET quantity = GREATEST(0, quantity - $1) WHERE id = $2',
          [qty, variant.id]
        );
      }
    }
    console.log('✓ 3 ventes d\'exemple créées');
  }

  await pool.end();
  console.log('\nBase de données initialisée avec succès!');
  console.log('Login: admin@celineshop.com | Mot de passe: admin123');
}

seed().catch(err => {
  console.error('Erreur de seed:', err.message);
  process.exit(1);
});
