import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { SiteSettings } from '../models/SiteSettings.js';
import { Category } from '../models/Category.js';
import { VehicleModel } from '../models/VehicleModel.js';
import { Product } from '../models/Product.js';
import { VehicleCompatibility } from '../models/VehicleCompatibility.js';

let mongod: MongoMemoryServer;
let app: ReturnType<typeof createApp>;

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
    googleMapsUrl: 'https://maps.app.goo.gl/VkHfWBMWoMkRbAf89',
    latitude: 14.6875583,
    longitude: 77.5839824,
    isConfigured: true,
  });

  const [catClutch, catFilter, catBrake] = await Category.insertMany([
    { name: 'Clutch & Gearbox', slug: 'clutch-gearbox' },
    { name: 'Filters', slug: 'filters' },
    { name: 'Brake Systems', slug: 'brake-systems' },
  ]);

  const [vehBolero, vehEicher] = await VehicleModel.insertMany([
    {
      name: 'Mahindra Bolero Pik-Up',
      slug: 'bolero',
      brand: 'Mahindra',
      category: 'bolero',
      variants: ['Bolero Pik-Up FB', 'Bolero MaxiTruck Plus'],
    },
    {
      name: 'Eicher Pro 2059XP',
      slug: 'eicher',
      brand: 'Eicher',
      category: 'eicher',
      variants: ['Eicher Pro 2049', 'Eicher Pro 2059XP'],
    },
  ]);

  const [clutchProd, filterProd, brakeProd] = await Product.insertMany([
    {
      name: 'Bolero Pickup Clutch Plate Assembly',
      slug: 'bolero-pickup-clutch-plate',
      partNumber: 'GBX-CLT-005',
      oemReference: 'OEM-BOL-CL-01',
      brand: 'OEM Spec',
      category: catClutch._id,
      description: 'Heavy duty clutch plate assembly for Mahindra Bolero Pickup goods vehicles.',
      retailPrice: 3200,
      wholesalePrice: 2850,
      minOrderQty: 1,
      stockQty: 14,
      stockStatus: 'in_stock',
      isActive: true,
    },
    {
      name: 'Eicher Commercial Oil Filter Cartridge',
      slug: 'eicher-oil-filter-cartridge',
      partNumber: 'FLT-SRV-009',
      oemReference: 'OEM-EIC-OF-09',
      brand: 'OEM Spec',
      category: catFilter._id,
      description: 'Spin-on lube oil filter for Eicher Pro commercial trucks.',
      retailPrice: 480,
      wholesalePrice: 410,
      minOrderQty: 1,
      stockQty: 120,
      stockStatus: 'in_stock',
      isActive: true,
    },
    {
      name: 'Eicher Air Brake Shoe Kit',
      slug: 'eicher-brake-shoe-kit',
      partNumber: 'BRK-SHO-014',
      oemReference: 'OEM-EIC-BS-14',
      brand: 'OEM Spec',
      category: catBrake._id,
      description: 'Heavy duty brake shoe kit for Eicher freight trucks.',
      retailPrice: 2150,
      wholesalePrice: 1850,
      minOrderQty: 1,
      stockQty: 8,
      stockStatus: 'in_stock',
      isActive: true,
    },
  ]);

  await VehicleCompatibility.insertMany([
    { product: clutchProd._id, vehicleModel: vehBolero._id, variants: ['Bolero Pik-Up FB'] },
    { product: filterProd._id, vehicleModel: vehEicher._id, variants: ['Eicher Pro 2059XP'] },
    { product: brakeProd._id, vehicleModel: vehEicher._id, variants: ['Eicher Pro 2059XP'] },
  ]);
}, 30000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

async function ask(sessionId: string, message: string, preferredLanguage?: 'en' | 'te' | 'hi') {
  const res = await request(app)
    .post('/api/v1/pandu/chat')
    .send({ sessionId, message, preferredLanguage });
  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
  expect(res.body.message.content).toBeTruthy();
  return res.body.message as {
    content: string;
    toolsUsed?: string[];
    cards?: { partNumber: string; priceText: string; stockQty: number | null }[];
  };
}

