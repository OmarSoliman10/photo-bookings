'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Guard from '@/components/Guard';
import { useFeedback } from '@/components/FeedbackProvider';

const money = value => new Intl.NumberFormat('ar-EG', { style: 'currency', currency: 'EGP', maximumFractionDigits: 0 }).format(Number(value || 0));
function dateParts(value) {
  const date = new Date(`${value}T12:00:00`);
  return {
    day: new Intl.DateTimeFormat('ar-EG', { day: '2-digit' }).format(date),
    month: new Intl.DateTimeFormat('ar-EG', { month: 'short' }).format(date),
    year: new Intl.DateTimeFormat('ar-EG', { year: 'numeric' }).format(date),
  };
}
function whatsapp(phone) {
  let number = String(phone || '').replace(/\D/g, '');
  if (number.startsWith('0')) number = '20' + number.slice(1);
  return `https://wa.me/${number}`;
}

export default function Bookings() {
  const { notify, confirmAction } = useFeedback();
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState({ count: 0, amount: 0, paid: 0, remaining: 0 });
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [focusId, setFocusId] = useState('');
  const [pages, setPages] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const handledToast = useRef(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      try {
        const query = new URLSearchParams({ page: String(page) });
        if (focusId) query.set('focus', focusId);
        if (from) query.set('from', from);
        if (to) query.set('to', to);
        if (search) query.set('q', search);
        const response = await fetch(`/api/bookings?${query}`, { signal: controller.signal, cache: 'no-store' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'تعذر تحميل الحجوزات.');
        if (!active) return;
        setItems(data.items);
        setStats(data.stats);
        setPages(data.pages);
        if (data.page !== page) setPage(data.page);
        if (focusId) setFocusId('');
        setError('');
      } catch (fetchError) {
        if (active && fetchError.name !== 'AbortError') {
          setError(fetchError.message);
          notify(fetchError.message || 'تعذر تحميل الحجوزات.', 'error');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; controller.abort(); };
  }, [from, to, search, page, reloadKey, focusId, notify]);

  useEffect(() => {
    if (handledToast.current) return;
    const query = new URLSearchParams(window.location.search);
    const id = query.get('saved');
    if (!id) return;
    handledToast.current = true;
    setFocusId(id);
    notify(query.get('action') === 'updated' ? 'تم تعديل الحجز بنجاح.' : 'تم إضافة الحجز بنجاح.');
    window.history.replaceState(window.history.state, '', '/bookings');
  }, [notify]);

  useEffect(() => {
    if (!focusId || !items.some(item => item._id === focusId)) return;
    document.getElementById(`booking-${focusId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [focusId, items]);

  async function remove(item) {
    const approved = await confirmAction({
      title: 'تأكيد حذف الحجز',
      message: `هل تريد حذف حجز ${item.client_name}؟ لا يمكن التراجع عن الحذف.`,
      confirmLabel: 'حذف الحجز',
      danger: true,
    });
    if (!approved) return;
    try {
      const response = await fetch(`/api/bookings/${item._id}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'تعذر حذف الحجز.');
      notify('تم حذف الحجز بنجاح.');
      if (items.length === 1 && page > 1) setPage(current => current - 1);
      else setReloadKey(current => current + 1);
    } catch (deleteError) {
      setError(deleteError.message);
      notify(deleteError.message || 'تعذر حذف الحجز.', 'error');
    }
  }

  const first = stats.count ? ((page - 1) * 30) + 1 : 0;
  const last = Math.min(page * 30, stats.count);

  return <Guard>
    <div className="page-head">
      <div><p className="eyebrow">مساحة التصوير</p><h1>الحجوزات</h1><p className="muted">تابع كل أوردراتك ومدفوعاتها في مكان واحد.</p></div>
      <Link className="btn primary" href="/bookings/new">＋ حجز جديد</Link>
    </div>
    <section className="stats-grid">
      <Stat icon="▤" label="عدد الحجوزات" value={stats.count} tone="gold" />
      <Stat icon="◈" label="إجمالي المبالغ" value={money(stats.amount)} tone="dark" />
      <Stat icon="✓" label="الواصل" value={money(stats.paid)} tone="green" />
      <Stat icon="◷" label="المتبقي" value={money(stats.remaining)} tone="red" />
    </section>
    <section className="filter-bar">
      <div className="filter-title"><span className="filter-icon">☷</span><b>تصفية بالتاريخ</b></div>
      <label>من <input type="date" value={from} onChange={event => { setFrom(event.target.value); setPage(1); }} /></label>
      <label>إلى <input type="date" value={to} onChange={event => { setTo(event.target.value); setPage(1); }} /></label>
      <button className="btn subtle" onClick={() => { setFrom(''); setTo(''); setPage(1); }}>مسح</button>
    </section>
    <form className="booking-search-bar" onSubmit={event => { event.preventDefault(); setSearch(searchText.trim()); setPage(1); }}>
      <label htmlFor="booking-search">بحث في بيانات الحجوزات</label>
      <div className="booking-search-controls"><input id="booking-search" type="search" value={searchText} onChange={event => setSearchText(event.target.value)} placeholder="اسم، موبايل، باكيدج، مكان، ملاحظات أو مبلغ" />
        <button className="btn primary" type="submit">⌕ بحث</button>
        {search && <button className="btn subtle" type="button" onClick={() => { setSearchText(''); setSearch(''); setPage(1); }}>مسح البحث</button>}
      </div>
      {(search || from || to) && <small className="muted">نتائج البحث والتاريخ مجتمعين{search ? ` عن «${search}»` : ''}.</small>}
    </form>
    {error && <div className="error-box">{error}</div>}
    {loading ? <div className="empty-state">جاري تحميل الحجوزات…</div> : items.length === 0 ? (
      <div className="empty-state"><div className="empty-icon">▤</div><h2>لسه مفيش حجوزات هنا</h2><p>ابدأ بإضافة أول حجز، وهتلاقي كل التفاصيل منظمة قدامك.</p><Link className="btn primary" href="/bookings/new">＋ أضف حجز جديد</Link></div>
    ) : <>
      <section className="booking-list">{items.map(item => {
        const date = dateParts(item.event_date);
        return <article id={`booking-${item._id}`} className="booking-card" key={item._id}>
          <div className="booking-main">
            <div className="date-tile"><b>{date.day}</b><span>{date.month}</span><small>{date.year}</small></div>
            <div className="client-info">
              <div className="client-title"><h2>{item.client_name}</h2>{item.package && <span className="chip">{item.package}</span>}</div>
              <div className="detail-grid"><span>📱 {item.phone || '—'}</span><span>📍 السيشن: {item.session_location || '—'}</span><span>🏛 القاعة: {item.hall_location || '—'}</span></div>
            </div>
            <div className="payment-status">{item.remaining === 0 ? <span className="paid-pill">✓ مدفوع بالكامل</span> : <span className="due-pill">متبقي {money(item.remaining)}</span>}</div>
          </div>
          <div className="money-strip"><div><small>الإجمالي</small><b>{money(item.total_amount)}</b></div><div><small>الواصل</small><b className="green-text">{money(item.paid)}</b></div><div><small>المتبقي</small><b className="red-text">{money(item.remaining)}</b></div></div>
          {item.notes && <p className="notes"><b>ملاحظات:</b> {item.notes}</p>}
          <div className="card-actions">{item.phone && <><a className="action call" href={`tel:${item.phone}`}>📞 اتصال</a><a className="action whatsapp" href={whatsapp(item.phone)} target="_blank" rel="noreferrer">💬 واتساب</a></>}<Link className="action edit" href={`/bookings/${item._id}`}>✏️ تعديل</Link><button className="action delete" onClick={() => remove(item)}>🗑 حذف</button></div>
        </article>;
      })}</section>
      <div className="pagination"><span>عرض {first}–{last} من {stats.count}</span><div><button className="btn subtle" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>السابق</button><b>صفحة {page} من {pages}</b><button className="btn subtle" disabled={page >= pages} onClick={() => setPage(value => value + 1)}>التالي</button></div></div>
    </>}
  </Guard>;
}

function Stat({ icon, label, value, tone }) {
  return <article className="stat-card"><span className={`stat-icon ${tone}`}>{icon}</span><div><small>{label}</small><strong>{value}</strong></div></article>;
}
