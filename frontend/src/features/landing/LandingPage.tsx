import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Layers, Pause, Play, RotateCcw } from 'lucide-react';
import type { AssetType } from '@twinops/shared';
import { useAuth } from '../../app/AuthContext.js';
import {
  LandingPreviewScene,
  type LandingSceneId,
  type Net01DemoPhase,
} from './LandingPreviewScene.js';

const CATEGORY_OPTIONS: Array<{ value: AssetType | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All systems' },
  { value: 'SERVER', label: 'Compute' },
  { value: 'COOLING', label: 'Cooling' },
  { value: 'UPS', label: 'Power' },
  { value: 'NETWORK', label: 'Network' },
];

const NET01_CAPTIONS: Record<Net01DemoPhase, string> = {
  healthy: '1. Normal: all 19 operational assets across Levels 01–03 breathe healthy green.',
  net01_critical: '2. NET-01 on Level 02 turns critical and glows bright red.',
  lower_and_net03_risk:
    '3. Direct dependents RACK-01..04 (Level 01) and NET-03 (Level 03) enter amber at-risk state.',
  upper_racks_risk:
    '4. Transitive risk propagates via NET-03 to RACK-09 and RACK-10 on Level 03.',
  recovered: '5. Conditions restored — cables and all 19 assets return to healthy green.',
};

class LandingCanvasBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode; fallback: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

