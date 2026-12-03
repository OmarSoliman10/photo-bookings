import { db } from '@/lib/mongodb';
import { jsonError } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const body = await req.json();
    if (body?.confirmation !== 'امسح الحجوزات التجريبية') return Response.json({ error: 'اكتب عبارة التأكيد المطلوبة.' }, { status: 400 });
    const result = await (await db()).collection('bookings').deleteMany({ _isDemo: true });
    return Response.json({ deletedCount: result.deletedCount });
  } catch (error) {
    return jsonError(error, 500);
  }
}
