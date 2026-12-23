import { useState } from 'react';
import {
  Activity,
  Bell,
  Building2,
  Check,
  Database,
  Download,
  Globe2,
  Info,
  KeyRound,
  Loader2,
  Mic,
  PlugZap,
  RotateCcw,
  Save,
  Shield,
  UserRound,
} from 'lucide-react';
import { PageHeader, Badge, Button, Panel, PanelHeader, Modal } from '@/components/shared/ui';
import { toast } from '@/components/shared/Toast';
import { useAppStore } from '@/stores/useAppStore';
import { api } from '@/services/api/client';
import { cn, fmtDate } from '@/utils';

type ApiState = 'idle' | 'checking' | 'connected' | 'error';

export function Settings() {
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const resetDemo = useAppStore((s) => s.resetDemo);
  const audit = useAppStore((s) => s.audit);
  const versions = useAppStore((s) => s.versions);
  const activity = useAppStore((s) => s.activity);

  const [form, setForm] = useState(settings);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [resetOpen, setResetOpen] = useState(false);
  const [apiState, setApiState] = useState<ApiState>('idle');
  const [apiMessage, setApiMessage] = useState('');

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: '' }));
  };

  const save = () => {
    const next: Record<string, string> = {};
    if (form.name.trim().length < 2) next.name = 'Enter your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Enter a valid email address.';
    if (form.workspaceName.trim().length < 3) next.workspaceName = 'Workspace name must be at least 3 characters.';
    if (Object.keys(next).length) {
      setErrors(next);
      toast('error', 'Check the form', 'Some fields need attention.');
      return;
    }
    updateSettings({ ...form, name: form.name.trim(), email: form.email.trim(), workspaceName: form.workspaceName.trim() });
    toast('success', 'Settings saved', 'Preferences are stored in this browser for the demo workspace.');
  };

  const testConnection = async () => {
    setApiState('checking');
    setApiMessage('');
    try {
      if (!api.baseUrl) {
        setApiState('error');
        setApiMessage('VITE_API_URL is not configured. The built-in deterministic demo backend is active — the app is fully usable.');
        return;
      }
      const res = await api.health();
      setApiState('connected');
      setApiMessage(`Connected to ${api.baseUrl} · status: ${res.status}. Evaluation still uses the deterministic ruleset.`);
    } catch (e) {
      setApiState('error');
      setApiMessage(`Could not reach ${api.baseUrl || 'the API'}. The built-in deterministic demo backend remains active.`);
    }
  };

  const exportAudit = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      caseId: useAppStore.getState().caseId,
      business: useAppStore.getState().profile.legalName,
      twinVersion: useAppStore.getState().twinVersion,
      audit,
      activity: activity.slice(0, 100),
      versions,
      note: 'Demonstration audit export. Fictional business data.',
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `niyamsetu-audit-${useAppStore.getState().caseId}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast('success', 'Audit export downloaded', 'JSON snapshot of case activity and audit trail.');
  };

  const toggleRow = (label: string, desc: string, checked: boolean, onChange: (v: boolean) => void, id: string) => (
    <label htmlFor={id} className="flex cursor-pointer items-start justify-between gap-4 py-3">
      <span>
        <span className="block text-[13px] font-medium text-ink">{label}</span>
        <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">{desc}</span>
      </span>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 rounded border-lineStrong bg-bg accent-[#c8f065]" />
    </label>
  );

  return (
    <>
      <PageHeader
        index="10"
        eyebrow="Settings"
        title={<>Workspace <em>controls.</em></>}
        subtitle="Profile, workspace preferences, voice and notification controls, API configuration status and demonstration data management."
        meta={
          <>
            <Badge tone="gold">Demo workspace</Badge>
            <Badge tone="neutral">{versions.length} twin versions</Badge>
          </>
        }
        actions={
          <Button variant="primary" onClick={save}>
            <Save size={14} /> Save preferences
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Personal profile */}
        <Panel className="lg:col-span-6">
          <PanelHeader title="Personal profile" subtitle="Shown across the workspace" icon={<UserRound size={15} />} />
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-5">
            <div>
              <label htmlFor="set-name" className="label">Full name</label>
              <input id="set-name" className="input" value={form.name} onChange={(e) => set('name', e.target.value)} />
              {errors.name && <p className="mt-1.5 text-xs text-danger">{errors.name}</p>}
            </div>
            <div>
              <label htmlFor="set-role" className="label">Role</label>
              <input id="set-role" className="input" value={form.role} onChange={(e) => set('role', e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="set-email" className="label">Email (demo)</label>
              <input id="set-email" type="email" className="input" value={form.email} onChange={(e) => set('email', e.target.value)} />
              {errors.email && <p className="mt-1.5 text-xs text-danger">{errors.email}</p>}
            </div>
          </div>
        </Panel>

        {/* Workspace */}
        <Panel className="lg:col-span-6">
          <PanelHeader title="Workspace" subtitle="Case workspace identity and language" icon={<Building2 size={15} />} />
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-5">
            <div className="sm:col-span-2">
              <label htmlFor="set-ws" className="label">Workspace name</label>
              <input id="set-ws" className="input" value={form.workspaceName} onChange={(e) => set('workspaceName', e.target.value)} />
              {errors.workspaceName && <p className="mt-1.5 text-xs text-danger">{errors.workspaceName}</p>}
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="set-lang" className="label">Preferred language</label>
              <select id="set-lang" className="input" value={form.language} onChange={(e) => set('language', e.target.value as typeof form.language)}>
                <option value="mixed">Telugu–English code-mixed</option>
                <option value="en">English (India)</option>
                <option value="te">Telugu</option>
                <option value="hi">Hindi</option>
              </select>
              <p className="mt-1.5 text-[11px] text-muted">Used as the default language for voice consultation prompts and reply style.</p>
            </div>
          </div>
        </Panel>

        {/* Voice preferences */}
        <Panel className="lg:col-span-4">
          <PanelHeader title="Voice preferences" subtitle="Consultation behaviour" icon={<Mic size={15} />} />
          <div className="divide-y divide-line px-4 sm:px-5">
            {toggleRow('Demo transcription mode', 'Label clearly when recordings use the deterministic demonstration workflow instead of a live speech provider.', form.voiceDemo, (v) => set('voiceDemo', v), 'set-voicedemo')}
            {toggleRow('Auto-play responses', 'Read NiyamSetu replies aloud when the browser supports speech synthesis.', form.autoPlay, (v) => set('autoPlay', v), 'set-autoplay')}
          </div>
          <div className="border-t border-line px-4 py-3 sm:px-5">
            <p className="text-[11px] leading-relaxed text-muted">BHASHINI credentials are not connected in this demo. When they are configured, the same interface can call the provider.</p>
          </div>
        </Panel>

        {/* Notifications */}
        <Panel className="lg:col-span-4">
          <PanelHeader title="Notifications" subtitle="What NiyamSetu tells you" icon={<Bell size={15} />} />
          <div className="divide-y divide-line px-4 sm:px-5">
            {toggleRow('In-app notifications', 'Evaluation changes, document review flags and escalations.', form.notifyInApp, (v) => set('notifyInApp', v), 'set-inapp')}
            {toggleRow('Email summaries (demo)', 'Would send a summary when an evaluation completes. Not connected.', form.notifyEmail, (v) => set('notifyEmail', v), 'set-emailnotif')}
          </div>
        </Panel>

        {/* Security + retention */}
        <Panel className="lg:col-span-4">
          <PanelHeader title="Security & data retention" subtitle="Demo workspace controls" icon={<Shield size={15} />} />
          <div className="space-y-4 p-4 sm:p-5">
            <div>
              {toggleRow('Two-factor authentication', 'Demo toggle only. No identity provider is connected.', form.twoFactor, (v) => set('twoFactor', v), 'set-2fa')}
            </div>
            <div>
              <label htmlFor="set-retention" className="label">Data retention</label>
              <select id="set-retention" className="input" value={form.retentionMonths} onChange={(e) => set('retentionMonths', Number(e.target.value))}>
                {[6, 12, 24, 36].map((m) => (
                  <option key={m} value={m}>{m} months</option>
                ))}
              </select>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted">Demo state lives in this browser's local storage. Reset removes it. No server copy is kept in demo mode.</p>
            </div>
          </div>
        </Panel>

        {/* API configuration status */}
        <Panel className="lg:col-span-5">
          <PanelHeader title="API configuration status" subtitle="Versioned API base URL from environment" icon={<PlugZap size={15} />} />
          <div className="space-y-3 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-ink/[0.015] px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted">VITE_API_URL</p>
                <p className="mt-0.5 truncate font-mono text-[11px] text-ink">{api.baseUrl || 'Not configured'}</p>
              </div>
              <Badge tone={api.baseUrl ? 'accent' : 'neutral'} dot>{api.baseUrl ? 'Configured' : 'Demo backend'}</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" onClick={testConnection} disabled={apiState === 'checking'}>
                {apiState === 'checking' ? <Loader2 size={13} className="animate-spin" /> : <KeyRound size={13} />} Test connection
              </Button>
              {apiState === 'connected' && <Badge tone="ok"><Check size={11} /> Connected</Badge>}
              {apiState === 'error' && <Badge tone="warn">Demo mode active</Badge>}
            </div>
            {apiMessage && (
              <p className={cn('rounded-lg border px-3 py-2.5 text-[11px] leading-relaxed', apiState === 'connected' ? 'border-ok/25 bg-ok/[0.05] text-ink2' : 'border-warn/25 bg-warn/[0.05] text-ink2')}>
                {apiMessage}
              </p>
            )}
            <div className="space-y-1.5 text-[11px] leading-relaxed text-muted">
              <p><span className="font-medium text-ink2">Speech provider:</span> not connected — demo transcription workflow is labelled in Voice Consultation.</p>
              <p><span className="font-medium text-ink2">LLM provider:</span> not connected — fact extraction uses the deterministic demo parser. The statutory decision engine never uses an LLM.</p>
              <p><span className="font-medium text-ink2">Object storage:</span> browser memory only — uploaded files are not sent anywhere.</p>
            </div>
          </div>
        </Panel>

        {/* Data management */}
        <Panel className="lg:col-span-7">
          <PanelHeader title="Data management" subtitle="Demo reset and audit export" icon={<Database size={15} />} />
          <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:p-5">
            <div className="rounded-xl border border-line bg-ink/[0.015] p-4">
              <p className="text-[13px] font-semibold text-ink">Reset demonstration data</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">Restore the seeded Annapurna Foods case: ₹1.2 crore, one premises, seven validated documents, open baseline decision.</p>
              <Button variant="danger" size="sm" className="mt-3" onClick={() => setResetOpen(true)}>
                <RotateCcw size={13} /> Reset demo data
              </Button>
            </div>
            <div className="rounded-xl border border-line bg-ink/[0.015] p-4">
              <p className="text-[13px] font-semibold text-ink">Export audit trail</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">Download a JSON snapshot of audit entries, activity, twin versions and case metadata.</p>
              <Button variant="secondary" size="sm" className="mt-3" onClick={exportAudit}>
                <Download size={13} /> Export audit JSON
              </Button>
            </div>
          </div>
        </Panel>

        {/* Audit trail */}
        <Panel className="lg:col-span-12">
          <PanelHeader title="Audit trail" subtitle={`${audit.length} recorded actions · newest first`} icon={<Activity size={15} />} />
          <div className="scroll-thin max-h-[320px] overflow-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="sticky top-0 bg-surface text-[10px] uppercase tracking-[0.08em] text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium sm:px-5">Time</th>
                  <th className="px-4 py-2.5 font-medium">Actor</th>
                  <th className="px-4 py-2.5 font-medium">Action</th>
                  <th className="px-4 py-2.5 font-medium">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {audit.slice(0, 20).map((a) => (
                  <tr key={a.id} className="hover-row align-top">
                    <td className="whitespace-nowrap px-4 py-2.5 text-[11px] text-muted num sm:px-5">{fmtDate(a.at, true)}</td>
                    <td className="px-4 py-2.5 text-[11px] text-ink2">{a.actor}</td>
                    <td className="px-4 py-2.5"><Badge tone="neutral" className="font-mono !text-[10px]">{a.action}</Badge></td>
                    <td className="px-4 py-2.5 text-[11px] leading-relaxed text-ink2">{a.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        {/* About */}
        <Panel className="lg:col-span-12">
          <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="flex items-start gap-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-accent/25 bg-accent/10 text-accent">
                <Globe2 size={18} />
              </span>
              <div>
                <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">About NIYAMSETU X</h2>
                <p className="mt-1 text-xs leading-relaxed text-ink2">
                  AI-powered Regulatory Intelligence and Government Interface Navigator. Understand. Determine. Prepare. Protect.
                </p>
                <p className="mt-2 max-w-3xl text-[11px] leading-relaxed text-muted">
                  Demonstration build v1.0.0 · Fictional business data (Annapurna Foods Pvt. Ltd.) · Not an official FSSAI service · No government submission mechanism · Licences are never shown as approved. Ruleset fssai-general-demo@2.1.0.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone="neutral"><Info size={11} /> Demo build</Badge>
              <Badge tone="neutral" className="font-mono">v1.0.0</Badge>
            </div>
          </div>
        </Panel>
      </div>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset demonstration data"
        description="This restores the seeded baseline and discards all changes in this browser: twin edits, uploads, simulations and escalations."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setResetOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                resetDemo();
                setResetOpen(false);
                setForm(useAppStore.getState().settings);
                toast('success', 'Demo data reset', 'Baseline restored for Annapurna Foods Pvt. Ltd.');
              }}
            >
              <RotateCcw size={14} /> Reset everything
            </Button>
          </>
        }
      >
        <p className="text-xs leading-relaxed text-ink2">Reports already downloaded to your computer are not affected.</p>
      </Modal>
    </>
  );
}
