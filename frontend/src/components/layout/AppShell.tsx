import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Sidebar, MobileNav } from './Sidebar';
import { Topbar } from './Topbar';
import { CommandPalette } from './CommandPalette';
import { useUiStore } from '@/stores/useUiStore';
import { cn } from '@/utils';

export function AppShell() {
  const { sidebarCollapsed, toggleSidebar } = useUiStore();
  const location = useLocation();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleSidebar]);

  return (
    <div className="relative min-h-screen bg-bg">
      <div className="pointer-events-none fixed inset-0 grid-paper opacity-60 [mask-image:radial-gradient(80%_60%_at_50%_0%,black,transparent)]" aria-hidden />
      <Sidebar />
      <MobileNav />
      <div className={cn('relative flex min-h-screen flex-col transition-[padding] duration-200', sidebarCollapsed ? 'lg:pl-[68px]' : 'lg:pl-[240px]')}>
        <Topbar />
        <main id="main" className="mx-auto w-full max-w-[1360px] flex-1 px-4 pb-14 pt-7 sm:px-7 lg:px-10 lg:pt-9">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
        <footer className="border-t border-line px-4 py-5 sm:px-7 lg:px-10">
          <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">NiyamSetu X — Understand. Determine. Prepare. Protect.</span>
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">Demonstration only · Fictional data · Not an official government service</span>
          </div>
        </footer>
      </div>
      <CommandPalette />
    </div>
  );
}
