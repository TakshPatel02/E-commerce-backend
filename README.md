# Role-Based E-Commerce Platform — Backend API

A RESTful backend for a role-based e-commerce platform built with **Node.js**, **Express 5**, and **MongoDB (Mongoose)**. It features backend-enforced role-based access control (`user`, `salesperson`, `admin`), JWT authentication with refresh tokens and rate limiting, Cloudinary image uploads via `multer` memory storage, wishlist & cart management with stock validation, Razorpay test-mode checkout with cryptographic signature verification, and role-based order history and sales statistics.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Runtime** | Node.js (ES Modules) |
| **Backend Framework** | Express 5 |
| **Database** | MongoDB with Mongoose |
| **Authentication** | JWT (Access + Refresh tokens in HTTP-only cookies) & `bcrypt` |
| **Validation** | Zod |
| **Rate Limiting** | `express-rate-limit` |
| **File Uploads** | `multer` (memory storage) + Cloudinary |
| **Payments** | Razorpay Orders API (Test Mode, native `fetch` + `crypto` HMAC-SHA256 verification) |
| **Deployment** | Render (Backend) · Vercel (Frontend — *link below once deployed*) |

---

## Roles & Permissions

All permissions are **enforced on the backend** through middleware (`authMiddleware`, `isAdmin`, `isSalesperson`, `isAdminOrSalesperson`) and ownership checks in controllers.

| Role | Permissions |
| :--- | :--- |
| **`admin`** | Full access — manage all products, view/update all orders, view sales & platform statistics. |
| **`salesperson`** | Create, update, and delete **only their own** products; view orders containing their products (filtered to only their own items and `sellerSubtotal`). |
| **`user`** | Browse, search, and filter products; manage wishlist and cart; place orders via Razorpay checkout; view their own order history. |

---

## Project Structure

```text
e-commerce-app/
├── index.js
├── package.json
├── .env.example
├── .gitignore
└── src/
    ├── app.js
    ├── config/
    │   ├── db.js
    │   ├── cloudinary.js
    │   └── razorpay.js
    ├── controllers/
    │   ├── user.controller.js
    │   ├── product.controller.js
    │   ├── wishlist.controller.js
    │   ├── cart.controller.js
    │   └── order.controller.js
    ├── middlewares/
    │   ├── auth.middleware.js
    │   ├── isAdmin.middleware.js
    │   ├── isSalesperson.middleware.js
    │   ├── isAdminOrSalesperson.middleware.js
    │   ├── rateLimiter.middleware.js
    │   └── upload.middleware.js
    ├── models/
    │   ├── user.model.js
    │   ├── product.model.js
    │   ├── wishlist.model.js
    │   ├── cart.model.js
    │   └── order.model.js
    ├── routes/
    │   ├── user.routes.js
    │   ├── product.routes.js
    │   ├── wishlist.routes.js
    │   ├── cart.routes.js
    │   └── order.routes.js
    ├── utils/
    │   ├── token.util.js
    │   ├── cloudinary.util.js
    │   └── razorpay.util.js
    └── validations/
        ├── user.validation.js
        ├── product.validation.js
        ├── cart.validation.js
        └── order.validation.js
```

---

## Setup & Installation

### 1. Clone the repository
```bash
git clone <your-repo-url>
cd e-commerce-app
```

### 2. Install dependencies
```bash
npm install
```

### 3. Configure environment variables
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```

### 4. Run the server
```bash
# Development (with watch mode)
npm run dev

# Production
npm start
```

The API will run at `http://localhost:8000` (or the `PORT` configured in `.env`).

Verify the server is running:
```
GET /health  →  { "status": "ok" }
```

---

## Environment Variables

See [`.env.example`](.env.example) for the complete template. Never commit real secrets.

| Variable | Description |
| :--- | :--- |
| `PORT` | Port the Express server listens on (default fallback `4000`, example `8000`). |
| `MONGODB_URL` | MongoDB connection string. |
| `ACCESS_JWT_SECRET` | Secret key used to sign short-lived access tokens. |
| `REFRESH_JWT_SECRET` | Secret key used to sign refresh tokens. |
| `ACCESS_JWT_EXPIRES_IN` | Access token expiration (e.g. `15m`). |
| `REFRESH_JWT_EXPIRES_IN` | Refresh token expiration (e.g. `7d`). |
| `CORS_ORIGIN` | Allowed frontend origin (e.g. `http://localhost:5173` or Vercel URL). |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name. |
| `CLOUDINARY_API_KEY` | Cloudinary API key (must have upload/create permissions). |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret. |
| `RAZORPAY_KEY_ID` | Razorpay **Test Mode** Key ID (`rzp_test_...`). |
| `RAZORPAY_KEY_SECRET` | Razorpay **Test Mode** Key Secret. |

---

## API Endpoints

All protected endpoints require the `Authorization: Bearer <access_token>` header.

### Health
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Server health check |