export function LandingPage() {
  const { operator } = useAuth();
  const [sceneId, setSceneId] = useState<LandingSceneId>('hero');
  const [selectedCategory, setSelectedCategory] = useState<AssetType | 'ALL'>('ALL');
  const [explodedView, setExplodedView] = useState(true);
  const [net01Phase, setNet01Phase] = useState<Net01DemoPhase>('healthy');
  const [failurePaused, setFailurePaused] = useState(false);
  const [playbackRunId, setPlaybackRunId] = useState(0);

  const storyWrapperRef = useRef<HTMLDivElement | null>(null);
  const scrollProgressRef = useRef(0);

  const reducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    [],
  );

  const demoDestination = operator ? '/app/overview' : '/login';

  // Deterministic 11-second NET-01 illustrative sequence
  useEffect(() => {
    if (sceneId !== 'failure') return;
    if (reducedMotion) {
      setNet01Phase('upper_racks_risk');
      return;
    }
    if (failurePaused) return;

    setNet01Phase('healthy');
    const t1 = window.setTimeout(() => setNet01Phase('net01_critical'), 1400);
    const t2 = window.setTimeout(() => setNet01Phase('lower_and_net03_risk'), 3600);
    const t3 = window.setTimeout(() => setNet01Phase('upper_racks_risk'), 6200);
    const t4 = window.setTimeout(() => setNet01Phase('recovered'), 9800);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [sceneId, playbackRunId, failurePaused, reducedMotion]);

  useEffect(() => {
    const updateScroll = () => {
      const el = storyWrapperRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const totalScrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const raw = -rect.top / totalScrollable;
      scrollProgressRef.current = Math.max(0, Math.min(1, raw));
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
    };
  }, []);

  useEffect(() => {
    const sections = document.querySelectorAll<HTMLElement>('[data-story-scene]');
    if (sections.length === 0 || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const next = entry.target.getAttribute('data-story-scene') as LandingSceneId;
            if (next) setSceneId(next);
          }
        }
      },
      { threshold: 0.45 },
    );

    sections.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const isArchitecture =
    sceneId === 'trench' || sceneId === 'level1' || sceneId === 'level2' || sceneId === 'level3';

  const stageTheme = isArchitecture
    ? {
        bg: 'var(--color-olive)',
        fg: 'var(--color-canvas)',
        accentText: 'var(--color-sage)',
        headerBg: 'var(--color-olive)',
        border: 'rgba(245, 240, 230, 0.2)',
      }
    : sceneId === 'failure'
      ? {
          bg: 'var(--color-graphite)',
          fg: 'var(--color-canvas)',
          accentText: 'var(--color-accent-on-dark)',
          headerBg: 'var(--color-graphite)',
          border: 'rgba(245, 240, 230, 0.18)',
        }
      : {
          bg: 'var(--color-canvas)',
          fg: 'var(--color-text)',
          accentText: 'var(--color-accent-ink)',
          headerBg: 'var(--color-canvas)',
          border: 'var(--color-line)',
        };

  const staticFallback = (
    <div className="w-full h-full flex items-center justify-center p-8">
      <div className="text-center space-y-2 max-w-xs">
        <div className="font-mono-tabular text-[13px] opacity-75">
          19 assets · 3 operational levels · 37 dependency routes
        </div>
        <p className="text-[14px] opacity-80">
          Interactive 3D facility exhibition requires WebGL.
        </p>
      </div>
    </div>
  );

  return (
    /* NOTE: overflow-x-clip (NOT overflow-x-hidden) preserves native CSS position: sticky */
    <div
      className="min-h-screen overflow-x-clip transition-colors duration-500"
      style={{ backgroundColor: stageTheme.bg, color: stageTheme.fg }}
    >
      {/* Compact Public Header */}
      <header
        className="sticky top-0 z-30 h-16 border-b px-6 md:px-14 transition-colors duration-500"
        style={{ backgroundColor: stageTheme.headerBg, borderColor: stageTheme.border }}
      >
        <div className="max-w-[1600px] mx-auto h-full flex items-center justify-between">
          <a href="#top" className="text-[20px] font-semibold tracking-[-0.03em]">
            twinops<span className="text-[var(--color-accent)]">.</span>
          </a>
          <nav className="flex items-center gap-6 text-[14px] font-medium">
            <a href="#trench" className="opacity-80 hover:opacity-100">
              Architecture
            </a>
            <Link
              to={demoDestination}
              className="hover:underline"
              style={{
                color: sceneId === 'hero' ? 'var(--color-accent-ink)' : 'var(--color-canvas)',
              }}
            >
              {operator ? 'Open app' : 'Sign in'}
            </Link>
          </nav>
        </div>
      </header>

      <main id="top">
        {/* Dedicated Non-Overlapping Hero Copy & Controls Band */}
        <section className="max-w-[1600px] mx-auto px-6 md:px-14 pt-10 pb-4 text-center route-transition">
          <h1 className="text-[clamp(36px,9vw,84px)] font-semibold leading-[1.0] tracking-[-0.045em]">
            Infrastructure, <span className="text-[var(--color-accent)]">alive.</span>
          </h1>
          <p className="mt-3 text-[17px] opacity-80">A living view of your infrastructure.</p>
          <div className="mt-5">
            <Link
              to={demoDestination}
              className="inline-flex items-center gap-2.5 h-11 px-6 rounded-[4px] bg-[var(--color-accent-ink)] hover:bg-[var(--color-accent-hover)] text-[var(--color-canvas)] text-[14px] font-semibold transition-colors"
            >
              <span>Launch demo</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {CATEGORY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSelectedCategory(opt.value)}
                className={`px-3.5 py-1.5 rounded-[4px] text-[13px] font-medium border cursor-pointer transition-colors ${
                  selectedCategory === opt.value
                    ? 'bg-[var(--color-charcoal)] text-[var(--color-canvas)] border-[var(--color-charcoal)]'
                    : 'bg-[var(--color-paper)] text-[var(--color-text)] border-[var(--color-line-strong)] hover:bg-[var(--color-sage)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* ONE Shared Scroll-Narrative Parent Containing Persistent Sticky 3D Viewport */}
        <div ref={storyWrapperRef} className="relative max-w-[1600px] mx-auto px-6 md:px-14">
          {/* Persistent Sticky Canvas — Centered Below Navbar With Top/Bottom Padding */}
          <div className="sticky top-16 h-[52vh] lg:h-[calc(100vh-4rem)] py-4 lg:py-6 w-full z-0">
            <LandingCanvasBoundary fallback={staticFallback}>
              <LandingPreviewScene
                sceneId={sceneId}
                scrollProgressRef={scrollProgressRef}
                selectedCategory={selectedCategory}
                explodedView={explodedView}
                net01Phase={net01Phase}
                reducedMotion={reducedMotion}
              />
            </LandingCanvasBoundary>
          </div>

          {/* Foreground Narrative Track */}
          <div className="relative z-10 -mt-[52vh] lg:-mt-[calc(100vh-4rem)] pointer-events-none">
            {/* Stage 1 — Hero Model Anchor (Fades Out When Entering Architecture Section) */}
            <div
              data-story-scene="hero"
              className="h-[52vh] lg:h-[calc(100vh-4rem)] flex items-end justify-center pb-5"
            >
              <span
                className={`text-[12px] font-mono-tabular transition-opacity duration-300 ${
                  sceneId === 'hero' ? 'opacity-65' : 'opacity-0'
                }`}
              >
                Drag to rotate · Scroll to explore
              </span>
            </div>

            {/* Stage 2 — Level 00 Utility Trench (Left Column) */}
            <section
              id="trench"
              data-story-scene="trench"
              className="min-h-[82vh] flex items-center"
            >
              <div className="max-w-md space-y-4 pointer-events-auto">
                <div
                  className="text-[12px] font-mono-tabular uppercase tracking-wider"
                  style={{ color: stageTheme.accentText }}
                >
                  Level 00 · Passive utility trench
                </div>
                <h2 className="text-[32px] md:text-[42px] font-semibold tracking-[-0.03em]">
                  Utility infrastructure
                </h2>
                <p className="text-[15px] leading-relaxed opacity-90">
                  Exposed underground power, chilled-water, and fiber conduits connect every floor
                  into one traceable physical topology.
                </p>
              </div>
            </section>

            {/* Stage 3 — Level 01 Compute & Cooling */}
            <section data-story-scene="level1" className="min-h-[82vh] flex items-center">
              <div className="max-w-md space-y-4 pointer-events-auto">
                <div
                  className="text-[12px] font-mono-tabular uppercase tracking-wider"
                  style={{ color: stageTheme.accentText }}
                >
                  Level 01 · 8 racks · 2 cooling units
                </div>
                <h2 className="text-[32px] md:text-[42px] font-semibold tracking-[-0.03em]">
                  Compute and cooling
                </h2>
                <p className="text-[15px] leading-relaxed opacity-90">
                  Dual-aisle server racks paired with perimeter CRAC cooling units on the main
                  operational floor.
                </p>
                <button
                  type="button"
                  onClick={() => setExplodedView((v) => !v)}
                  aria-pressed={explodedView}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-[13px] font-medium border border-[var(--color-sage)]/60 text-[var(--color-canvas)] cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{explodedView ? 'Assembled view' : 'Explode floors'}</span>
                </button>
              </div>
            </section>

            {/* Stage 4 — Level 02 Networking & Power */}
            <section data-story-scene="level2" className="min-h-[82vh] flex items-center">
              <div className="max-w-md space-y-4 pointer-events-auto">
                <div
                  className="text-[12px] font-mono-tabular uppercase tracking-wider"
                  style={{ color: stageTheme.accentText }}
                >
                  Level 02 · 2 core switches · 2 UPS units
                </div>
                <h2 className="text-[32px] md:text-[42px] font-semibold tracking-[-0.03em]">
                  Networking and power
                </h2>
                <p className="text-[15px] leading-relaxed opacity-90">
                  Elevated distribution deck housing redundant uninterruptible power and core
                  aggregation switches.
                </p>
              </div>
            </section>

            {/* Stage 5 — Level 03 Resilience & Reserve */}
            <section data-story-scene="level3" className="min-h-[82vh] flex items-center">
              <div className="max-w-md space-y-4 pointer-events-auto">
                <div
                  className="text-[12px] font-mono-tabular uppercase tracking-wider"
                  style={{ color: stageTheme.accentText }}
                >
                  Level 03 · 5 reserve assets
                </div>
                <h2 className="text-[32px] md:text-[42px] font-semibold tracking-[-0.03em]">
                  Resilience and reserve
                </h2>
                <p className="text-[15px] leading-relaxed opacity-90">
                  Upper-level capacity (RACK-09, RACK-10, COOL-03, UPS-03, NET-03) cross-linked to
                  Level 02 core switching.
                </p>
              </div>
            </section>

            {/* Stage 6 — NET-01 Failure Demonstration (Graphite) */}
            <section data-story-scene="failure" className="min-h-[90vh] flex items-center">
              <div className="max-w-md space-y-5 pointer-events-auto">
                <div
                  className="text-[12px] font-mono-tabular uppercase tracking-wider"
                  style={{ color: stageTheme.accentText }}
                >
                  Illustrative simulation · Non-persisted
                </div>
                <h2 className="text-[32px] md:text-[42px] font-semibold tracking-[-0.03em]">
                  When infrastructure fails
                </h2>
                <p className="text-[15px] leading-relaxed opacity-90 min-h-[3.5rem]">
                  {NET01_CAPTIONS[net01Phase]}
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSceneId('failure');
                      setFailurePaused(false);
                      setPlaybackRunId((n) => n + 1);
                    }}
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-[4px] border border-[var(--color-canvas)]/50 bg-[var(--color-charcoal)] text-[var(--color-canvas)] text-[13px] font-medium cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Replay sequence</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFailurePaused((p) => !p)}
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-[4px] border border-[var(--color-canvas)]/35 text-[var(--color-canvas)] text-[13px] font-medium cursor-pointer"
                  >
                    {failurePaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    <span>{failurePaused ? 'Resume' : 'Pause'}</span>
                  </button>
                </div>
              </div>
            </section>
          </div>
        </div>

        {/* Stage 7 — Final CTA (Sticky Model Releases Naturally Above This Section) */}
        <section className="bg-[var(--color-canvas)] text-[var(--color-text)] border-t border-[var(--color-line)] px-6 md:px-14 py-24 md:py-32 text-center space-y-6">
          <h2 className="text-[38px] md:text-[52px] font-semibold tracking-[-0.03em]">
            Take control.
          </h2>
          <p className="text-[15px] text-[var(--color-text-secondary)] max-w-lg mx-auto">
            Launch the operational workspace to run live telemetry, inject faults, and manage
            incidents across all three levels.
          </p>
          <div>
            <Link
              to={demoDestination}
              className="inline-flex items-center gap-2.5 h-11 px-6 rounded-[4px] bg-[var(--color-accent-ink)] hover:bg-[var(--color-accent-hover)] text-[var(--color-canvas)] text-[14px] font-semibold transition-colors"
            >
              <span>Launch demo</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="bg-[var(--color-canvas)] text-[var(--color-text-secondary)] border-t border-[var(--color-line)] py-6 px-6 md:px-14">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-4 text-[13px]">
          <span>twinops. — Data Centre Digital Twin</span>
          <span>All telemetry and fault scenarios are simulated.</span>
        </div>
      </footer>
    </div>
  );
}
