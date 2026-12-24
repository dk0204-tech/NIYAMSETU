import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function fmtDate(iso: string, withTime = false): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const date = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  if (!withTime) return date;
  const time = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${date}, ${time}`;
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diff)) return iso;
  if (diff < 60_000) return 'just now';
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return fmtDate(iso);
}

export type Tone = 'neutral' | 'accent' | 'ok' | 'warn' | 'danger' | 'gold';

export function statusTone(status: string): Tone {
  switch (status) {
    case 'met':
    case 'verified':
    case 'validated':
    case 'pass':
    case 'active':
    case 'triggered':
    case 'resolved':
    case 'confirmed':
    case 'complete':
    case 'determined':
    case 'match':
    case 'passed':
      return 'ok';
    case 'missing':
    case 'unmet':
    case 'fail':
    case 'needs_review':
    case 'needs_clarification':
    case 'human_review_required':
    case 'conflict':
    case 'blocked':
    case 'rejected':
    case 'mismatch':
    case 'failed':
    case 'changes_requested':
    case 'unresolved':
      return 'danger';
    case 'pending':
    case 'conditional':
    case 'processing':
    case 'review':
    case 'ready_for_evaluation':
    case 'under_review':
    case 'pending_review':
    case 'uploaded':
    case 'inferred':
    case 'unconfirmed':
    case 'unverified':
    case 'not_run':
    case 'information_collection':
    case 'needs_confirmation':
      return 'warn';
    case 'extracted':
    case 'compared':
    case 'accent':
      return 'accent';
    default:
      return 'neutral';
  }
}

export function humanize(s: string): string {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function shortId(id: string, n = 8): string {
  return id.length > n ? `${id.slice(0, n)}…` : id;
}
