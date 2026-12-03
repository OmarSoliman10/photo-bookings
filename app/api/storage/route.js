import { NextResponse } from 'next/server';
import { db, mongoClient } from '@/lib/mongodb';
import { jsonError } from '@/lib/api';

export const dynamic = 'force-dynamic';
const LIMIT_BYTES = 512 * 1024 * 1024;

export async function GET() {
  try {
    const client = await mongoClient();
    const database = await db();
    const [bookingCount, demoBookingCount, sample] = await Promise.all([
      database.collection('bookings').countDocuments({}, { maxTimeMS: 8000 }),
      database.collection('bookings').countDocuments({ _isDemo: true }, { maxTimeMS: 8000 }),
      database.collection('bookings').aggregate([
        { $sample: { size: 50 } },
        { $project: { bytes: { $bsonSize: '$$ROOT' } } },
        { $group: { _id: null, average: { $avg: '$bytes' } } },
      ], { maxTimeMS: 8000 }).toArray(),
    ]);

    let usedBytes;
    let scope = 'cluster';
    let measurement = 'atlasSize';
    try {
      const stats = await client.db('admin').command({ atlasSize: 1, maxTimeMS: 8000 });
      usedBytes = Number(stats.atlasSize ?? (stats.totals?.dataSize || 0) + (stats.totals?.indexSize || 0));
    } catch {
      const stats = await database.command({ dbStats: 1 });
      usedBytes = Number(stats.dataSize || 0) + Number(stats.indexSize || 0);
      scope = 'database';
      measurement = 'dbStats';
    }

    const remainingBytes = Math.max(0, LIMIT_BYTES - usedBytes);
    const averageBookingBytes = Number(sample[0]?.average || 0);
    const estimatedMoreBookings = averageBookingBytes ? Math.floor(remainingBytes / (averageBookingBytes + 96)) : null;
    return NextResponse.json({
      usedBytes,
      limitBytes: LIMIT_BYTES,
      remainingBytes,
      percent: Math.min(100, Math.round((usedBytes / LIMIT_BYTES) * 1000) / 10),
      bookingCount,
      demoBookingCount,
      averageBookingBytes: Math.round(averageBookingBytes),
      estimatedMoreBookings,
      measuredAt: new Date().toISOString(),
      scope,
      measurement,
    });
  } catch (error) {
    return jsonError(error, 503);
  }
}
