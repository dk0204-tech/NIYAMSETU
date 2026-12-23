import { forwardRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn, humanize, statusTone, type Tone } from '@/utils';

/* ---------------------------------- Badge --------------------------------- */
const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'border-line bg-ink/[0.045] text-ink2',
  accent: 'border-accent/25 bg-accent/[0.09] text-accent',
  ok: 'border-ok/25 bg-ok/[0.08] text-ok',
  warn: 'border-warn/25 bg-warn/[0.08] text-warn',
  danger: 'border-danger/25 bg-danger/[0.08] text-danger',
  gold: 'border-gold/25 bg-gold/[0.08] text-gold',
};

export function Badge({
  tone = 'neutral',
  children,
  className,
  dot = false,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-[3px] font-mono text-[10px] font-medium uppercase tracking-[0.06em]',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}

export function StatusBadge({ status, label, className }: { status: string; label?: string; className?: string }) {
  return (
    <Badge tone={statusTone(status)} className={className} dot>
      {label ?? humanize(status)}
    </Badge>
  );
}

/* ---------------------------------- Button -------------------------------- */
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold';
type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-[#111703] hover:bg-[#d6fb7f] active:bg-[#b9e254]',
  secondary: 'border border-lineStrong bg-ink/[0.035] text-ink hover:border-ink/25 hover:bg-ink/[0.07]',
  ghost: 'text-ink2 hover:bg-ink/[0.05] hover:text-ink',
  danger: 'border border-danger/30 bg-danger/[0.08] text-danger hover:bg-danger/20',
  gold: 'bg-gold text-[#241a06] hover:bg-[#f0c676]',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-[9px]',
  md: 'h-9 px-4 text-[13px] gap-2 rounded-[10px]',
  lg: 'h-11 px-5 text-sm gap-2 rounded-xl',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', className, children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cn(
        'inline-flex select-none items-center justify-center font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 focus-visible:ring-offset-2 focus-visible:ring-offset-bg active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
});

/* ---------------------------------- Panel --------------------------------- */
export function Panel({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <section className={cn('panel', className)} {...props}>
      {children}
    </section>
  );
}

export function PanelHeader({
  title,
  subtitle,
  icon,
  actions,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border border-line bg-ink/[0.03] text-ink2">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h2 className="card-title">{title}</h2>
          {subtitle && <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* -------------------------------- PageHeader ------------------------------- */
export function PageHeader({
  title,
  subtitle,
  actions,
  meta,
  index,
  eyebrow,
}: {
  title: ReactNode;
  subtitle?: string;
  actions?: ReactNode;
  meta?: ReactNode;
  index?: string;
  eyebrow?: string;
}) {
  return (
    <header className="relative mb-7">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            {(index || eyebrow) && (
              <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                {index && <span className="text-accent">{index}</span>}
                {index && eyebrow && <span className="h-px w-5 bg-lineStrong" />}
                {eyebrow && <span>{eyebrow}</span>}
              </span>
            )}
            {meta && <div className="flex flex-wrap items-center gap-2">{meta}</div>}
          </div>
          <h1 className="display text-balance text-[38px] leading-[0.98] text-ink sm:text-[52px] lg:text-[58px]">{title}</h1>
          {subtitle && <p className="mt-3.5 max-w-2xl text-[13.5px] leading-relaxed text-ink2 sm:text-sm">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 pb-1">{actions}</div>}
      </div>
      <div className="rule mt-6" />
    </header>
  );
}

/* ---------------------------------- Empty --------------------------------- */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-12 text-center', className)}>
      {icon && <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl border border-line bg-ink/[0.03] text-ink2">{icon}</div>}
      <h3 className="display text-xl text-ink">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* ---------------------------------- Modal --------------------------------- */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  if (!open) return null;
  const widths = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' };
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <motion.div
        className="absolute inset-0 bg-black/70 backdrop-blur-[3px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.16 }}
        onClick={onClose}
      />
      <motion.div
        className={cn(
          'relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[20px] border border-lineStrong bg-surface shadow-lift sm:rounded-[20px]',
          widths[size],
          className,
        )}
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 className="display text-[22px] leading-tight text-ink">{title}</h2>
            {description && <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="-mr-1 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-ink/[0.06] hover:text-ink"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-black/25 px-5 py-3">{footer}</div>}
      </motion.div>
    </div>
  );
}

/* --------------------------------- Drawer --------------------------------- */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 'max-w-xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[65]" role="dialog" aria-modal="true" aria-label={title}>
      <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.16 }} onClick={onClose} />
      <motion.aside
        className={cn('absolute inset-y-0 right-0 flex w-full flex-col border-l border-lineStrong bg-surface shadow-lift', width)}
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 className="display text-[22px] leading-tight text-ink">{title}</h2>
            {subtitle && <p className="mt-1 text-xs leading-relaxed text-muted">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-ink/[0.06] hover:text-ink"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 border-t border-line bg-black/25 px-5 py-3">{footer}</div>}
      </motion.aside>
    </div>
  );
}

/* ----------------------------------- KV ----------------------------------- */
export function KV({ label, value, mono = false }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-muted">{label}</dt>
      <dd className={cn('mt-1.5 break-words text-[13px] leading-snug text-ink', mono && 'font-mono text-xs')}>{value}</dd>
    </div>
  );
}

/* ---------------------------------- Tabs ---------------------------------- */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-center gap-1 border-b border-line', className)} role="tablist">
      {tabs.map((t) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.id)}
            className={cn(
              'relative px-3.5 py-2.5 text-[13px] font-medium transition-colors',
              active ? 'text-ink' : 'text-muted hover:text-ink2',
            )}
          >
            {t.label}
            {typeof t.count === 'number' && (
              <span className="ml-1.5 rounded bg-ink/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-ink2">{t.count}</span>
            )}
            {active && (
              <motion.span
                layoutId={`tab-${tabs.map((x) => x.id).join('-')}`}
                className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-accent"
                transition={{ duration: 0.2 }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
