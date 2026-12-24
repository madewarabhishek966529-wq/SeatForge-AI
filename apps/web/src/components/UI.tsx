import React, { createContext, useCallback, useContext, useState } from 'react';
import { IconAlert, IconCheckCircle, IconCopy, IconInfo, IconX, IconXCircle } from './Icons';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  icon,
  children,
  className = '',
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`sf-btn sf-btn-${variant} ${size !== 'md' ? `sf-btn-${size}` : ''} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <span className="sf-spinner" aria-hidden="true" /> : icon}
      {children}
    </button>
  );
}

export function StatusPill({
  tone = 'neutral',
  children,
  icon,
}: {
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
  children: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <span className={`sf-pill sf-pill-${tone}`}>
      {icon}
      {children}
    </span>
  );
}

export function Banner({
  tone = 'info',
  title,
  children,
  requestId,
  action,
}: {
  tone?: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  children?: React.ReactNode;
  requestId?: string;
  action?: React.ReactNode;
}) {
  const icon =
    tone === 'success' ? <IconCheckCircle size={18} /> :
    tone === 'warning' ? <IconAlert size={18} /> :
    tone === 'danger' ? <IconXCircle size={18} /> :
    <IconInfo size={18} />;
  return (
    <div className={`sf-banner sf-banner-${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <div style={{ marginTop: 1, flexShrink: 0 }}>{icon}</div>
      <div className="sf-banner-body">
        <div className="sf-banner-title">{title}</div>
        {children && <div className="sf-banner-text">{children}</div>}
        {requestId && (
          <button
            type="button"
            className="sf-btn sf-btn-ghost sf-btn-sm"
            style={{ marginTop: 6, paddingLeft: 0 }}
            onClick={() => navigator.clipboard?.writeText(requestId)}
          >
            <IconCopy size={13} /> Copy request ID: <span className="mono">{requestId.slice(0, 12)}</span>
          </button>
        )}
      </div>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  meta,
}: {
  label: string;
  value: React.ReactNode;
  meta?: React.ReactNode;
}) {
  return (
    <div className="sf-card">
      <div className="sf-stat-label">{label}</div>
      <div className="sf-stat-value tabular">{value}</div>
      {meta && <div className="sf-stat-meta">{meta}</div>}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="sf-page-header">
      <div>
        <h1 className="sf-page-title">{title}</h1>
        {description && <p className="sf-page-desc">{description}</p>}
      </div>
      {actions && <div className="sf-row">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="sf-card" style={{ textAlign: 'center', padding: '44px 24px' }}>
      {icon && <div className="muted" style={{ marginBottom: 10 }}>{icon}</div>}
      <div style={{ fontWeight: 600, fontSize: 16 }}>{title}</div>
      <p className="muted" style={{ maxWidth: 420, margin: '6px auto 18px' }}>{description}</p>
      {action}
    </div>
  );
}

export function Skeleton({ height = 20, width = '100%' }: { height?: number; width?: string | number }) {
  return <div className="sf-skeleton" style={{ height, width }} aria-hidden="true" />;
}

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="sf-field">
      <label className="sf-label" htmlFor={htmlFor}>
        {label} {required && <span style={{ color: 'var(--sf-danger-fg)' }}>*</span>}
      </label>
      {children}
      {hint && !error && <div className="sf-hint">{hint}</div>}
      {error && <div className="sf-field-error">{error}</div>}
    </div>
  );
}

