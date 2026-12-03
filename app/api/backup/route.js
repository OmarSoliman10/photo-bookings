import { db } from '@/lib/mongodb';
import { escapeCsv } from '@/lib/api';

export const dynamic = 'force-dynamic';
const headers = ['معرّف الحجز', 'اسم العميل', 'تاريخ المناسبة', 'الباكيدج', 'رقم الموبايل', 'مكان السيشن', 'مكان القاعة', 'إجمالي المبلغ', 'الواصل', 'المتبقي', 'ملاحظات', 'تاريخ الإنشاء', 'آخر تحديث'];
const encoder = new TextEncoder();
const csvValue = value => value instanceof Date ? value.toISOString() : value ?? '';

export async function GET() {
  let cursor;
  try {
    cursor = (await db()).collection('bookings').find({}).sort({ event_date: 1, created_at: 1 }).batchSize(500);
    const iterator = cursor[Symbol.asyncIterator]();
    let headerSent = false;
    const stream = new ReadableStream({
      async pull(controller) {
        try {
          if (!headerSent) {
            headerSent = true;
            controller.enqueue(encoder.encode('\uFEFF' + headers.map(escapeCsv).join(',') + '\r\n'));
            return;
          }
          let chunk = '';
          let done = false;
          for (let index = 0; index < 500; index++) {
            const next = await iterator.next();
            if (next.done) { done = true; break; }
            const item = next.value;
            chunk += [item._id, item.client_name, item.event_date, item.package, item.phone, item.session_location, item.hall_location, item.total_amount, item.paid, item.remaining, item.notes, item.created_at, item.updated_at].map(value => escapeCsv(csvValue(value))).join(',') + '\r\n';
          }
          if (chunk) controller.enqueue(encoder.encode(chunk));
          if (done) { await cursor.close(); controller.close(); }
        } catch (error) {
          await cursor.close().catch(() => {});
          controller.error(error);
        }
      },
      async cancel() { await cursor.close().catch(() => {}); },
    });
    return new Response(stream, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="photo-bookings-full-backup.csv"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    await cursor?.close().catch(() => {});
    return Response.json({ error: error.message || 'تعذر تنزيل النسخة الاحتياطية.' }, { status: 500 });
  }
}