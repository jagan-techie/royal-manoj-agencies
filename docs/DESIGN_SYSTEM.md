# DESIGN SYSTEM & UI/UX SPECIFICATION
## Heavy-Duty Commercial Vehicle Spare Parts Platform

**Version:** 1.0  
**Design Direction:** Luxury Automotive Configurator × Industrial Precision Engineering  
**Theme:** Matte Black / Charcoal · Metallic Orange · Silver & White  

---

## 1. Visual Philosophy

This platform avoids generic white-background e-commerce templates. It borrows from high-end automotive configurators (Porsche, Polestar, Volvo Trucks) and precision industrial interfaces:

- **Obsidian depth** — Layered matte charcoal surfaces (`#0A0B0D` → `#121418` → `#1A1D23`) instead of flat black.
- **Controlled energy** — Metallic orange (`#FF5A1F` → `#E8470F`) reserved exclusively for primary CTAs, active hotspots, stock highlights, and focus rings.
- **Precision typography** — Condensed geometric display headings paired with razor-sharp sans-serif body and tabular monospace part numbers/OEM codes.
- **Tactile glass** — Translucent dark glass cards (`rgba(18, 20, 24, 0.78)` with `backdrop-filter: blur(18px)` and `1px` specular silver border `rgba(255, 255, 255, 0.08)`).
- **Zero visual clutter** — Generous whitespace, deliberate single-purpose motion, strict alignment to an 8px spatial grid.

---

## 2. Color Tokens

| Token | Value | Usage |
|-------|-------|-------|
| `--bg-void` | `#08090B` | Global page background, 3D stage floor |
| `--bg-surface` | `#101216` | Section alternating backgrounds, drawers |
| `--bg-elevated` | `#171A21` | Cards, tables, dropdowns, modals |
| `--bg-glass` | `rgba(18, 20, 26, 0.76)` | Floating HUD cards, navbar, hotspot popover |
| `--accent-orange` | `#FF5A1F` | Primary CTA, active hotspot ring, active tab |
| `--accent-orange-hover` | `#FF7138` | Hover state for primary actions |
| `--accent-orange-deep` | `#C83C0C` | Gradient stop / metallic bevel depth |
| `--accent-amber` | `#F59E0B` | Low-stock warning, pending quotation status |
| `--accent-emerald` | `#10B981` | In-stock indicator, approved wholesale status |
| `--accent-crimson` | `#EF4444` | Out-of-stock indicator, validation errors |
| `--text-primary` | `#F4F5F7` | Primary headings & high-contrast copy |
| `--text-secondary` | `#A5ABB8` | Body text, descriptions, metadata |
| `--text-muted` | `#6A7180` | Placeholders, disabled text, footnotes |
| `--silver` | `#C9CFD9` | Subtle icons, borders, metallic labels |
| `--border-subtle` | `rgba(255, 255, 255, 0.08)` | Default card/table hairline dividers |
| `--border-strong` | `rgba(255, 255, 255, 0.16)` | Hover/focused panel borders |
| `--border-accent` | `rgba(255, 90, 31, 0.45)` | Selected hotspot, active filter chips |

---

## 3. Typography

- **Display Font:** `Barlow Condensed` (600, 700, 800) — engineered, automotive industrial presence for hero headlines, vehicle titles, and KPI numerals.
- **UI & Body Font:** `Inter` (400, 500, 600, 700) — clean readability for catalog specs, forms, tables, and navigation.
- **Technical Mono Font:** `JetBrains Mono` (400, 500, 600) — OEM reference numbers, part numbers, prices (`tabular-nums`), and quotation IDs.

| Scale | Font | Size (Desktop → Mobile) | Tracking | Line Height |
|-------|------|-------------------------|----------|-------------|
| Hero Title | Barlow Condensed | `clamp(2.8rem, 6vw, 5.5rem)` | `-0.02em` | `0.95` |
| Section Title | Barlow Condensed | `clamp(2rem, 3.5vw, 3.25rem)` | `-0.015em` | `1.05` |
| Card Title | Inter / Barlow | `1.125rem` | `-0.01em` | `1.3` |
| Body | Inter | `0.9375rem` (15px) | `0` | `1.6` |
| Caption / Label | Inter | `0.75rem` (12px) | `0.08em` uppercase | `1.4` |
| Part Number | JetBrains Mono | `0.75rem` (12px) | `0.04em` | `1.2` |

---

## 4. Layout & Spatial Grid

- **Container Max Width:** `1360px` with responsive padding (`16px` mobile, `24px` tablet, `40px` desktop).
- **Spacing System:** Strict 4px/8px grid (`4, 8, 12, 16, 24, 32, 48, 64, 96, 128`).
- **Breakpoints:**
  - Mobile: `< 640px` (single column, bottom sheet modals, touch hotspot carousel)
  - Tablet: `640px – 1023px` (2-column product grid, collapsible filter drawer)
  - Desktop: `1024px – 1279px` (3-column product grid, persistent sidebar filters)
  - Wide: `≥ 1280px` (full cinematic 3D stage, 4-column catalog grid)
