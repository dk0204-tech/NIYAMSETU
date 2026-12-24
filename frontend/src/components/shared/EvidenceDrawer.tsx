import { useEffect, useState } from 'react';
import { BookOpen, CalendarDays, FileText, Landmark, ShieldAlert } from 'lucide-react';
import type { Evidence } from '@/types';
import { Badge, Drawer } from '@/components/shared/ui';
import { cn, fmtDate } from '@/utils';

export function EvidenceDrawer({
  open,
  onClose,
  evidence,
  initialIndex = 0,
}: {
  open: boolean;
  onClose: () => void;
  evidence: Evidence[];
  initialIndex?: number;
}) {
  const [index, setIndex] = useState(initialIndex);

  useEffect(() => {
    if (open) setIndex(Math.min(initialIndex, Math.max(0, evidence.length - 1)));
  }, [open, initialIndex, evidence.length]);

  const item = evidence[index];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Regulatory evidence"
      subtitle="Exact supporting extract, source version and clause for the candidate pathway"
      width="max-w-2xl"
    >
      {!item ? (
        <p className="text-sm text-muted">No evidence is attached to this decision yet.</p>
      ) : (
        <div className="space-y-4">
          {evidence.length > 1 && (
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Evidence extracts">
              {evidence.map((e, i) => (
                <button
                  key={`${e.sourceId}-${e.clause}`}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  onClick={() => setIndex(i)}
                  className={cn(
                    'rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-medium transition-colors',
                    i === index ? 'border-accent/40 bg-accent/10 text-accent' : 'border-line bg-ink/[0.02] text-ink2 hover:text-ink',
                  )}
                >
                  {e.sourceId.replace('src-', '')} · cl. {e.clause.split(' ')[1]}
                </button>
              ))}
            </div>
          )}

          <div className="rounded-xl border border-line bg-ink/[0.02] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone={item.status === 'superseded' ? 'danger' : item.status === 'under_review' ? 'warn' : 'ok'} dot>
                {item.status === 'superseded' ? 'Superseded source' : item.status === 'under_review' ? 'Under verification' : 'Active source'}
              </Badge>
              <span className="font-mono text-[10px] text-muted">{item.sourceId} · v{item.version}</span>
            </div>
            <h3 className="mt-3 text-[15px] font-semibold leading-snug tracking-[-0.01em] text-ink">{item.title}</h3>
            <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-2">
                <Landmark size={14} className="mt-0.5 shrink-0 text-muted" />
                <div>
                  <dt className="text-[10px] uppercase tracking-[0.08em] text-muted">Issuing authority</dt>
                  <dd className="mt-0.5 text-xs text-ink">{item.authority}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <BookOpen size={14} className="mt-0.5 shrink-0 text-muted" />
                <div>
                  <dt className="text-[10px] uppercase tracking-[0.08em] text-muted">Applicable clause / page</dt>
                  <dd className="mt-0.5 text-xs text-ink">{item.clause} · {item.page}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <CalendarDays size={14} className="mt-0.5 shrink-0 text-muted" />
                <div>
                  <dt className="text-[10px] uppercase tracking-[0.08em] text-muted">Published</dt>
                  <dd className="mt-0.5 text-xs text-ink num">{fmtDate(item.publishedAt)}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <CalendarDays size={14} className="mt-0.5 shrink-0 text-muted" />
                <div>
                  <dt className="text-[10px] uppercase tracking-[0.08em] text-muted">Effective</dt>
                  <dd className="mt-0.5 text-xs text-ink num">{fmtDate(item.effectiveAt)}</dd>
                </div>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-accent/20 bg-accent/[0.035] p-4">
            <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.08em] text-accent">
              <FileText size={13} /> Supporting extract
            </div>
            <blockquote className="mt-2.5 border-l-2 border-accent/40 pl-3.5 text-[13px] leading-relaxed text-ink">
              “{item.extract}”
            </blockquote>
            <p className="mt-3 text-[11px] text-muted">Locator: {item.sourceId} · {item.clause} · {item.page}</p>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border border-line bg-ink/[0.02] px-3.5 py-3">
            <ShieldAlert size={14} className="mt-0.5 shrink-0 text-warn" />
            <p className="text-[11px] leading-relaxed text-muted">
              Demonstration corpus for the Telangana Shops and Establishments journey. A Government Order date is not automatically its effective date; the operative date follows Gazette publication. Always check the current official publication before acting.
            </p>
          </div>
        </div>
      )}
    </Drawer>
  );
}
