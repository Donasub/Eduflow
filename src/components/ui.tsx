import { forwardRef, useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { create } from 'zustand';
import { Link } from 'react-router';
import { AlertCircle, CheckCircle2, Clock, Eye, Loader2, X, RotateCcw } from 'lucide-react';
import { cn } from '../lib/utils';
import { initials, STATUS_LABEL } from '../lib/format';
import type { SubmissionStatus } from '../../shared/types';

// ---------------------------------------------------------------- Button

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark' | 'outline';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand-700 text-white hover:bg-brand-800 shadow-sm shadow-brand-900/10',
  dark: 'bg-ink text-white hover:bg-black',
  secondary: 'bg-white text-ink border border-line hover:bg-paper-deep/60',
  outline: 'border border-brand-700/30 text-brand-800 hover:bg-brand-50',
  ghost: 'text-ink-soft hover:bg-paper-deep hover:text-ink',
  danger: 'bg-white text-red-700 border border-red-200 hover:bg-red-50',
};
const SIZES = { sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-lg', md: 'h-10 px-4 text-sm gap-2 rounded-xl', lg: 'h-12 px-6 text-[15px] gap-2 rounded-xl' };

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: keyof typeof SIZES;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
});

export function ButtonLink({ to, variant = 'primary', size = 'md', className, children }: { to: string; variant?: Variant; size?: keyof typeof SIZES; className?: string; children: ReactNode }) {
  return (
    <Link to={to} className={cn('inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition active:scale-[0.98]', VARIANTS[variant], SIZES[size], className)}>
      {children}
    </Link>
  );
}

// ---------------------------------------------------------------- Status

const STATUS_STYLE: Record<SubmissionStatus, { cls: string; icon: typeof Clock }> = {
  submitted: { cls: 'bg-amber-50 text-amber-800 ring-amber-200', icon: Clock },
  in_review: { cls: 'bg-sky-50 text-sky-800 ring-sky-200', icon: Eye },
  changes_requested: { cls: 'bg-orange-50 text-orange-800 ring-orange-200', icon: RotateCcw },
  approved: { cls: 'bg-brand-50 text-brand-800 ring-brand-200', icon: CheckCircle2 },
};

export function StatusBadge({ status, className }: { status: SubmissionStatus; className?: string }) {
  const s = STATUS_STYLE[status];
  const Icon = s.icon;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium ring-1 ring-inset', s.cls, className)}>
      <Icon className="size-3" />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Pill({ children, tone = 'muted', className }: { children: ReactNode; tone?: 'muted' | 'ok' | 'soon' | 'late' | 'brand'; className?: string }) {
  const tones = {
    muted: 'bg-stone-100 text-stone-600',
    ok: 'bg-stone-100 text-stone-700',
    soon: 'bg-amber-50 text-amber-800',
    late: 'bg-red-50 text-red-700',
    brand: 'bg-brand-50 text-brand-800',
  };
  return <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium whitespace-nowrap', tones[tone], className)}>{children}</span>;
}

// ---------------------------------------------------------------- Avatar

const AVATAR_COLORS = ['bg-brand-100 text-brand-800', 'bg-amber-100 text-amber-800', 'bg-sky-100 text-sky-800', 'bg-rose-100 text-rose-800', 'bg-violet-100 text-violet-800', 'bg-teal-100 text-teal-800'];
export function Avatar({ name, size = 'md', className }: { name: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const sizes = { sm: 'size-7 text-[11px]', md: 'size-9 text-[13px]', lg: 'size-12 text-base' };
  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-semibold', AVATAR_COLORS[h % AVATAR_COLORS.length], sizes[size], className)} aria-hidden>
      {initials(name)}
    </span>
  );
}

// ---------------------------------------------------------------- Layout bits

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('size-5 animate-spin text-brand-600', className)} />;
}

export function PageLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <Spinner className="size-6" />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action }: { icon: typeof Clock; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-paper-deep text-ink-soft">
        <Icon className="size-5" />
      </div>
      <p className="font-medium text-ink">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-ink-soft">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorNote({ children, className }: { children: ReactNode; className?: string }) {
  if (!children) return null;
  return (
    <div role="alert" className={cn('flex items-start gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-800', className)}>
      <AlertCircle className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, eyebrow }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow mb-1.5">{eyebrow}</div>}
        <h1 className="font-display text-[28px] leading-tight font-semibold tracking-tight text-ink sm:text-[32px]">{title}</h1>
        {subtitle && <p className="mt-1.5 text-[15px] text-ink-soft">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- Modal

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn('animate-rise max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl', wide ? 'sm:max-w-2xl' : 'sm:max-w-lg')}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-white/95 px-6 py-4 backdrop-blur">
          <h2 className="font-display text-xl font-semibold">{title}</h2>
          <button onClick={onClose} className="-mr-2 rounded-lg p-2 text-ink-soft hover:bg-paper-deep" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Toasts

interface Toast {
  id: number;
  text: string;
  tone: 'ok' | 'error';
}
const useToasts = create<{ toasts: Toast[] }>(() => ({ toasts: [] }));
let toastId = 0;
export function toast(text: string, tone: 'ok' | 'error' = 'ok') {
  const id = ++toastId;
  useToasts.setState((s) => ({ toasts: [...s.toasts, { id, text, tone }] }));
  setTimeout(() => useToasts.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 4200);
}

export function Toaster() {
  const toasts = useToasts((s) => s.toasts);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            'animate-rise pointer-events-auto flex max-w-md items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium shadow-lg',
            t.tone === 'ok' ? 'bg-ink text-white' : 'bg-red-600 text-white',
          )}
        >
          {t.tone === 'ok' ? <CheckCircle2 className="size-4 shrink-0 text-brand-300" /> : <AlertCircle className="size-4 shrink-0" />}
          {t.text}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Logo

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
        <rect width="32" height="32" rx="9" className={light ? 'fill-white' : 'fill-brand-700'} />
        <path d="M9 8.5h10.5l3.5 3.5v11.5H9z" className={light ? 'fill-brand-700' : 'fill-white'} />
        <path d="M12 17.2l2.6 2.6 5.6-6" fill="none" stroke="#dc2626" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className={cn('font-display text-[21px] font-semibold tracking-tight', light ? 'text-white' : 'text-ink')}>
        EduFlow
      </span>
    </span>
  );
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode }[] }) {
  return (
    <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1">
      {items.map((it) => (
        <button
          key={it.value}
          onClick={() => onChange(it.value)}
          className={cn(
            'rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition',
            value === it.value ? 'bg-ink text-white' : 'text-ink-soft hover:bg-paper-deep hover:text-ink',
          )}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}
