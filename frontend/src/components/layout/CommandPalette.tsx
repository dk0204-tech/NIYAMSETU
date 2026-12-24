import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CornerDownLeft, Play, RotateCcw, Search } from 'lucide-react';
import { NAV_ITEMS } from './navigation';
import { useUiStore } from '@/stores/useUiStore';
import { useAppStore } from '@/stores/useAppStore';
import { SCENARIOS } from '@/services/api/seed';
import { toast } from '@/components/shared/Toast';
import { cn } from '@/utils';

interface CommandItem {
  id: string;
  group: 'Navigate' | 'Run demo scenario' | 'Actions';
  label: string;
  hint: string;
  icon?: React.ReactNode;
  run: () => void;
}

export function CommandPalette() {
  const { commandOpen, setCommandOpen } = useUiStore();
  const navigate = useNavigate();
  const applyScenario = useAppStore((s) => s.applyScenario);
  const resetDemo = useAppStore((s) => s.resetDemo);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (commandOpen) {
      setQuery('');
      setActive(0);
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [commandOpen]);

  const items = useMemo<CommandItem[]>(() => {
    const navItems: CommandItem[] = NAV_ITEMS.map((n) => ({
      id: `nav-${n.path}`,
      group: 'Navigate',
      label: n.label,
      hint: n.description,
      icon: <n.icon size={15} />,
      run: () => navigate(n.path),
    }));
    const scenarioItems: CommandItem[] = SCENARIOS.map((s) => ({
      id: `sc-${s.id}`,
      group: 'Run demo scenario',
      label: `${s.code} — ${s.title}`,
      hint: s.expected,
      icon: <Play size={15} />,
      run: () => {
        applyScenario(s.id);
        navigate(s.id === 'b1' ? '/app/research-lab' : '/app/regulatory');
        toast('info', `Scenario ${s.code} applied`, s.expected);
      },
    }));
    const actions: CommandItem[] = [
      {
        id: 'act-reset',
        group: 'Actions',
        label: 'Reset demo data',
        hint: 'Restore the seeded Lakshmi Tailoring Shop baseline',
        icon: <RotateCcw size={15} />,
        run: () => {
          resetDemo();
          navigate('/app/dashboard');
          toast('success', 'Demo data reset', 'The case is back to the seeded baseline.');
        },
      },
    ];
    return [...navItems, ...scenarioItems, ...actions];
  }, [navigate, applyScenario, resetDemo]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => `${i.label} ${i.hint} ${i.group}`.toLowerCase().includes(q));
  }, [items, query]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  const execute = (item?: CommandItem) => {
    if (!item) return;
    setCommandOpen(false);
    item.run();
  };

  return (
    <AnimatePresence>
      {commandOpen && (
        <div className="fixed inset-0 z-[80] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Command launcher">
          <motion.div className="absolute inset-0 bg-black/65 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }} onClick={() => setCommandOpen(false)} />
          <motion.div
            className="relative w-full max-w-xl overflow-hidden rounded-[20px] border border-lineStrong bg-[#111316] shadow-lift"
            initial={{ opacity: 0, y: -10, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.985 }}
            transition={{ duration: 0.18 }}
          >
            <div className="flex items-center gap-2.5 border-b border-line px-4">
              <Search size={16} className="text-muted" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActive((a) => Math.min(filtered.length - 1, a + 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActive((a) => Math.max(0, a - 1));
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    execute(filtered[active]);
                  } else if (e.key === 'Escape') {
                    setCommandOpen(false);
                  }
                }}
                placeholder="Jump to a screen, run a demo scenario, or reset data…"
                className="h-14 flex-1 bg-transparent text-[15px] text-ink placeholder:text-muted focus:outline-none"
                aria-label="Command palette search"
              />
              <kbd className="rounded border border-line bg-ink/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-muted">ESC</kbd>
            </div>
            <div className="scroll-thin max-h-[52vh] overflow-y-auto p-2">
              {filtered.length === 0 && <p className="px-3 py-8 text-center text-xs text-muted">No commands match “{query}”.</p>}
              {(['Navigate', 'Run demo scenario', 'Actions'] as const).map((group) => {
                const groupItems = filtered.filter((i) => i.group === group);
                if (!groupItems.length) return null;
                return (
                  <div key={group} className="mb-1.5">
                    <p className="px-2.5 pb-1 pt-2 text-[10px] font-medium uppercase tracking-[0.1em] text-muted">{group}</p>
                    {groupItems.map((item) => {
                      const idx = filtered.indexOf(item);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setActive(idx)}
                          onClick={() => execute(item)}
                          className={cn(
                            'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors',
                            idx === active ? 'bg-accent/[0.09]' : 'hover:bg-ink/[0.04]',
                          )}
                        >
                          <span className={cn('shrink-0', idx === active ? 'text-accent' : 'text-muted')}>{item.icon}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-medium text-ink">{item.label}</span>
                            <span className="block truncate text-[11px] text-muted">{item.hint}</span>
                          </span>
                          {idx === active && <CornerDownLeft size={13} className="shrink-0 text-muted" />}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between border-t border-line bg-black/40 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              <span className="flex items-center gap-1.5"><ArrowRight size={11} /> Navigate with arrow keys, run with Enter</span>
              <span>NIYAMSETU X</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
