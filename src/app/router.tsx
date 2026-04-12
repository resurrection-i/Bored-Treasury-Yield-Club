import {createBrowserRouter, Navigate} from 'react-router-dom';
import {RouteErrorView} from '@/components/feedback/RouteErrorView';
import {AppShell} from '@/components/layout/AppShell';
import {AssetsPage} from '@/pages/assets';
import {DashboardPage} from '@/pages/dashboard';
import {ExplorerApiPage} from '@/pages/explorer';
import {GovernanceHistoryPage} from '@/pages/governance-history';
import {ExecutionDetailPage, HistoryPage} from '@/pages/history';
import {NotFoundPage} from '@/pages/not-found';
import {NotificationsPage} from '@/pages/notifications';
import {OracleDetailPage} from '@/pages/oracle';
import {SecurityNetworkPage} from '@/pages/security-network';
import {SettingsPage} from '@/pages/settings';
import {StrategyPage} from '@/pages/strategy';

export const appRouter = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    errorElement: <RouteErrorView />,
    children: [
      {index: true, element: <Navigate to="/dashboard" replace />},
      {path: 'dashboard', element: <DashboardPage />},
      {path: 'assets', element: <AssetsPage />},
      {path: 'strategy', element: <StrategyPage />},
      {path: 'history', element: <HistoryPage />},
      {path: 'history/execution/:id', element: <ExecutionDetailPage />},
      {path: 'security-network', element: <SecurityNetworkPage />},
      {path: 'governance-history', element: <GovernanceHistoryPage />},
      {path: 'oracle/uma/:id', element: <OracleDetailPage />},
      {path: 'notifications', element: <NotificationsPage />},
      {path: 'settings', element: <SettingsPage />},
      {path: 'explorer/api', element: <ExplorerApiPage />},
      {path: '*', element: <NotFoundPage />},
    ],
  },
]);
