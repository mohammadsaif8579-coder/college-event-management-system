const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');

const dotenv = require('dotenv');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const { User } = require('../models/User');
const { Event } = require('../models/Event');
const { Registration } = require('../models/Registration');

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:5000';
const RUN_ID = `${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
const TEST_PASSWORD = `QaPass!${crypto.randomInt(10000, 99999)}`;

// Track ONLY documents created by this test run for safe cleanup.
const createdUserIds = [];
const createdEventIds = [];
const createdRegistrationIds = [];

let initialCounts = null;

// In-memory state (tokens and passwords are NEVER logged).
const state = {
  adminToken: null,
  adminUser: null,
  organizerToken: null,
  organizerUser: null,
  otherOrganizerToken: null,
  otherOrganizerUser: null,
  student1Token: null,
  student1User: null,
  student2Token: null,
  student2User: null,
  student3Token: null,
  student3User: null,
  organizerEvent: null,
  adminEvent: null,
  capacityEvent: null,
  pastEvent: null,
  pastDeadlineEvent: null,
  student1RegId: null,
  winnerRegId: null,
  winnerToken: null,
  loserToken: null,
};

const futureISO = (daysFromNow) =>
  new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();

const pastISO = (daysAgo) =>
  new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

async function request(method, urlPath, { token, body, headers = {}, rawBody } = {}) {
  const reqHeaders = { ...headers };
  if (token) {
    reqHeaders.Authorization = `Bearer ${token}`;
  }

  const options = { method, headers: reqHeaders };
  if (rawBody !== undefined) {
    options.body = rawBody;
    if (!reqHeaders['Content-Type']) {
      reqHeaders['Content-Type'] = 'application/json';
    }
  } else if (body !== undefined) {
    options.body = JSON.stringify(body);
    if (!reqHeaders['Content-Type']) {
      reqHeaders['Content-Type'] = 'application/json';
    }
  }

  const res = await fetch(`${BASE_URL}${urlPath}`, options);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }

  return { status: res.status, body: json, raw: text, headers: res.headers };
}

describe('College Event Management System — Live Integration Tests', () => {
  before(async () => {
    assert.ok(process.env.MONGO_URI, 'MONGO_URI must be configured in server/.env');
    assert.ok(process.env.SEED_ADMIN_EMAIL, 'SEED_ADMIN_EMAIL must be configured in server/.env');
    assert.ok(
      process.env.SEED_ADMIN_PASSWORD,
      'SEED_ADMIN_PASSWORD must be configured in server/.env'
    );
    assert.ok(
      process.env.SEED_ORGANIZER_EMAIL,
      'SEED_ORGANIZER_EMAIL must be configured in server/.env'
    );
    assert.ok(
      process.env.SEED_ORGANIZER_PASSWORD,
      'SEED_ORGANIZER_PASSWORD must be configured in server/.env'
    );

    mongoose.set('strictQuery', true);
    await mongoose.connect(process.env.MONGO_URI);

    initialCounts = {
      users: await User.countDocuments(),
      events: await Event.countDocuments(),
      registrations: await Registration.countDocuments(),
    };
  });

  after(async () => {
    try {
      if (createdRegistrationIds.length > 0 || createdEventIds.length > 0 || createdUserIds.length > 0) {
        await Registration.deleteMany({
          $or: [
            { _id: { $in: createdRegistrationIds } },
            { event: { $in: createdEventIds } },
            { student: { $in: createdUserIds } },
          ],
        });
      }
      if (createdEventIds.length > 0) {
        await Event.deleteMany({ _id: { $in: createdEventIds } });
      }
      if (createdUserIds.length > 0) {
        await User.deleteMany({ _id: { $in: createdUserIds } });
      }

      if (initialCounts) {
        const finalCounts = {
          users: await User.countDocuments(),
          events: await Event.countDocuments(),
          registrations: await Registration.countDocuments(),
        };
        assert.deepEqual(
          finalCounts,
          initialCounts,
          `Database counts changed after cleanup: expected ${JSON.stringify(initialCounts)}, got ${JSON.stringify(finalCounts)}`
        );
      }
    } finally {
      await mongoose.disconnect();
    }
  });

  describe('1. Health & Global Error Handling', () => {
    it('GET /api/health returns 200 with connected database status', async () => {
      const res = await request('GET', '/api/health');
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.database, 'connected');
    });

    it('returns 404 for unknown route', async () => {
      const res = await request('GET', '/api/route-that-does-not-exist');
      assert.equal(res.status, 404);
      assert.equal(res.body.success, false);
    });

    it('returns 400 for malformed JSON body', async () => {
      const res = await request('POST', '/api/auth/login', { rawBody: '{invalid-json' });
      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.match(res.body.message, /Invalid JSON/i);
    });

    it('validates MongoDB ObjectIds across parameterized routes', async () => {
      const badId = 'not-a-valid-object-id';

      const getEvent = await request('GET', `/api/events/${badId}`);
      assert.equal(getEvent.status, 400);

      const resPut = await request('PUT', `/api/events/${badId}`, {
        body: { title: 'Updated' },
      });
      // Unauthenticated request hits protect (401) before validator; tested again after login below
      assert.equal(resPut.status, 401);
    });

    it('confirms required MongoDB unique indexes exist', async () => {
      const userIndexes = await mongoose.connection.db.collection('users').indexes();
      assert.ok(
        userIndexes.some((idx) => idx.key.email === 1 && idx.unique === true),
        'Expected unique index on users.email'
      );

      const regIndexes = await mongoose.connection.db.collection('registrations').indexes();
      assert.ok(
        regIndexes.some((idx) => idx.key.event === 1 && idx.key.student === 1 && idx.unique === true),
        'Expected unique compound index on registrations { event: 1, student: 1 }'
      );
    });
  });

  describe('2. Authentication, Password Hashing & Security', () => {
    it('rejects invalid student registration payloads with 400', async () => {
      const res = await request('POST', '/api/auth/register', {
        body: {
          name: 'A',
          email: 'invalid-email',
          password: 'short',
          department: 'X',
          studentId: 'Y',
        },
      });
      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.ok(Array.isArray(res.body.errors) && res.body.errors.length >= 4);
    });

    it('blocks public privilege escalation attempts (role=admin, role=organizer)', async () => {
      const adminAttempt = await request('POST', '/api/auth/register', {
        body: {
          name: 'Escalation Admin',
          email: `qa.${RUN_ID}.escadmin@college.edu`,
          password: TEST_PASSWORD,
          role: 'admin',
        },
      });
      assert.equal(adminAttempt.status, 403);

      const orgAttempt = await request('POST', '/api/auth/register', {
        body: {
          name: 'Escalation Organizer',
          email: `qa.${RUN_ID}.escorg@college.edu`,
          password: TEST_PASSWORD,
          role: 'organizer',
        },
      });
      assert.equal(orgAttempt.status, 403);
    });

    it('registers three student accounts, hashes passwords in MongoDB, and never leaks password', async () => {
      const s1Email = `qa.${RUN_ID}.student1@college.edu`;
      const s1Id = `QA${RUN_ID.slice(-6)}A`;

      const r1 = await request('POST', '/api/auth/register', {
        body: {
          name: `QA Alice ${RUN_ID}`,
          email: s1Email,
          password: TEST_PASSWORD,
          department: 'Computer Science',
          studentId: s1Id.toLowerCase(),
        },
      });
      assert.equal(r1.status, 201);
      assert.equal(r1.body.success, true);
      assert.equal(r1.body.data.user.role, 'student');
      assert.equal(r1.body.data.user.password, undefined);
      assert.equal(r1.body.data.user.studentId, s1Id.toUpperCase());
      assert.ok(typeof r1.body.data.token === 'string' && r1.body.data.token.length > 20);

      state.student1User = r1.body.data.user;
      state.student1Token = r1.body.data.token;
      createdUserIds.push(new mongoose.Types.ObjectId(state.student1User._id));

      // Verify MongoDB persistence and bcrypt hash
      const dbUser = await User.findById(state.student1User._id).select('+password');
      assert.ok(dbUser, 'Registered student must persist in MongoDB');
      assert.notEqual(dbUser.password, TEST_PASSWORD);
      assert.match(dbUser.password, /^\$2[ab]\$/);
      assert.equal(await bcrypt.compare(TEST_PASSWORD, dbUser.password), true);

      const r2 = await request('POST', '/api/auth/register', {
        body: {
          name: `QA Bob ${RUN_ID}`,
          email: `qa.${RUN_ID}.student2@college.edu`,
          password: TEST_PASSWORD,
          department: 'Electronics',
          studentId: `QA${RUN_ID.slice(-6)}B`,
        },
      });
      assert.equal(r2.status, 201);
      state.student2User = r2.body.data.user;
      state.student2Token = r2.body.data.token;
      createdUserIds.push(new mongoose.Types.ObjectId(state.student2User._id));

      const r3 = await request('POST', '/api/auth/register', {
        body: {
          name: `QA Charlie ${RUN_ID}`,
          email: `qa.${RUN_ID}.student3@college.edu`,
          password: TEST_PASSWORD,
          department: 'Mechanical',
          studentId: `QA${RUN_ID.slice(-6)}C`,
        },
      });
      assert.equal(r3.status, 201);
      state.student3User = r3.body.data.user;
      state.student3Token = r3.body.data.token;
      createdUserIds.push(new mongoose.Types.ObjectId(state.student3User._id));
    });

    it('rejects duplicate email and duplicate studentId with 409', async () => {
      const dupEmail = await request('POST', '/api/auth/register', {
        body: {
          name: 'Dup Email',
          email: state.student1User.email,
          password: TEST_PASSWORD,
        },
      });
      assert.equal(dupEmail.status, 409);

      const dupStudentId = await request('POST', '/api/auth/register', {
        body: {
          name: 'Dup StudentId',
          email: `qa.${RUN_ID}.unique@college.edu`,
          password: TEST_PASSWORD,
          studentId: state.student1User.studentId,
        },
      });
      assert.equal(dupStudentId.status, 409);
    });

    it('handles login validation, wrong credentials, and seeded admin/organizer login', async () => {
      const badBody = await request('POST', '/api/auth/login', {
        body: { email: 'not-email', password: '' },
      });
      assert.equal(badBody.status, 400);

      const wrongPass = await request('POST', '/api/auth/login', {
        body: { email: state.student1User.email, password: 'WrongPassword1!' },
      });
      assert.equal(wrongPass.status, 401);

      const unknownEmail = await request('POST', '/api/auth/login', {
        body: { email: `qa.${RUN_ID}.missing@college.edu`, password: TEST_PASSWORD },
      });
      assert.equal(unknownEmail.status, 401);
      assert.equal(unknownEmail.body.message, wrongPass.body.message);

      const studentLogin = await request('POST', '/api/auth/login', {
        body: { email: state.student1User.email, password: TEST_PASSWORD },
      });
      assert.equal(studentLogin.status, 200);
      assert.equal(studentLogin.body.data.user.password, undefined);
      assert.ok(studentLogin.body.data.token);

      const adminLogin = await request('POST', '/api/auth/login', {
        body: {
          email: process.env.SEED_ADMIN_EMAIL,
          password: process.env.SEED_ADMIN_PASSWORD,
        },
      });
      assert.equal(adminLogin.status, 200);
      assert.equal(adminLogin.body.data.user.role, 'admin');
      assert.equal(adminLogin.body.data.user.password, undefined);
      state.adminUser = adminLogin.body.data.user;
      state.adminToken = adminLogin.body.data.token;

      const orgLogin = await request('POST', '/api/auth/login', {
        body: {
          email: process.env.SEED_ORGANIZER_EMAIL,
          password: process.env.SEED_ORGANIZER_PASSWORD,
        },
      });
      assert.equal(orgLogin.status, 200);
      assert.equal(orgLogin.body.data.user.role, 'organizer');
      assert.equal(orgLogin.body.data.user.password, undefined);
      state.organizerUser = orgLogin.body.data.user;
      state.organizerToken = orgLogin.body.data.token;

      // Create a temporary second organizer to test cross-organizer ownership rules
      const otherOrg = await User.create({
        name: `QA Other Organizer ${RUN_ID}`,
        email: `qa.${RUN_ID}.otherorg@college.edu`,
        password: TEST_PASSWORD,
        role: 'organizer',
        department: 'Cultural Committee',
      });
      createdUserIds.push(otherOrg._id);

      const otherOrgLogin = await request('POST', '/api/auth/login', {
        body: { email: otherOrg.email, password: TEST_PASSWORD },
      });
      assert.equal(otherOrgLogin.status, 200);
      assert.equal(otherOrgLogin.body.data.user.role, 'organizer');
      state.otherOrganizerUser = otherOrgLogin.body.data.user;
      state.otherOrganizerToken = otherOrgLogin.body.data.token;
    });

    it('enforces Bearer token verification on GET /api/auth/me', async () => {
      assert.equal((await request('GET', '/api/auth/me')).status, 401);
      assert.equal(
        (await request('GET', '/api/auth/me', { headers: { Authorization: 'Basic abc123' } })).status,
        401
      );
      assert.equal(
        (await request('GET', '/api/auth/me', { headers: { Authorization: 'Bearer invalid.jwt.value' } })).status,
        401
      );

      const meStudent = await request('GET', '/api/auth/me', { token: state.student1Token });
      assert.equal(meStudent.status, 200);
      assert.equal(meStudent.body.data.user.email, state.student1User.email);
      assert.equal(meStudent.body.data.user.password, undefined);

      const meAdmin = await request('GET', '/api/auth/me', { token: state.adminToken });
      assert.equal(meAdmin.status, 200);
      assert.equal(meAdmin.body.data.user.role, 'admin');

      const meOrg = await request('GET', '/api/auth/me', { token: state.organizerToken });
      assert.equal(meOrg.status, 200);
      assert.equal(meOrg.body.data.user.role, 'organizer');
    });
  });

  describe('3. Event Management, Filtering & RBAC', () => {
    it('restricts POST /api/events to organizer and admin', async () => {
      const payload = {
        title: `Unauthorized Event ${RUN_ID}`,
        description: 'This event creation request should be rejected.',
        category: 'technical',
        venue: 'Auditorium',
        date: futureISO(15),
        registrationDeadline: futureISO(10),
        maxCapacity: 50,
      };
      assert.equal((await request('POST', '/api/events', { body: payload })).status, 401);
      assert.equal(
        (await request('POST', '/api/events', { token: state.student1Token, body: payload })).status,
        403
      );
    });

    it('rejects invalid event fields, past dates, bad deadlines, and bad capacity', async () => {
      const invalidCases = [
        {
          title: 'Hi',
          description: 'Too short',
          category: 'invalidcat',
          venue: 'A',
          date: pastISO(2),
          registrationDeadline: pastISO(1),
          maxCapacity: 0,
        },
        {
          title: `Bad Deadline ${RUN_ID}`,
          description: 'Deadline after event date must fail.',
          category: 'seminar',
          venue: 'Room 101',
          date: futureISO(5),
          registrationDeadline: futureISO(10),
          maxCapacity: 25,
        },
        {
          title: `Bad Float Cap ${RUN_ID}`,
          description: 'Non-integer max capacity must fail.',
          category: 'workshop',
          venue: 'Lab 2',
          date: futureISO(10),
          registrationDeadline: futureISO(5),
          maxCapacity: 10.5,
        },
      ];

      for (const payload of invalidCases) {
        const res = await request('POST', '/api/events', {
          token: state.organizerToken,
          body: payload,
        });
        assert.equal(res.status, 400);
        assert.equal(res.body.success, false);
      }
    });

    it('creates events as organizer and admin and verifies MongoDB persistence', async () => {
      const orgEventDate = futureISO(20);
      const rOrg = await request('POST', '/api/events', {
        token: state.organizerToken,
        body: {
          title: `QA Hackathon ${RUN_ID}`,
          description: 'Inter-department coding marathon for QA testing.',
          category: 'hackathon',
          venue: 'Main Auditorium',
          date: orgEventDate,
          registrationDeadline: futureISO(15),
          maxCapacity: 50,
        },
      });
      assert.equal(rOrg.status, 201);
      assert.equal(rOrg.body.data.event.registeredCount, 0);
      assert.equal(rOrg.body.data.event.availableSeats, 50);
      assert.equal(rOrg.body.data.event.status, 'upcoming');
      state.organizerEvent = rOrg.body.data.event;
      createdEventIds.push(new mongoose.Types.ObjectId(state.organizerEvent._id));

      const dbEvent = await Event.findById(state.organizerEvent._id);
      assert.ok(dbEvent);
      assert.equal(dbEvent.title, state.organizerEvent.title);
      assert.equal(dbEvent.maxCapacity, 50);

      const rCap = await request('POST', '/api/events', {
        token: state.organizerToken,
        body: {
          title: `QA Capacity Lab ${RUN_ID}`,
          description: 'Small capacity event for concurrency and limit tests.',
          category: 'workshop',
          venue: 'Lab 301',
          date: futureISO(25),
          registrationDeadline: futureISO(20),
          maxCapacity: 2,
        },
      });
      assert.equal(rCap.status, 201);
      state.capacityEvent = rCap.body.data.event;
      createdEventIds.push(new mongoose.Types.ObjectId(state.capacityEvent._id));

      const rAdmin = await request('POST', '/api/events', {
        token: state.adminToken,
        body: {
          title: `QA Admin Seminar ${RUN_ID}`,
          description: 'College-wide seminar created by the administrator.',
          category: 'seminar',
          venue: 'Senate Hall',
          date: futureISO(30),
          registrationDeadline: futureISO(25),
          maxCapacity: 100,
        },
      });
      assert.equal(rAdmin.status, 201);
      state.adminEvent = rAdmin.body.data.event;
      createdEventIds.push(new mongoose.Types.ObjectId(state.adminEvent._id));

      // Insert temporary past event & past-deadline event directly for boundary tests
      const pastDoc = await Event.collection.insertOne({
        title: `QA Past Event ${RUN_ID}`,
        description: 'Already completed historical event for QA testing.',
        category: 'cultural',
        venue: 'Open Stage',
        date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        registrationDeadline: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
        maxCapacity: 40,
        registeredCount: 0,
        status: 'upcoming',
        createdBy: new mongoose.Types.ObjectId(state.organizerUser._id),
        cancelledAt: null,
        cancelledBy: null,
        cancellationReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      state.pastEvent = { _id: pastDoc.insertedId.toString() };
      createdEventIds.push(pastDoc.insertedId);

      const pastDeadlineDoc = await Event.collection.insertOne({
        title: `QA Closed Deadline ${RUN_ID}`,
        description: 'Upcoming event whose registration deadline already passed.',
        category: 'technical',
        venue: 'Hall B',
        date: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
        registrationDeadline: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        maxCapacity: 30,
        registeredCount: 0,
        status: 'upcoming',
        createdBy: new mongoose.Types.ObjectId(state.organizerUser._id),
        cancelledAt: null,
        cancelledBy: null,
        cancellationReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      state.pastDeadlineEvent = { _id: pastDeadlineDoc.insertedId.toString() };
      createdEventIds.push(pastDeadlineDoc.insertedId);
    });

    it('supports public listing, search, category, date, timeframe, sort, and regex-safe queries', async () => {
      const list = await request('GET', '/api/events?page=1&limit=10');
      assert.equal(list.status, 200);
      assert.equal(list.body.success, true);
      assert.ok(list.body.pagination.total >= 5);

      const bySearch = await request('GET', `/api/events?search=${encodeURIComponent(`Hackathon ${RUN_ID}`)}`);
      assert.equal(bySearch.status, 200);
      assert.equal(bySearch.body.data.events.length, 1);
      assert.equal(bySearch.body.data.events[0]._id, state.organizerEvent._id);

      const regexSafe = await request('GET', '/api/events?search=.*%2B%3F(%5B');
      assert.equal(regexSafe.status, 200);
      assert.equal(regexSafe.body.data.events.length, 0);

      const byCategory = await request('GET', `/api/events?category=hackathon&search=${encodeURIComponent(RUN_ID)}`);
      assert.equal(byCategory.status, 200);
      assert.equal(byCategory.body.data.events.length, 1);

      const dateOnly = state.organizerEvent.date.slice(0, 10);
      const byDate = await request('GET', `/api/events?date=${dateOnly}&search=${encodeURIComponent(RUN_ID)}`);
      assert.equal(byDate.status, 200);
      assert.ok(byDate.body.data.events.some((e) => e._id === state.organizerEvent._id));

      const upcoming = await request('GET', `/api/events?timeframe=upcoming&search=${encodeURIComponent(RUN_ID)}`);
      assert.equal(upcoming.status, 200);
      assert.ok(!upcoming.body.data.events.some((e) => e._id === state.pastEvent._id));

      const past = await request('GET', `/api/events?timeframe=past&search=${encodeURIComponent(RUN_ID)}`);
      assert.equal(past.status, 200);
      assert.ok(past.body.data.events.some((e) => e._id === state.pastEvent._id));

      const single = await request('GET', `/api/events/${state.organizerEvent._id}`);
      assert.equal(single.status, 200);
      assert.equal(single.body.data.event.createdBy.email, state.organizerUser.email);
      assert.equal(single.body.data.event.createdBy.password, undefined);

      const missingId = new mongoose.Types.ObjectId().toString();
      assert.equal((await request('GET', `/api/events/${missingId}`)).status, 404);
    });

    it('enforces ?mine=true authorization and ownership filter', async () => {
      assert.equal((await request('GET', '/api/events?mine=true')).status, 401);
      assert.equal((await request('GET', '/api/events?mine=true', { token: state.student1Token })).status, 403);

      const orgMine = await request('GET', '/api/events?mine=true&limit=50', {
        token: state.organizerToken,
      });
      assert.equal(orgMine.status, 200);
      assert.ok(orgMine.body.data.events.every((e) => e.createdBy._id === state.organizerUser._id));
      assert.ok(orgMine.body.data.events.some((e) => e._id === state.organizerEvent._id));
      assert.ok(!orgMine.body.data.events.some((e) => e._id === state.adminEvent._id));

      const otherOrgMine = await request('GET', '/api/events?mine=true', {
        token: state.otherOrganizerToken,
      });
      assert.equal(otherOrgMine.status, 200);
      assert.equal(otherOrgMine.body.data.events.length, 0);
    });

    it('enforces update validation and ownership permissions for student, other organizer, owner, and admin', async () => {
      const id = state.organizerEvent._id;

      // Bad ID check while authenticated
      assert.equal(
        (await request('PUT', '/api/events/bad-id', { token: state.organizerToken, body: { title: 'Valid Title' } })).status,
        400
      );

      // Student forbidden
      assert.equal(
        (await request('PUT', `/api/events/${id}`, { token: state.student1Token, body: { venue: 'Hacked' } })).status,
        403
      );

      // Non-owner organizer forbidden
      assert.equal(
        (await request('PUT', `/api/events/${id}`, { token: state.otherOrganizerToken, body: { venue: 'Hacked' } })).status,
        403
      );

      // Invalid deadline after existing event date
      assert.equal(
        (await request('PUT', `/api/events/${id}`, {
          token: state.organizerToken,
          body: { registrationDeadline: futureISO(99) },
        })).status,
        400
      );

      // Invalid past event date for upcoming event
      assert.equal(
        (await request('PUT', `/api/events/${id}`, {
          token: state.organizerToken,
          body: { date: pastISO(3) },
        })).status,
        400
      );

      // Cannot set status=cancelled via PUT
      assert.equal(
        (await request('PUT', `/api/events/${id}`, {
          token: state.organizerToken,
          body: { status: 'cancelled' },
        })).status,
        400
      );

      // Owner organizer can update
      const orgUpdate = await request('PUT', `/api/events/${id}`, {
        token: state.organizerToken,
        body: { venue: 'Innovation Hub', maxCapacity: 60 },
      });
      assert.equal(orgUpdate.status, 200);
      assert.equal(orgUpdate.body.data.event.venue, 'Innovation Hub');
      assert.equal(orgUpdate.body.data.event.maxCapacity, 60);

      // Admin can update organizer's event
      const adminUpdate = await request('PUT', `/api/events/${id}`, {
        token: state.adminToken,
        body: { venue: 'Grand Auditorium' },
      });
      assert.equal(adminUpdate.status, 200);
      assert.equal(adminUpdate.body.data.event.venue, 'Grand Auditorium');

      const dbUpdated = await Event.findById(id);
      assert.equal(dbUpdated.venue, 'Grand Auditorium');
      assert.equal(dbUpdated.maxCapacity, 60);
    });
  });

  describe('4. Registration, Capacity Limits, Duplicates, Concurrency & Cancellation', () => {
    it('blocks non-students, unauthenticated users, past events, and closed deadlines', async () => {
      const id = state.capacityEvent._id;
      assert.equal((await request('POST', `/api/events/${id}/register`)).status, 401);
      assert.equal((await request('POST', `/api/events/${id}/register`, { token: state.organizerToken })).status, 403);
      assert.equal((await request('POST', `/api/events/${id}/register`, { token: state.adminToken })).status, 403);

      assert.equal(
        (await request('POST', `/api/events/${state.pastEvent._id}/register`, { token: state.student1Token })).status,
        400
      );
      assert.equal(
        (await request('POST', `/api/events/${state.pastDeadlineEvent._id}/register`, { token: state.student1Token })).status,
        400
      );

      assert.equal(
        (await request('POST', '/api/events/bad-id/register', { token: state.student1Token })).status,
        400
      );
      assert.equal(
        (await request('POST', `/api/events/${new mongoose.Types.ObjectId()}/register`, { token: state.student1Token })).status,
        404
      );
    });

    it('prevents duplicate registrations (sequential and concurrent) and blocks capacity reduction below active count', async () => {
      const id = state.capacityEvent._id;

      const r1 = await request('POST', `/api/events/${id}/register`, { token: state.student1Token });
      assert.equal(r1.status, 201);
      assert.equal(r1.body.data.availableSeats, 1);
      state.student1RegId = r1.body.data.registration._id;
      createdRegistrationIds.push(new mongoose.Types.ObjectId(state.student1RegId));

      // Sequential duplicate
      const dup = await request('POST', `/api/events/${id}/register`, { token: state.student1Token });
      assert.equal(dup.status, 409);

      // Concurrent duplicate clicks (5 parallel requests)
      const burst = await Promise.all(
        Array.from({ length: 5 }, () =>
          request('POST', `/api/events/${id}/register`, { token: state.student1Token })
        )
      );
      assert.ok(burst.every((r) => r.status === 409));

      const evAfterDup = await Event.findById(id);
      assert.equal(evAfterDup.registeredCount, 1);

      // Register for organizerEvent too (for event cancellation cascade test)
      const orgReg = await request('POST', `/api/events/${state.organizerEvent._id}/register`, {
        token: state.student1Token,
      });
      assert.equal(orgReg.status, 201);
      createdRegistrationIds.push(new mongoose.Types.ObjectId(orgReg.body.data.registration._id));
    });

    it('prevents overbooking under concurrent race for the last seat', async () => {
      const id = state.capacityEvent._id;

      const [res2, res3] = await Promise.all([
        request('POST', `/api/events/${id}/register`, { token: state.student2Token }),
        request('POST', `/api/events/${id}/register`, { token: state.student3Token }),
      ]);

      const statuses = [res2.status, res3.status].sort();
      assert.deepEqual(statuses, [201, 409], `Expected one 201 and one 409, got ${JSON.stringify(statuses)}`);

      if (res2.status === 201) {
        state.winnerRegId = res2.body.data.registration._id;
        state.winnerToken = state.student2Token;
        state.loserToken = state.student3Token;
      } else {
        state.winnerRegId = res3.body.data.registration._id;
        state.winnerToken = state.student3Token;
        state.loserToken = state.student2Token;
      }
      createdRegistrationIds.push(new mongoose.Types.ObjectId(state.winnerRegId));

      // Verify MongoDB never overbooked
      const dbEvent = await Event.findById(id);
      assert.equal(dbEvent.registeredCount, 2);

      const activeCount = await Registration.countDocuments({ event: id, status: 'registered' });
      assert.equal(activeCount, 2);

      // Reducing maxCapacity below current registeredCount (2) must fail
      const shrink = await request('PUT', `/api/events/${id}`, {
        token: state.organizerToken,
        body: { maxCapacity: 1 },
      });
      assert.equal(shrink.status, 400);
    });

    it('scopes GET /api/registrations/my strictly to the authenticated student', async () => {
      assert.equal((await request('GET', '/api/registrations/my')).status, 401);
      assert.equal((await request('GET', '/api/registrations/my', { token: state.organizerToken })).status, 403);
      assert.equal((await request('GET', '/api/registrations/my', { token: state.adminToken })).status, 403);

      const s1Regs = await request('GET', '/api/registrations/my', { token: state.student1Token });
      assert.equal(s1Regs.status, 200);
      assert.ok(s1Regs.body.data.registrations.length === 2);
      assert.ok(
        s1Regs.body.data.registrations.every((r) => r.student === state.student1User._id)
      );
    });

    it('enforces cancellation authorization, prevents double-decrement under concurrent cancels, and allows reactivation', async () => {
      assert.equal((await request('DELETE', `/api/registrations/${state.student1RegId}`)).status, 401);
      assert.equal(
        (await request('DELETE', '/api/registrations/bad-id', { token: state.student1Token })).status,
        400
      );

      // Another student cannot cancel student1's registration
      assert.equal(
        (await request('DELETE', `/api/registrations/${state.student1RegId}`, { token: state.student2Token })).status,
        403
      );

      // Student1 cancels own registration
      const cancelRes = await request('DELETE', `/api/registrations/${state.student1RegId}`, {
        token: state.student1Token,
      });
      assert.equal(cancelRes.status, 200);
      assert.equal(cancelRes.body.data.registration.status, 'cancelled');
      // Verify response registeredCount reflects the released seat (1, NOT stale 2!)
      assert.equal(
        cancelRes.body.data.registration.event.registeredCount,
        1,
        'Cancel response returned stale event.registeredCount'
      );

      // MongoDB check
      const dbEventAfterCancel = await Event.findById(state.capacityEvent._id);
      assert.equal(dbEventAfterCancel.registeredCount, 1);

      // Duplicate cancel rejected
      const doubleCancel = await request('DELETE', `/api/registrations/${state.student1RegId}`, {
        token: state.student1Token,
      });
      assert.equal(doubleCancel.status, 400);

      // Reactivate student1's previously cancelled registration
      const reactivate = await request('POST', `/api/events/${state.capacityEvent._id}/register`, {
        token: state.student1Token,
      });
      assert.equal(reactivate.status, 200);
      assert.equal(reactivate.body.data.registration.status, 'registered');
      assert.equal((await Event.findById(state.capacityEvent._id)).registeredCount, 2);

      // Concurrent double-cancel test: exactly ONE succeeds, count decrements only ONCE
      const cancelBurst = await Promise.all([
        request('DELETE', `/api/registrations/${state.student1RegId}`, { token: state.student1Token }),
        request('DELETE', `/api/registrations/${state.student1RegId}`, { token: state.student1Token }),
        request('DELETE', `/api/registrations/${state.student1RegId}`, { token: state.student1Token }),
      ]);
      const okCount = cancelBurst.filter((r) => r.status === 200).length;
      const failCount = cancelBurst.filter((r) => r.status === 400).length;
      assert.equal(okCount, 1);
      assert.equal(failCount, 2);
      assert.equal((await Event.findById(state.capacityEvent._id)).registeredCount, 1);

      // Previously blocked student (loser) can now take the freed seat
      const loserTakeSeat = await request('POST', `/api/events/${state.capacityEvent._id}/register`, {
        token: state.loserToken,
      });
      assert.equal(loserTakeSeat.status, 201);
      createdRegistrationIds.push(new mongoose.Types.ObjectId(loserTakeSeat.body.data.registration._id));
      assert.equal((await Event.findById(state.capacityEvent._id)).registeredCount, 2);

      // Past event registration cannot be cancelled by student
      const pastReg = await Registration.collection.insertOne({
        event: new mongoose.Types.ObjectId(state.pastEvent._id),
        student: new mongoose.Types.ObjectId(state.student1User._id),
        status: 'registered',
        registeredAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
        cancelledAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      createdRegistrationIds.push(pastReg.insertedId);

      assert.equal(
        (await request('DELETE', `/api/registrations/${pastReg.insertedId}`, { token: state.student1Token })).status,
        400
      );
    });
  });

  describe('5. Organizer Dashboard (GET /api/events/:id/registrations)', () => {
    it('enforces authorization and returns accurate summary counts and student search', async () => {
      const id = state.capacityEvent._id;

      assert.equal((await request('GET', `/api/events/${id}/registrations`)).status, 401);
      assert.equal((await request('GET', `/api/events/${id}/registrations`, { token: state.student1Token })).status, 403);
      assert.equal((await request('GET', `/api/events/${id}/registrations`, { token: state.otherOrganizerToken })).status, 403);
      assert.equal((await request('GET', '/api/events/bad-id/registrations', { token: state.organizerToken })).status, 400);

      const dash = await request('GET', `/api/events/${id}/registrations`, {
        token: state.organizerToken,
      });
      assert.equal(dash.status, 200);
      assert.equal(dash.body.data.summary.totalRegistrations, 3);
      assert.equal(dash.body.data.summary.activeRegistrations, 2);
      assert.equal(dash.body.data.summary.cancelledRegistrations, 1);
      assert.equal(dash.body.data.summary.availableSeats, 0);

      // Search by student name
      const byName = await request(
        'GET',
        `/api/events/${id}/registrations?search=${encodeURIComponent('QA Alice')}`,
        { token: state.organizerToken }
      );
      assert.equal(byName.status, 200);
      assert.equal(byName.body.data.registrations.length, 1);
      assert.equal(byName.body.data.registrations[0].student.email, state.student1User.email);

      // Search by student email
      const byEmail = await request(
        'GET',
        `/api/events/${id}/registrations?search=${encodeURIComponent(state.student2User.email)}`,
        { token: state.organizerToken }
      );
      assert.equal(byEmail.status, 200);
      assert.equal(byEmail.body.data.registrations.length, 1);
      assert.equal(byEmail.body.data.registrations[0].student.email, state.student2User.email);

      // Filter by status=cancelled
      const onlyCancelled = await request('GET', `/api/events/${id}/registrations?status=cancelled`, {
        token: state.organizerToken,
      });
      assert.equal(onlyCancelled.status, 200);
      assert.equal(onlyCancelled.body.data.registrations.length, 1);
      assert.equal(onlyCancelled.body.data.registrations[0].status, 'cancelled');

      // Regex special characters safe
      const safeSearch = await request('GET', `/api/events/${id}/registrations?search=.*(%5B%5D`, {
        token: state.organizerToken,
      });
      assert.equal(safeSearch.status, 200);
      assert.equal(safeSearch.body.data.registrations.length, 0);

      // Admin can view any event's registrations
      const adminDash = await request('GET', `/api/events/${id}/registrations`, {
        token: state.adminToken,
      });
      assert.equal(adminDash.status, 200);
      assert.equal(adminDash.body.data.summary.activeRegistrations, 2);
    });
  });

  describe('6. Event Cancellation & Cascade Rules (DELETE /api/events/:id)', () => {
    it('enforces permissions, cancels event, cascades active registrations, and blocks further mutations', async () => {
      const id = state.organizerEvent._id;

      assert.equal((await request('DELETE', `/api/events/${id}`)).status, 401);
      assert.equal((await request('DELETE', `/api/events/${id}`, { token: state.student1Token })).status, 403);
      assert.equal((await request('DELETE', `/api/events/${id}`, { token: state.otherOrganizerToken })).status, 403);
      assert.equal((await request('DELETE', '/api/events/bad-id', { token: state.organizerToken })).status, 400);

      const cancel = await request('DELETE', `/api/events/${id}`, {
        token: state.organizerToken,
        body: { reason: 'Venue under maintenance' },
      });
      assert.equal(cancel.status, 200);
      assert.equal(cancel.body.data.event.status, 'cancelled');
      assert.equal(cancel.body.data.event.registeredCount, 0);
      assert.equal(cancel.body.data.event.cancellationReason, 'Venue under maintenance');
      assert.equal(cancel.body.data.affectedRegistrations, 1);

      // Verify DB cascade
      const cascadedRegs = await Registration.find({ event: id });
      assert.ok(cascadedRegs.every((r) => r.status === 'cancelled' && r.cancelledAt !== null));

      // Double cancel rejected
      assert.equal((await request('DELETE', `/api/events/${id}`, { token: state.organizerToken })).status, 400);

      // Updating cancelled event rejected
      assert.equal(
        (await request('PUT', `/api/events/${id}`, { token: state.organizerToken, body: { title: 'New Title' } })).status,
        400
      );

      // Registering for cancelled event rejected
      assert.equal(
        (await request('POST', `/api/events/${id}/register`, { token: state.student2Token })).status,
        400
      );

      // Admin cancelling adminEvent succeeds
      const adminCancel = await request('DELETE', `/api/events/${state.adminEvent._id}`, {
        token: state.adminToken,
      });
      assert.equal(adminCancel.status, 200);
      assert.equal(adminCancel.body.data.event.status, 'cancelled');
    });
  });
});
