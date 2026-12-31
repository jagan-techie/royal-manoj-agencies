import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { SiteSettings } from '../models/SiteSettings.js';
import { User } from '../models/User.js';
import { Category } from '../models/Category.js';
import { VehicleModel } from '../models/VehicleModel.js';
import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { VehicleCompatibility } from '../models/VehicleCompatibility.js';
import { createOrderFromPandu } from '../pandu/pandu.tools.js';

let mongod: MongoMemoryServer;
let app: ReturnType<typeof createApp>;
let adminToken = '';
let customerAToken = '';
let customerBToken = '';
let clutchId = '';
let oosId = '';
let bookedOrderRef = '';

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  app = createApp();

  await SiteSettings.create({
    key: 'primary',
    businessName: 'Royal Manoj Agencies',
    ownerName: 'B. Manoj',
    phone: '+91 9392887883',
    whatsappNumber: '919392887883',
    email: 'manojagencies.9392@gmail.com',
    isConfigured: true,
  });

  await User.create([
    {
      name: 'Pandu2 Admin',
      email: 'p2-admin@test.local',
      password: 'StrongPassword123!',
      role: 'admin',
      wholesaleStatus: 'approved',
    },
    {
      name: 'Ramesh Workshop',
      email: 'ramesh@test.local',
      password: 'StrongPassword123!',
      role: 'customer',
      phone: '9876543210',
      wholesaleStatus: 'none',
    },
    {
      name: 'Suresh Fleet',
      email: 'suresh@test.local',
      password: 'StrongPassword123!',
      role: 'customer',
      phone: '9123456789',
      wholesaleStatus: 'none',
    },
  ]);

  adminToken = (
    await request(app).post('/api/v1/auth/login').send({
      email: 'p2-admin@test.local',
      password: 'StrongPassword123!',
    })
  ).body.token;

  customerAToken = (
    await request(app).post('/api/v1/auth/login').send({
      email: 'ramesh@test.local',
      password: 'StrongPassword123!',
    })
  ).body.token;

  customerBToken = (
    await request(app).post('/api/v1/auth/login').send({
      email: 'suresh@test.local',
      password: 'StrongPassword123!',
    })
  ).body.token;

  const [catClutch, catFilter] = await Category.insertMany([
    { name: 'Clutch & Gearbox', slug: 'clutch-gearbox' },
    { name: 'Filters', slug: 'filters' },
  ]);

  const vehBolero = await VehicleModel.create({
    name: 'Mahindra Bolero Pik-Up',
    slug: 'bolero',
    brand: 'Mahindra',
    category: 'bolero',
    variants: ['Bolero Pik-Up FB'],
  });

  const [clutch, oosPart] = await Product.insertMany([
    {
      name: 'Bolero Pickup Clutch Plate Assembly',
      slug: 'bolero-clutch-p2',
      partNumber: 'GBX-CLT-P2',
      oemReference: 'OEM-BOL-P2',
      brand: 'OEM Spec',
      category: catClutch._id,
      description: 'Heavy duty clutch plate assembly for Bolero Pickup.',
      retailPrice: 3000,
      wholesalePrice: 2600,
      minOrderQty: 1,
      stockQty: 10,
      stockStatus: 'in_stock',
      isActive: true,
    },
    {
      name: 'Out Of Stock Air Filter',
      slug: 'oos-air-filter-p2',
      partNumber: 'FLT-OOS-001',
      brand: 'OEM Spec',
      category: catFilter._id,
      description: 'Currently unavailable air filter.',
      retailPrice: 650,
      minOrderQty: 1,
      stockQty: 0,
      stockStatus: 'out_of_stock',
      isActive: true,
    },
  ]);

  clutchId = String(clutch._id);
  oosId = String(oosPart._id);

  await VehicleCompatibility.create({
    product: clutch._id,
    vehicleModel: vehBolero._id,
    variants: ['Bolero Pik-Up FB'],
  });
}, 30000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

async function chat(sessionId: string, message: string, token?: string) {
  let req = request(app).post('/api/v1/pandu/chat');
  if (token) req = req.set('Authorization', `Bearer ${token}`);
  const res = await req.send({ sessionId, message });
  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
  return res.body.message as { content: string; toolsUsed?: string[]; quickReplies?: string[] };
}

