import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { X, CheckCircle2, AlertTriangle, Info, Loader2, Inbox } from 'lucide-react';
import { classNames } from './utils';

type ToastKind = 'success' | 'error' | 'info';
type ToastItem = { id: number; message: string; kind: ToastKind };
type ToastFn = (message: string, kind?: ToastKind) => void;

const ToastContext = createContext<ToastFn>(() => {});
export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const idRef = useRef(1);
  const notify = useCallback<ToastFn>((message, kind = 'success') => {
    const id = idRef.current++;
    setItems((prev) => [...prev, { id, message, kind }]);
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 5000);
  }, []);
  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="toast-host" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={classNames('toast', `toast-${t.kind}`)}>
            {t.kind === 'success' ? <CheckCircle2 size={17} /> : t.kind === 'error' ? <AlertTriangle size={17} /> : <Info size={17} />}
            <span>{t.message}</span>
            <button className="icon-btn ghost" onClick={() => setItems((prev) => prev.filter((x) => x.id !== t.id))} aria-label="بستن">
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function Modal({
  open, onClose, title, children, footer, size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={classNames('modal', `modal-${size}`)} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn ghost" onClick={onClose} aria-label="بستن">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </div>
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="loading-row">
      <Loader2 size={20} className="spin" />
      <span>{label || 'در حال بارگذاری…'}</span>
    </div>
  );
}

export function PageLoader() {
  return (
    <div className="page-loader">
      <Spinner />
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="error-box" role="alert">
      <AlertTriangle size={18} />
      <span>{message}</span>
      {onRetry ? <button className="btn btn-sm" onClick={onRetry}>تلاش دوباره</button> : null}
    </div>
  );
}

export function EmptyState({ title, text, action, icon }: { title: string; text?: string; action?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon || <Inbox size={22} />}</div>
      <strong>{title}</strong>
      {text ? <p>{text}</p> : null}
      {action}
    </div>
  );
}

const TONES: Record<string, string> = {
  active: 'ok', completed: 'ok', done: 'ok', won: 'ok', paid: 'ok', success: 'ok',
  pending: 'warn', pending_approval: 'warn', high: 'warn', reserved: 'info',
  new: 'info', contacted: 'info', qualified: 'info', proposal: 'info', visit_scheduled: 'info',
  visited: 'info', negotiation: 'info', preliminary: 'info', contract: 'info', in_progress: 'info',
  open: 'info', scheduled: 'info', medium: 'info', company: 'info',
  urgent: 'danger', lost: 'danger', cancelled: 'danger', no_show: 'danger', expired: 'danger',
  sold: 'dark', rented: 'dark', low: 'neutral', person: 'neutral',
};

export function toneFor(value: string | null | undefined): string {
  if (!value) return 'neutral';
  return TONES[value] || 'neutral';
}

export function Badge({ children, tone = 'neutral', dot = false }: { children: React.ReactNode; tone?: string; dot?: boolean }) {
  return (
    <span className={classNames('badge', `badge-${tone}`)}>
      {dot ? <i className="badge-dot" /> : null}
      {children}
    </span>
  );
}

export function StatCard({
  label, value, hint, icon, accent = 'neutral', onClick,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  accent?: 'neutral' | 'brand' | 'lime' | 'danger' | 'ok';
  onClick?: () => void;
}) {
  return (
    <div className={classNames('stat-card', `stat-${accent}`, onClick && 'stat-clickable')} onClick={onClick} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined} onKeyDown={(e) => { if (onClick && (e.key === 'Enter' || e.key === ' ')) onClick(); }}>
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        {icon ? <span className="stat-icon">{icon}</span> : null}
      </div>
      <div className="stat-value">{value}</div>
      {hint ? <div className="stat-hint">{hint}</div> : null}
    </div>
  );
}

export function Panel({
  title, subtitle, actions, children, className, flush,
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  flush?: boolean;
}) {
  return (
    <section className={classNames('panel', className)}>
      {(title || actions) ? (
        <header className="panel-head">
          <div>
            {title ? <h3 className="panel-title">{title}</h3> : null}
            {subtitle ? <p className="panel-subtitle">{subtitle}</p> : null}
          </div>
          {actions ? <div className="panel-actions">{actions}</div> : null}
        </header>
      ) : null}
      <div className={flush ? 'panel-body flush' : 'panel-body'}>{children}</div>
    </section>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h2 className="page-title">{title}</h2>
        {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </div>
  );
}

export function Field({ label, children, hint, required }: { label: string; children: React.ReactNode; hint?: string; required?: boolean }) {
  return (
    <label className="field">
      <span className="field-label">{label}{required ? <i className="req">*</i> : null}</span>
      {children}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

export function Tabs({ tabs, active, onChange }: { tabs: Array<{ key: string; label: string; count?: number | string }>; active: string; onChange: (key: string) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.key} role="tab" aria-selected={active === t.key} className={classNames('tab', active === t.key && 'active')} onClick={() => onChange(t.key)}>
          {t.label}
          {t.count !== undefined ? <span className="tab-count">{t.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function ProgressBar({ value, tone = 'brand' }: { value: number; tone?: 'brand' | 'lime' | 'neutral' | 'danger' }) {
  return (
    <div className="progress" aria-label={`${value}٪`}>
      <div className={classNames('progress-fill', `progress-${tone}`)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}
