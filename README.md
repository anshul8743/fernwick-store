# Fernwick: Plant Store

A full-stack e-commerce web app for houseplants, pots and tools. Customers can browse and filter products, save favourites, apply coupons and place orders. The server prices every order and tracks stock.

**Live demo:** https://fernwick-store.onrender.com/
*(Hosted on a free tier. The first load can take up to a minute while the server wakes up.)*

![Store page](screenshots/store.png)
![Cart](screenshots/cart.png)

## Features

- **Catalogue:** 16 products with ratings, light and watering needs, and pet-safety info
- **Search, filter and sort:** by category, keyword, pet-safe plants, price and rating
- **Product details:** popup with care information and stock level
- **Wishlist:** save favourite products (stored in the browser)
- **Cart:** quantity controls, persistent across page refreshes
- **Coupons and shipping:** discount codes, free shipping above a threshold, live order summary
- **Stock management:** low-stock warnings, sold-out state, stock reduced when an order is placed
- **Checkout:** form validation on both the client and the server, order saved with a unique ID

## Tech stack

- **Backend:** Node.js, Express
- **Frontend:** HTML, CSS, vanilla JavaScript (Fetch API)
- **Storage:** JSON files (`data/products.json`, `data/orders.json`)
- **Deployment:** Render

## How it works

The browser only sends product IDs, quantities and a coupon code. The server looks up prices in `products.json`, checks stock, applies the coupon and shipping rules, and calculates the total. This means prices cannot be changed by editing requests in the browser. The same pricing function serves both the cart preview (`/api/quote`) and the final order (`/api/orders`), so the two always match.

## API

| Method | Route | Description |
|---|---|---|
| GET | `/api/products` | List products. Query: `category`, `q`, `sort` (`price-asc`, `price-desc`, `rating`, `name`), `pet=1` |
| GET | `/api/products/:id` | Get one product |
| POST | `/api/quote` | Price a cart: subtotal, discount, shipping, total |
| POST | `/api/orders` | Validate and place an order, reduce stock |

## Run locally

Requires [Node.js](https://nodejs.org) (LTS).

```bash
git clone https://github.com/YOUR-USERNAME/fernwick-store.git
cd fernwick-store
npm install
npm start
```

Open http://localhost:3000

Try the coupon codes `FERN10` (10% off) or `WELCOME100` (₹100 off).

## Project structure

```
fernwick-store/
├── server.js          Express server and API routes
├── package.json
├── data/
│   └── products.json  Product catalogue
└── public/
    ├── index.html     Page layout
    ├── style.css      Styling
    └── app.js         Frontend logic
```

## Limitations and planned improvements

- Orders and stock are stored in JSON files, so a database (MongoDB or PostgreSQL) is the next step
- No user accounts or order history yet
- Payments are not integrated (planned: Razorpay or Stripe test mode)
- No admin dashboard for managing products and orders
