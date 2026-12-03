'use client';
import { useCallback, useEffect, useState } from 'react';
import Guard from '@/components/Guard';
import { useFeedback } from '@/components/FeedbackProvider';

const formatBytes = value => {
  if (value == null) return '—';
  if (value >= 1024 ** 3) return `${(value / 1024 ** 3).toFixed(2)} جيجابايت`;
  return `${(value / 1024 ** 2).toFixed(1)} ميجابايت`;
};

export default function StoragePage() {
  const { notify, confirmAction } = useFeedback();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const load = useCallback(async ({ showSuccess = false } = {}) => {
    setLoading(true);
    try {
      const response = await fetch('/api/storage', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'تعذر قراءة سعة Atlas.');
      setData(result);
      setError('');
      if (showSuccess) notify('تم تحديث قياس السعة بنجاح.');
    } catch (fetchError) {
      setError(fetchError.message);
      notify(fetchError.message || 'تعذر قراءة سعة قاعدة البيانات.', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);
  useEffect(() => { load(); }, [load]);

  async function runMaintenance({ endpoint, phrase, title, message, label }) {
    const approved = await confirmAction({ title, message, confirmLabel: label, danger: true, requiredText: phrase });
    if (!approved) return;
    try {
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirmation: phrase }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'تعذر تنفيذ العملية.');
      notify(`تمت العملية. عدد الحجوزات المحذوفة: ${new Intl.NumberFormat('ar-EG').format(result.deletedCount)}.`);
      await load();
    } catch (actionError) {
      notify(actionError.message || 'تعذر تنفيذ العملية.', 'error');
    }
  }

  return <Guard>
    <div className="page-head"><div><p className="eyebrow">تابع مساحة الكلاستر</p><h1>سعة قاعدة البيانات</h1><p className="muted">تحديث يدوي لقياس مساحة Atlas المجانية.</p></div><button className="btn primary" onClick={() => load({ showSuccess: true })} disabled={loading}>{loading ? 'جاري التحديث…' : '↻ تحديث السعة'}</button></div>
    {error && <div className="error-box"><b>لم نقدر نقرأ السعة.</b><br />{error}<p>قراءة السعة تستخدم أمر Atlas `atlasSize` المدعوم في M0. لو ظهر رفض صلاحية، تقدر تراجع الحجم من Atlas Data Explorer.</p></div>}
    {loading && !data ? <div className="empty-state">جاري قراءة بيانات الكلاستر…</div> : data && <>
      <section className="storage-hero">
        <div className="storage-heading"><div><small>المساحة المستخدمة على الكلاستر كله</small><h2>{formatBytes(data.usedBytes)} <span>من {formatBytes(data.limitBytes)}</span></h2></div><strong>{data.percent}%</strong></div>
        <div className="storage-track"><span style={{ width: `${Math.max(1, data.percent)}%` }} /></div>
        <div className="storage-scale"><span>المتبقي: <b>{formatBytes(data.remainingBytes)}</b></span><span>{data.scope === 'cluster' ? 'الاستخدام يشمل كل قواعد البيانات والفهارس في الكلاستر' : 'ده قياس قاعدة photo_bookings فقط؛ قواعد البيانات الأخرى مش محسوبة'}</span></div>
      </section>
      <section className="stats-grid storage-stats"><Stat label="حجوزات الموقع" value={new Intl.NumberFormat('ar-EG').format(data.bookingCount)} icon="▤" tone="gold" /><Stat label="متوسط حجم الحجز" value={formatBytes(data.averageBookingBytes)} icon="◈" tone="dark" /><Stat label="حجوزات إضافية تقديريًا" value={data.estimatedMoreBookings == null ? '—' : new Intl.NumberFormat('ar-EG').format(data.estimatedMoreBookings)} icon="＋" tone="green" /></section>
      <div className="storage-note"><b>سبب الرقم:</b> {data.scope === 'cluster' ? 'المساحة المعروضة هي مجموع استخدام الكلاستر كله، بما فيها قواعد البيانات والفهارس، مش بيانات الحجوزات وحدها.' : 'القراءة الحالية تخص قاعدة التطبيق فقط، ولا تشمل بقية قواعد الكلاستر.'} الحد الظاهر 512 ميجابايت، والمتبقي محسوب تحته. تقدير الحجوزات الإضافية تقريبي من متوسط حجم السجلات الحالية مع هامش للفهرس؛ لذلك لا يضمن مدة استخدام ثابتة. آخر قياس: {new Date(data.measuredAt).toLocaleString('ar-EG')}.</div>
      <section className="maintenance-panel">
        <div><p className="eyebrow">إدارة بيانات التطبيق</p><h2>بيانات الحجوزات</h2><p>الحجوزات التجريبية منفصلة بعلامة خاصة؛ حذفها لا يمس الحجوزات الفعلية. التصفير الكامل يحذف كل حجوزات التطبيق.</p></div>
        <div className="maintenance-actions">
          {data.demoBookingCount > 0 && <button className="btn subtle" onClick={() => runMaintenance({ endpoint: '/api/maintenance/clear-demo', phrase: 'امسح الحجوزات التجريبية', title: 'حذف بيانات الاختبار', message: `سيتم حذف ${data.demoBookingCount} حجز تجريبي فقط. الحجوزات الفعلية محفوظة.`, label: 'حذف البيانات التجريبية' })}>حذف الحجوزات التجريبية ({new Intl.NumberFormat('ar-EG').format(data.demoBookingCount)})</button>}
          <button className="btn danger-button" onClick={() => runMaintenance({ endpoint: '/api/maintenance/reset-bookings', phrase: 'امسح كل الحجوزات', title: 'تصفير كل الحجوزات', message: `سيتم حذف كل الحجوزات وعددها ${new Intl.NumberFormat('ar-EG').format(data.bookingCount)} نهائيًا. اكتب عبارة التأكيد للمتابعة.`, label: 'تصفير كل الحجوزات' })}>تصفير كل الحجوزات</button>
        </div>
      </section>
    </>}
  </Guard>;
}

function Stat({ label, value, icon, tone }) {
  return <article className="stat-card"><span className={`stat-icon ${tone}`}>{icon}</span><div><small>{label}</small><strong>{value}</strong></div></article>;
}