- **Border Radius:** `2px` (technical tags), `8px` (inputs/buttons), `14px` (cards/panels), `20px` (hero glass overlays/modals), `9999px` (pills/hotspot pulses).

---

## 5. Elevation, Shadows & Glassmorphism

- **Specular Highlight Border:** `border: 1px solid rgba(255,255,255,0.08)` with top-edge inset highlight `inset 0 1px 0 rgba(255,255,255,0.06)`.
- **Orange Glow Accent:** `0 0 28px -6px rgba(255, 90, 31, 0.45)` — applied only to primary CTAs on hover and active 3D hotspot pins.
- **Floating Glass Panel:** `background: rgba(16, 18, 22, 0.78); backdrop-filter: blur(18px); box-shadow: 0 20px 60px rgba(0, 0, 0, 0.55)`.

---

## 6. Core Page Wireframes & Flows

### A. Homepage (`/`)
1. **Top Navigation Bar** — Fixed glass header with Brand Wordmark (configurable), compact search trigger, main nav (`Showroom`, `Catalog`, `Wholesale`, `Track Order`, `Contact`), Cart badge, Account menu, Admin link (role-gated).
2. **Full-Screen 3D Interactive Hero (GSAP ScrollTrigger Horizontal Track)** —
   - Pinned `100vh` viewport across `300vh` scroll distance.
   - 3 genuine procedural 3D PBR commercial vehicles:
     1. **Mahindra Bolero Pickup / Goods Vehicle**
     2. **Eicher Commercial Truck**
     3. **Heavy Duty Lorry**
   - Smooth camera pan/dolly + vehicle lighting shift as user scrolls vertically.
   - Vehicle HUD overlay: Vehicle Name, Category, Short Description, **Explore Spare Parts** CTA, quick vehicle step indicator (`01 / 02 / 03`).
   - Interactive raycasted 3D component hotspots (`Engine Assembly`, `Front Wheel Assembly`, `Brake System`, `Suspension & Leaf Springs`, `Gearbox & Transmission`, `Radiator & Cooling`, `Steering System`, `Cabin & Body`, `Filters & Exhaust`, `Electrical & Lamps`).
   - Hover (desktop) / Tap (mobile): Emissive orange mesh highlight + dynamic Glass Info Card showing real DB-configured part name, price/range (or `"Price on Request"`), live stock status, **View Details**, and **Enquire Now**.
   - **Mobile & Low-Power Fallback**: Lightweight adaptive DPR, simplified lighting, touch-friendly horizontal vehicle switcher + clickable hotspot strip, and CSS 3D fallback if WebGL is unavailable.
3. **Vehicle Compatibility Finder Bar** — Category → Model → Variant selectors jumping directly to filtered catalog.
4. **Vehicle Categories Grid** — Mahindra Bolero & Pickup, Eicher Commercial, Heavy Trucks & Lorries, Universal/Compatible Parts.
5. **Component Categories Strip** — Engine, Clutch & Gearbox, Brakes, Suspension, Steering, Electrical, Filters, Body, Cooling, Transmission, Accessories.
6. **Featured & Best-Selling Spare Parts** — Live DB queries with skeleton loading & honest empty states.
7. **Wholesale Benefits & Tiered Pricing Explainer** — Visualizes admin-configurable quantity tiers (e.g., Retail, Wholesale, Bulk Quote).
8. **Why Choose Us / Trust Pillars** — Industrial engineering specs, OEM accuracy, pan-fleet coverage.
9. **Customer Testimonials** — Admin-managed verified reviews (hidden gracefully when none exist).
10. **Brands & Compatibility Marquee** — Configured vehicle lines and compatible part families.
11. **Contact Strip, WhatsApp CTA & Professional Footer** — Driven strictly by Admin-configured `SiteSettings`.

### B. Product Catalog (`/catalog`)
- Dual search (Name + Part/OEM number + Vehicle model).
- Faceted filters (Vehicle Model, Category, Brand, Price Range, Stock Status).
- Sort (Newest, Price Low→High, Price High→Low, Popularity).
- Grid / List view toggle with animated layout transition.
- URL query parameter syncing for SEO & shareable filtered views.
- Pagination & skeleton loading states.

### C. Product Detail Page (`/products/:slug`)
- Multi-image gallery with hover/modal zoom.
- Product Name, OEM / Part Number (`JetBrains Mono` with copy button), Brand, Category.
- Stock status badge (`In Stock`, `Low Stock`, `Out of Stock`, `Check Availability`).
- Live pricing & configurable quantity tier matrix (Retail / Wholesale / Bulk Quotation).
- Minimum Order Quantity (MOQ) indicator & wholesale buyer lock/badge where applicable.
- Compatible vehicle models/variants table.
- Technical specifications key-value table.
- Quantity selector with live tier calculation → **Add to Cart**, **Enquire Now**, **WhatsApp Enquiry** (pre-filled message).
- Customer Reviews & Rating submission.
- Related Compatible Products & Recently Viewed carousel.

