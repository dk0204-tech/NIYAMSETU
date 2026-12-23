import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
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

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    errorElement: <NotFound />,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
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
]);