### Users & Authentication (`/api/v1/users`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/register` | Public (rate limited) | Register a new user (`bcrypt` hashed password) |
| `POST` | `/login` | Public (rate limited) | Login and receive access token + HTTP-only refresh cookie |
| `DELETE` | `/logout` | Cookie | Invalidate refresh token and clear cookie |
| `POST` | `/refresh-token` | Cookie (rate limited) | Rotate refresh token and issue a new access token |
| `GET` | `/admin-only` | Admin | Test route for admin RBAC |
| `GET` | `/salesperson-only` | Salesperson | Test route for salesperson RBAC |

### Products (`/api/v1/products`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Public | List active products. Supports `?search=` (or `?keyword=`), `?category=`, `?minPrice=`, `?maxPrice=` |
| `GET` | `/seller/my-products` | Admin, Salesperson | Salesperson sees their own products; Admin sees all |
| `GET` | `/:id` | Public | Get a single active product by ID |
| `POST` | `/` | Admin, Salesperson | Create product (`multipart/form-data`, field `images`, 1–5 images) |
| `PATCH` | `/:id` | Admin (any) / Salesperson (own) | Update product fields and/or images (pass `replaceImages=true` to replace & delete old Cloudinary images) |
| `DELETE` | `/:id` | Admin (any) / Salesperson (own) | Soft-delete product (`isActive: false`) |

### Wishlist (`/api/v1/wishlist`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Authenticated | Get the current user's active wishlist products |
| `POST` | `/:productId` | Authenticated | Add a product to wishlist (duplicate-safe via `$addToSet`) |
| `DELETE` | `/:productId` | Authenticated | Remove a product from wishlist |

### Cart (`/api/v1/cart`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Authenticated | Get cart items, total `itemCount`, and computed `totalAmount` |
| `POST` | `/` | Authenticated | Add `{ productId, quantity }` (increments quantity if already present; validates against stock) |
| `PATCH` | `/:productId` | Authenticated | Update exact `{ quantity }` (must be `>= 1` and `<= stock`) |
| `DELETE` | `/:productId` | Authenticated | Remove a product from cart |

### Orders & Payments (`/api/v1/orders`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/create-razorpay-order` | Authenticated | Validates cart & stock, computes amount server-side, creates Razorpay order & `pending` DB order |
| `POST` | `/verify-payment` | Authenticated | Verifies Razorpay `HMAC-SHA256` signature, marks order `paid`, decrements stock, clears cart |
| `GET` | `/my-orders` | Authenticated | Get the logged-in user's past orders |
| `GET` | `/seller` | Admin, Salesperson | Salesperson sees orders containing their products (items scoped to seller + `sellerSubtotal`); Admin sees all |
| `GET` | `/admin/stats` | Admin | Summary stats: `totalSales`, `paidOrdersCount`, `totalOrders`, `totalUsers`, `totalProducts`, `ordersByStatus` |
| `GET` | `/admin/all` | Admin | List all orders (supports optional `?status=` filter) |
| `PATCH` | `/admin/:id/status` | Admin | Update order status (`pending`, `paid`, `shipped`, `delivered`, `cancelled`) |
| `GET` | `/:id` | Owner, Seller in order, or Admin | View a single order (scoped to seller's own items for salespersons) |

---

## Feature Completion Summary

| Feature | Implementation Summary | Assumptions / Limitations |
| :--- | :--- | :--- |
| **Authentication** | JWT access + refresh token flow with `bcrypt` password hashing, HTTP-only cookies, Zod validation, and route-specific rate limiting. | Public `/register` currently accepts `role` in the request body for easier testing; should be locked down for production. |
| **Role-Based Access Control** | Backend middleware enforces `admin`, `salesperson`, and `user` roles on every protected route, plus ownership checks for products and orders. | Admin user/role management endpoints are not yet added. |
| **Database Design** | Mongoose schemas for `User`, `Product`, `Cart`, `Wishlist`, and `Order` with indexes (text, price, category, seller, user) and order item snapshots. | — |
| **Product CRUD & Cloudinary** | Public search/filter endpoint + protected create/update/soft-delete with ownership validation. Images upload directly from `multer` memory buffers to Cloudinary; only `{ url, publicId }` is stored in MongoDB. | Uses soft delete (`isActive: false`) to preserve order history integrity. |
| **Wishlist** | Add (duplicate-safe with `$addToSet`) and remove wishlist items; inactive products are filtered out of responses. | — |
| **Cart** | Add (auto-increments existing items), update quantity, remove item, plus live `itemCount` and `totalAmount`. Validates stock on every add/update. | — |
| **Razorpay Checkout (Test Mode)** | Server-side order creation using DB prices (INR → paise) and `HMAC-SHA256` signature verification (`crypto.timingSafeEqual`). On verified success, marks order `paid`, decrements stock, and clears the cart. Includes idempotency check. | No Razorpay webhook yet (browser close before `/verify-payment` leaves order `pending`). No MongoDB transaction wrapping stock updates yet. |
| **Order History & Dashboards** | Separate endpoints for users (own orders), salespersons (only orders containing their products, items filtered per seller), and admins (all orders, status updates, and MongoDB aggregation sales stats). | No pagination yet on order listings; admin can set any valid status enum without strict transition rules. |
| **Git Workflow** | Feature branches and Pull Requests merged into `main` for milestones (e.g., Razorpay checkout and Order History & Role Dashboards). | — |

---