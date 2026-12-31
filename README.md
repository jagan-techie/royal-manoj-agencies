# Premium 3D Commercial Automotive Spare Parts Platform

A full-stack, production-ready wholesale & retail automobile spare-parts platform engineered for **Mahindra Bolero Pickup / Goods Vehicles**, **Eicher Commercial Trucks**, **Heavy Duty Lorries**, and compatible commercial vehicles.

Combines an interactive **Three.js / React Three Fiber 3D showroom** (with **GSAP ScrollTrigger** horizontal storytelling and interactive component hotspots) with a **complete catalog, wholesale buyer portal, bulk quotation workflow, order tracking, WhatsApp integration, and RBAC-protected Admin Dashboard**.

---

## Documentation Index
- [UI/UX Design System Specification](docs/DESIGN_SYSTEM.md)
- [System Architecture & MongoDB Schema](docs/ARCHITECTURE.md)
- [REST API Documentation](docs/API.md)

---

## Key Features

### Frontend (`client/`)
- **React 18 + TypeScript + Vite + Tailwind CSS**
- **Interactive 3D Hero Showroom**:
  - 3 custom procedural PBR 3D commercial vehicles: **Mahindra Bolero Goods Vehicle**, **Eicher Commercial Truck**, and **Heavy Duty Multi-Axle Lorry**.
  - **GSAP ScrollTrigger** horizontal transitions as you scroll vertically on desktop, plus instant vehicle switcher pills.
  - **Interactive Component Hotspots** (hover on desktop / tap on mobile): Engine Assembly, Front Wheel Assembly, Brake Systems, Leaf Spring Suspension, Clutch & Gearbox, Radiator & Cooling, Steering Assembly, Cabin & Body Panels, Filters, and Electrical/Lamps — all pulling real pricing and stock status directly from MongoDB (never fabricated!).
  - Toggleable `Inspect 360°` Orbit mode, adaptive DPR for mobile performance, and graceful WebGL fallback.
- **Full E-Commerce & Wholesale Pages**:
  - Homepage with Vehicle Compatibility Finder, Vehicle & Component Categories, Featured & Best-Selling Parts, Wholesale Tiers, Testimonials, and WhatsApp CTAs.
  - Product Catalog with dual search (name, part number, OEM reference, vehicle), faceted filters, sorting, and Grid/List toggle.
  - Product Details with image zoom, OEM copy button, quantity-based pricing tier calculator, vehicle compatibility matrix, specifications, related products, recently viewed, customer reviews, and pre-filled WhatsApp enquiry.
  - Wholesale Customer Portal (business registration, approval status, multi-item Bulk RFQ Builder, quote acceptance/rejection, orders & enquiry history).
  - Shopping Cart supporting both **Order Requests** and **Bulk Quotation Requests**.
  - Public Order & Quotation Tracking by reference number.
  - Contact & Feedback Page driven strictly by Admin-configured `SiteSettings`.
  - Full RBAC-protected **Admin Dashboard** (analytics, product CRUD, multi-image upload, order/enquiry/quotation management, wholesale account approvals, inventory audit logs, review moderation, banners, testimonials, business contact settings, CSV exports).

### Backend (`server/`)
- **Node.js + Express + TypeScript + MongoDB (Mongoose)**
- **Security**: `bcryptjs` (cost 12), JWT authentication, role-based access control (`customer`, `wholesale`, `admin`), `zod` validation, `helmet`, strict `cors`, `express-rate-limit`, custom NoSQL injection sanitizer, validated image upload (`multer`), structured JSON logging, centralized error handler.
- **Integrations**: Cloudinary (with automatic safe local `/uploads` fallback), Nodemailer SMTP transactional emails (gracefully skipped when unconfigured), CSV export, MongoDB backup script.

---

## Quick Start (Local Development)

### 1. Prerequisites
- **Node.js 20+** (tested on Node v24)
- **MongoDB** (local `mongod` service OR free MongoDB Atlas cluster URI)

### 2. Environment Variables
Copy the example environment files:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```
Edit `server/.env` and set at minimum:
- `MONGO_URI` — your MongoDB connection string
- `JWT_SECRET` — a strong random secret (64+ characters in production)
- `CLIENT_URL` — `http://localhost:5173` (or your deployed frontend URL)

*(Optional)* Configure `CLOUDINARY_*` for cloud image hosting and `SMTP_*` for transactional emails.

### 3. Install Dependencies
```bash
npm install
npm install --prefix server
npm install --prefix client
```

### 4. Seed Initial Categories, Vehicles, Catalog Structure & Admin Account
```bash
# Optionally override admin credentials before running:
# SEED_ADMIN_EMAIL=you@company.com SEED_ADMIN_PASSWORD=YourStrongPassword!
npm run seed
```
> **No Fabricated Data Policy:** The seed script creates the category/vehicle structure and unpriced (`Price on Request` / `Check Availability`) catalog placeholders linked to the 3D hotspots, plus an **unconfigured** `SiteSettings` document (no fake phone, email, or address). Log in to `/admin` to enter your real prices, stock counts, product photos, and business contact details.

Default seed admin (if env vars are not set):
- **Email:** `admin@autospare.local`
- **Password:** `ChangeMe123!` *(change immediately before going live!)*

### 5. Run Frontend + Backend Together
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api/v1`

---

## Verification & Testing

Run the automated backend integration test suite (uses an isolated in-memory MongoDB instance via `mongodb-memory-server`):
```bash
npm test
```

Build both production bundles:
```bash
npm run build
```

Run a timestamped MongoDB JSON backup snapshot:
```bash
npm run backup
```

---

## Production Deployment Guide

1. **Database:** Provision a MongoDB Atlas cluster, enable IP access rules / VPC peering, and enable automated cloud backups.
2. **Backend (`server/`):** Deploy to Render, Railway, Fly.io, AWS EC2/ECS, or any Node.js host:
   - Build command: `npm run build --prefix server`
   - Start command: `npm run start --prefix server`
   - Set `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL` (your exact frontend origin), plus optional `CLOUDINARY_*` and `SMTP_*`.
3. **Frontend (`client/`):** Deploy `client/dist` to Vercel, Netlify, Cloudflare Pages, or Nginx:
   - Build command: `npm run build --prefix client`
   - Output directory: `client/dist`
   - Set `VITE_API_URL=https://api.yourdomain.com/api/v1`
   - Add SPA fallback rewrite (`/* -> /index.html`).
4. **First-Time Admin Setup:**
   - Sign in at `/admin`.
   - Open **CMS & Settings** → enter your real business name, phone, WhatsApp number, email, address, working hours, and Google Maps embed URL.
   - Open **Products** → update retail/wholesale prices, quantity tiers, stock quantities, and upload product photos.
