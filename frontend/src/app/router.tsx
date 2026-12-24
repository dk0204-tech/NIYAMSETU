import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { Landing } from '@/pages/Landing';
import { Dashboard } from '@/pages/Dashboard';
import { Consultation } from '@/pages/Consultation';
import { BusinessTwin } from '@/pages/BusinessTwin';
import { RegulatoryIntelligence } from '@/pages/RegulatoryIntelligence';
import { Documents } from '@/pages/Documents';
import { Readiness } from '@/pages/Readiness';
import { Simulator } from '@/pages/Simulator';
import { ResearchLab } from '@/pages/ResearchLab';
import { Escalations } from '@/pages/Escalations';
import { Settings } from '@/pages/Settings';
import { NotFound } from '@/pages/NotFound';

const APP_SECTIONS = [
  'dashboard',
  'consultation',
  'business-twin',
  'regulatory',
  'documents',
  'readiness',
  'simulator',
  'research-lab',
  'escalations',
  'settings',
] as const;

/**
 * Public landing page at `/`; the application lives under `/app`.
 * Top-level application paths stay valid as redirects so existing deep links keep working.
 */
export const router = createBrowserRouter([
  {
    path: '/',
    element: <Landing />,
    errorElement: <NotFound />,
  },
  {
    path: '/app',
    element: <AppShell />,
    errorElement: <NotFound />,
    children: [
      { index: true, element: <Navigate to="/app/dashboard" replace /> },
      { path: 'dashboard', element: <Dashboard /> },
      { path: 'consultation', element: <Consultation /> },
      { path: 'business-twin', element: <BusinessTwin /> },
      { path: 'regulatory', element: <RegulatoryIntelligence /> },
      { path: 'documents', element: <Documents /> },
      { path: 'readiness', element: <Readiness /> },
      { path: 'simulator', element: <Simulator /> },
      { path: 'research-lab', element: <ResearchLab /> },
      { path: 'escalations', element: <Escalations /> },
      { path: 'settings', element: <Settings /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  ...APP_SECTIONS.map((section) => ({
    path: `/${section}`,
    element: <Navigate to={`/app/${section}`} replace />,
  })),
  {
    path: '*',
    element: <NotFound />,
  },
]);
