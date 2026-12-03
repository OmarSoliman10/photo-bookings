'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Guard from '@/components/Guard';
import { useFeedback } from '@/components/FeedbackProvider';

const blank = { client_name: '', event_date: '', package: '', phone: '', session_location: '', hall_location: '', total_amount: 0, paid: 0, notes: '' };
const money = value => new Intl.NumberFormat('ar-EG', { style: 'currency', currency: 'EGP', maximumFractionDigits: 2 }).format(value || 0);

export default function BookingForm() {
  const { notify } = useFeedback();
  const params = useParams();
  const router = useRouter();
  const isEdit = params.id !== 'new';
  const [form, setForm] = useState(blank);
  const [loading, setLoading] = useState(isEdit);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    const controller = new AbortController();
    fetch(`/api/bookings/${params.id}`, { signal: controller.signal, cache: 'no-store' })
      .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error); setForm(data); })
      .catch(fetchError => { if (fetchError.name !== 'AbortError') { setError(fetchError.message); notify(fetchError.message || 'تعذر تحميل بيانات الحجز.', 'error'); } })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [isEdit, params.id, notify]);

  function change(event) {
    setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  }

  const remaining = Math.max(0, (Number(form.total_amount) || 0) - (Number(form.paid) || 0));

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch(isEdit ? `/api/bookings/${params.id}` : '/api/bookings', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'تعذر حفظ الحجز.');
      const kind = isEdit ? 'updated' : 'created';
      router.replace(`/bookings?saved=${encodeURIComponent(data._id)}&action=${kind}`);
    } catch (saveError) {
      setError(saveError.message);
      notify(saveError.message || 'تعذر حفظ الحجز.', 'error');
      setBusy(false);
    }
  }

  return <Guard>
    <div className="page-head"><div><Link className="back-link" href="/bookings">← كل الحجوزات</Link><p className="eyebrow">بياناتك كاملة في مكان واحد</p><h1>{isEdit ? 'تعديل الحجز' : 'حجز جديد'}</h1><p className="muted">اكتب بيانات العميل والمناسبة والحساب في نموذج واحد.</p></div></div>
    {loading ? <div className="empty-state">جاري تحميل بيانات الحجز…</div> : <form className="form-layout" onSubmit={save}>
      <section className="form-card booking-form-card">
        <div className="form-grid booking-fields">
          <Field label="اسم العميل *"><input name="client_name" value={form.client_name} onChange={change} required maxLength="160" autoFocus placeholder="مثال: أحمد محمد" /></Field>
          <Field label="رقم الموبايل"><input name="phone" value={form.phone || ''} onChange={change} dir="ltr" inputMode="tel" placeholder="01xxxxxxxxx" /></Field>
          <Field label="الباكيدج"><input name="package" value={form.package || ''} onChange={change} placeholder="مثال: باكيدج كلاسيك" /></Field>
          <Field label="تاريخ المناسبة *"><input type="date" name="event_date" value={form.event_date || ''} onChange={change} required /></Field>
          <Field label="مكان السيشن"><input name="session_location" value={form.session_location || ''} onChange={change} placeholder="اسم المكان أو العنوان" /></Field>
          <Field label="مكان القاعة"><input name="hall_location" value={form.hall_location || ''} onChange={change} placeholder="اسم القاعة" /></Field>
          <Field label="إجمالي المبلغ (جنيه) *"><input type="number" name="total_amount" min="0" step="0.01" inputMode="decimal" value={form.total_amount ?? 0} onChange={change} required /></Field>
          <Field label="الواصل (جنيه) *"><input type="number" name="paid" min="0" step="0.01" inputMode="decimal" value={form.paid ?? 0} onChange={change} required /></Field>
          <div className="remaining-preview"><small>المتبقي بيتحسب تلقائيًا</small><b>{money(remaining)}</b></div>
          <Field label="ملاحظات" wide><textarea name="notes" value={form.notes || ''} onChange={change} rows="3" placeholder="أي تفاصيل إضافية…" /></Field>
        </div>
      </section>
      {error && <div className="error-box">{error}</div>}
      <div className="form-footer"><Link className="btn subtle" href="/bookings">إلغاء</Link><button className="btn primary" disabled={busy}>{busy ? 'جاري الحفظ…' : 'حفظ الحجز'} <span>←</span></button></div>
    </form>}
  </Guard>;
}

function Field({ label, wide = false, children }) {
  return <label className={`field${wide ? ' wide' : ''}`}>{label}{children}</label>;
}
