import { NextResponse } from 'next/server';
import { db, ser } from '@/lib/mongodb';
import { jsonError } from '@/lib/api';
import { paymentBucketExpression, paymentMatch } from '@/lib/payments';

export const dynamic = 'force-dynamic';
const PAGE_SIZE = 50;

export async function GET(req) {
  try {
    const params = new URL(req.url).searchParams;
    const from = params.get('from');
    const to = params.get('to');
    const page = Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1);
    const payment = ['due', 'paid'].includes(params.get('payment')) ? params.get('payment') : 'all';
    const dateFilter = {};
    if (from || to) dateFilter.event_date = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
    const paymentFilter = paymentMatch(payment);
    const statusStages = paymentFilter ? [{ $match: paymentFilter }] : [];

    const result = await (await db()).collection('bookings').aggregate([
      { $match: dateFilter },
      { $sort: { event_date: -1, created_at: -1 } },
      { $set: { report_remaining: { $max: [0, { $subtract: [{ $ifNull: ['$total_amount', 0] }, { $ifNull: ['$paid', 0] }] }] } } },
      { $facet: {
        days: [
          ...statusStages,
          { $group: { _id: '$event_date', count: { $sum: 1 }, total: { $sum: '$total_amount' }, paid: { $sum: '$paid' }, remaining: { $sum: '$report_remaining' } } },
          { $sort: { _id: 1 } },
        ],
        orders: [
          ...statusStages,
          { $skip: (page - 1) * PAGE_SIZE },
          { $limit: PAGE_SIZE },
          { $project: { _id: 1, client_name: 1, event_date: 1, package: 1, phone: 1, session_location: 1, hall_location: 1, total_amount: 1, paid: 1, remaining: '$report_remaining', notes: 1, created_at: 1, updated_at: 1 } },
        ],
        summary: [
          ...statusStages,
          { $group: { _id: null, count: { $sum: 1 }, total: { $sum: '$total_amount' }, paid: { $sum: '$paid' }, remaining: { $sum: '$report_remaining' } } },
        ],
        count: [...statusStages, { $count: 'total' }],
        paymentCounts: [
          { $group: { _id: paymentBucketExpression(), count: { $sum: 1 } } },
        ],
      } },
    ], { maxTimeMS: 15000 }).next();

    const summary = result?.summary?.[0] || { count: 0, total: 0, paid: 0, remaining: 0 };
    const total = result?.count?.[0]?.total || 0;
    return NextResponse.json({
      days: (result?.days || []).map(day => ({ date: day._id, count: day.count, total: day.total, paid: day.paid, remaining: day.remaining })),
      orders: (result?.orders || []).map(ser),
      summary: { count: summary.count, total: summary.total, paid: summary.paid, remaining: summary.remaining },
      paymentCounts: (result?.paymentCounts || []).reduce((counts, item) => ({ ...counts, [item._id]: item.count }), { all: (result?.paymentCounts || []).reduce((sum, item) => sum + item.count, 0), due: 0, paid: 0 }),
      total,
      page,
      pageSize: PAGE_SIZE,
      pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      payment,
    });
  } catch (error) {
    return jsonError(error, 500);
  }
}
