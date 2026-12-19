import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../src/app/AuthContext.js';
import { StatusTag } from '../src/components/ui/StatusTag.js';
import { LoginPage } from '../src/features/auth/LoginPage.js';
import { LandingPage } from '../src/features/landing/LandingPage.js';

vi.mock('../src/features/landing/LandingPreviewScene.js', () => ({
  LandingPreviewScene: () => <div data-testid="mock-3d-preview">3D Preview</div>,
}));

describe('TwinOps UI', () => {
  it('renders LandingPage with hero heading and Launch demo CTA', () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter>
            <LandingPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByText(/Infrastructure,/)).toBeInTheDocument();
    expect(screen.getAllByText('Launch demo').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Take control.')).toBeInTheDocument();
  });

  it('renders LoginPage with email, password, and demo credential helper', () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter>
            <LoginPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument();
    expect(screen.getByLabelText('Operator email')).toBeInTheDocument();
    const passwordInput = screen.getByLabelText('Password') as HTMLInputElement;
    expect(passwordInput.type).toBe('password');

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordInput.type).toBe('text');

    expect(screen.queryByText('Understand every connection.')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Infrastructure visualized as an interconnected system.'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('img', {
        name: 'Isometric engineering blueprint showing interconnected infrastructure layers',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Fill seeded demo credentials')).toBeInTheDocument();
  });

  it('renders accessible StatusTag labels alongside icons', () => {
    render(
      <div>
        <StatusTag status="NORMAL" />
        <StatusTag status="CRITICAL" />
        <StatusTag status="AT_RISK" />
      </div>,
    );

    expect(screen.getByText('Healthy')).toBeInTheDocument();
    expect(screen.getByText('Critical')).toBeInTheDocument();
    expect(screen.getByText('At risk')).toBeInTheDocument();
  });
});
