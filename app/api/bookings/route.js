import { NextResponse } from 'next/server';
import { db, clean, ser, idOf } from '@/lib/mongodb';
import { jsonError } from '@/lib/api';

const PAGE_SIZE = 30;

export async function GET(req) {
  try {
    const params = new URL(req.url).searchParams;
    const from = params.get('from');
    const to = params.get('to');
    const q = (params.get('q') || '').trim().slice(0, 100);
    const requestedPage = Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1);
    const focusId = params.get('focus');
    const filter = {};
    if (from || to) filter.event_date = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const search = { $or: ['client_name', 'phone', 'package', 'session_location', 'hall_location', 'notes', 'event_date'].map(field => ({ [field]: { $regex: escaped, $options: 'i' } })) };
      const numeric = Number(q.replace(/[,٬\s]/g, ''));
      if (Number.isFinite(numeric)) search.$or.push(...['total_amount', 'paid', 'remaining'].map(field => ({ [field]: numeric })));
      if (/^[a-f\d]{24}$/i.test(q)) search.$or.push({ _id: idOf(q) });
      filter.$and = [...(filter.$and || []), search];
    }
    const collection = (await db()).collection('bookings');
    let page = requestedPage;

    if (focusId) {
      const target = await collection.findOne({ _id: idOf(focusId) });
      if (target) {
        const before = await collection.countDocuments({ $and: [filter, {
          $or: [
            { event_date: { $gt: target.event_date } },
            { event_date: target.event_date, created_at: { $gt: target.created_at } },
            { event_date: target.event_date, created_at: target.created_at, _id: { $gt: target._id } },
          ],
        }] }, { maxTimeMS: 8000 });
        page = Math.floor(before / PAGE_SIZE) + 1;
      }
    }

    const result = await collection.aggregate([
      { $match: filter },
      { $sort: { event_date: -1, created_at: -1 } },
      { $facet: {
        items: [{ $skip: (page - 1) * PAGE_SIZE }, { $limit: PAGE_SIZE }],
        summary: [{ $group: { _id: null, count: { $sum: 1 }, amount: { $sum: '$total_amount' }, paid: { $sum: '$paid' }, remaining: { $sum: '$remaining' } } }],
      } },
    ], { maxTimeMS: 10000 }).next();
    const stats = result?.summary?.[0] || { count: 0, amount: 0, paid: 0, remaining: 0 };
    return NextResponse.json({
      items: (result?.items || []).map(ser),
      total: stats.count,
      page,
      pageSize: PAGE_SIZE,
      pages: Math.max(1, Math.ceil(stats.count / PAGE_SIZE)),
      stats: { count: stats.count, amount: stats.amount, paid: stats.paid, remaining: stats.remaining },
    });
  } catch (error) {
    return jsonError(error, 500);
  }
}

export async function POST(req) {
  try {
    const data = clean(await req.json());
    const now = new Date();
    const result = await (await db()).collection('bookings').insertOne({ ...data, created_at: now, updated_at: now });
    return NextResponse.json({ _id: result.insertedId.toString(), ...data, created_at: now.toISOString(), updated_at: now.toISOString() }, { status: 201 });
  } catch (error) {
    return jsonError(error, error.message?.startsWith('الإعدادات ناقصة') ? 500 : 400);
  }
}
