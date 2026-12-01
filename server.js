const express = require('express');
const fs = require('fs/promises');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const PRODUCTS_FILE = path.join(__dirname, 'data', 'products.json');
const ORDERS_FILE = path.join(__dirname, 'data', 'orders.json');

const COUPONS = {
  FERN10: { type: 'percent', value: 10 },
  WELCOME100: { type: 'flat', value: 100 }
};
const SHIPPING_FEE = 79;
const FREE_SHIPPING_OVER = 999;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Could not read', file, '-', err.message);
    return fallback;
  }
}


function buildQuote(items, products, code) {
  if (!Array.isArray(items) || items.length === 0) return { error: 'Your cart is empty.' };
  const lines = [];
  for (const it of items) {
    const p = products.find(x => x.id === Number(it.id));
    const qty = Math.floor(Number(it.qty));
    if (!p || !(qty > 0 && qty <= 20)) return { error: 'One of the items in your cart is invalid.' };
    if (qty > p.stock) return { error: p.stock ? `Only ${p.stock} left of ${p.name}.` : `${p.name} is out of stock.` };
    lines.push({ id: p.id, name: p.name, price: p.price, qty });
  }
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  let discount = 0, couponError = null;
  if (code) {
    const c = COUPONS[String(code).trim().toUpperCase()];
    if (!c) couponError = 'That coupon code is not valid.';
    else discount = c.type === 'percent' ? Math.round(subtotal * c.value / 100) : Math.min(c.value, subtotal);
  }
  const shipping = subtotal - discount >= FREE_SHIPPING_OVER ? 0 : SHIPPING_FEE;
  return { lines, subtotal, discount, shipping, total: subtotal - discount + shipping, couponError, freeShippingOver: FREE_SHIPPING_OVER };
}


app.get('/api/products', async (req, res) => {
  let list = await readJson(PRODUCTS_FILE, []);
  const { category, q, sort, pet } = req.query;
  if (category) list = list.filter(p => p.category === category);
  if (pet === '1') list = list.filter(p => p.petSafe === true);
  if (q) {
    const term = String(q).toLowerCase();
    list = list.filter(p => (p.name + ' ' + p.description + ' ' + p.category).toLowerCase().includes(term));
  }
  const sorters = {
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    rating: (a, b) => b.rating - a.rating,
    name: (a, b) => a.name.localeCompare(b.name)
  };
  if (sorters[sort]) list.sort(sorters[sort]);
  res.json(list);
});

app.get('/api/products/:id', async (req, res) => {
  const products = await readJson(PRODUCTS_FILE, []);
  const p = products.find(x => x.id === Number(req.params.id));
  if (!p) return res.status(404).json({ error: 'Product not found.' });
  res.json(p);
});

app.post('/api/quote', async (req, res) => {
  const products = await readJson(PRODUCTS_FILE, []);
  const quote = buildQuote(req.body?.items, products, req.body?.coupon);
  if (quote.error) return res.status(400).json({ error: quote.error });
  res.json(quote);
});

app.post('/api/orders', async (req, res) => {
  const { customer, items, coupon } = req.body || {};
  if (!customer?.name || !customer?.email || !customer?.address) {
    return res.status(400).json({ error: 'Enter your name, email and address.' });
  }
  if (!/^\S+@\S+\.\S+$/.test(customer.email)) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }

  const products = await readJson(PRODUCTS_FILE, []);
  const quote = buildQuote(items, products, coupon);
  if (quote.error) return res.status(400).json({ error: quote.error });
  if (quote.couponError) return res.status(400).json({ error: quote.couponError });

  for (const l of quote.lines) products.find(p => p.id === l.id).stock -= l.qty;
  await fs.writeFile(PRODUCTS_FILE, JSON.stringify(products, null, 2));

  const order = {
    id: 'FW-' + Date.now().toString(36).toUpperCase(),
    customer: { name: customer.name.trim(), email: customer.email.trim(), address: customer.address.trim() },
    items: quote.lines,
    subtotal: quote.subtotal, discount: quote.discount, shipping: quote.shipping, total: quote.total,
    coupon: quote.discount ? String(coupon).trim().toUpperCase() : null,
    createdAt: new Date().toISOString()
  };
  const orders = await readJson(ORDERS_FILE, []);
  orders.push(order);
  await fs.writeFile(ORDERS_FILE, JSON.stringify(orders, null, 2));

  res.status(201).json({ id: order.id, total: order.total });
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

app.listen(PORT, () => console.log(`Fernwick running at http://localhost:${PORT}`));
