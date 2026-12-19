import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { AuthProvider, useAuth } from './app/AuthContext.js';
import { SocketProvider } from './app/SocketContext.js';
import { AppShell } from './components/layout/AppShell.js';
import { ErrorBoundary } from './components/ui/ErrorBoundary.js';
import { AnalyticsPage } from './features/analytics/AnalyticsPage.js';
import { AssetDetailPage } from './features/assets/AssetDetailPage.js';
import { AssetsPage } from './features/assets/AssetsPage.js';
import { LoginPage } from './features/auth/LoginPage.js';
import { DigitalTwinPage } from './features/digital-twin/DigitalTwinPage.js';
import { IncidentsPage } from './features/incidents/IncidentsPage.js';
import { LandingPage } from './features/landing/LandingPage.js';
import { OverviewPage } from './features/overview/OverviewPage.js';
import { SimulationLabPage } from './features/simulation/SimulationLabPage.js';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      retry: 1,
    },
  },
});

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { operator, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--color-canvas)] flex items-center justify-center text-[14px] text-[var(--color-text-secondary)]">
        Verifying session...
      </div>
    );
  }

  if (!operator) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <SocketProvider>
              <AppShell />
            </SocketProvider>
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/app/overview" replace />} />
        <Route path="overview" element={<OverviewPage />} />
        <Route path="twin" element={<DigitalTwinPage />} />
        <Route path="assets" element={<AssetsPage />} />
        <Route path="assets/:id" element={<AssetDetailPage />} />
        <Route path="incidents" element={<IncidentsPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="simulation" element={<SimulationLabPage />} />
        <Route path="settings" element={<Navigate to="/app/simulation" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <ErrorBoundary title="TwinOps application error">
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
