'use client';
import { useState } from 'react';
import { useFeedback } from '@/components/FeedbackProvider';

export default function Login() {
  const { notify } = useFeedback();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'تعذر تسجيل الدخول.');
      window.location.replace('/bookings');
    } catch (submitError) {
      setError(submitError.message);
      notify(submitError.message || 'تعذر تسجيل الدخول.', 'error');
      setBusy(false);
    }
  }

  return <main className="login-screen"><div className="login-glow glow-one"/><div className="login-glow glow-two"/><section className="login-card">
    <div className="login-logo">م</div><p className="eyebrow">مساحة عملك، مرتبة</p><h1>محمد سيد</h1><p className="login-sub">سجّل دخولك لإدارة حجوزات التصوير.</p>
    <form onSubmit={submit}><label>البريد الإلكتروني<input type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} placeholder="name@example.com" required/></label><label>كلمة المرور<input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="••••••••••" required/></label>{error && <div className="error-box">{error}</div>}<button className="btn primary login-submit" disabled={busy}>{busy ? 'جاري تسجيل الدخول…' : 'تسجيل الدخول'} <span>←</span></button></form>
    <div className="login-foot">محمد سيد <i/> إدارة حجوزات التصوير</div>
  </section><div className="login-note">كل لحظة جميلة تستحق أن تُحفظ.</div></main>;
}
