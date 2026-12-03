import bcrypt from 'bcryptjs';
import pg from 'pg';
import 'dotenv/config';

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const hash = await bcrypt.hash('admin123', 10);
await pool.query(
  `INSERT INTO users (email, password_hash, name, role)
   VALUES ($1,$2,$3,$4) ON CONFLICT (email) DO UPDATE SET password_hash=EXCLUDED.password_hash`,
  ['admin@celineshop.com', hash, 'Administratrice', 'owner']
);
console.log('✓ admin@celineshop.com / admin123');

const { rows:[sup] } = await pool.query(
  `INSERT INTO suppliers (name, country, city) VALUES ($1,$2,$3)
   ON CONFLICT DO NOTHING RETURNING id`,
  ['Guangzhou Fashion Co.', 'Chine', 'Guangzhou']
);
let supplierId = sup?.id;
if (!supplierId) {
  const r = await pool.query('SELECT id FROM suppliers LIMIT 1');
  supplierId = r.rows[0]?.id;
}

if (!supplierId) {
  // no conflict clause on suppliers — insert worked above or try again
  const r = await pool.query('SELECT id FROM suppliers LIMIT 1');
  supplierId = r.rows[0]?.id;
}

const items = [
  ['Robe Satin Dorée','Robes',4500,9500,'Été 2025','https://images.unsplash.com/photo-1539008835657-9e8e9680c956?w=400'],
  ['Ensemble Tailleur Chic','Ensembles',6000,12000,'Printemps 2025','https://images.unsplash.com/photo-1594938298603-c8148c4dae35?w=400'],
  ['Jean Skinny Stretch','Jeans',2500,5500,'Basiques','https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=400'],
  ['Top Brodé Fleurs','Tops',1800,3800,'Été 2025','https://images.unsplash.com/photo-1564257631407-4deb1f99d992?w=400'],
  ['Veste Blazer Élégance','Vestes',5500,11000,'Automne 2025','https://images.unsplash.com/photo-1548624313-0396c75e4b1a?w=400'],
  ['Sac Cuir Milano','Sacs',8000,18000,'Luxe','https://images.unsplash.com/photo-1566150905458-1bf1fc113f0d?w=400'],
];

const pids = [];
for (let i=0;i<items.length;i++) {
  const [name,cat,buy,sell,col,img] = items[i];
  const ref = 'CS-'+(1000+i);
  const exists = await pool.query('SELECT id FROM products WHERE reference=$1',[ref]);
  if (exists.rows.length) { pids.push(exists.rows[0].id); continue; }
  const {rows:[p]} = await pool.query(
    `INSERT INTO products (name,reference,category,purchase_price,sale_price,collection,supplier_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [name,ref,cat,buy,sell,col,supplierId]
  );
  pids.push(p.id);
  for (const c of ['Noir','Beige']) {
    for (const s of ['S','M','L','XL']) {
      await pool.query(
        `INSERT INTO product_variants(product_id,color,size,quantity)VALUES($1,$2,$3,$4)`,
        [p.id,c,s,Math.floor(Math.random()*6)+2]
      );
    }
  }
  await pool.query(
    `INSERT INTO product_images(product_id,url,is_primary)VALUES($1,$2,true)`,[p.id,img]
  );
}
console.log(`✓ ${items.length} produits`);

const custIds=[];
for (const n of ['Amira Benali','Soraya Hadj','Nadia Khelil']) {
  const ex = await pool.query('SELECT id FROM customers WHERE name=$1',[n]);
  if (ex.rows.length) { custIds.push(ex.rows[0].id); continue; }
  const {rows:[c]}=await pool.query(
    `INSERT INTO customers(name,phone,whatsapp)VALUES($1,$2,$3)RETURNING id`,
    [n,'0555'+Math.floor(100000+Math.random()*900000),'0770'+Math.floor(100000+Math.random()*900000)]
  );
  custIds.push(c.id);
}
console.log(`✓ ${custIds.length} clientes`);

const {rows:vs}=await pool.query(
  `SELECT pv.id,p.sale_price FROM product_variants pv JOIN products p ON pv.product_id=p.id ORDER BY RANDOM() LIMIT 8`
);
for (let i=0;i<5;i++) {
  const v=vs[i%vs.length];
  const total=Number(v.sale_price);
  const {rows:[s]}=await pool.query(
    `INSERT INTO sales(customer_id,discount,total,sold_at)
     VALUES($1,0,$2,NOW()-INTERVAL '${i*3} hours')RETURNING id`,
    [custIds[i%custIds.length],total]
  );
  await pool.query(
    `INSERT INTO sale_items(sale_id,variant_id,quantity,unit_price,discount,total)VALUES($1,$2,1,$3,0,$3)`,
    [s.id,v.id,total]
  );
  await pool.query(`UPDATE product_variants SET quantity=GREATEST(0,quantity-1) WHERE id=$1`,[v.id]);
}
console.log('✓ 5 ventes');
await pool.end();
console.log('\nDone! Login: admin@celineshop.com / admin123');
