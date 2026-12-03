'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const FeedbackContext = createContext(null);

export function FeedbackProvider({ children }) {
  const [toast, setToast] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [typedConfirmation, setTypedConfirmation] = useState('');
  const resolveDialog = useRef(null);
  const toastTimer = useRef(null);

  const notify = useCallback((message, type = 'success') => {
    window.clearTimeout(toastTimer.current);
    setToast({ message, type, id: Date.now() });
    toastTimer.current = window.setTimeout(() => setToast(null), type === 'error' ? 6000 : 3800);
  }, []);

  const confirmAction = useCallback(options => new Promise(resolve => {
    resolveDialog.current = resolve;
    setTypedConfirmation('');
    setDialog({
      title: options.title || 'تأكيد العملية',
      message: options.message || 'هل تريد المتابعة؟',
      confirmLabel: options.confirmLabel || 'تأكيد',
      cancelLabel: options.cancelLabel || 'رجوع',
      danger: Boolean(options.danger),
      requiredText: options.requiredText || '',
    });
  }), []);

  const closeDialog = useCallback(result => {
    setDialog(null);
    setTypedConfirmation('');
    resolveDialog.current?.(result);
    resolveDialog.current = null;
  }, []);

  useEffect(() => {
    if (!dialog) return undefined;
    function handleKey(event) {
      if (event.key === 'Escape') closeDialog(false);
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [dialog, closeDialog]);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  return <FeedbackContext.Provider value={{ notify, confirmAction }}>
    {children}
    <div className="feedback-layer" aria-live="polite" aria-atomic="true">
      {toast && <div key={toast.id} className={`feedback-toast ${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>
        <span className="feedback-toast-icon" aria-hidden="true">{toast.type === 'error' ? '!' : toast.type === 'info' ? 'i' : '✓'}</span>
        <span>{toast.message}</span>
        <button type="button" className="feedback-toast-close" aria-label="إغلاق الإشعار" onClick={() => setToast(null)}>×</button>
      </div>}
      {dialog && <div className="dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) closeDialog(false); }}>
        <section className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message">
          <span className={`confirm-dialog-icon${dialog.danger ? ' danger' : ''}`} aria-hidden="true">{dialog.danger ? '!' : '?'}</span>
          <h2 id="confirm-title">{dialog.title}</h2>
          <p id="confirm-message">{dialog.message}</p>
          {dialog.requiredText && <label className="confirm-required-field">اكتب للتأكيد: <b>{dialog.requiredText}</b><input autoComplete="off" value={typedConfirmation} onChange={event => setTypedConfirmation(event.target.value)} /></label>}
          <div className="confirm-dialog-actions">
            <button type="button" className="btn subtle" autoFocus onClick={() => closeDialog(false)}>{dialog.cancelLabel}</button>
            <button type="button" className={`btn ${dialog.danger ? 'danger-button' : 'primary'}`} disabled={dialog.requiredText && typedConfirmation !== dialog.requiredText} onClick={() => closeDialog(true)}>{dialog.confirmLabel}</button>
          </div>
        </section>
      </div>}
    </div>
  </FeedbackContext.Provider>;
}

export function useFeedback() {
  const context = useContext(FeedbackContext);
  if (!context) throw new Error('useFeedback must be used inside FeedbackProvider');
  return context;
}
