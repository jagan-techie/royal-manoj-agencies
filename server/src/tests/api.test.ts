import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { User } from '../models/User.js';

let mongod: MongoMemoryServer;
let app: ReturnType<typeof createApp>;
let adminToken = '';
let customerToken = '';
let categoryId = '';
let vehicleId = '';
let productId = '';
let productSlug = '';
let orderRef = '';
let quoteRef = '';

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  app = createApp();

  // Seed admin directly in test DB
  await User.create({
    name: 'Test Admin',
    email: 'admin@test.local',
    password: 'StrongPassword123!',
    role: 'admin',
    wholesaleStatus: 'approved',
  });
}, 30000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('Commercial Automotive Spare Parts API', () => {
  it('GET /api/v1/health reports dbConnected=true', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.dbConnected).toBe(true);
  });

  it('GET /api/v1/settings returns configured Royal Manoj Agencies details', async () => {
    const res = await request(app).get('/api/v1/settings');
    expect(res.status).toBe(200);
    expect(res.body.settings.isConfigured).toBe(true);
    expect(res.body.settings.businessName).toBe('Royal Manoj Agencies');
    expect(res.body.settings.ownerName).toBe('B. Manoj Kumar');
    expect(res.body.settings.phone).toBe('+91 9392887883');
    expect(res.body.settings.email).toBe('manojagencies.9392@gmail.com');
  });

  it('authenticates admin and protects admin routes from unauthenticated access', async () => {
    const denied = await request(app).get('/api/v1/admin/analytics');
    expect(denied.status).toBe(401);

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@test.local', password: 'StrongPassword123!' });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();
    adminToken = login.body.token;
  });

  it('registers a wholesale buyer as pending (not auto-approved)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Fleet Manager',
        email: 'buyer@fleet.local',
        password: 'BuyerPassword123!',
        phone: '9876543210',
        accountType: 'wholesale',
        businessDetails: {
          companyName: 'Highway Fleet Works',
          businessType: 'Workshop / Garage',
          city: 'Pune',
          state: 'MH',
        },
      });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('customer');
    expect(res.body.user.wholesaleStatus).toBe('pending');
    customerToken = res.body.token;

    // Customer cannot hit admin endpoints
    const forbidden = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(forbidden.status).toBe(403);
  });

  it('creates category, vehicle, and product with compatibility & pricing tiers', async () => {
    const cat = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Engine Parts', slug: 'engine-parts' });
    expect(cat.status).toBe(201);
    categoryId = cat.body.category._id;

    const veh = await request(app)
      .post('/api/v1/vehicles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Mahindra Bolero Pickup',
        brand: 'Mahindra',
        category: 'bolero',
        heroKey: 'bolero',
        variants: ['Bolero Pik-Up FB'],
      });
    expect(veh.status).toBe(201);
    vehicleId = veh.body.vehicle._id;

    const prod = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Bolero Engine Gasket Kit',
        partNumber: 'BLR-GSK-101',
        oemReference: 'OEM-101',
        category: categoryId,
        brand: 'OEM Spec',
        shortDescription: 'Overhaul gasket kit',
        description: 'Complete diesel engine gasket kit for Bolero Pickup.',
        retailPrice: 1200,
        wholesalePrice: 950,
        priceOnRequest: false,
        stockQty: 12,
        lowStockThreshold: 5,
        minOrderQty: 1,
        hotspotKey: 'engine',
        pricingTiers: [
          { minQty: 1, maxQty: 5, unitPrice: 1200, label: 'Retail' },
          { minQty: 6, maxQty: 20, unitPrice: 950, label: 'Wholesale' },
          { minQty: 21, maxQty: null, unitPrice: null, label: 'Bulk Quote', isCustomQuote: true },
        ],
        compatibility: [{ vehicleModelId: vehicleId, variants: ['Bolero Pik-Up FB'] }],
      });
    expect(prod.status).toBe(201);
    productId = prod.body.product._id;
    productSlug = prod.body.product.slug;
    expect(prod.body.product.stockStatus).toBe('in_stock');
  });

  it('supports search, vehicle filter, hotspot lookup, and product detail', async () => {
    const search = await request(app).get('/api/v1/products?q=BLR-GSK');
    expect(search.status).toBe(200);
    expect(search.body.products.length).toBe(1);

    const hotspot = await request(app).get('/api/v1/vehicles/bolero/hotspots');
    expect(hotspot.status).toBe(200);
    expect(hotspot.body.hotspots.engine.partNumber).toBe('BLR-GSK-101');

    const detail = await request(app).get(`/api/v1/products/${productSlug}`);
    expect(detail.status).toBe(200);
    expect(detail.body.product.compatibility.length).toBe(1);
  });

  it('calculates order pricing server-side using tier matrix & supports tracking', async () => {
    const ord = await request(app)
      .post('/api/v1/orders')
      .send({
        orderType: 'wholesale',
        customerInfo: {
          name: 'Fleet Manager',
          email: 'buyer@fleet.local',
          phone: '9876543210',
          address: 'Plot 12 Industrial Area',
          city: 'Pune',
          state: 'MH',
          postalCode: '411001',
        },
        items: [{ productId, qty: 10 }],
      });
    expect(ord.status).toBe(201);
    expect(ord.body.order.subtotal).toBe(9500); // 10 × 950 wholesale tier
    orderRef = ord.body.order.referenceNumber;

    const tracked = await request(app).get(
      `/api/v1/orders/track?ref=${orderRef}&contact=buyer@fleet.local`
    );
    expect(tracked.status).toBe(200);
    expect(tracked.body.order.referenceNumber).toBe(orderRef);

    const badTrack = await request(app).get(
      `/api/v1/orders/track?ref=${orderRef}&contact=wrong@email.com`
    );
    expect(badTrack.status).toBe(403);
  });

  it('handles enquiry submission, bulk quotation workflow, and admin analytics', async () => {
    const enq = await request(app).post('/api/v1/enquiries').send({
      enquiryType: 'product',
      customerType: 'wholesale',
      customerName: 'Mechanic Workshop',
      email: 'shop@test.local',
      phone: '9123456780',
      productName: 'Bolero Engine Gasket Kit',
      message: 'Need stock availability for 25 kits.',
    });
    expect(enq.status).toBe(201);
    expect(enq.body.enquiry.referenceNumber).toMatch(/^ENQ-/);

    const qtn = await request(app)
      .post('/api/v1/quotations')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        customerName: 'Fleet Manager',
        companyName: 'Highway Fleet Works',
        email: 'buyer@fleet.local',
        phone: '9876543210',
        items: [{ productId, name: 'Bolero Engine Gasket Kit', requestedQty: 30 }],
      });
    expect(qtn.status).toBe(201);
    quoteRef = qtn.body.quotation.referenceNumber;
    const quoteId = qtn.body.quotation._id;

    // Admin quotes custom price
    const quoted = await request(app)
      .patch(`/api/v1/quotations/${quoteId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'quoted',
        adminNotes: 'Bulk rate valid for 14 days',
        items: [{ product: productId, name: 'Bolero Engine Gasket Kit', requestedQty: 30, quotedUnitPrice: 880 }],
      });
    expect(quoted.status).toBe(200);
    expect(quoted.body.quotation.totalQuotedAmount).toBe(26400);

    // Buyer accepts quotation
    const accepted = await request(app)
      .patch(`/api/v1/quotations/${quoteId}/respond`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ decision: 'accepted' });
    expect(accepted.status).toBe(200);
    expect(accepted.body.quotation.status).toBe('accepted');

    // Verify analytics & CSV export
    const analytics = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(analytics.status).toBe(200);
    expect(analytics.body.analytics.totalProducts).toBe(1);
    expect(analytics.body.analytics.totalOrders).toBe(1);
    expect(analytics.body.analytics.totalEnquiries).toBe(1);
    expect(analytics.body.analytics.totalQuotations).toBe(1);
    expect(quoteRef).toMatch(/^QTN-/);

    const csv = await request(app)
      .get('/api/v1/orders/export/csv')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csv.status).toBe(200);
    expect(csv.text).toContain(orderRef);
  });
});
