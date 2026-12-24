import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronsLeft, ChevronsRight, Plus, X } from 'lucide-react';
import { NAV_ITEMS, type NavItem } from './navigation';
import { useUiStore } from '@/stores/useUiStore';
import { useAppStore } from '@/stores/useAppStore';
import { useDecision } from '@/hooks/useDecision';
import { cn } from '@/utils';
import { isHeldStatus } from '@/services/regulatory/engine';

function BrandMark({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <span className="display grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-accent text-[20px] leading-none text-[#111703]">
        N
      </span>
    );
  }
  return (
    <span className="flex items-baseline gap-1">
      <span className="display text-[25px] leading-none tracking-[-0.02em] text-ink">NiyamSetu</span>
      <span className="display text-[25px] italic leading-none text-accent">X</span>
    </span>
  );
}

function NavList({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const escalations = useAppStore((s) => s.escalations);
  const documents = useAppStore((s) => s.documents);
  const decision = useDecision();
  const openEscalations = escalations.filter((e) => e.status === 'open' || e.status === 'under_review').length;
  const reviewDocs = documents.filter((d) => d.state === 'needs_review').length;

  const badgeFor = (path: string): { count: number; tone: 'warn' | 'danger' } | null => {
    if (path === '/app/escalations' && openEscalations > 0) return { count: openEscalations, tone: 'danger' };
    if (path === '/app/documents' && reviewDocs > 0) return { count: reviewDocs, tone: 'warn' };
    if (path === '/app/regulatory' && isHeldStatus(decision.status)) return { count: 1, tone: 'warn' };
    return null;
  };

  const groups: NavItem['section'][] = ['Workspace', 'Systems'];

  return (
    <div className="flex flex-col gap-5">
      {groups.map((group) => (
        <div key={group}>
          {!collapsed && (
            <p className="mb-2 flex items-center gap-2 px-2.5 font-mono text-[9px] font-medium uppercase tracking-[0.2em] text-muted">
              {group}
              <span className="h-px flex-1 bg-line" />
            </p>
          )}
          <nav aria-label={`${group} navigation`} className="flex flex-col gap-0.5">
            {NAV_ITEMS.filter((i) => i.section === group).map((item) => {
              const badge = badgeFor(item.path);
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={onNavigate}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'group relative flex h-[34px] items-center gap-2.5 rounded-[9px] px-2.5 text-[13px] transition-colors',
                      isActive ? 'bg-ink/[0.06] font-medium text-ink' : 'text-ink2 hover:bg-ink/[0.03] hover:text-ink',
                      collapsed && 'justify-center px-0',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId="sidebar-active"
                          className="absolute -left-3 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-r bg-accent"
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        />
                      )}
                      <Icon size={15} strokeWidth={isActive ? 2 : 1.7} className={cn('shrink-0', isActive ? 'text-accent' : 'text-muted group-hover:text-ink2')} />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                      {!collapsed && badge && (
                        <span
                          className={cn(
                            'ml-auto grid h-[17px] min-w-[17px] place-items-center rounded-full px-1 font-mono text-[10px] font-semibold tabular',
                            badge.tone === 'danger' ? 'bg-danger/15 text-danger' : 'bg-warn/15 text-warn',
                          )}
                          aria-label={`${badge.count} open item${badge.count === 1 ? '' : 's'}`}
                        >
                          {badge.count}
                        </span>
                      )}
                      {collapsed && badge && (
                        <span
                          className={cn('absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full', badge.tone === 'danger' ? 'bg-danger' : 'bg-warn')}
                          aria-hidden
                        />
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>
      ))}
    </div>
  );
}

function CaseCard({ collapsed }: { collapsed: boolean }) {
  const profile = useAppStore((s) => s.profile);
  const caseId = useAppStore((s) => s.caseId);
  const twinVersion = useAppStore((s) => s.twinVersion);
  if (collapsed) {
    return (
      <div
        className="mx-auto grid h-9 w-9 place-items-center rounded-[10px] bg-accent/10 font-mono text-[10px] font-semibold text-accent"
        title={`${profile.legalName} · ${caseId}`}
      >
        AF
      </div>
    );
  }
  return (
    <div className="group rounded-xl border border-line bg-ink/[0.02] p-3 transition-colors hover:border-lineStrong">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">Active case</span>
        <span className="font-mono text-[10px] text-accent">v{twinVersion}</span>
      </div>
      <p className="mt-2 truncate text-[13px] font-medium text-ink">{profile.legalName}</p>
      <p className="mt-0.5 font-mono text-[10px] text-muted">{caseId}</p>
      <div className="mt-3 flex items-center gap-2 border-t border-line pt-2.5">
        <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden />
        <span className="text-[10px] text-muted">Demo data · deterministic engine</span>
      </div>
    </div>
  );
}

export function Sidebar() {
  const { sidebarCollapsed, toggleSidebar } = useUiStore();

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-line bg-[#0A0B0C]/95 backdrop-blur-xl transition-[width] duration-200 ease-out lg:flex',
        sidebarCollapsed ? 'w-[68px]' : 'w-[240px]',
      )}
      aria-label="Sidebar"
    >
      <div className={cn('flex h-[68px] items-center px-5', sidebarCollapsed && 'justify-center px-0')}>
        <BrandMark compact={sidebarCollapsed} />
      </div>

      {!sidebarCollapsed && (
        <p className="mb-4 px-5 font-mono text-[9px] uppercase tracking-[0.22em] text-muted">Regulatory Intelligence OS</p>
      )}

      <div className={cn('scroll-thin flex-1 overflow-y-auto pb-4 pt-1', sidebarCollapsed ? 'px-3' : 'px-5')}>
        <NavList collapsed={sidebarCollapsed} />
      </div>

      <div className={cn('border-t border-line py-3', sidebarCollapsed ? 'px-2.5' : 'px-4')}>
        <CaseCard collapsed={sidebarCollapsed} />
        <button
          type="button"
          onClick={toggleSidebar}
          className={cn(
            'mt-2 flex h-8 w-full items-center gap-2 rounded-lg px-2 text-[11px] text-muted transition-colors hover:bg-ink/[0.04] hover:text-ink',
            sidebarCollapsed && 'justify-center px-0',
          )}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? <ChevronsRight size={14} /> : <ChevronsLeft size={14} />}
          {!sidebarCollapsed && (
            <>
              <span>Collapse</span>
              <kbd className="kbd ml-auto">⌘B</kbd>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}

export function MobileNav() {
  const { mobileNavOpen, setMobileNav } = useUiStore();
  if (!mobileNavOpen) return null;
  return (
    <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
      <motion.div className="absolute inset-0 bg-black/65 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }} onClick={() => setMobileNav(false)} />
      <motion.aside
        className="absolute inset-y-0 left-0 flex w-[290px] max-w-[86vw] flex-col border-r border-lineStrong bg-[#0A0B0C]"
        initial={{ x: '-100%' }}
        animate={{ x: 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="flex h-[68px] items-center justify-between px-5">
          <BrandMark />
          <button
            type="button"
            onClick={() => setMobileNav(false)}
            aria-label="Close navigation"
            className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-ink/[0.05] hover:text-ink"
          >
            <X size={16} />
          </button>
        </div>
        <div className="scroll-thin flex-1 overflow-y-auto px-5 pb-4">
          <NavList collapsed={false} onNavigate={() => setMobileNav(false)} />
        </div>
        <div className="border-t border-line px-5 py-3">
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">Demo data · Not an official government service</p>
        </div>
      </motion.aside>
    </div>
  );
}

export { Plus };