describe('PANDU AI 2.0 — Complete Sales, Order Booking & CRM Suite', () => {
  it('greets first-time guests and returning authenticated customers distinctly', async () => {
    const guest = await chat('p2-greet-guest', 'hello');
    expect(guest.content).toContain('Welcome to Royal Manoj Agencies');

    const returning = await chat('p2-greet-ret', 'hello', customerAToken);
    expect(returning.content).toContain('Welcome back');
    expect(returning.content).toContain('Ramesh Workshop');
  });

  it('completes full end-to-end order booking with explicit confirmation & atomic stock decrement', async () => {
    const sid = 'p2-order-flow-001';

    // 1. Discover product
    const search = await chat(sid, 'GBX-CLT-P2', customerAToken);
    expect(search.content).toContain('GBX-CLT-P2');

    // 2. Start order flow (prefills Ramesh's name & phone!)
    const start = await chat(sid, 'order this', customerAToken);
    expect(start.content.toLowerCase()).toContain('how many pieces');

    // 3. Give quantity -> asks for address
    const afterQty = await chat(sid, '2', customerAToken);
    expect(afterQty.content.toLowerCase()).toContain('delivery address');

    // 4. Give address -> asks for city, state, PIN
    const afterAddr = await chat(sid, '14 Main Auto Nagar Road', customerAToken);
    expect(afterAddr.content.toLowerCase()).toContain('pin code');

    // 5. Give city/state/PIN -> presents full Order Summary (NOT booked yet!)
    const summary = await chat(sid, 'Anantapur, Andhra Pradesh, 515001', customerAToken);
    expect(summary.content).toContain('PRODUCT:');
    expect(summary.content).toContain('GBX-CLT-P2');
    expect(summary.content).toContain('6,000'); // 2 × ₹3,000
    expect(summary.quickReplies).toContain('Confirm Order');

    // Verify order NOT created before explicit confirmation
    expect(await Order.countDocuments({ source: 'pandu_ai' })).toBe(0);

    // 6. Explicit Confirm Order -> creates real Order in MongoDB & decrements stock 10 -> 8
    const confirmed = await chat(sid, 'Confirm Order', customerAToken);
    expect(confirmed.content).toContain('ORD-');
    expect(confirmed.content).toContain('successfully booked');

    const orders = await Order.find({ source: 'pandu_ai' }).lean();
    expect(orders.length).toBe(1);
    bookedOrderRef = orders[0].referenceNumber;
    expect(orders[0].total).toBe(6000);

    const updatedProd = await Product.findById(clutchId).lean();
    expect(updatedProd?.stockQty).toBe(8);
  });

  it('prevents duplicate orders using idempotencyKey', async () => {
    const idemKey = 'test-idem-key-12345';
    const payload = {
      idempotencyKey: idemKey,
      items: [{ productId: clutchId, qty: 1 }],
      customerName: 'Dup Tester',
      phone: '9988776655',
      address: '22 Ring Road',
      city: 'Anantapur',
      state: 'Andhra Pradesh',
      postalCode: '515001',
      confirmed: true,
    };

    const first = await createOrderFromPandu(payload, { sessionId: 'dup-1' });
    const second = await createOrderFromPandu(payload, { sessionId: 'dup-1' });

    expect(first.created).toBe(true);
    expect(first.duplicatePrevented).toBe(false);
    expect(second.created).toBe(true);
    expect(second.duplicatePrevented).toBe(true);
    expect(second.referenceNumber).toBe(first.referenceNumber);

    // Stock decremented ONCE only (8 -> 7)
    const prod = await Product.findById(clutchId).lean();
    expect(prod?.stockQty).toBe(7);
  });

  it('refuses out-of-stock orders honestly and offers alternatives/handoff', async () => {
    const sid = 'p2-oos-001';
    await chat(sid, 'FLT-OOS-001');
    const resp = await chat(sid, 'order this');
    expect(resp.content.toLowerCase()).toContain('out of stock');
  });

  it('detects stock change during checkout and refuses to oversell', async () => {
    const res = await createOrderFromPandu(
      {
        idempotencyKey: 'test-oversell-key-999',
        items: [{ productId: clutchId, qty: 50 }], // Only 7 available!
        customerName: 'Heavy Buyer',
        phone: '9000000001',
        address: 'Plot 5 Industrial Area',
        city: 'Anantapur',
        state: 'Andhra Pradesh',
        postalCode: '515001',
        confirmed: true,
      },
      { sessionId: 'oversell-1' }
    );
    expect(res.created).toBe(false);
    expect(res.reason).toBe('stock_changed');
    expect(res.availableQty).toBe(7);
  });

  it('enforces strict cross-customer privacy on order history', async () => {
    const histA = await chat('p2-hist-a', 'my orders', customerAToken);
    expect(histA.content).toContain(bookedOrderRef);

    const histB = await chat('p2-hist-b', 'my orders', customerBToken);
    expect(histB.content).not.toContain(bookedOrderRef);
    expect(histB.content.toLowerCase()).toContain("don't have any past orders");
  });

  it('escalates complaints and payment failures without falsely claiming payment success', async () => {
    const r = await chat('p2-payfail-001', 'My payment failed and money deducted from UPI!');
    expect(r.content).toContain('9392887883');
    expect(r.content.toLowerCase()).toContain('never confirm a payment as successful');
  });

  it('handles closing gratitude politely', async () => {
    const r = await chat('p2-thanks-001', 'Thank you');
    expect(r.content.toLowerCase()).toContain('thank you');
  });

  it('reports PANDU 2.0 sales analytics (ordersCreatedViaPandu) to Admin', async () => {
    const res = await request(app)
      .get('/api/v1/pandu/admin/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.analytics.ordersCreatedViaPandu).toBeGreaterThanOrEqual(2);
    expect(res.body.analytics.stateBreakdown).toBeTruthy();
  });
});
