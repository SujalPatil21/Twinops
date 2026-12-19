import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  Box,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Server,
  X,
} from 'lucide-react';
import { useAuth } from '../../app/AuthContext.js';
import { useSocket } from '../../app/SocketContext.js';
import { ErrorBoundary } from '../ui/ErrorBoundary.js';
import { EngineeringBackground } from './EngineeringBackground.js';

const NAV_ITEMS = [
  { to: '/app/overview', label: 'Overview', shortLabel: 'Overview', icon: LayoutDashboard },
  { to: '/app/twin', label: 'Digital Twin', shortLabel: 'Twin', icon: Box },
  { to: '/app/assets', label: 'Assets', shortLabel: 'Assets', icon: Server },
  { to: '/app/incidents', label: 'Incidents', shortLabel: 'Incidents', icon: AlertCircle },
  { to: '/app/analytics', label: 'Analytics', shortLabel: 'Analytics', icon: Activity },
  { to: '/app/simulation', label: 'Simulation Lab', shortLabel: 'Simulation', icon: FlaskConical },
];

export function AppShell() {
  const { logout } = useAuth();
  const { connected, reconnect } = useSocket();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  const capsuleRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [pillStyle, setPillStyle] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const activeItem =
    NAV_ITEMS.find((item) => location.pathname.startsWith(item.to)) ?? NAV_ITEMS[0]!;

  const updatePillPosition = useCallback(() => {
    const container = capsuleRef.current;
    const activeEl = itemRefs.current[activeItem.to];
    if (!container || !activeEl) return;

    const width = activeEl.offsetWidth;
    if (width === 0) return;

    setPillStyle({
      left: activeEl.offsetLeft,
      width,
      ready: true,
    });
  }, [activeItem.to]);

  useLayoutEffect(() => {
    updatePillPosition();
    const raf = window.requestAnimationFrame(updatePillPosition);
    return () => window.cancelAnimationFrame(raf);
  }, [updatePillPosition, location.pathname]);

  useEffect(() => {
    const container = capsuleRef.current;
    const activeEl = itemRefs.current[activeItem.to];

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && container && activeEl) {
      observer = new ResizeObserver(() => updatePillPosition());
      observer.observe(container);
      observer.observe(activeEl);
    }

    const handleResize = () => updatePillPosition();
    window.addEventListener('resize', handleResize);
    void document.fonts?.ready?.then(() => updatePillPosition());

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [updatePillPosition, activeItem.to]);

  return (
    <div className="relative min-h-screen flex flex-col bg-[var(--color-canvas)] text-[var(--color-text)]">
      <EngineeringBackground pathname={location.pathname} />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-[var(--color-paper)] focus:px-3 focus:py-2 focus:border focus:border-[var(--color-accent-ink)]"
      >
        Skip to content
      </a>

      {/* Sticky Top Header: Wordmark Left | Viewport-Centered Charcoal Capsule | Sign Out Right */}
      <header className="sticky top-0 z-40 h-[76px] shrink-0 bg-[var(--color-canvas)]/95 border-b border-[var(--color-line)] px-4 md:px-8 lg:px-10">
        <div className="w-full h-full grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
          {/* Left: Wordmark */}
          <div className="flex items-center justify-self-start min-w-0">
            <Link
              to="/app/overview"
              className="text-[20px] font-semibold tracking-[-0.03em] text-[var(--color-text)] whitespace-nowrap"
            >
              twinops<span className="text-[var(--color-accent)]">.</span>
            </Link>
          </div>

          {/* Center: Floating Charcoal Oval Capsule (Desktop & Tablet) */}
          <div className="flex justify-center min-w-0">
            <nav
              aria-label="Primary navigation"
              ref={capsuleRef}
              className="hidden md:flex relative items-center gap-1 h-[54px] px-1.5 rounded-full bg-[var(--color-charcoal)] border border-[var(--color-graphite)] shadow-[0_8px_24px_rgba(38,38,38,0.12)]"
            >
              {/* Single Moving Vermilion Pill */}
              {pillStyle.ready && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 bottom-1.5 rounded-full bg-[var(--color-accent)] transition-[left,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                  style={{
                    left: `${pillStyle.left}px`,
                    width: `${pillStyle.width}px`,
                  }}
                />
              )}

              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = item.to === activeItem.to;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    ref={(el) => {
                      itemRefs.current[item.to] = el;
                    }}
                    aria-label={item.label}
                    title={item.label}
                    className={`relative z-10 inline-flex items-center justify-center gap-2 h-[42px] shrink-0 rounded-full text-[13px] font-medium leading-none whitespace-nowrap transition-[color,transform] duration-200 focus-visible:outline-2 focus-visible:outline-[var(--color-accent-on-dark)] focus-visible:outline-offset-2 ${
                      isActive
                        ? 'px-4 text-[var(--color-canvas)]'
                        : 'w-[42px] text-[var(--color-canvas)]/75 hover:text-[var(--color-canvas)] hover:-translate-y-0.5'
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.85} aria-hidden="true" />
                    {isActive && <span className="whitespace-nowrap">{item.shortLabel}</span>}
                  </NavLink>
                );
              })}
            </nav>

            {/* Mobile Compact Capsule Trigger */}
            <div className="flex md:hidden items-center">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-expanded={mobileMenuOpen}
                aria-label="Toggle navigation menu"
                className="inline-flex items-center gap-2 h-11 px-4 rounded-full bg-[var(--color-charcoal)] text-[var(--color-canvas)] text-[13px] font-medium shadow-[0_6px_18px_rgba(38,38,38,0.14)] cursor-pointer"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                <span>{activeItem.shortLabel}</span>
              </button>
            </div>
          </div>

          {/* Right: Compact Sign out */}
          <div className="flex items-center justify-self-end justify-end min-w-0">
            <button
              type="button"
              onClick={() => void logout()}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-[4px] border border-[var(--color-line-strong)] bg-[var(--color-paper)] hover:border-[var(--color-accent-ink)] hover:text-[var(--color-accent-ink)] text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Capsule Panel */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden absolute left-4 right-4 top-[72px] z-50 rounded-[12px] bg-[var(--color-charcoal)] text-[var(--color-canvas)] border border-[var(--color-graphite)] p-2 shadow-[0_14px_36px_rgba(38,38,38,0.24)] grid grid-cols-2 gap-1"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = item.to === activeItem.to;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[8px] text-[13px] font-medium ${
                    isActive
                      ? 'bg-[var(--color-accent)] text-[var(--color-canvas)]'
                      : 'text-[var(--color-canvas)]/80 hover:bg-[var(--color-graphite)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        )}
      </header>

      <main id="main-content" className="relative z-10 flex-1 min-w-0 overflow-x-hidden">
        {!connected && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 px-4 md:px-8 py-2 bg-[var(--color-warning-tint)] border-b border-[var(--color-line-strong)] text-[12px] sm:text-[13px] text-[var(--color-warning-ink)]"
          >
            <span>Real-time telemetry stream disconnected. Displayed state may be stale.</span>
            <button
              type="button"
              onClick={reconnect}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] border border-[var(--color-line-strong)] bg-[var(--color-paper)] text-[var(--color-warning-ink)] font-medium cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reconnect</span>
            </button>
          </div>
        )}
        <ErrorBoundary title={`Unable to render ${activeItem.label}`}>
          <div key={location.pathname} className="route-transition min-h-full">
            <Outlet />
          </div>
        </ErrorBoundary>
      </main>
    </div>
  );
}
