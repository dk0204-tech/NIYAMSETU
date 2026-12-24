import { Check, CircleDot, Lock, AlertTriangle } from 'lucide-react';
import type { Decision } from '@/types';
import { cn } from '@/utils';
import { isHeldStatus } from '@/services/regulatory/engine';

export type StageState = 'complete' | 'active' | 'blocked' | 'unresolved' | 'pending';

export interface WorkflowStage {
  id: string;
  label: string;
  description: string;
  state: StageState;
}

export function buildStages(decision: Decision, docs: ReturnType<typeof import('@/stores/useAppStore').useAppStore.getState>['documents'], hasReport: boolean): WorkflowStage[] {
  const docsIssue = docs.some((d) => d.state === 'needs_review' || d.checks.consistency === 'fail');
  const docsMissing = decision.missingDocs.length > 0;
  const docStages: StageState = docsIssue || decision.unresolved.some((u) => /conflict|document|legal-name/i.test(u))
    ? 'blocked'
    : docsMissing
      ? 'active'
      : 'complete';

  return [
    { id: 'info', label: 'Business information', description: 'Twin facts confirmed and versioned', state: 'complete' },
    {
      id: 'evaluation',
      label: 'Regulatory evaluation',
      description: 'Deterministic ruleset and evidence trace',
      state: isHeldStatus(decision.status) ? 'unresolved' : 'complete',
    },
    { id: 'documents', label: 'Document verification', description: 'Presence, consistency and completeness checks', state: docStages },
    {
      id: 'application',
      label: 'Mock application',
      description: `${decision.form} preparation ${decision.form === 'Not determined' ? 'held' : 'from twin'}`,
      state:
        isHeldStatus(decision.status)
          ? 'blocked'
          : docsMissing || docsIssue
            ? 'pending'
            : 'active',
    },
    {
      id: 'report',
      label: 'Final readiness report',
      description: 'Decision pack exported locally',
      state: hasReport ? 'complete' : isHeldStatus(decision.status) ? 'blocked' : 'pending',
    },
  ];
}

const ICONS: Record<StageState, typeof Check> = {
  complete: Check,
  active: CircleDot,
  blocked: Lock,
  unresolved: AlertTriangle,
  pending: CircleDot,
};

export function WorkflowProgress({ stages }: { stages: WorkflowStage[] }) {
  return (
    <ol className="grid grid-cols-1 sm:grid-cols-5">
      {stages.map((stage, i) => {
        const Icon = ICONS[stage.state];
        const tone =
          stage.state === 'complete'
            ? 'text-ok border-ok/30 bg-ok/[0.08]'
            : stage.state === 'active'
              ? 'text-accent border-accent/40 bg-accent/[0.09]'
              : stage.state === 'blocked' || stage.state === 'unresolved'
                ? 'text-warn border-warn/35 bg-warn/[0.08]'
                : 'text-muted border-line bg-ink/[0.02]';
        return (
          <li key={stage.id} className="relative flex gap-3 px-1 py-2.5 sm:flex-col sm:gap-3 sm:px-4 sm:py-1">
            {i < stages.length - 1 && (
              <span
                className={cn(
                  'absolute left-[27px] top-10 hidden h-px w-[calc(100%-46px)] sm:block',
                  stage.state === 'complete' ? 'bg-ok/35' : 'bg-line',
                )}
                aria-hidden
              />
            )}
            <div className="flex items-center gap-3 sm:flex-col sm:items-start">
              <span className={cn('relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full border', tone)}>
                <Icon size={13} strokeWidth={2.2} />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">0{i + 1}</p>
                <p className={cn('mt-1 text-[13px] font-medium leading-tight', stage.state === 'pending' ? 'text-ink2' : 'text-ink')}>{stage.label}</p>
              </div>
            </div>
            <div className="hidden sm:block">
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{stage.description}</p>
              <p
                className={cn(
                  'mt-2 font-mono text-[9px] font-semibold uppercase tracking-[0.16em]',
                  stage.state === 'complete'
                    ? 'text-ok'
                    : stage.state === 'active'
                      ? 'text-accent'
                      : stage.state === 'blocked'
                        ? 'text-danger'
                        : stage.state === 'unresolved'
                          ? 'text-warn'
                          : 'text-muted',
                )}
              >
                {stage.state.replace('_', ' ')}
              </p>
            </div>
            <span className="sr-only sm:hidden">{stage.state}</span>
          </li>
        );
      })}
    </ol>
  );
}
