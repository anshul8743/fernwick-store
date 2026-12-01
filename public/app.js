const $ = (id) => document.getElementById(id);
const money = (n) => '₹' + n.toLocaleString('en-IN');
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

let all = [], products = [];
let category = '', savedOnly = false, coupon = '';
let cart = load('fw-cart', {});   // { productId: qty }
let wish = load('fw-wish', []);   // [productId]

const stars = (r) => '★'.repeat(Math.round(r)) + '☆'.repeat(5 - Math.round(r));
const stockLabel = (p) => p.stock === 0 ? 'Out of stock' : p.stock <= 5 ? `Only ${p.stock} left` : '';

async function fetchProducts() {
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  if ($('search').value.trim()) params.set('q', $('search').value.trim());
  if ($('sort').value) params.set('sort', $('sort').value);
  if ($('pet').checked) params.set('pet', '1');
  products = await (await fetch('/api/products?' + params)).json();
  renderGrid();
}

async function refreshAll() {
  all = await (await fetch('/api/products')).json();
  const cats = ['', ...new Set(all.map(p => p.category))];
  $('filters').innerHTML = cats.map(c =>
    `<button data-cat="${c}" aria-pressed="${c === category}">${c || 'All'}</button>`).join('');
  await fetchProducts();
}

function renderGrid() {
  const list = savedOnly ? products.filter(p => wish.includes(p.id)) : products;
  $('count').textContent = `${list.length} ${list.length === 1 ? 'product' : 'products'}`;
  $('wish-count').textContent = wish.length;
  if (!list.length) {
    $('grid').innerHTML = `<p class="empty">${savedOnly ? 'Nothing saved yet. Tap the heart on a product.' : 'No products match. Try another category or search.'}</p>`;
    return;
  }
  $('grid').innerHTML = list.map(p => `
    <article class="card">
      <button class="heart" data-wish="${p.id}" aria-label="Save ${p.name}" aria-pressed="${wish.includes(p.id)}">${wish.includes(p.id) ? '♥' : '♡'}</button>
      <button class="art" data-open="${p.id}" style="background:${p.color}" aria-label="View ${p.name}">${p.emoji}</button>
      <div class="body">
        <h3>${p.name}</h3>
        <p class="meta"><span class="stars" aria-label="${p.rating} out of 5">${stars(p.rating)}</span> ${p.rating} · ${p.category}</p>
        <p class="desc">${p.description}</p>
        ${stockLabel(p) ? `<p class="stock">${stockLabel(p)}</p>` : ''}
        <div class="row">
          <span class="price">${money(p.price)}</span>
          <button class="add" data-id="${p.id}" ${p.stock === 0 ? 'disabled' : ''}>${p.stock === 0 ? 'Sold out' : 'Add to cart'}</button>
        </div>
      </div>
    </article>`).join('');
}

function openModal(id) {
  const p = all.find(x => x.id === Number(id));
  if (!p) return;
  $('modal').innerHTML = `
    <div class="m-art" style="background:${p.color}">${p.emoji}</div>
    <div class="m-body">
      <h2>${p.name}</h2>
      <p class="meta"><span class="stars">${stars(p.rating)}</span> ${p.rating} · ${p.category}</p>
      <p>${p.description}</p>
      <dl>
        <dt>Light</dt><dd>${p.light}</dd>
        <dt>Water</dt><dd>${p.water}</dd>
        <dt>Pets</dt><dd>${p.petSafe === true ? 'Safe' : p.petSafe === false ? 'Toxic if eaten' : 'n/a'}</dd>
        <dt>Stock</dt><dd>${p.stock ? p.stock + ' available' : 'Out of stock'}</dd>
      </dl>
      <div class="row"><span class="price">${money(p.price)}</span>
        <button class="add" data-id="${p.id}" ${p.stock === 0 ? 'disabled' : ''}>Add to cart</button></div>
      <button class="close-modal ghost">Close</button>
    </div>`;
  $('modal').showModal();
}

