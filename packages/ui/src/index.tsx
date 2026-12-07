import * as React from 'react';

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');

/* ───────── Buttons ───────── */
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'signal';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand-gradient text-white shadow-sm hover:brightness-110 disabled:bg-none disabled:bg-slate-300 disabled:text-slate-500',
  signal: 'bg-signal text-midnight hover:brightness-95 disabled:bg-slate-300 disabled:text-slate-500',
  secondary: 'bg-white text-midnight ring-1 ring-inset ring-slate-300 hover:bg-slate-50 disabled:text-slate-400',
  ghost: 'text-electric hover:bg-electric-50 disabled:text-slate-400',
  danger: 'bg-danger text-white hover:bg-red-800 disabled:bg-slate-300',
};
export const buttonClass = (variant: Variant = 'primary', size: 'md' | 'lg' | 'sm' = 'md', extra?: string) =>
  cx('inline-flex items-center justify-center gap-2 rounded-[10px] font-semibold transition-colors disabled:cursor-not-allowed select-none', size === 'lg' ? 'min-h-[52px] px-6 text-base' : size === 'sm' ? 'min-h-[36px] px-3 text-sm' : 'min-h-[44px] px-4 text-[0.95rem]', VARIANTS[variant], extra);

export const Button = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'md' | 'lg' | 'sm'; busy?: boolean }>(
  ({ variant = 'primary', size = 'md', busy, className, children, disabled, type = 'button', ...p }, ref) => (
    <button ref={ref} type={type} disabled={disabled || busy} aria-busy={busy || undefined} className={buttonClass(variant, size, className)} {...p}>
      {busy && <Spinner />}
      {children}
    </button>
  ),
);
Button.displayName = 'Button';

export function Spinner() {
  return <span aria-hidden className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />;
}

/* ───────── Form fields (label + hint + error wired with ids) ───────── */
const control = 'block w-full rounded-[10px] bg-white px-3.5 min-h-[46px] text-base text-midnight ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-electric disabled:bg-slate-100 disabled:text-slate-500 aria-[invalid=true]:ring-danger';

export function Field({ label, hint, error, children, id }: { label: string; hint?: string; error?: string | null; id: string; children: (p: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => React.ReactNode }) {
  const d = [hint ? `${id}-hint` : '', error ? `${id}-err` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-slate-800">{label}</label>
      {children({ id, 'aria-describedby': d, 'aria-invalid': error ? true : undefined })}
      {hint && <p id={`${id}-hint`} className="text-[0.8125rem] text-slate-600">{hint}</p>}
      {error && <p id={`${id}-err`} role="alert" className="text-[0.8125rem] font-medium text-danger">{error}</p>}
    </div>
  );
}
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, r) => <input ref={r} className={cx(control, className)} {...p} />);
Input.displayName = 'Input';
export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, r) => <select ref={r} className={cx(control, 'pe-9', className)} {...p} />);
Select.displayName = 'Select';
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, r) => <textarea ref={r} className={cx(control, 'py-2.5', className)} {...p} />);
Textarea.displayName = 'Textarea';

/* ───────── Feedback ───────── */
const TONES = {
  success: 'bg-signal-100 text-green-900',
  warning: 'bg-amber-100 text-amber-900',
  danger: 'bg-red-100 text-red-900',
  info: 'bg-electric-100 text-blue-900',
  neutral: 'bg-slate-100 text-slate-800',
} as const;
export type Tone = keyof typeof TONES;
export const Badge = ({ tone = 'neutral', children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) => (
  <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-[0.8125rem] font-medium', TONES[tone], className)}>{children}</span>
);
export function Alert({ tone = 'info', title, children }: { tone?: Tone; title?: string; children?: React.ReactNode }) {
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cx('rounded-[10px] px-4 py-3 text-sm leading-relaxed', TONES[tone])}>
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={title ? 'mt-0.5' : ''}>{children}</div>}
    </div>
  );
}

/* ───────── The plate ─────────
   The product's signature object. Used as display (PlateBadge) and as the primary input (PlateField). */
export function PlateBadge({ plate, code, size = 'md', dark }: { plate: string; code?: string; size?: 'sm' | 'md' | 'lg'; dark?: boolean }) {
  const s = size === 'lg' ? 'h-16 text-3xl' : size === 'sm' ? 'h-8 text-sm' : 'h-11 text-xl';
  return (
    <span className={cx('plate-text inline-flex items-stretch overflow-hidden rounded-[10px] border-2 font-bold tracking-[0.14em] shadow-plate', s, dark ? 'border-white bg-white text-midnight' : 'border-midnight bg-white text-midnight')}>
      <span className={cx('flex items-center justify-center bg-brand-gradient px-2 text-white', size === 'sm' ? 'text-[0.6rem]' : 'text-[0.7rem]')} aria-hidden>{code ?? 'PP'}</span>
      <span className="flex items-center whitespace-nowrap px-3">{plate}</span>
    </span>
  );
}

export const PlateField = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { code?: string; large?: boolean }>(({ code = 'PP', large = true, className, ...p }, ref) => (
  <span className={cx('plate-text flex items-stretch overflow-hidden rounded-[14px] border-[3px] border-midnight bg-white shadow-plate focus-within:ring-4 focus-within:ring-electric/50', className)} dir="ltr">
    <span className="flex w-14 flex-col items-center justify-center bg-brand-gradient text-[0.7rem] font-bold text-white" aria-hidden>{code}</span>
    <input ref={ref} dir="ltr" autoCapitalize="characters" autoCorrect="off" spellCheck={false} inputMode="text" maxLength={20}
      className={cx('plate-text w-full min-w-0 bg-transparent px-4 font-bold uppercase tracking-[0.16em] text-midnight outline-none placeholder:text-slate-300', large ? 'h-20 text-3xl sm:text-4xl' : 'h-14 text-2xl')} {...p} />
  </span>
));
PlateField.displayName = 'PlateField';

export const Container = ({ children, className }: { children: React.ReactNode; className?: string }) => <div className={cx('mx-auto w-full max-w-6xl px-5 sm:px-8', className)}>{children}</div>;

export { cx };
