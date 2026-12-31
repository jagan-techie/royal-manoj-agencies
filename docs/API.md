# REST API DOCUMENTATION (`/api/v1`)

Base URL: `http://localhost:5000/api/v1` (configure via `VITE_API_URL`)

## Health
- `GET /health` — Server status & database connectivity check.

## Auth (`/auth`)
- `POST /auth/register` — Register retail or wholesale customer account.
- `POST /auth/login` — Authenticate & receive JWT + user profile.
- `GET /auth/me` *(Auth)* — Current user profile & wholesale status.
- `PUT /auth/me` *(Auth)* — Update profile or business details.
- `POST /auth/wholesale-apply` *(Auth)* — Submit/resubmit wholesale buyer application.

## Public Settings & CMS (`/settings`)
- `GET /settings` — Public business settings, active banners, featured testimonials.
- `PUT /settings` *(Admin)* — Update business contact details, hours, Maps embed, WhatsApp number, etc.
- `GET /settings/banners` / `POST /settings/banners` / `PUT /settings/banners/:id` / `DELETE /settings/banners/:id` *(Admin write)*
- `GET /settings/testimonials` / `POST /settings/testimonials` / `PUT /settings/testimonials/:id` / `DELETE /settings/testimonials/:id` *(Admin write)*

## Categories (`/categories`)
- `GET /categories` — List active categories (includes product counts).
- `POST /categories` *(Admin)* — Create category.
- `PUT /categories/:id` *(Admin)* — Update category.
- `DELETE /categories/:id` *(Admin)* — Delete/deactivate category.

## Vehicle Models (`/vehicles`)
- `GET /vehicles` — List vehicle models & variants (supports `?category=`).
- `GET /vehicles/:slug/hotspots` — Fetch 3D showcase hotspot products mapped to a vehicle.
- `POST /vehicles` *(Admin)* — Create vehicle model.
- `PUT /vehicles/:id` *(Admin)* — Update vehicle model.
- `DELETE /vehicles/:id` *(Admin)* — Delete vehicle model.

## Products (`/products`)
- `GET /products` — Paginated catalog search/filter (`q`, `category`, `vehicle`, `variant`, `brand`, `minPrice`, `maxPrice`, `stockStatus`, `featured`, `bestSeller`, `sort`, `page`, `limit`).
- `GET /products/brands` — Distinct product brands for filter dropdown.
- `GET /products/hotspots` — Products assigned to 3D hero component hotspot keys.
- `GET /products/:slugOrId` — Full product details, compatibility matrix, related products (increments `viewCount`).
- `POST /products` *(Admin)* — Create product + compatibility entries + initial inventory record.
- `PUT /products/:id` *(Admin)* — Update product + compatibility entries.
- `DELETE /products/:id` *(Admin)* — Delete product.
- `PATCH /products/:id/stock` *(Admin)* — Adjust stock qty with immutable `Inventory` audit log.

## Uploads (`/uploads`)
- `POST /uploads/image` *(Admin)* — Multipart image upload (`image` field, JPG/PNG/WEBP ≤ 5MB). Uploads to Cloudinary when configured, otherwise saves safely to local `/uploads`.

## Cart & Orders (`/orders`)
- `POST /orders` — Submit retail or wholesale order request (server recalculates tier prices from DB).
- `GET /orders/track?ref=REF&contact=EMAIL_OR_PHONE` — Public reference tracking.
- `GET /orders/mine` *(Auth)* — Logged-in customer's orders.
- `GET /orders` *(Admin)* — List all orders (filters: `status`, `orderType`, `q`).
- `PATCH /orders/:id/status` *(Admin)* — Update order/payment status & log history.
- `GET /orders/export/csv` *(Admin)* — Export orders as CSV.

## Enquiries (`/enquiries`)
- `POST /enquiries` — Submit product, bulk, general, or feedback enquiry (rate-limited, triggers email notification if SMTP configured).
- `GET /enquiries/mine` *(Auth)* — Customer's enquiries.
- `GET /enquiries` *(Admin)* — List enquiries.
- `PATCH /enquiries/:id` *(Admin)* — Update status & record response.
- `GET /enquiries/export/csv` *(Admin)* — Export enquiries as CSV.

## Quotations (`/quotations`)
- `POST /quotations` — Submit bulk quotation request (multiple products + quantities).
- `GET /quotations/track?ref=REF&contact=EMAIL_OR_PHONE` — Public reference tracking.
- `GET /quotations/mine` *(Auth)* — Logged-in customer's quotations.
- `GET /quotations` *(Admin)* — List all quotations.
- `PATCH /quotations/:id` *(Admin)* — Send custom unit prices, validity date, notes, or status update.
- `PATCH /quotations/:id/respond` *(Auth/owner)* — Customer accepts or rejects a quoted proposal.

## Reviews & Feedback (`/reviews`)
- `GET /reviews?productId=...` — Approved reviews for a product or general site feedback.
- `POST /reviews` — Submit product review or customer feedback (pending moderation or auto-approved per config).
- `GET /reviews/admin` *(Admin)* — All reviews for moderation.
- `PATCH /reviews/:id` *(Admin)* — Approve/hide/feature review.
- `DELETE /reviews/:id` *(Admin)* — Delete review.

## Admin & Analytics (`/admin`)
- `GET /admin/analytics` *(Admin)* — KPI counts, verified revenue, best sellers, low-stock products, monthly sales trend, wholesale vs retail enquiries.
- `GET /admin/customers` *(Admin)* — Registered customers list.
- `PATCH /admin/customers/:id/wholesale` *(Admin)* — Approve/reject wholesale account status & role.
- `GET /admin/inventory` *(Admin)* — Inventory audit log + low-stock products.
- `GET /admin/notifications` *(Admin)* — Admin notifications feed.
- `PATCH /admin/notifications/:id/read` *(Admin)* — Mark notification read.
