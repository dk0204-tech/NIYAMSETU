import {
  LayoutDashboard,
  Fingerprint,
  AudioLines,
  Scale,
  Files,
  ClipboardCheck,
  GitCompareArrows,
  Microscope,
  LifeBuoy,
  Settings,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  path: string;
  label: string;
  short: string;
  icon: LucideIcon;
  description: string;
  section: 'Workspace' | 'Systems';
  index: string;
}

export const NAV_ITEMS: NavItem[] = [
  { path: '/dashboard', label: 'Overview', short: 'Overview', icon: LayoutDashboard, description: 'Intelligence command center', section: 'Workspace', index: '01' },
  { path: '/business-twin', label: 'Business Twin', short: 'Twin', icon: Fingerprint, description: 'Versioned business model', section: 'Workspace', index: '02' },
  { path: '/consultation', label: 'Voice Consultation', short: 'Voice', icon: AudioLines, description: 'Voice and text fact capture', section: 'Workspace', index: '03' },
  { path: '/regulatory', label: 'Regulatory Intelligence', short: 'Regulatory', icon: Scale, description: 'Candidate pathway and decision trace', section: 'Workspace', index: '04' },
  { path: '/documents', label: 'Document Intelligence', short: 'Documents', icon: Files, description: 'Extraction, comparison, validation', section: 'Workspace', index: '05' },
  { path: '/readiness', label: 'Readiness Workspace', short: 'Readiness', icon: ClipboardCheck, description: 'Checklists and application preparation', section: 'Workspace', index: '06' },
  { path: '/simulator', label: 'Scenario Simulator', short: 'Simulator', icon: GitCompareArrows, description: 'What-if simulations and demo scenarios', section: 'Systems', index: '07' },
  { path: '/research-lab', label: 'Regulatory Research Lab', short: 'Research Lab', icon: Microscope, description: 'Source library, compiler and rule registry', section: 'Systems', index: '08' },
  { path: '/escalations', label: 'Escalation Centre', short: 'Escalations', icon: LifeBuoy, description: 'Human intervention workspace', section: 'Systems', index: '09' },
  { path: '/settings', label: 'Settings', short: 'Settings', icon: Settings, description: 'Profile, workspace and data', section: 'Systems', index: '10' },
];

export function navFor(pathname: string): NavItem {
  return NAV_ITEMS.find((n) => pathname === n.path || pathname.startsWith(`${n.path}/`)) ?? NAV_ITEMS[0];
}
