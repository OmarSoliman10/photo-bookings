'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useFeedback } from '@/components/FeedbackProvider';

export default function Guard({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { notify } = useFeedback();
  async function logout() {
    try {
      const response = await fetch('/api/logout', { method: 'POST' });
      if (!response.ok) throw new Error('تعذر تسجيل الخروج. حاول مرة أخرى.');
      notify('تم تسجيل الخروج.');
      router.replace('/');
    } catch (error) {
      notify(error.message || 'تعذر تسجيل الخروج.', 'error');
    }
  }
  return <>
    <header className="topbar">
      <Link className="brand" href="/bookings"><span className="brand-mark">م</span><span>محمد سيد<small>إدارة حجوزات التصوير</small></span></Link>
      <nav>
        <Link className={pathname === '/bookings' ? 'active' : ''} href="/bookings">الحجوزات</Link>
        <Link className={pathname.includes('/bookings/') ? 'active' : ''} href="/bookings/new">＋ حجز جديد</Link>
        <Link className={pathname === '/reports' ? 'active' : ''} href="/reports">التقارير</Link>
        <Link className={pathname === '/storage' ? 'active' : ''} href="/storage">سعة التخزين</Link>
      </nav>
      <div className="top-actions"><a className="backup-link" href="/api/backup" onClick={() => notify('بدأ تجهيز النسخة الاحتياطية الكاملة.', 'info')} aria-label="تنزيل نسخة احتياطية كاملة">⬇ <span>نسخة احتياطية كاملة</span></a><button className="logout" onClick={logout}>خروج ↗</button></div>
    </header>
    <main className="shell">{children}</main>
  </>;
}
