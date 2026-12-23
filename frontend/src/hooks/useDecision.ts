import { useMemo } from 'react';
import { useAppStore } from '@/stores/useAppStore';
import { evaluateRegulatory } from '@/services/regulatory/engine';
import type { Decision } from '@/types';

/** Deterministically derived decision for the live business twin. */
export function useDecision(): Decision {
  const profile = useAppStore((s) => s.profile);
  const documents = useAppStore((s) => s.documents);
  const caseId = useAppStore((s) => s.caseId);
  return useMemo(() => evaluateRegulatory(profile, documents, caseId), [profile, documents, caseId]);
}
