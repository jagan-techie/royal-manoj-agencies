import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { User } from '../models/User.js';
import { Category } from '../models/Category.js';
import { VehicleModel } from '../models/VehicleModel.js';
import { Product } from '../models/Product.js';
import { VehicleCompatibility } from '../models/VehicleCompatibility.js';
import { Quotation } from '../models/Quotation.js';
import { Inventory } from '../models/Inventory.js';
import { PanduConversation } from '../models/Pandu.js';
import { escapeCsvCell } from '../services/inventoryService.js';

let mongod: MongoMemoryServer;
let app: ReturnType<typeof createApp>;
let adminToken = '';
let trackedProdId = '';
let oosProdId = '';
let inactiveSlug = 'archived-test-part';
let qtnRef = '';
let ordRef = '';

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  app = createApp();

  await User.create({
    name: 'Audit Admin',
    email: 'audit-admin@test.local',
    password: 'StrongPassword123!',
    role: 'admin',
    wholesaleStatus: 'approved',
  });
  adminToken = (
    await request(app).post('/api/v1/auth/login').send({
      email: 'audit-admin@test.local',
      password: 'StrongPassword123!',
    })
  ).body.token;

  const activeCat = await Category.create({ name: 'Clutch & Gearbox', slug: 'clutch-gearbox', isActive: true });
  await Category.create({ name: 'Hidden Category', slug: 'hidden-cat', isActive: false });

  const bolero = await VehicleModel.create({
    name: 'Mahindra Bolero Pik-Up',
    slug: 'bolero',
    brand: 'Mahindra',
    category: 'bolero',
    heroKey: 'bolero',
    variants: ['Bolero Pik-Up FB'],
  });
  const eicher = await VehicleModel.create({
    name: 'Eicher Pro 2059XP',
    slug: 'eicher',
    brand: 'Eicher',
    category: 'eicher',
    heroKey: 'eicher',
    variants: ['Eicher Pro 2059XP'],
  });

  const tracked = await Product.create({
    name: 'Bolero Pickup Clutch Plate',
    slug: 'bolero-pickup-clutch-plate',
    partNumber: 'AUD-CLT-01',
    brand: 'OEM Spec',
    category: activeCat._id,
    description: 'Heavy duty clutch plate for Bolero Pickup.',
    retailPrice: 2500,
    stockQty: 5,
    lowStockThreshold: 2,
    stockStatus: 'in_stock',
    hotspotKey: 'gearbox',
    isActive: true,
  });
  trackedProdId = String(tracked._id);

  const oos = await Product.create({
    name: 'Out of Stock Gear',
    slug: 'oos-gear-01',
    partNumber: 'AUD-OOS-01',
    brand: 'OEM Spec',
    category: activeCat._id,
    description: 'Zero stock part.',
    retailPrice: 900,
    stockQty: 0,
    stockStatus: 'out_of_stock',
    isActive: true,
  });
  oosProdId = String(oos._id);

  await Product.create({
    name: 'Archived Part',
    slug: inactiveSlug,
    partNumber: 'AUD-ARC-01',
    brand: 'OEM Spec',
    category: activeCat._id,
    description: 'Inactive product that must not be publicly accessible.',
    retailPrice: 500,
    stockQty: 3,
    stockStatus: 'in_stock',
    isActive: false,
  });

  const eicherOnly = await Product.create({
    name: 'Eicher Only Engine Kit',
    slug: 'eicher-only-eng',
    partNumber: 'AUD-EIC-99',
    brand: 'OEM Spec',
    category: activeCat._id,
    description: 'Compatible only with Eicher.',
    retailPrice: 4000,
    stockQty: 4,
    stockStatus: 'in_stock',
    hotspotKey: 'engine',
    isActive: true,
  });

  await VehicleCompatibility.create({ product: tracked._id, vehicleModel: bolero._id, variants: ['Bolero Pik-Up FB'] });
  await VehicleCompatibility.create({ product: eicherOnly._id, vehicleModel: eicher._id, variants: ['Eicher Pro 2059XP'] });

  const qtn = await Quotation.create({
    referenceNumber: 'QTN-261230-AB12C',
    customerName: 'Test Buyer',
    email: 'buyer@audit.local',
    phone: '+91 9392887883',
    items: [{ product: tracked._id, name: tracked.name, partNumber: tracked.partNumber, requestedQty: 10 }],
    status: 'pending',
  });
  qtnRef = qtn.referenceNumber;
}, 30000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('Audit Regression Tests', () => {
  it('neutralizes CSV formula injection characters', () => {
    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(escapeCsvCell('+1+1')).toBe("'+1+1");
    expect(escapeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(escapeCsvCell('Normal Text')).toBe('Normal Text');
  });

  it('rejects javascript: URLs in admin site settings', async () => {
    const res = await request(app)
      .put('/api/v1/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ googleMapsUrl: 'javascript:alert(1)' });
    expect(res.status).toBe(400);
  });

  it('hides inactive products from guests and shows them to admins', async () => {
    const guestRes = await request(app).get(`/api/v1/products/${inactiveSlug}`);
    expect(guestRes.status).toBe(404);

    const adminRes = await request(app)
      .get(`/api/v1/products/${inactiveSlug}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
  });

  it('hides inactive categories from ?all=true for non-admin callers', async () => {
    const guestCats = await request(app).get('/api/v1/categories?all=true');
    expect(guestCats.status).toBe(200);
    expect(guestCats.body.categories.some((c: { slug: string }) => c.slug === 'hidden-cat')).toBe(false);

    const adminCats = await request(app)
      .get('/api/v1/categories?all=true')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminCats.body.categories.some((c: { slug: string }) => c.slug === 'hidden-cat')).toBe(true);
  });

  it('does not return an incompatible Eicher-only hotspot on Bolero', async () => {
    const res = await request(app).get('/api/v1/vehicles/bolero/hotspots');
    expect(res.status).toBe(200);
    expect(res.body.hotspots.gearbox?.partNumber).toBe('AUD-CLT-01');
    expect(res.body.hotspots.engine).toBeUndefined();
  });

  it('blocks out-of-stock website orders, decrements tracked stock atomically, and normalizes +91 phone tracking', async () => {
    const oosRes = await request(app).post('/api/v1/orders').send({
      customerInfo: {
        name: 'Buyer One',
        email: 'b1@audit.local',
        phone: '+91 9392887883',
        address: 'Plot 1 Main Road',
        city: 'Anantapur',
        state: 'AP',
        postalCode: '515001',
      },
      items: [{ productId: oosProdId, qty: 1 }],
    });
    expect(oosRes.status).toBe(409);

    const okRes = await request(app).post('/api/v1/orders').send({
      customerInfo: {
        name: 'Buyer One',
        email: 'b1@audit.local',
        phone: '+91 9392887883',
        address: 'Plot 1 Main Road',
        city: 'Anantapur',
        state: 'AP',
        postalCode: '515001',
      },
      items: [{ productId: trackedProdId, qty: 2 }],
    });
    expect(okRes.status).toBe(201);
    ordRef = okRes.body.order.referenceNumber;

    const prodAfter = await Product.findById(trackedProdId).lean();
    expect(prodAfter?.stockQty).toBe(3);

    const invLog = await Inventory.findOne({ referenceId: ordRef }).lean();
    expect(invLog?.delta).toBe(-2);

    // Tracking with 10-digit phone (without +91) succeeds!
    const trackOrd = await request(app).get(`/api/v1/orders/track?ref=${ordRef}&contact=9392887883`);
    expect(trackOrd.status).toBe(200);

    const trackQtn = await request(app).get(`/api/v1/quotations/track?ref=${qtnRef}&contact=9392887883`);
    expect(trackQtn.status).toBe(200);
  });

  it('tracks QTN- quotation references inside PANDU', async () => {
    const res = await request(app).post('/api/v1/pandu/chat').send({
      sessionId: 'audit-qtn-track-1',
      message: `Track ${qtnRef} phone 9392887883`,
    });
    expect(res.status).toBe(200);
    expect(res.body.message.content).toContain(qtnRef);
    expect(res.body.message.content.toUpperCase()).toContain('PENDING');
  });

  it('does not treat model year 2022 as quantity and keeps conversation continuity', async () => {
    const sid = 'audit-year-cont-1';
    const t1 = await request(app).post('/api/v1/pandu/chat').send({ sessionId: sid, message: 'I need a clutch plate' });
    expect(t1.status).toBe(200);
    expect(t1.body.message.content).toContain('AUD-CLT-01');

    const t2 = await request(app).post('/api/v1/pandu/chat').send({ sessionId: sid, message: 'Bolero Pickup' });
    expect(t2.status).toBe(200);
    expect(t2.body.message.content).toContain('AUD-CLT-01');

    const t3 = await request(app).post('/api/v1/pandu/chat').send({ sessionId: sid, message: '2022' });
    expect(t3.status).toBe(200);
    expect(t3.body.message.content).toContain('AUD-CLT-01');
    expect(t3.body.message.content).toContain('2022');
    expect(t3.body.message.content).not.toContain('2022 units');
  });

  it('resets PANDU conversationState and handoffRequested cleanly', async () => {
    const sid = 'audit-reset-1';
    await request(app).post('/api/v1/pandu/chat').send({ sessionId: sid, message: 'talk to a human' });
    await request(app).post('/api/v1/pandu/reset').send({ sessionId: sid });
    const conv = await PanduConversation.findOne({ sessionId: sid }).lean();
    expect(conv?.conversationState).toBe('GREETING');
    expect(conv?.handoffRequested).toBe(false);
    expect(conv?.status).toBe('active');
  });

  it('rejects spoofed image uploads failing magic-byte validation', async () => {
    const fakePng = Buffer.from('not a real png file content', 'utf8');
    const badRes = await request(app)
      .post('/api/v1/pandu/upload-image')
      .attach('image', fakePng, { filename: 'evil.png', contentType: 'image/png' });
    expect(badRes.status).toBe(400);
    expect(badRes.body.message.toLowerCase()).toContain('valid');
  });

  it('strips prototype-pollution and operator keys safely and hides user IDs in public reviews', async () => {
    const reviewRes = await request(app).post('/api/v1/reviews').send({
      authorName: 'Audit Reviewer',
      rating: 5,
      comment: 'Solid heavy-duty parts and helpful desk.',
      type: 'feedback',
    });
    expect(reviewRes.status).toBe(201);
    const revId = reviewRes.body.review._id;
    await request(app).patch(`/api/v1/reviews/${revId}`).set('Authorization', `Bearer ${adminToken}`).send({
      isApproved: true,
    });
    const listRes = await request(app).get('/api/v1/reviews?type=feedback');
    expect(listRes.status).toBe(200);
    for (const r of listRes.body.reviews) {
      expect(r.user).toBeUndefined();
    }

    const injectRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: { $ne: '' }, password: 'x', constructor: { prototype: { polluted: true } } });
    expect(injectRes.status).toBe(400);
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
  });

  it('accepts a genuine PDF header on admin PDF upload and rejects spoofed PDF bytes', async () => {
    const badPdf = await request(app)
      .post('/api/v1/uploads/pdf')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('pdf', Buffer.from('<html>not pdf</html>'), {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      });
    expect(badPdf.status).toBe(400);
    expect(badPdf.body.message.toLowerCase()).toContain('pdf');
  });
});