async function renderCart() {
  const lookup = Object.fromEntries(all.map(p => [p.id, p]));
  let html = '', count = 0;
  for (const id of Object.keys(cart)) {
    const p = lookup[id];
    if (!p) { delete cart[id]; continue; }
    count += cart[id];
    html += `<div class="line">
      <strong>${p.name}</strong><span>${money(p.price * cart[id])}</span>
      <div class="qty">
        <button data-act="dec" data-id="${id}" aria-label="Decrease quantity">−</button>
        <span>${cart[id]}</span>
        <button data-act="inc" data-id="${id}" aria-label="Increase quantity">+</button>
      </div>
      <button class="remove" data-act="remove" data-id="${id}">Remove</button>
    </div>`;
  }
  store('fw-cart', cart);
  $('cart-count').textContent = count;
  $('cart-items').innerHTML = html || '<p class="empty">Your cart is empty. Add a plant to get started.</p>';
  const submit = $('checkout').querySelector('button');
  if (!count) { $('summary').innerHTML = ''; submit.disabled = true; return; }

  const res = await fetch('/api/quote', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: toItems(), coupon })
  });
  const q = await res.json();
  if (!res.ok) { $('summary').innerHTML = ''; say(q.error, 'error'); submit.disabled = true; return; }
  if (q.couponError) { say(q.couponError, 'error'); coupon = ''; }
  const away = q.freeShippingOver - (q.subtotal - q.discount);
  $('summary').innerHTML = `
    <p><span>Subtotal</span><span>${money(q.subtotal)}</span></p>
    ${q.discount ? `<p><span>Discount</span><span>−${money(q.discount)}</span></p>` : ''}
    <p><span>Shipping</span><span>${q.shipping ? money(q.shipping) : 'Free'}</span></p>
    ${away > 0 ? `<p class="hint">Add ${money(away)} more for free shipping.</p>` : ''}
    <p class="total"><span>Total</span><strong>${money(q.total)}</strong></p>`;
  submit.disabled = false;
}

const toItems = () => Object.entries(cart).map(([id, qty]) => ({ id: Number(id), qty }));
const say = (t, type) => { $('message').textContent = t; $('message').className = type || ''; };
function toggleDrawer(open) {
  $('drawer').classList.toggle('open', open);
  $('backdrop').classList.toggle('show', open);
  $('drawer').setAttribute('aria-hidden', String(!open));
}
function addToCart(id) {
  const p = all.find(x => x.id === Number(id));
  if (!p || p.stock === 0) return;
  if ((cart[id] || 0) >= p.stock) return say(`Only ${p.stock} available.`, 'error');
  cart[id] = (cart[id] || 0) + 1;
  say('');
  renderCart();
  toggleDrawer(true);
}

document.addEventListener('click', (e) => {
  const t = e.target;
  if (t.closest('.add')) { $('modal').open && $('modal').close(); addToCart(t.closest('.add').dataset.id); }
  else if (t.closest('[data-open]')) openModal(t.closest('[data-open]').dataset.open);
  else if (t.closest('.close-modal') || t === $('modal')) $('modal').close();
  else if (t.closest('[data-wish]')) {
    const id = Number(t.closest('[data-wish]').dataset.wish);
    wish = wish.includes(id) ? wish.filter(x => x !== id) : [...wish, id];
    store('fw-wish', wish);
    renderGrid();
  }
});

$('cart-items').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  const id = b.dataset.id, p = all.find(x => x.id === Number(id));
  if (b.dataset.act === 'inc') cart[id] = Math.min(p.stock, cart[id] + 1);
  if (b.dataset.act === 'dec') cart[id] -= 1;
  if (b.dataset.act === 'remove' || cart[id] <= 0) delete cart[id];
  renderCart();
});

$('filters').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  category = b.dataset.cat;
  document.querySelectorAll('#filters button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.cat === category)));
  fetchProducts();
});

$('saved-btn').addEventListener('click', () => {
  savedOnly = !savedOnly;
  $('saved-btn').setAttribute('aria-pressed', String(savedOnly));
  renderGrid();
});
$('sort').addEventListener('change', fetchProducts);
$('pet').addEventListener('change', fetchProducts);
let timer;
$('search').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(fetchProducts, 250); });

$('apply').addEventListener('click', () => { coupon = $('coupon').value.trim(); say(''); renderCart(); });
$('open-cart').addEventListener('click', () => toggleDrawer(true));
$('close-cart').addEventListener('click', () => toggleDrawer(false));
$('backdrop').addEventListener('click', () => toggleDrawer(false));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggleDrawer(false); });

$('checkout').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const submit = e.target.querySelector('button');
  submit.disabled = true;
  say('Placing your order…');
  try {
    const res = await fetch('/api/orders', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer: { name: f.get('name'), email: f.get('email'), address: f.get('address') },
        items: toItems(), coupon
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not place the order.');
    cart = {}; coupon = ''; $('coupon').value = ''; e.target.reset();
    await refreshAll();
    await renderCart();
    say(`Order ${data.id} placed. Total ${money(data.total)}.`, 'ok');
  } catch (err) {
    say(err.message, 'error');
    submit.disabled = false;
  }
});

(async () => { await refreshAll(); await renderCart(); })();