describe('PANDU Multilingual Audit Suite (Telugu / Hindi / English / Tinglish)', () => {
  it('handles all 8 Telugu customer questions naturally with live MongoDB lookups', async () => {
    const sid = 'ml-audit-te-001';
    // 1. Bolero Pickup parts query
    const r1 = await ask(sid, 'మీ దగ్గర బొలెరో పికప్ స్పేర్ పార్ట్స్ ఉన్నాయా?', 'te');
    expect(r1.content).toMatch(/[\u0C00-\u0C7F]/);
    expect(r1.toolsUsed).toContain('searchProducts');

    // 2. Clutch plate price
    const r2 = await ask(sid, 'క్లచ్ ప్లేట్ ధర ఎంత?', 'te');
    expect(r2.content).toMatch(/[\u0C00-\u0C7F]/);
    expect(r2.content).toContain('GBX-CLT-005');

    // 3. Stock check follow-up
    const r3 = await ask(sid, 'ఈ పార్ట్ స్టాక్‌లో ఉందా?', 'te');
    expect(r3.content).toMatch(/[\u0C00-\u0C7F]/);

    // 4. Bulk 50 oil filters
    const r4 = await ask(sid, 'నాకు 50 ఆయిల్ ఫిల్టర్లు కావాలి.', 'te');
    expect(r4.content).toMatch(/[\u0C00-\u0C7F]/);
    expect(r4.content).toContain('FLT-SRV-009');
    expect(r4.content).toContain('50');

    // Cancel pending draft before next independent question
    await ask(sid, 'cancel', 'te');

    // 5. Wholesale price enquiry
    const r5 = await ask(sid, 'హోల్‌సేల్ ధర ఎంత ఇస్తారు?', 'te');
    expect(r5.content).toMatch(/[\u0C00-\u0C7F]/);

    // 6. Shop location
    const r6 = await ask(sid, 'మీ షాప్ ఎక్కడ ఉంది?', 'te');
    expect(r6.content).toMatch(/[\u0C00-\u0C7F]/);
    expect(r6.content).toContain('9392887883');
    expect(r6.toolsUsed).toContain('getShopInfo');

    // 7. Eicher brake shoe
    const r7 = await ask(sid, 'ఎయిచర్ వెహికల్‌కు బ్రేక్ షూ కావాలి.', 'te');
    expect(r7.content).toMatch(/[\u0C00-\u0C7F]/);
    expect(r7.content).toContain('BRK-SHO-014');

    // 8. Compatibility question
    const r8 = await ask(sid, 'ఈ పార్ట్ నా వెహికల్‌కు సరిపోతుందా?', 'te');
    expect(r8.content).toBeTruthy();
  });

  it('handles all 8 Hindi customer questions naturally with live MongoDB lookups', async () => {
    const sid = 'ml-audit-hi-001';
    // 1. Bolero Pickup parts
    const r1 = await ask(sid, 'क्या आपके पास बोलेरो पिकअप के स्पेयर पार्ट्स हैं?', 'hi');
    expect(r1.content).toMatch(/[\u0900-\u097F]/);
    expect(r1.toolsUsed).toContain('searchProducts');

    // 2. Clutch plate price
    const r2 = await ask(sid, 'क्लच प्लेट की कीमत कितनी है?', 'hi');
    expect(r2.content).toMatch(/[\u0900-\u097F]/);
    expect(r2.content).toContain('GBX-CLT-005');

    // 3. Stock check
    const r3 = await ask(sid, 'क्या यह पार्ट स्टॉक में उपलब्ध है?', 'hi');
    expect(r3.content).toMatch(/[\u0900-\u097F]/);

    // 4. Bulk 50 oil filters
    const r4 = await ask(sid, 'मुझे 50 ऑयल फिल्टर चाहिए।', 'hi');
    expect(r4.content).toMatch(/[\u0900-\u097F]/);
    expect(r4.content).toContain('FLT-SRV-009');
    expect(r4.content).toContain('50');

    await ask(sid, 'cancel', 'hi');

    // 5. Wholesale price
    const r5 = await ask(sid, 'थोक में कितनी कीमत मिलेगी?', 'hi');
    expect(r5.content).toMatch(/[\u0900-\u097F]/);

    // 6. Shop location
    const r6 = await ask(sid, 'आपकी दुकान कहाँ है?', 'hi');
    expect(r6.content).toMatch(/[\u0900-\u097F]/);
    expect(r6.content).toContain('9392887883');
    expect(r6.toolsUsed).toContain('getShopInfo');

    // 7. Eicher brake shoe
    const r7 = await ask(sid, 'मुझे आइशर गाड़ी के लिए ब्रेक शू चाहिए।', 'hi');
    expect(r7.content).toMatch(/[\u0900-\u097F]/);
    expect(r7.content).toContain('BRK-SHO-014');

    // 8. Compatibility question
    const r8 = await ask(sid, 'क्या यह पार्ट मेरी गाड़ी में फिट होगा?', 'hi');
    expect(r8.content).toBeTruthy();
  });

  it('handles all 8 English customer questions + mixed Tinglish query', async () => {
    const sid = 'ml-audit-en-001';
    const r1 = await ask(sid, 'Do you have Bolero Pickup spare parts?', 'en');
    expect(r1.toolsUsed).toContain('searchProducts');

    const r2 = await ask(sid, 'What is the price of the clutch plate?', 'en');
    expect(r2.content).toContain('GBX-CLT-005');

    const r3 = await ask(sid, 'Is this part in stock?', 'en');
    expect(r3.content).toMatch(/in stock|available|GBX-CLT-005/i);

    const r4 = await ask(sid, 'I need 50 oil filters.', 'en');
    expect(r4.content).toContain('FLT-SRV-009');
    expect(r4.content).toContain('50');

    await ask(sid, 'cancel', 'en');

    const r5 = await ask(sid, 'Do you offer wholesale pricing?', 'en');
    expect(r5.content.toLowerCase()).toMatch(/wholesale|quotation/);

    const r6 = await ask(sid, 'Where is your shop located?', 'en');
    expect(r6.content).toContain('9392887883');
    expect(r6.toolsUsed).toContain('getShopInfo');

    const r7 = await ask(sid, 'I need Eicher brake shoes.', 'en');
    expect(r7.content).toContain('BRK-SHO-014');

    const r8 = await ask(sid, 'Will this part fit my vehicle?', 'en');
    expect(r8.content).toBeTruthy();

    // Mixed Telugu-English (Tinglish) live inventory query
    const rMix = await ask('ml-audit-tinglish-001', 'Eicher oil filter stock lo undha?');
    expect(rMix.content).toContain('FLT-SRV-009');
    expect(rMix.toolsUsed).toContain('searchProducts');
  });

  it('honors frontend preferredLanguage when greeting with neutral word', async () => {
    const rTe = await ask('ml-pref-te-001', 'hi', 'te');
    expect(rTe.content).toMatch(/[\u0C00-\u0C7F]/);

    const rHi = await ask('ml-pref-hi-001', 'hello', 'hi');
    expect(rHi.content).toMatch(/[\u0900-\u097F]/);
  });
});
