import type { BusinessProfile, Decision, DocumentItem } from '@/types';

/**
 * Typed API client for the versioned FastAPI backend (`/api/v1`).
 * The base URL comes from VITE_API_URL — never hardcoded in components.
 * When no backend is reachable, the UI uses the built-in deterministic demo
 * engine (see services/regulatory/engine.ts). The demo mode is labelled in
 * the UI.
 */
export const API_URL: string = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit, timeoutMs = 6000): Promise<T> {
  if (!API_URL) throw new ApiError('Backend URL is not configured; using deterministic demo backend.', 0);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_URL}/api/v1${path}`, {
      ...init,
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    });
    const text = await res.text();
    const body = text ? JSON.parse(text) : null;
    if (!res.ok) throw new ApiError(body?.detail || `Request failed (${res.status})`, res.status);
    return (body?.data ?? body) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export const api = {
  baseUrl: API_URL,
  health: () => request<{ status: string }>('/health'),
  createCase: (payload: { businessName: string; state: string }) =>
    request<{ id: string }>('/cases', { method: 'POST', body: JSON.stringify(payload) }),
  getCase: (id: string) => request<unknown>(`/cases/${id}`),
  getProfile: (id: string) => request<BusinessProfile>(`/cases/${id}/profile`),
  patchFacts: (id: string, facts: Partial<BusinessProfile>) =>
    request<BusinessProfile>(`/cases/${id}/facts`, { method: 'PATCH', body: JSON.stringify(facts) }),
  evaluate: (id: string) => request<Decision>(`/cases/${id}/evaluate`, { method: 'POST', body: '{}' }),
  getDecision: (id: string) => request<Decision>(`/cases/${id}/decision`),
  simulate: (id: string, changes: Partial<BusinessProfile>) =>
    request<Decision>(`/cases/${id}/simulate`, { method: 'POST', body: JSON.stringify({ changes }) }),
  getDocuments: (id: string) => request<DocumentItem[]>(`/cases/${id}/documents`),
  getAudit: (id: string) => request<unknown[]>(`/cases/${id}/audit`),
  getSources: () => request<unknown[]>('/admin/sources'),
  reviewRule: (ruleId: string, decision: 'approve' | 'reject' | 'request_changes') =>
    request<unknown>(`/admin/rules/${ruleId}/review`, { method: 'POST', body: JSON.stringify({ decision }) }),
};
