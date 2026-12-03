'use client';

import { useEffect, useState } from 'react';
import Guard from '@/components/Guard';
import { useFeedback } from '@/components/FeedbackProvider';

const money = value => new Intl.NumberFormat('ar-EG', { style: 'currency', currency: 'EGP', maximumFractionDigits: 0 }).format(value || 0);
const dateToday = () => new Date().toLocaleDateString('en-CA');
const paymentTitles = { all: 'كل الحجوزات في الفترة', due: 'حجوزات عليها مبالغ متبقية', paid: 'حجوزات مدفوعة بالكامل' };

export default function Reports() {
  const { notify } = useFeedback();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [payment, setPayment] = useState('all');
  const [report, setReport] = useState({ days: [], orders: [], summary: { count: 0, total: 0, paid: 0, remaining: 0 }, paymentCounts: { all: 0, due: 0, paid: 0 }, total: 0, page: 1, pages: 1 });
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      try {
        const query = new URLSearchParams({ page: String(page), payment });
        if (from) query.set('from', from);
        if (to) query.set('to', to);
        const response = await fetch(`/api/reports?${query}`, { signal: controller.signal, cache: 'no-store' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'تعذر تحميل التقرير.');
        setReport(data);
        setError('');
      } catch (fetchError) {
        if (fetchError.name !== 'AbortError') {
          setError(fetchError.message);
          notify(fetchError.message || 'تعذر تحميل التقرير.', 'error');
        }
      } finally {
        setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [from, to, page, payment, notify]);

  const exportQuery = new URLSearchParams();
  if (from) exportQuery.set('from', from);
  if (to) exportQuery.set('to', to);
  const exportHref = `/api/reports/export?${exportQuery}`;
  const paymentCounts = report.paymentCounts || { all: report.total, due: 0, paid: 0 };

  function changePayment(nextPayment) {
    setPayment(nextPayment);
    setPage(1);
  }

  return <Guard>
    <div className="page-head"><div><p className="eyebrow">أرقام واضحة لقرارات أذكى</p><h1>التقارير</h1><p className="muted">اعرف إجمالي الشغل، الحجوزات المدفوعة، والمبالغ اللي لسه عند العملاء.</p></div></div>

    <section className="filter-bar report-filter" aria-label="اختيار فترة التقرير">
      <div className="filter-title"><span className="filter-icon">▤</span><b>الفترة الزمنية</b></div>
      <label>من <input type="date" value={from} onChange={event => { setFrom(event.target.value); setPage(1); }} /></label>
      <label>إلى <input type="date" value={to} onChange={event => { setTo(event.target.value); setPage(1); }} /></label>
      <div className="report-filter-actions">
        <button className="btn subtle" onClick={() => { setFrom(''); setTo(''); setPage(1); }}>كل الفترات</button>
        <button className="btn subtle" onClick={() => { const today = dateToday(); setFrom(today); setTo(today); setPage(1); }}>اليوم</button>
        <a className="btn primary export-button" href={exportHref} onClick={() => notify('جاري تجهيز ملف Excel بأوراق منفصلة لكل حالة سداد.', 'info')}>⬇ تنزيل Excel</a>
      </div>
    </section>

    {error && <div className="error-box" role="alert">{error}</div>}
    <div className="report-title"><span></span><h2>ملخص الفترة</h2><small>{from || to ? `${from || 'البداية'} — ${to || 'اليوم'}` : 'كل الفترات'}</small></div>
    <section className="stats-grid report-stats">
      <Stat label="عدد الحجوزات" value={report.summary.count} icon="▤" tone="gold" />
      <Stat label="إجمالي المبالغ" value={money(report.summary.total)} icon="◈" tone="dark" />
      <Stat label="إجمالي الواصل" value={money(report.summary.paid)} icon="✓" tone="green" />
      <Stat label="إجمالي المتبقي" value={money(report.summary.remaining)} icon="◷" tone="red" />
    </section>

    <section className="payment-report-panel" aria-label="تقارير حالة السداد">
      <div className="payment-report-heading"><div><p className="eyebrow">متابعة الحسابات</p><h2>حالة سداد الحجوزات</h2></div><small>الأعداد حسب الفترة المختارة</small></div>
      <div className="payment-tabs" role="tablist" aria-label="فلترة الحجوزات حسب السداد">
        <button type="button" role="tab" aria-selected={payment === 'all'} className={payment === 'all' ? 'active' : ''} onClick={() => changePayment('all')}><span>كل الحجوزات</span><b>{paymentCounts.all}</b></button>
        <button type="button" role="tab" aria-selected={payment === 'due'} className={`due-tab${payment === 'due' ? ' active' : ''}`} onClick={() => changePayment('due')}><span>عليهم باقي</span><b>{paymentCounts.due}</b></button>
        <button type="button" role="tab" aria-selected={payment === 'paid'} className={`paid-tab${payment === 'paid' ? ' active' : ''}`} onClick={() => changePayment('paid')}><span>مدفوع بالكامل</span><b>{paymentCounts.paid}</b></button>
      </div>
      {payment === 'due' && paymentCounts.due > 0 && <div className="payment-report-alert due-alert" role="status">⚠️ انتباه: فيه {paymentCounts.due} حجز عليهم مبالغ متبقية. راجع التفاصيل وتواصل مع العملاء.</div>}
      {payment === 'paid' && <div className="payment-report-alert paid-alert" role="status">✓ التقرير يعرض الحجوزات التي تم سداد إجماليها بالكامل.</div>}
    </section>

    <div className="report-title"><span></span><h2>تفاصيل كل يوم</h2><small>{report.days.length} يوم</small></div>
    <section className="table-card"><div className="table-wrap"><table><thead><tr><th>اليوم والتاريخ</th><th>عدد الحجوزات</th><th>الإجمالي</th><th>الواصل</th><th>المتبقي</th></tr></thead><tbody>
      {loading ? <tr><td colSpan="5" className="table-empty">جاري تجهيز التقرير…</td></tr> : report.days.length === 0 ? <tr><td colSpan="5" className="table-empty">مفيش حجوزات في الاختيار ده.</td></tr> : report.days.map(day => <tr key={day.date}><td data-label="اليوم والتاريخ"><b>{new Intl.DateTimeFormat('ar-EG', { weekday: 'long' }).format(new Date(`${day.date}T12:00:00`))}</b><small>{day.date}</small></td><td data-label="عدد الحجوزات">{day.count}</td><td data-label="الإجمالي">{money(day.total)}</td><td data-label="الواصل" className="green-text">{money(day.paid)}</td><td data-label="المتبقي" className="red-text">{money(day.remaining)}</td></tr>)}
    </tbody></table></div></section>

    <div className="report-title"><span></span><h2>{paymentTitles[payment]}</h2><small>{report.total} حجز</small></div>
    <section className="table-card order-table-card"><div className="table-wrap"><table><thead><tr><th>العميل والتاريخ</th><th>الباكيدج والتواصل</th><th>المكان</th><th>الإجمالي</th><th>الواصل</th><th>المتبقي</th><th>ملاحظات</th></tr></thead><tbody>
      {loading ? <tr><td colSpan="7" className="table-empty">جاري تجهيز التقرير…</td></tr> : report.orders.length === 0 ? <tr><td colSpan="7" className="table-empty">مفيش حجوزات في التقرير ده.</td></tr> : report.orders.map(order => {
        const due = Number(order.total_amount || 0) > Number(order.paid || 0);
        return <tr className={`report-order-row ${due ? 'report-row-due' : 'report-row-paid'}`} key={order._id}>
          <td data-label="العميل والتاريخ"><b>{order.client_name}</b><small>{order.event_date}</small><span className={`payment-flag ${due ? 'due' : 'paid'}`}>{due ? `⚠️ عليه باقي ${money(order.remaining)}` : '✓ مدفوع بالكامل'}</span></td>
          <td data-label="الباكيدج والتواصل">{order.package || '—'}<small>{order.phone || '—'}</small></td>
          <td data-label="المكان">{order.session_location || '—'}<small>{order.hall_location || ''}</small></td>
          <td data-label="الإجمالي">{money(order.total_amount)}</td>
          <td data-label="الواصل" className="green-text">{money(order.paid)}</td>
          <td data-label="المتبقي" className={due ? 'red-text' : 'green-text'}>{money(order.remaining)}</td>
          <td data-label="ملاحظات">{order.notes || '—'}</td>
        </tr>;
      })}
    </tbody></table></div></section>

    {report.pages > 1 && <div className="pagination"><span>عرض {(page - 1) * report.pageSize + 1}–{Math.min(page * report.pageSize, report.total)} من {report.total}</span><div><button className="btn subtle" disabled={page <= 1 || loading} onClick={() => setPage(value => value - 1)}>السابق</button><b>صفحة {page} من {report.pages}</b><button className="btn subtle" disabled={page >= report.pages || loading} onClick={() => setPage(value => value + 1)}>التالي</button></div></div>}
    <p className="export-note">ملف Excel منسق ويضم ملخصًا، وكل الحجوزات، والحجوزات التي عليها باقي، والمدفوعة بالكامل. يلتزم بالفترة المختارة ولا يغيّر البيانات.</p>
  </Guard>;
}

function Stat({ label, value, icon, tone }) {
  return <article className="stat-card"><span className={`stat-icon ${tone}`}>{icon}</span><div><small>{label}</small><strong>{value}</strong></div></article>;
}