### D. Wholesale Customer Portal (`/wholesale`)
- Wholesale buyer registration form with business name, GST/Tax ID, address, phone, vehicle focus.
- Account status tracker (`Pending Approval`, `Approved`, `Rejected`).
- Approved buyers see wholesale pricing across the entire site.
- Multi-product **Bulk Quotation Request Builder** (search/add products, enter quantities, notes).
- Quotation history table with status badges (`Pending`, `Quoted`, `Accepted`, `Rejected`, `Expired`) and itemized admin quotes.
- Previous enquiries and orders history.

### E. Shopping Cart & Order/Quotation Submission (`/cart`)
- Quantity controls honoring MOQ and real-time tier recalculation.
- Toggle between **Place Order Request** and **Request Bulk Quotation**.
- Customer & shipping details form with server-side validation.
- Reference number confirmation & WhatsApp handoff.

### F. Order & Quotation Tracking (`/track`)
- Public lookup by Reference Number + Email/Phone OR authenticated history list.
- Visual status timeline (`Pending` → `Confirmed` → `Processing` → `Dispatched` → `Delivered` / `Quoted`).

### G. Contact & Feedback Page (`/contact`)
- Click-to-call, WhatsApp, Email, Business Address, Working Hours — strictly from `SiteSettings` (neutral unconfigured prompt if admin hasn't populated them yet).
- Embedded Google Maps iframe when configured.
- Contact / Enquiry form with confirmation notification & email dispatch.
- Customer feedback & suggestion form.

### H. Admin Dashboard (`/admin`) — RBAC Protected (`admin` role)
- **Analytics Overview**: Total Products, Total Orders, Total Enquiries, Verified Revenue (only from paid/completed payment records), Best-Selling Parts, Low-Stock Alerts, Monthly Sales Trend chart, Wholesale vs Retail Enquiries chart.
- **Products Manager**: Full CRUD, multi-image upload (Cloudinary or local fallback), OEM/part numbers, retail & wholesale price, configurable quantity pricing tiers, vehicle compatibility matrix, featured/best-seller flags, stock updates.
- **Categories & Vehicles Manager**: CRUD for categories, vehicle models, and variants.
- **Orders, Enquiries & Quotations**: Status workflow transitions, custom quotation pricing builder, invoice/quote preview, customer notes, CSV export.
- **Customers Manager**: Approve/reject/suspend wholesale accounts, assign pricing tier role, inspect customer enquiry history.
- **Inventory & Alerts**: Stock adjustment log, low-stock threshold alerts, quick restock actions.
- **CMS & Settings**: Manage Homepage Banners, Featured Products, Testimonials, and Business Contact Settings (Phone, WhatsApp, Email, Address, Hours, Maps Embed, Social Links).

---

## 7. Reusable Component Inventory

- **Primitives:** `Button` (`primary`, `secondary`, `ghost`, `danger`, `whatsapp`), `Input`, `Textarea`, `Select`, `Badge`, `Card`, `GlassPanel`, `Modal`, `ConfirmDialog`, `Skeleton`, `EmptyState`, `ErrorState`, `Toast`.
- **Navigation:** `Navbar`, `MobileDrawer`, `Footer`, `Breadcrumbs`, `Pagination`.
- **Domain:** `ProductCard`, `ProductListRow`, `VehicleFinder`, `ImageGalleryZoom`, `PriceTierTable`, `StatusTimeline`, `HotspotCard`, `StockBadge`.
- **3D:** `VehicleScene3D`, `BoleroPickupModel`, `EicherTruckModel`, `HeavyLorryModel`, `Hero3DShowcase`, `MobileHeroFallback`, `WebGLErrorBoundary`.

---

## 8. Accessibility & Performance Guidelines

- Minimum contrast ratio `4.5:1` for body text (`#A5ABB8` on `#0A0B0D` ≈ `8.4:1`).
- Full keyboard navigation for modals, dropdowns, hotspot selector buttons, and catalog filters.
- `prefers-reduced-motion` honored by disabling parallax camera drift and GSAP scrub animations.
- 3D Canvas caps DPR (`[1, 2]` desktop, `[1, 1.25]` mobile), pauses off-screen rendering where possible, and provides an instant interactive fallback when WebGL context fails or on low-memory devices.
- Lazy-loaded routes (`React.lazy` + `Suspense`) for Admin Dashboard and heavy 3D chunks.

---

## 9. Figma Handoff Note

No Figma MCP integration is currently connected in this workspace. This document serves as the complete, executable UI/UX design specification so every token, spacing unit, component variant, and page layout stays 100% consistent across implementation. If you later connect Figma, map the CSS custom properties in `client/src/index.css` directly to Figma Variables.
