import { MongoClient, ObjectId } from 'mongodb';
import dns from 'node:dns';

function configureDevelopmentDns() {
  if (process.env.NODE_ENV !== 'development') return;
  const localDnsServers = process.env.MONGODB_DNS_SERVERS?.split(',').map(server => server.trim()).filter(Boolean);
  if (!localDnsServers?.length) return;
  try {
    dns.setServers(localDnsServers);
  } catch (error) {
    console.warn('[mongodb] Invalid MONGODB_DNS_SERVERS setting:', error.code || error.name);
  }
}

const uri = process.env.MONGODB_URI;
let cached = globalThis.mongoCache;
if (!cached) cached = globalThis.mongoCache = { client: null, promise: null };

export function envError() {
  if (!uri || !process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD || !process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32 || process.env.ADMIN_PASSWORD.startsWith('CHANGE_')) {
    return 'الإعدادات ناقصة: راجع ملف .env.local وأعد تشغيل npm run dev';
  }
  return null;
}

export async function db() {
  configureDevelopmentDns();
  const issue = envError();
  if (issue) throw new Error(issue);
  if (!cached.promise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 7000,
      socketTimeoutMS: 12000,
      waitQueueTimeoutMS: 5000,
    });
    cached.promise = client.connect().then(connected => {
      cached.client = connected;
      return connected;
    }).catch(error => {
      cached.promise = null;
      cached.indexPromise = null;
      cached.client = null;
      throw error;
    });
  }
  const connected = await cached.promise;
  if (!cached.indexPromise) {
    cached.indexPromise = connected.db('photo_bookings').collection('bookings')
      .createIndex({ event_date: -1, created_at: -1 }, { name: 'booking_event_date_created_at' })
      .then(() => connected.db('photo_bookings'))
      .catch(error => {
        cached.indexPromise = null;
        throw error;
      });
  }
  return cached.indexPromise;
}
export async function mongoClient() {
  await db();
  return cached.client;
}

export function clean(input) {
  const str = value => String(value ?? '').trim();
  const amount = value => {
    const number = Number(value);
    return Number.isFinite(number) && number >= 0 ? Math.round(number * 100) / 100 : NaN;
  };
  const total_amount = amount(input.total_amount);
  const paid = amount(input.paid);
  const client_name = str(input.client_name);
  const event_date = str(input.event_date);
  if (!client_name || client_name.length > 160) throw new Error('اكتب اسم العميل (حد أقصى 160 حرفًا).');
  const match = event_date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) throw new Error('اكتب تاريخ المناسبة بصيغة YYYY-MM-DD.');
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText), month = Number(monthText), day = Number(dayText);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) throw new Error('تاريخ المناسبة غير صحيح.');
  if (!Number.isFinite(total_amount) || !Number.isFinite(paid)) throw new Error('اكتب مبالغ صحيحة غير سالبة.');
  if (paid > total_amount) throw new Error('الواصل ماينفعش يكون أكبر من الإجمالي.');
  const optional = key => str(input[key]).slice(0, key === 'notes' ? 4000 : 500);
  return {
    client_name,
    event_date,
    package: optional('package'),
    phone: optional('phone'),
    session_location: optional('session_location'),
    hall_location: optional('hall_location'),
    total_amount,
    paid,
    remaining: Math.round((total_amount - paid) * 100) / 100,
    notes: optional('notes'),
  };
}

export function ser(doc) {
  return {
    ...doc,
    _id: doc._id.toString(),
    created_at: doc.created_at?.toISOString?.() || doc.created_at,
    updated_at: doc.updated_at?.toISOString?.() || doc.updated_at,
  };
}

export function idOf(id) {
  if (!ObjectId.isValid(id)) throw new Error('معرّف الحجز غير صحيح.');
  return new ObjectId(id);
}
