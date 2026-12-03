import ExcelJS from 'exceljs';
import { db } from '@/lib/mongodb';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

const columns = [
  { header: 'كود الحجز', key: 'id', width: 27 },
  { header: 'اسم العميل', key: 'name', width: 26 },
  { header: 'تاريخ المناسبة', key: 'date', width: 18 },
  { header: 'الباكيدج', key: 'package', width: 24 },
  { header: 'رقم الموبايل', key: 'phone', width: 18 },
  { header: 'مكان السيشن', key: 'session', width: 24 },
  { header: 'مكان القاعة', key: 'hall', width: 24 },
  { header: 'الإجمالي (ج.م.)', key: 'total', width: 18, style: { numFmt: '#,##0.00 "ج.م."' } },
  { header: 'الواصل (ج.م.)', key: 'paid', width: 18, style: { numFmt: '#,##0.00 "ج.م."' } },
  { header: 'المتبقي (ج.م.)', key: 'remaining', width: 18, style: { numFmt: '#,##0.00 "ج.م."' } },
  { header: 'حالة السداد', key: 'status', width: 21 },
  { header: 'ملاحظات', key: 'notes', width: 38 },
  { header: 'تاريخ الإضافة', key: 'created', width: 23 },
];

function addBookingSheet(workbook, name, title, tabColor) {
  const sheet = workbook.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1, rightToLeft: true }] });
  sheet.columns = columns;
  sheet.autoFilter = { from: 'A1', to: 'M1' };
  sheet.properties.tabColor = { argb: tabColor };
  sheet.getRow(1).height = 30;
  sheet.getRow(1).eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF253747' } };
    cell.font = { name: 'Arial', bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = { bottom: { style: 'medium', color: { argb: 'FFB58A55' } } };
  });
  sheet.headerFooter.oddHeader = `&B${title}`;
  sheet.headerFooter.oddFooter = '&P من &N';
  return sheet;
}

function bookingRow(item) {
  const total = Number(item.total_amount || 0);
  const paid = Number(item.paid || 0);
  const remaining = Math.max(0, total - paid);
  const settled = remaining === 0;
  return {
    id: String(item._id), name: item.client_name || '', date: item.event_date || '', package: item.package || '',
    phone: item.phone || '', session: item.session_location || '', hall: item.hall_location || '',
    total, paid, remaining, status: settled ? 'مدفوع بالكامل' : 'متبقي مبلغ', notes: item.notes || '',
    created: item.created_at instanceof Date ? item.created_at.toLocaleString('en-GB') : String(item.created_at || ''),
  };
}

function appendStyled(sheet, row) {
  sheet.addRow(row);
}

export async function GET(req) {
  let cursor;
  try {
    const params = new URL(req.url).searchParams;
    const from = params.get('from');
    const to = params.get('to');
    const filter = {};
    if (from || to) filter.event_date = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
    cursor = (await db()).collection('bookings').find(filter).sort({ event_date: 1, created_at: 1 }).batchSize(500).maxTimeMS(30000);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'محمد سيد';
    workbook.created = new Date();
    workbook.subject = 'تقرير الحجوزات والمدفوعات';
    workbook.views = [{ x: 0, y: 0, width: 18000, height: 10000, firstSheet: 0, activeTab: 0 }];
    const summarySheet = workbook.addWorksheet('ملخص التقرير', { views: [{ rightToLeft: true }] });
    const dueSheet = addBookingSheet(workbook, 'عليهم باقي', 'الحجوزات التي عليها مبالغ', 'FFB91C1C');
    const paidSheet = addBookingSheet(workbook, 'مدفوع بالكامل', 'الحجوزات المسددة بالكامل', 'FF15803D');
    const stats = { count: 0, total: 0, paid: 0, remaining: 0, dueCount: 0, paidCount: 0 };

    for await (const item of cursor) {
      const row = bookingRow(item);
      stats.count++;
      stats.total += row.total;
      stats.paid += row.paid;
      stats.remaining += row.remaining;
      if (row.remaining > 0) { stats.dueCount++; appendStyled(dueSheet, row); }
      else { stats.paidCount++; appendStyled(paidSheet, row); }
    }
    await cursor.close();

    const fromLabel = from || 'كل الفترات';
    const toLabel = to || 'كل الفترات';
    summarySheet.columns = [{ width: 34 }, { width: 28 }];
    summarySheet.mergeCells('A1:B1');
    summarySheet.getCell('A1').value = 'محمد سيد | تقرير الحجوزات';
    summarySheet.getCell('A1').font = { name: 'Arial', bold: true, size: 18, color: { argb: 'FFFFFFFF' } };
    summarySheet.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF253747' } };
    summarySheet.getCell('A1').alignment = { horizontal: 'right', vertical: 'middle' };
    summarySheet.getRow(1).height = 38;
    summarySheet.addRow(['الفترة من', fromLabel]);
    summarySheet.addRow(['الفترة إلى', toLabel]);
    summarySheet.addRow([]);
    summarySheet.addRow(['ملخص الحسابات', 'القيمة']);
    summarySheet.addRow(['عدد الحجوزات', stats.count]);
    summarySheet.addRow(['إجمالي المبالغ (ج.م.)', stats.total]);
    summarySheet.addRow(['إجمالي الواصل (ج.م.)', stats.paid]);
    summarySheet.addRow(['إجمالي المتبقي (ج.م.)', stats.remaining]);
    summarySheet.addRow([]);
    summarySheet.addRow(['حالة السداد', 'عدد الحجوزات']);
    summarySheet.addRow(['عليهم مبلغ متبقي', stats.dueCount]);
    summarySheet.addRow(['مدفوع بالكامل', stats.paidCount]);
    [5, 11].forEach(rowNumber => summarySheet.getRow(rowNumber).eachCell(cell => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF253747' } };
      cell.font = { name: 'Arial', bold: true, color: { argb: 'FFFFFFFF' } };
    }));
    [7, 8, 9].forEach(rowNumber => { summarySheet.getCell(`B${rowNumber}`).numFmt = '#,##0.00 "ج.م."'; });
    summarySheet.eachRow(row => row.eachCell(cell => { if (!cell.font?.bold) cell.font = { name: 'Arial', size: 11, color: { argb: 'FF253747' } }; cell.alignment = { horizontal: 'right', vertical: 'middle' }; }));
    summarySheet.views = [{ state: 'frozen', ySplit: 1, rightToLeft: true }];

    const buffer = await workbook.xlsx.writeBuffer({ zip: { compressionOptions: { level: 1 } } });
    const safeFrom = (from || 'start').replace(/[^0-9-]/g, '');
    const safeTo = (to || 'end').replace(/[^0-9-]/g, '');
    return new Response(Buffer.from(buffer), { headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="photo-bookings-${safeFrom}-to-${safeTo}.xlsx"; filename*=UTF-8''${encodeURIComponent(`تقرير-الحجوزات-${safeFrom}-${safeTo}.xlsx`)}`,
      'Cache-Control': 'no-store',
    } });
  } catch (error) {
    await cursor?.close().catch(() => {});
    return Response.json({ error: error.message || 'تعذر تصدير التقرير.' }, { status: 500 });
  }
}
