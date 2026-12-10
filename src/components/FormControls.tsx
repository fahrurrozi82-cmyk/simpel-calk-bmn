import React from 'react';
import { formatRupiah } from '../lib/calculations.ts';

export function RupiahInput({
  label,
  value,
  onChange,
  disabled = false,
  code,
  hint,
  allowNegative = false,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
  disabled?: boolean;
  code?: string;
  hint?: string;
  allowNegative?: boolean;
}) {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.trim();
    if (raw === '' || (allowNegative && raw === '-')) {
      onChange(0);
      return;
    }
    const cleaned = allowNegative
      ? raw.replace(/[^0-9-]/g, '').replace(/(?!^)-/g, '')
      : raw.replace(/[^0-9]/g, '');
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed)) {
      onChange(parsed);
    }
  };

  return (
    <label className="block">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700">{label}</span>
        {code && <span className="font-mono text-[11px] font-medium text-slate-500">{code}</span>}
      </div>
      <div className="relative flex items-center">
        <span className="pointer-events-none absolute left-3 font-mono text-xs font-medium text-slate-400">
          Rp
        </span>
        <input
          type="text"
          inputMode="numeric"
          disabled={disabled}
          value={value === 0 ? '0' : String(value)}
          onChange={handleChange}
          className="h-10 w-full border border-slate-300 bg-white pr-3 pl-9 text-right font-mono text-sm text-slate-900 tabular-nums transition-colors focus:border-blue-800 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
        />
      </div>
      <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-500">
        <span>{hint ?? ''}</span>
        <span className="font-mono tabular-nums">{formatRupiah(value)}</span>
      </div>
    </label>
  );
}

export function NumberInputCompact({
  value,
  onChange,
  disabled = false,
  ariaLabel,
}: {
  value: number;
  onChange: (next: number) => void;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={ariaLabel}
      disabled={disabled}
      value={String(value)}
      onChange={(e) => {
        const cleaned = e.target.value.replace(/[^0-9-]/g, '').replace(/(?!^)-/g, '');
        const parsed = Number(cleaned);
        onChange(Number.isFinite(parsed) ? parsed : 0);
      }}
      className="h-9 w-full min-w-[110px] border border-slate-300 bg-white px-2.5 text-right font-mono text-xs text-slate-900 tabular-nums focus:border-blue-800 focus:outline-none disabled:bg-slate-100"
    />
  );
}

export function TextField({
  label,
  value,
  onChange,
  disabled = false,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-slate-700">{label}</span>
      <input
        type="text"
        disabled={disabled}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
      />
    </label>
  );
}

export function TextAreaField({
  label,
  value,
  onChange,
  disabled = false,
  rows = 3,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  rows?: number;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-slate-700">{label}</span>
      <textarea
        rows={rows}
        disabled={disabled}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-blue-800 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
      />
    </label>
  );
}

export function SectionPanel({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
        <div>
          <h2 className="text-sm font-bold text-slate-900">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-slate-600">{subtitle}</p>}
        </div>
        {action && <div className="flex items-center gap-2">{action}</div>}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}
