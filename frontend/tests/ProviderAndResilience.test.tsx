import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../src/App.js';
import { AuthProvider } from '../src/app/AuthContext.js';
import { useSocket } from '../src/app/SocketContext.js';
import { ErrorBoundary } from '../src/components/ui/ErrorBoundary.js';
import { api } from '../src/services/api.js';

const mockSocketHandlers: Record<string, Array<(...args: unknown[]) => void>> = {};
const mockSocket = {
  connected: false,
  on: vi.fn((event: string, cb: (...args: unknown[]) => void) => {
    mockSocketHandlers[event] = mockSocketHandlers[event] ?? [];
    mockSocketHandlers[event].push(cb);
  }),
  off: vi.fn(),
  connect: vi.fn(() => {
    mockSocket.connected = true;
    for (const cb of mockSocketHandlers.connect ?? []) cb();
  }),
  disconnect: vi.fn(() => {
    mockSocket.connected = false;
  }),
};

vi.mock('../src/services/socket.js', () => ({
  createAppSocket: () => mockSocket,
}));

vi.mock('../src/features/landing/LandingPreviewScene.js', () => ({
  LandingPreviewScene: () => <div data-testid="mock-3d-preview">3D Preview</div>,
}));

vi.mock('../src/features/digital-twin/FacilityScene.js', () => ({
  FacilityScene: () => <div data-testid="mock-facility-scene">Facility 3D</div>,
}));

vi.mock('../src/features/simulation/EquipmentInspectionScene.js', () => ({
  EquipmentInspectionScene: () => <div data-testid="mock-inspection-scene">Inspection 3D</div>,
}));

function BadSocketConsumer() {
  useSocket();
  return null;
}

function BombComponent({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('Simulated UI failure');
  }
  return <div>Recovered view</div>;
}

describe('Provider hierarchy, Socket lifecycle, ErrorBoundary & Mobile rendering', () => {
  beforeEach(() => {
    for (const key of Object.keys(mockSocketHandlers)) {
      delete mockSocketHandlers[key];
    }
    mockSocket.connected = false;
    mockSocket.connect.mockClear();
    mockSocket.disconnect.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('throws when useSocket is called outside SocketProvider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<BadSocketConsumer />)).toThrow(
      'useSocket must be used inside SocketProvider',
    );
    spy.mockRestore();
  });

  it('redirects unauthenticated /app/overview to /login without opening a socket', async () => {
    vi.spyOn(api.auth, 'me').mockRejectedValue(new Error('Unauthorized'));
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/app/overview']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument();
    });
    expect(mockSocket.connect).not.toHaveBeenCalled();
  });

  it('mounts AppShell inside SocketProvider for authenticated operator and handles disconnect/reconnect', async () => {
    vi.spyOn(api.auth, 'me').mockResolvedValue({
      id: 'op-1',
      email: 'operator@twinops.local',
      role: 'OPERATOR',
    });
    vi.spyOn(api.simulation, 'status').mockResolvedValue({
      running: false,
      intervalMs: 5000,
      generation: 0,
      activeFaults: [],
      updatedAt: new Date().toISOString(),
    });
    vi.spyOn(api.analytics, 'overview').mockResolvedValue({
      totalAssets: 19,
      statusCounts: {
        NORMAL: 0,
        WARNING: 0,
        CRITICAL: 0,
        OFFLINE: 0,
        PAUSED: 0,
        NO_DATA: 19,
      },
      aggregateHealthScore: null,
      openIncidents: 0,
      criticalIncidents: 0,
    });
    vi.spyOn(api.incidents, 'list').mockResolvedValue({ data: [], meta: { page: 1, limit: 6, total: 0 } });
    vi.spyOn(api.assets, 'list').mockResolvedValue({ data: [], meta: { page: 1, limit: 100, total: 0 } });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    window.innerWidth = 350;
    window.innerHeight = 637;

    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/app/overview']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('navigation', { name: 'Primary navigation' })).toBeInTheDocument();
    });
    expect(screen.getByRole('link', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Digital Twin' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Simulation Lab' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
    expect(screen.queryByText('Live')).not.toBeInTheDocument();
    expect(screen.queryByText(/Sim:/)).not.toBeInTheDocument();
    expect(screen.queryByText('operator@twinops.local')).not.toBeInTheDocument();
    expect(mockSocket.connect).toHaveBeenCalledTimes(1);

    // Simulate backend socket disconnect -> Reconnect button appears
    mockSocket.connected = false;
    for (const cb of mockSocketHandlers.disconnect ?? []) cb();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Reconnect' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Reconnect' }));
    expect(mockSocket.connect).toHaveBeenCalledTimes(2);
  });

  it('redirects /app/settings to /app/simulation and persists simulation interval configuration', async () => {
    vi.spyOn(api.auth, 'me').mockResolvedValue({
      id: 'op-1',
      email: 'operator@twinops.local',
      role: 'OPERATOR',
    });
    vi.spyOn(api.simulation, 'status').mockResolvedValue({
      running: false,
      intervalMs: 5000,
      generation: 0,
      activeFaults: [],
      updatedAt: new Date().toISOString(),
    });
    vi.spyOn(api.assets, 'list').mockResolvedValue({ data: [], meta: { page: 1, limit: 100, total: 0 } });
    vi.spyOn(api.incidents, 'list').mockResolvedValue({ data: [], meta: { page: 1, limit: 20, total: 0 } });
    vi.spyOn(api.settings, 'get').mockResolvedValue({
      simulationIntervalMs: 5000,
      updatedAt: new Date().toISOString(),
    });
    const updateSpy = vi
      .spyOn(api.settings, 'update')
      .mockResolvedValue({ simulationIntervalMs: 3500, updatedAt: new Date().toISOString() });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/app/settings']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    const configToggle = await screen.findByRole('button', { name: 'Simulation configuration' });
    fireEvent.click(configToggle);

    const input = await screen.findByLabelText(/Sample interval/i);
    fireEvent.change(input, { target: { value: '3500' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalled();
      expect(updateSpy.mock.calls[0]?.[0]).toBe(3500);
    });
    expect(await screen.findByText('Simulation interval updated')).toBeInTheDocument();
  });

  it('recovers from rendering errors via ErrorBoundary without blanking the app', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    function Harness() {
      const [broken, setBroken] = useState(true);
      return (
        <ErrorBoundary onReset={() => setBroken(false)}>
          <BombComponent shouldThrow={broken} />
        </ErrorBoundary>
      );
    }

    render(<Harness />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Simulated UI failure')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('Recovered view')).toBeInTheDocument();
    spy.mockRestore();
  });
});