export function Drawer({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="sf-drawer-backdrop" onClick={onClose}>
      <div className="sf-drawer" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sf-drawer-head">
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{title}</h2>
          <Button variant="ghost" className="sf-btn-icon" aria-label="Close panel" onClick={onClose}>
            <IconX />
          </Button>
        </div>
        <div className="sf-drawer-body">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel = 'Confirm',
  tone = 'primary',
  onCancel,
  onConfirm,
  loading = false,
}: {
  open: boolean;
  title: string;
  body: React.ReactNode;
  confirmLabel?: string;
  tone?: 'primary' | 'danger';
  onCancel: () => void;
  onConfirm: () => void;
  loading?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="sf-backdrop" onClick={onCancel}>
      <div className="sf-modal" role="alertdialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2 style={{ margin: '0 0 8px', fontSize: 17 }}>{title}</h2>
        <div className="muted" style={{ marginBottom: 20 }}>{body}</div>
        <div className="sf-row" style={{ justifyContent: 'flex-end' }}>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>Cancel</Button>
          <Button variant={tone} onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: Array<{ id: T; label: string; badge?: number }>;
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className="sf-tabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          className="sf-tab"
          onClick={() => onChange(t.id)}
        >
          {t.label}
          {t.badge !== undefined && t.badge > 0 && (
            <span className="sf-pill sf-pill-neutral" style={{ marginLeft: 6, padding: '1px 6px', fontSize: 11 }}>{t.badge}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (p: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;
  return (
    <div className="sf-between" style={{ marginTop: 12 }}>
      <span className="muted tabular" style={{ fontSize: 12.5 }}>
        Page {page} of {totalPages} · {total} total
      </span>
      <div className="sf-row">
        <Button size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</Button>
        <Button size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>Next</Button>
      </div>
    </div>
  );
}

export function WorkloadBar({ label, value, max }: { label: string; value: number; max: number }) {
  const pct = Math.min(100, Math.round((value / Math.max(1, max)) * 100));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div className="sf-between" style={{ fontSize: 12.5 }}>
        <span>{label}</span>
        <span className="tabular muted">{value} / {max} duties</span>
      </div>
      <div style={{ height: 8, background: 'var(--sf-bg-subtle)', borderRadius: 99, overflow: 'hidden', border: '1px solid var(--sf-border-default)' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: value > max ? 'var(--sf-danger-solid)' : 'var(--sf-primary)', transition: 'width 180ms ease' }} />
      </div>
    </div>
  );
}

export function SessionStepper({
  sessionId,
  activeStep,
  onNavigate,
}: {
  sessionId: string;
  activeStep: 'setup' | 'import' | 'candidates' | 'config' | 'results' | 'availability' | 'roster' | 'publish' | 'exports';
  onNavigate: (path: string) => void;
}) {
  const steps: Array<{ id: typeof activeStep; label: string; path: string }> = [
    { id: 'setup', label: 'Setup', path: `/sessions` },
    { id: 'import', label: 'Import', path: `/sessions/${sessionId}/import` },
    { id: 'candidates', label: 'Candidates', path: `/sessions/${sessionId}/candidates` },
    { id: 'config', label: 'Config', path: `/sessions/${sessionId}/allocation-config` },
    { id: 'results', label: 'Results', path: `/sessions/${sessionId}/allocation-results` },
    { id: 'availability', label: 'Availability', path: `/availability` },
    { id: 'roster', label: 'Roster', path: `/sessions/${sessionId}/roster` },
    { id: 'publish', label: 'Publish', path: `/sessions/${sessionId}/publish` },
    { id: 'exports', label: 'Exports', path: `/sessions/${sessionId}/exports` },
  ];
  return (
    <nav className="sf-stepper" aria-label="Session workflow">
      {steps.map((s, idx) => (
        <React.Fragment key={s.id}>
          {idx > 0 && <span className="muted" aria-hidden="true">›</span>}
          <button
            type="button"
            className={`sf-step-btn ${activeStep === s.id ? 'current' : ''}`}
            onClick={() => onNavigate(s.path)}
          >
            {s.label}
          </button>
        </React.Fragment>
      ))}
    </nav>
  );
}

// Toast system
interface ToastItem {
  id: number;
  tone: 'success' | 'danger' | 'info' | 'warning';
  message: string;
}

const ToastContext = createContext<{ pushToast: (message: string, tone?: ToastItem['tone']) => void }>({
  pushToast: () => {},
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = React.useRef(1);

  const pushToast = useCallback((message: string, tone: ToastItem['tone'] = 'success') => {
    const id = nextId.current++;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div className="sf-toast-wrap" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="sf-toast" role="status">
            {t.tone === 'success' ? <IconCheckCircle size={16} /> :
             t.tone === 'danger' ? <IconXCircle size={16} /> :
             t.tone === 'warning' ? <IconAlert size={16} /> :
             <IconInfo size={16} />}
            <span>{t.message}</span>
            <button
              type="button"
              className="sf-btn sf-btn-ghost sf-btn-sm"
              style={{ marginLeft: 'auto', padding: '0 4px', height: 24 }}
              aria-label="Dismiss"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
            >
              <IconX size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
