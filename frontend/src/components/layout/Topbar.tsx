import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Building2,
  Check,
  ChevronDown,
  Command,
  Menu,
  Plus,
  RotateCcw,
  Search,
  Settings as SettingsIcon,
  UserRound,
} from 'lucide-react';
import { navFor } from './navigation';
import { useUiStore } from '@/stores/useUiStore';
import { useAppStore } from '@/stores/useAppStore';
import { Badge, Button, Modal } from '@/components/shared/ui';
import { toast } from '@/components/shared/Toast';
import { timeAgo } from '@/utils';

function useOutsideClose(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);
  return ref;
}

export function Topbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const nav = navFor(location.pathname);
  const { setMobileNav, setCommandOpen } = useUiStore();
  const profile = useAppStore((s) => s.profile);
  const caseId = useAppStore((s) => s.caseId);
  const notifications = useAppStore((s) => s.notifications);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useAppStore((s) => s.markAllNotificationsRead);
  const resetDemo = useAppStore((s) => s.resetDemo);
  const startNewCase = useAppStore((s) => s.startNewCase);

  const [caseOpen, setCaseOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [newCaseOpen, setNewCaseOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newState, setNewState] = useState('Telangana');
  const [newError, setNewError] = useState('');

  const caseRef = useOutsideClose(() => setCaseOpen(false));
  const bellRef = useOutsideClose(() => setBellOpen(false));
  const profileRef = useOutsideClose(() => setProfileOpen(false));

  const unread = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setCommandOpen]);

  const handleReset = () => {
    resetDemo();
    setProfileOpen(false);
    toast('success', 'Demo data reset', 'The case is back to the seeded Annapurna Foods baseline.');
  };

  const submitNewCase = () => {
    const name = newName.trim();
    if (name.length < 3) {
      setNewError('Enter a business name with at least 3 characters.');
      return;
    }
    startNewCase(name, newState);
    setNewCaseOpen(false);
    setNewName('');
    setNewError('');
    toast('success', 'New case created', `${name} · ${newState}. Upload documents to begin.`);
    navigate('/business-twin');
  };

  return (
    <>
      <header className="sticky top-0 z-30 flex h-[68px] items-center gap-2 border-b border-line bg-bg/70 px-3 backdrop-blur-xl sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => setMobileNav(true)}
          aria-label="Open navigation"
          className="grid h-9 w-9 place-items-center rounded-lg text-ink2 hover:bg-white/[0.05] hover:text-ink lg:hidden"
        >
          <Menu size={18} />
        </button>

        <div className="min-w-0 flex-1">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em]">
            <span className="hidden text-muted sm:inline">Workspace</span>
            <span className="hidden h-px w-4 bg-lineStrong sm:inline-block" />
            <span className="truncate text-ink">{nav.index} · {nav.label}</span>
          </nav>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Case selector */}
          <div className="relative hidden sm:block" ref={caseRef}>
            <button
              type="button"
              onClick={() => setCaseOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={caseOpen}
              className="flex h-9 max-w-[260px] items-center gap-2 rounded-[10px] border border-line bg-ink/[0.02] px-3 text-left transition-colors hover:border-lineStrong"
            >
              <Building2 size={14} className="shrink-0 text-ink2" />
              <span className="min-w-0">
                <span className="block truncate text-xs font-medium leading-tight text-ink">{profile.legalName}</span>
                <span className="block font-mono text-[10px] leading-tight text-muted">{caseId}</span>
              </span>
              <ChevronDown size={13} className="shrink-0 text-muted" />
            </button>
            {caseOpen && (
              <div className="absolute right-0 top-11 z-50 w-72 rounded-[16px] border border-lineStrong bg-[#121417] p-1.5 shadow-lift" role="menu">
                <p className="px-2.5 pb-1 pt-1.5 text-[10px] font-medium uppercase tracking-[0.1em] text-muted">Active case</p>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setCaseOpen(false);
                    navigate('/dashboard');
                  }}
                  className="flex w-full items-start gap-2.5 rounded-lg bg-white/[0.04] px-2.5 py-2 text-left"
                >
                  <Check size={14} className="mt-0.5 shrink-0 text-accent" />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-medium text-ink">{profile.legalName}</span>
                    <span className="block font-mono text-[10px] text-muted">{caseId} · {profile.state}</span>
                  </span>
                </button>
                <div className="my-1.5 h-px bg-line" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setCaseOpen(false);
                    setNewCaseOpen(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-ink2 hover:bg-white/[0.05] hover:text-ink"
                >
                  <Plus size={14} /> New business / case
                </button>
              </div>
            )}
          </div>

          {/* Command launcher */}
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="flex h-9 items-center gap-2 rounded-[10px] border border-lineStrong bg-ink/[0.035] px-3 text-xs text-ink2 shadow-[0_1px_0_rgba(243,241,234,0.05)_inset] transition-colors hover:border-accent/30 hover:text-ink"
            aria-label="Open command launcher"
          >
            <Search size={14} />
            <span className="hidden md:inline">Search or jump to…</span>
                          <kbd className="ml-3 hidden items-center gap-0.5 rounded border border-line bg-black/30 px-1.5 py-0.5 font-mono text-[10px] text-muted md:inline-flex">
              <Command size={9} /> K
            </kbd>
          </button>

          {/* Notifications */}
          <div className="relative" ref={bellRef}>
            <button
              type="button"
              onClick={() => setBellOpen((v) => !v)}
              className="relative grid h-9 w-9 place-items-center rounded-lg text-ink2 transition-colors hover:bg-white/[0.05] hover:text-ink"
              aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
              aria-expanded={bellOpen}
            >
              <Bell size={16} />
              {unread > 0 && <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-accent ring-2 ring-bg" />}
            </button>
            {bellOpen && (
              <div className="absolute right-0 top-11 z-50 w-[340px] max-w-[calc(100vw-24px)] overflow-hidden rounded-[16px] border border-lineStrong bg-[#121417] shadow-lift">
                <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
                  <p className="text-xs font-semibold text-ink">Notifications</p>
                  <button type="button" onClick={markAllNotificationsRead} className="text-[11px] text-accent hover:underline" disabled={!unread}>
                    Mark all read
                  </button>
                </div>
                <div className="scroll-thin max-h-[340px] overflow-y-auto p-1.5">
                  {notifications.length === 0 && <p className="px-3 py-6 text-center text-xs text-muted">No notifications.</p>}
                  {notifications.slice(0, 8).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        markNotificationRead(n.id);
                        if (n.href) navigate(n.href);
                        setBellOpen(false);
                      }}
                      className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/[0.04]"
                    >
                      <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${n.read ? 'bg-lineStrong' : n.tone === 'warn' ? 'bg-warn' : n.tone === 'ok' ? 'bg-ok' : 'bg-accent'}`} />
                      <span className="min-w-0">
                        <span className="block text-xs font-medium text-ink">{n.title}</span>
                        <span className="mt-0.5 line-clamp-2 block text-[11px] leading-relaxed text-ink2">{n.body}</span>
                        <span className="mt-1 block text-[10px] text-muted">{timeAgo(n.at)}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <Link
            to="/settings"
            aria-label="Settings"
            className="hidden h-9 w-9 place-items-center rounded-lg text-ink2 transition-colors hover:bg-white/[0.05] hover:text-ink sm:grid"
          >
            <SettingsIcon size={16} />
          </Link>

          {/* Profile */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              aria-label="Account menu"
              aria-expanded={profileOpen}
              className="grid h-8 w-8 place-items-center rounded-full border border-accent/25 bg-accent/10 text-xs font-semibold text-accent transition-colors hover:bg-accent/15"
            >
              RK
            </button>
            {profileOpen && (
              <div className="absolute right-0 top-11 z-50 w-64 rounded-[16px] border border-lineStrong bg-[#121417] p-1.5 shadow-lift" role="menu">
                <div className="px-2.5 py-2">
                  <p className="text-xs font-medium text-ink">Ravi Kumar Annapurna</p>
                  <p className="mt-0.5 text-[11px] text-muted">Owner · Annapurna Foods (demo)</p>
                  <Badge tone="neutral" className="mt-2">Demo workspace</Badge>
                </div>
                <div className="my-1 h-px bg-line" />
                <button type="button" role="menuitem" onClick={() => { setProfileOpen(false); navigate('/settings'); }} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-ink2 hover:bg-white/[0.05] hover:text-ink">
                  <UserRound size={14} /> Profile and preferences
                </button>
                <button type="button" role="menuitem" onClick={handleReset} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-ink2 hover:bg-white/[0.05] hover:text-ink">
                  <RotateCcw size={14} /> Reset demo data
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <Modal
        open={newCaseOpen}
        onClose={() => setNewCaseOpen(false)}
        title="New business / case"
        description="This creates a fresh case with a new business twin. Demo data is scaled to the same FSSAI packaged-snacks journey."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setNewCaseOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={submitNewCase}><Plus size={14} /> Create case</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="new-case-name" className="label">Business legal name</label>
            <input id="new-case-name" className="input" value={newName} onChange={(e) => { setNewName(e.target.value); setNewError(''); }} placeholder="e.g. Satvika Snacks Pvt. Ltd." maxLength={80} />
            {newError && <p className="mt-1.5 text-xs text-danger">{newError}</p>}
          </div>
          <div>
            <label htmlFor="new-case-state" className="label">State of operation</label>
            <select id="new-case-state" className="input" value={newState} onChange={(e) => setNewState(e.target.value)}>
              {['Telangana', 'Andhra Pradesh', 'Karnataka', 'Maharashtra', 'Tamil Nadu', 'Delhi'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <p className="rounded-lg border border-line bg-white/[0.02] px-3 py-2.5 text-[11px] leading-relaxed text-muted">
            The new case keeps the demo turnover (₹1.2 crore) and standardised snack profile. It starts with no uploaded documents, so the checklist will show missing items.
          </p>
        </div>
      </Modal>
    </>
  );
}
