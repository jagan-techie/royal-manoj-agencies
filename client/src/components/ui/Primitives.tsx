import React from 'react';
import { X, AlertTriangle, PackageOpen } from 'lucide-react';
import { StockStatus } from '../../types';
import { getStockMeta } from '../../lib/format';

export function StockBadge({ status, stockQty }: { status: StockStatus; stockQty?: number }) {
  const meta = getStockMeta(status, stockQty);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${meta.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  const styles =
    s === 'approved' || s === 'delivered' || s === 'paid' || s === 'accepted' || s === 'responded'
      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
      : s === 'pending' || s === 'new' || s === 'in_review' || s === 'processing'
        ? 'border-amber-500/30 bg-amber-500/10 text-amber-400'
        : s === 'quoted' || s === 'confirmed' || s === 'dispatched'
          ? 'border-sky-500/30 bg-sky-500/10 text-sky-400'
          : s === 'rejected' || s === 'cancelled' || s === 'expired'
            ? 'border-red-500/30 bg-red-500/10 text-red-400'
            : 'border-white/15 bg-white/[0.06] text-[#CCD5E3]';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${styles}`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-white/[0.06] ${className}`} />;
}

export function ProductCardSkeleton() {
  return (
    <div className="card-surface rounded-2xl p-4">
      <Skeleton className="mb-4 aspect-[4/3] w-full rounded-xl" />
      <Skeleton className="mb-2 h-3 w-20" />
      <Skeleton className="mb-3 h-5 w-3/4" />
      <Skeleton className="mb-4 h-3 w-1/2" />
      <div className="flex items-center justify-between pt-2">
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-9 w-24 rounded-lg" />
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="card-surface flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-[#F49B5A]">
        {icon || <PackageOpen className="h-7 w-7" />}
      </div>
      <h3 className="font-display text-xl font-bold tracking-[0.01em] text-white">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-[#96A5BD]">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load data',
  description,
  onRetry,
}: {
  title?: string;
  description: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-red-500/25 bg-red-500/[0.05] px-6 py-10 text-center">
      <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-red-400" />
      <h3 className="font-display text-xl font-bold uppercase text-white">{title}</h3>
      <p className="mt-1.5 text-sm text-red-200/80">{description}</p>
      {onRetry && (
        <button onClick={onRetry} className="btn-secondary mt-5">
          Try Again
        </button>
      )}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  maxWidth = 'max-w-xl',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />
      <div
        className={`glass-panel relative z-10 max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-2xl p-6`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="mb-5 flex items-center justify-between gap-4 border-b border-white/10 pb-3.5">
          <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
            {title}
          </h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#96A5BD] transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  onConfirm,
  onCancel,
  danger = false,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
      <p className="text-sm leading-relaxed text-[#96A5BD]">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button onClick={onCancel} className="btn-secondary">
          Cancel
        </button>
        <button
          onClick={onConfirm}
          className={
            danger
              ? 'inline-flex items-center justify-center rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-500'
              : 'btn-primary'
          }
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = 'left',
  action,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  align?: 'left' | 'center';
  action?: React.ReactNode;
}) {
  return (
    <div
      className={`mb-10 flex flex-col gap-4 ${
        align === 'center' ? 'items-center text-center' : 'md:flex-row md:items-end md:justify-between'
      }`}
    >
      <div className="max-w-2xl">
        <span className="mb-2 inline-block text-[12px] font-semibold tracking-wide text-[#F49B5A]">
          {eyebrow}
        </span>
        <h2 className="font-display text-3xl font-bold leading-[1.18] tracking-[0.01em] text-white sm:text-4xl">
          {title}
        </h2>
        {subtitle && <p className="mt-2.5 text-[14px] leading-relaxed text-[#9EA6B5] sm:text-[15px]">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
