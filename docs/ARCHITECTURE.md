# SYSTEM ARCHITECTURE & DATABASE DESIGN

## 1. Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    CLIENT (React + Vite + TS)               │
│  Tailwind CSS · Framer Motion · GSAP ScrollTrigger · R3F    │
│  Three.js Procedural PBR Vehicles · Lazy Routes · SEO       │
└───────────────────────────┬─────────────────────────────────┘
                            │ HTTPS / REST JSON (/api/v1)
                            │ JWT Bearer Token + CORS + Rate Limit
┌───────────────────────────▼─────────────────────────────────┐
│                SERVER (Node.js + Express + TS)              │
│  Helmet · CORS · Rate Limiter · Mongo Sanitize · Zod        │
│  JWT + RBAC Middleware · Winston/Structured Logger          │
│  Controllers → Services → Mongoose Models                   │
└──────┬────────────────────┬────────────────────┬────────────┘
       │                    │                    │
┌──────▼──────┐      ┌──────▼──────┐      ┌──────▼───────────┐
│  MongoDB    │      │ Cloudinary  │      │ Transactional    │
│  (Mongoose) │      │ (or Local   │      │ Email (SMTP /    │
│             │      │  Uploads)   │      │ Nodemailer)      │
└─────────────┘      └─────────────┘      └──────────────────┘
```

## 2. MongoDB Collections & Relationships

1. **Users** (`users`)
   - Roles: `customer`, `wholesale`, `admin`
   - Wholesale workflow: `wholesaleStatus` (`none`, `pending`, `approved`, `rejected`), `businessDetails` (companyName, gstNumber, taxId, businessType, address, city, state, postalCode)
   - Indexes: unique `email`, `role`, `wholesaleStatus`

2. **Categories** (`categories`)
   - Fields: `name`, `slug` (unique), `description`, `icon`, `image`, `sortOrder`, `isActive`

3. **VehicleModels** (`vehiclemodels`)
   - Fields: `name`, `slug` (unique), `category` (`bolero`, `eicher`, `heavy-lorry`, `commercial`), `brand`, `variants[]`, `description`, `showcaseOrder`, `heroKey` (`bolero` | `eicher` | `lorry`), `isFeatured`, `isActive`

4. **Products** (`products`)
   - Fields: `name`, `slug` (unique), `partNumber` (indexed), `oemReference`, `sku`, `category` (ref `Category`), `brand`, `description`, `shortDescription`, `images[]` ({url, alt, publicId}), `specifications[]` ({label, value}), `retailPrice` (nullable — never invented), `wholesalePrice` (nullable), `priceOnRequest` (boolean), `currency` (default `INR`), `pricingTiers[]` ({minQty, maxQty, unitPrice, label, isCustomQuote}), `minOrderQty`, `stockQty`, `lowStockThreshold`, `stockStatus` (`in_stock`, `low_stock`, `out_of_stock`, `on_request`), `hotspotKey` (optional link to 3D hero component hotspot), `isFeatured`, `isBestSeller`, `viewCount`, `soldCount`, `averageRating`, `reviewCount`, `isActive`
   - Text Index: `name`, `partNumber`, `oemReference`, `brand`, `description`

5. **VehicleCompatibility** (`vehiclecompatibilities`)
   - Junction collection mapping `product` (ref `Product`) ↔ `vehicleModel` (ref `VehicleModel`) + `variants[]`, `yearFrom`, `yearTo`, `engineSpec`, `notes`
   - Unique compound index: `{ product: 1, vehicleModel: 1 }`

6. **Orders** (`orders`)
   - Fields: `referenceNumber` (unique), `user` (optional ref `User`), `customerInfo`, `orderType` (`retail`, `wholesale`), `items[]` ({product, name, partNumber, qty, unitPrice, subtotal, isCustomQuote}), `subtotal`, `tax`, `total`, `paymentStatus` (`unpaid`, `pending`, `paid`, `refunded`), `paymentMethod`, `orderStatus` (`pending`, `confirmed`, `processing`, `dispatched`, `delivered`, `cancelled`), `notes`, `statusHistory[]`

7. **Enquiries** (`enquiries`)
   - Fields: `referenceNumber` (unique), `user` (optional ref `User`), `enquiryType` (`product`, `bulk`, `general`, `feedback`, `wholesale_application`), `customerName`, `email`, `phone`, `companyName`, `product` (optional ref), `quantity`, `message`, `status` (`new`, `in_review`, `responded`, `closed`), `adminResponse`, `source` (`website`, `whatsapp`, `hero_3d`)

8. **Quotations** (`quotations`)
   - Fields: `referenceNumber` (unique), `user` (ref `User` or guest contact), `companyName`, `email`, `phone`, `items[]` ({product, name, partNumber, requestedQty, quotedUnitPrice, lineTotal, notes}), `totalQuotedAmount`, `validUntil`, `status` (`pending`, `quoted`, `accepted`, `rejected`, `expired`), `customerNotes`, `adminNotes`, `statusHistory[]`

9. **Reviews** (`reviews`)
   - Fields: `product` (optional ref `Product`), `user` (optional ref `User`), `authorName`, `rating` (1–5), `title`, `comment`, `type` (`product`, `feedback`), `isApproved`, `isFeatured`

10. **Inventory** (`inventories`)
    - Immutable audit ledger of every stock movement: `product` (ref), `changeType` (`initial`, `restock`, `sale`, `adjustment`, `return`), `delta`, `previousQty`, `newQty`, `reason`, `performedBy` (ref `User`), `referenceId`

11. **Notifications** (`notifications`)
    - Admin & customer alerts: `recipient` (ref `User` or `null` for admin broadcast), `recipientRole`, `type` (`order`, `enquiry`, `quotation`, `low_stock`, `wholesale_request`, `review`), `title`, `message`, `link`, `isRead`

12. **SiteSettings** (`sitesettings` — singleton key `primary`)
    - Business name, tagline, phone, whatsappNumber, email, address, city, state, postalCode, workingHours, googleMapsEmbedUrl, googleAnalyticsId, socialLinks, defaultCurrency, heroTagline, footerNote, isConfigured.

13. **Banners** (`banners`) & **Testimonials** (`testimonials`)
    - Admin-managed homepage promotions and customer testimonials.

## 3. Security Architecture

- **Password Hashing:** `bcryptjs` with cost factor `12`.
- **JWT Auth:** Short-lived access tokens (`15m` default or configurable) + optional refresh token rotation, signed with `JWT_SECRET` from environment.
- **RBAC:** Middleware `protect` + `authorize('admin')` / `authorize('wholesale', 'admin')` strictly enforced on server routes.
- **Validation:** `zod` schemas validate body, query, and params before controllers run.
- **HTTP Hardening:** `helmet` (configured CSP-compatible headers), strict `cors` allowlist from `CLIENT_URL`, `express-rate-limit` (stricter limits on auth & enquiry submission).
- **NoSQL Injection Prevention:** Custom deep key sanitizer stripping keys starting with `$` or containing `.`.
- **File Upload Security:** `multer` memory/disk storage with strict MIME allowlist (`image/jpeg`, `image/png`, `image/webp`), extension check, and `5MB` file-size cap.
- **Error Handling:** Centralized error handler never leaks stack traces in production.
- **Environment Separation:** Zero secrets in frontend; `VITE_` variables contain only public client URLs/IDs.

## 4. Database Backup Strategy

1. **Automated Atlas Backups (Recommended Production):** Enable MongoDB Atlas Continuous Cloud Backups with point-in-time recovery.
2. **Scripted JSON/BSON Backups:** Run `npm run backup` inside `server/` (uses `src/scripts/backup.ts`) to dump timestamped JSON snapshots of every collection into `server/backups/`, suitable for cron / Windows Task Scheduler / GitHub Actions.
3. **Restore Testing:** Periodically verify backups against a staging cluster before schema migrations.
