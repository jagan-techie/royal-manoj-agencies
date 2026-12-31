import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { User } from '../models/User.js';
import { SiteSettings } from '../models/SiteSettings.js';
import { ensureAboutDefaults } from '../services/aboutSeedService.js';

let mongod: MongoMemoryServer;
let app: ReturnType<typeof createApp>;
let adminToken = '';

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

  await ensureAboutDefaults();

  await User.create({
    name: 'About Admin',
    email: 'about-admin@test.local',
    password: 'StrongPassword123!',
    role: 'admin',
    wholesaleStatus: 'approved',
  });

  const login = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'about-admin@test.local', password: 'StrongPassword123!' });
  adminToken = login.body.token;
}, 30000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('Corporate About Us & Business Profile API', () => {
  it('GET /api/v1/about returns honest defaults with 12 capabilities, 4 team members, and zero fake gallery/milestones', async () => {
    const res = await request(app).get('/api/v1/about');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.about.profile.businessName).toBe('Royal Manoj Agencies');
    expect(res.body.about.profile.establishedYear).toBeNull();
    expect(res.body.about.capabilities.length).toBe(12);
    expect(res.body.about.team.length).toBe(4);
    const names = res.body.about.team.map((m: { fullName: string }) => m.fullName);
    expect(names).toEqual([
      'Badiga Manoj Kumar',
      'Badiga Eshwaraiah',
      'Badiga Krishnaveni',
      'Badiga Jagan',
    ]);
    expect(res.body.about.team[0].imageUrl).toBe('/images/team-manoj.jpg');
    expect(res.body.about.team[1].imageUrl).toBe('/images/team-eshwaraiah.jpg');
    expect(res.body.about.team[2].imageUrl).toBe('/images/team-krishnaveni.jpg');
    expect(res.body.about.team[3].imageUrl).toBe('/images/team-jagan.jpg');
    expect(res.body.about.gallery.length).toBe(0);
    expect(res.body.about.milestones.length).toBe(0);
    expect(res.body.about.contact.email).toBe('manojagencies.9392@gmail.com');
  });

  it('protects all admin About Us endpoints from unauthenticated access', async () => {
    expect((await request(app).get('/api/v1/about/admin/all')).status).toBe(401);
    expect((await request(app).put('/api/v1/about/profile').send({})).status).toBe(401);
    expect((await request(app).post('/api/v1/about/team').send({})).status).toBe(401);
    expect((await request(app).post('/api/v1/about/gallery').send({})).status).toBe(401);
    expect((await request(app).post('/api/v1/about/capabilities').send({})).status).toBe(401);
    expect((await request(app).post('/api/v1/about/milestones').send({})).status).toBe(401);
  });

  it('updates Company Profile, SEO metadata, vision/mission, and highlights', async () => {
    const upd = await request(app)
      .put('/api/v1/about/profile')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        establishedYear: 2018,
        vision: 'Dependable commercial spare-parts supply across the region.',
        mission: 'Accurate OEM fitment and transparent trade support.',
        metaTitle: 'About Royal Manoj Agencies',
        highlights: [
          { label: 'Core Lines', value: '3 Platforms', numericValue: 3, suffix: '', isVisible: true },
        ],
      });
    expect(upd.status).toBe(200);
    expect(upd.body.profile.establishedYear).toBe(2018);

    const pub = await request(app).get('/api/v1/about');
    expect(pub.body.about.profile.establishedYear).toBe(2018);
    expect(pub.body.about.profile.vision).toContain('Dependable');
    expect(pub.body.about.profile.highlights[0].numericValue).toBe(3);
  });

  it('handles full Team Member CRUD & visibility filtering', async () => {
    const create = await request(app)
      .post('/api/v1/about/team')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'B. Manoj',
        designation: 'Proprietor / Founder',
        department: 'Leadership',
        bio: 'Oversees wholesale and retail operations at Royal Manoj Agencies.',
        responsibilities: ['Supplier sourcing', 'Wholesale pricing'],
        isVisible: true,
      });
    expect(create.status).toBe(201);
    const id = create.body.member._id;

    const pub1 = await request(app).get('/api/v1/about');
    expect(pub1.body.about.team.length).toBe(5);

    // Hide member -> disappears from public response
    await request(app)
      .put(`/api/v1/about/team/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isVisible: false });

    const pub2 = await request(app).get('/api/v1/about');
    expect(pub2.body.about.team.length).toBe(4);

    const del = await request(app)
      .delete(`/api/v1/about/team/${id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(del.status).toBe(200);
  });

  it('handles Gallery bulk creation, featuring, visibility, and deletion', async () => {
    const bulk = await request(app)
      .post('/api/v1/about/gallery/bulk')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        items: [
          {
            title: 'Main Counter View',
            category: 'Shop Interior',
            imageUrl: '/uploads/test-1.jpg',
            isFeatured: true,
          },
          {
            title: 'Storage Racks',
            category: 'Storage Shelves',
            imageUrl: '/uploads/test-2.jpg',
            isFeatured: false,
          },
        ],
      });
    expect(bulk.status).toBe(201);
    const firstId = bulk.body.items[0]._id;

    const pub = await request(app).get('/api/v1/about');
    expect(pub.body.about.gallery.length).toBe(2);
    expect(pub.body.about.gallery[0].isFeatured).toBe(true);

    const del = await request(app)
      .delete(`/api/v1/about/gallery/${firstId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(del.status).toBe(200);
  });

  it('handles Capability and Milestone CRUD', async () => {
    const cap = await request(app)
      .post('/api/v1/about/capabilities')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Fleet Contract Supply',
        description: 'Dedicated spares sourcing for transport operators.',
        icon: 'Truck',
        catalogLink: '/wholesale',
      });
    expect(cap.status).toBe(201);
    await request(app)
      .delete(`/api/v1/about/capabilities/${cap.body.capability._id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    const ms = await request(app)
      .post('/api/v1/about/milestones')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        year: '2026',
        title: 'Launched Digital Spare-Parts Platform',
        description: 'Online catalog, wholesale portal, and PANDU assistant.',
      });
    expect(ms.status).toBe(201);

    const pub = await request(app).get('/api/v1/about');
    expect(pub.body.about.milestones.length).toBe(1);

    const delMs = await request(app)
      .delete(`/api/v1/about/milestones/${ms.body.milestone._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delMs.status).toBe(200);
  });

  it('rejects non-image uploads on POST /api/v1/uploads/images', async () => {
    const bad = await request(app)
      .post('/api/v1/uploads/images')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('images', Buffer.from('not an image'), { filename: 'hack.exe', contentType: 'application/octet-stream' });
    expect(bad.status).toBe(400);
  });
});
