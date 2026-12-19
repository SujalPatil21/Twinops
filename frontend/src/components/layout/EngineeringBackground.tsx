import { useEffect, useState, type CSSProperties } from 'react';

type BackgroundVariant =
  | 'overview'
  | 'twin'
  | 'assets'
  | 'incidents'
  | 'analytics'
  | 'simulation';

function resolveVariant(pathname: string): BackgroundVariant {
  if (pathname.startsWith('/app/twin')) return 'twin';
  if (pathname.startsWith('/app/assets')) return 'assets';
  if (pathname.startsWith('/app/incidents')) return 'incidents';
  if (pathname.startsWith('/app/analytics')) return 'analytics';
  if (pathname.startsWith('/app/simulation')) return 'simulation';
  return 'overview';
}

interface PathSpec {
  d: string;
  tone: 'olive' | 'grey';
  width?: number;
}

interface SignalSpec {
  d: string;
  duration: string;
  delay: string;
}

interface NodeSpec {
  cx: number;
  cy: number;
  r: number;
  breath: string;
  delay: string;
  accent?: boolean;
  static?: boolean;
}

const VARIANT_SPECS: Record<
  Exclude<BackgroundVariant, 'twin'>,
  {
    paths: PathSpec[];
    signals: SignalSpec[];
    nodes: NodeSpec[];
  }
> = {
  overview: {
    paths: [
      { d: 'M 24 64 L 24 220 L 84 280 L 84 520 L 36 568 L 36 840', tone: 'olive', width: 1.4 },
      { d: 'M 84 280 L 240 280 L 296 224 L 460 224', tone: 'grey', width: 1.15 },
      { d: 'M 36 568 L 190 568 L 248 626 L 420 626', tone: 'olive', width: 1.2 },
      { d: 'M 1416 72 L 1416 260 L 1348 328 L 1348 610 L 1404 666 L 1404 844', tone: 'olive', width: 1.4 },
      { d: 'M 1348 328 L 1180 328 L 1120 268 L 960 268', tone: 'grey', width: 1.15 },
      { d: 'M 1348 610 L 1200 610 L 1142 668 L 940 668', tone: 'olive', width: 1.2 },
      { d: 'M 180 44 L 480 44 L 524 88 L 920 88 L 964 44 L 1260 44', tone: 'grey', width: 1.1 },
    ],
    signals: [
      { d: 'M 24 64 L 24 220 L 84 280 L 84 520 L 36 568 L 36 840', duration: '8.5s', delay: '0s' },
      { d: 'M 84 280 L 240 280 L 296 224 L 460 224', duration: '7.2s', delay: '1.8s' },
      { d: 'M 1416 72 L 1416 260 L 1348 328 L 1348 610 L 1404 666 L 1404 844', duration: '10.4s', delay: '0.9s' },
      { d: 'M 1348 610 L 1200 610 L 1142 668 L 940 668', duration: '9.1s', delay: '3.4s' },
    ],
    nodes: [
      { cx: 84, cy: 280, r: 3.2, breath: '4.6s', delay: '0s', accent: true },
      { cx: 296, cy: 224, r: 2.5, breath: '5.5s', delay: '1.1s' },
      { cx: 84, cy: 520, r: 2.5, breath: '5.0s', delay: '0.6s', static: true },
      { cx: 248, cy: 626, r: 2.8, breath: '5.8s', delay: '2.0s' },
      { cx: 1348, cy: 328, r: 3.2, breath: '4.8s', delay: '0.4s', accent: true },
      { cx: 1120, cy: 268, r: 2.5, breath: '5.2s', delay: '1.5s', static: true },
      { cx: 1348, cy: 610, r: 3.0, breath: '4.4s', delay: '2.3s' },
      { cx: 524, cy: 88, r: 2.4, breath: '6.0s', delay: '1.0s', static: true },
    ],
  },
  assets: {
    paths: [
      { d: 'M 28 60 L 28 840', tone: 'grey', width: 1.25 },
      { d: 'M 28 160 L 92 160 L 140 208 L 140 440 L 92 488 L 28 488', tone: 'olive', width: 1.35 },
      { d: 'M 140 208 L 320 208', tone: 'grey', width: 1.1 },
      { d: 'M 1412 60 L 1412 840', tone: 'grey', width: 1.25 },
      { d: 'M 1412 220 L 1340 220 L 1292 268 L 1292 580 L 1340 628 L 1412 628', tone: 'olive', width: 1.35 },
      { d: 'M 1292 580 L 1120 580', tone: 'grey', width: 1.1 },
    ],
    signals: [
      { d: 'M 28 160 L 92 160 L 140 208 L 140 440 L 92 488 L 28 488', duration: '9.4s', delay: '0.5s' },
      { d: 'M 1412 220 L 1340 220 L 1292 268 L 1292 580 L 1340 628 L 1412 628', duration: '11.2s', delay: '2.6s' },
    ],
    nodes: [
      { cx: 140, cy: 208, r: 3, breath: '5.0s', delay: '0s', accent: true },
      { cx: 140, cy: 440, r: 2.5, breath: '5.6s', delay: '1.2s', static: true },
      { cx: 1292, cy: 268, r: 2.8, breath: '5.4s', delay: '0.8s' },
      { cx: 1292, cy: 580, r: 3, breath: '4.6s', delay: '1.9s', accent: true },
    ],
  },
  incidents: {
    paths: [
      { d: 'M 32 76 L 32 300 L 96 364 L 96 630 L 32 694 L 32 840', tone: 'olive', width: 1.4 },
      { d: 'M 96 364 L 280 364 L 330 314', tone: 'grey', width: 1.15 },
      { d: 'M 1408 88 L 1408 330 L 1340 398 L 1340 680 L 1408 748', tone: 'olive', width: 1.4 },
      { d: 'M 1340 398 L 1160 398 L 1104 454', tone: 'grey', width: 1.15 },
      { d: 'M 260 808 L 540 808 L 590 758 L 860 758 L 910 808 L 1190 808', tone: 'olive', width: 1.2 },
    ],
    signals: [
      { d: 'M 32 76 L 32 300 L 96 364 L 96 630 L 32 694 L 32 840', duration: '7.6s', delay: '0s' },
      { d: 'M 1408 88 L 1408 330 L 1340 398 L 1340 680 L 1408 748', duration: '10.2s', delay: '1.4s' },
      { d: 'M 260 808 L 540 808 L 590 758 L 860 758 L 910 808 L 1190 808', duration: '11.6s', delay: '3.0s' },
    ],
    nodes: [
      { cx: 96, cy: 364, r: 3.2, breath: '4.4s', delay: '0s', accent: true },
      { cx: 1340, cy: 398, r: 3.2, breath: '5.0s', delay: '1.5s', accent: true },
      { cx: 590, cy: 758, r: 2.5, breath: '5.8s', delay: '0.7s' },
      { cx: 860, cy: 758, r: 2.5, breath: '5.8s', delay: '2.2s', static: true },
    ],
  },
  analytics: {
    paths: [
      { d: 'M 24 88 L 88 88 L 128 128 L 128 760 L 88 800 L 24 800', tone: 'olive', width: 1.3 },
      { d: 'M 24 440 L 128 440', tone: 'grey', width: 1.1 },
      { d: 'M 1416 88 L 1352 88 L 1312 128 L 1312 760 L 1352 800 L 1416 800', tone: 'olive', width: 1.3 },
      { d: 'M 1416 440 L 1312 440', tone: 'grey', width: 1.1 },
    ],
    signals: [
      { d: 'M 24 88 L 88 88 L 128 128 L 128 760 L 88 800 L 24 800', duration: '10.8s', delay: '0.6s' },
      { d: 'M 1416 88 L 1352 88 L 1312 128 L 1312 760 L 1352 800 L 1416 800', duration: '11.8s', delay: '3.2s' },
    ],
    nodes: [
      { cx: 128, cy: 128, r: 2.6, breath: '5.4s', delay: '0s' },
      { cx: 128, cy: 440, r: 2.4, breath: '6.0s', delay: '1.2s', static: true },
      { cx: 1312, cy: 128, r: 2.6, breath: '5.4s', delay: '2.0s', accent: true },
      { cx: 1312, cy: 760, r: 2.6, breath: '5.8s', delay: '0.9s' },
    ],
  },
  simulation: {
    paths: [
      { d: 'M 20 100 L 76 100 L 124 148 L 124 340 L 54 410 L 54 660 L 106 712 L 106 832', tone: 'olive', width: 1.4 },
      { d: 'M 124 340 L 280 340 L 336 284', tone: 'grey', width: 1.15 },
      { d: 'M 1420 112 L 1356 112 L 1308 160 L 1308 390 L 1372 454 L 1372 700 L 1316 756', tone: 'olive', width: 1.4 },
      { d: 'M 1308 390 L 1140 390 L 1084 446', tone: 'grey', width: 1.15 },
    ],
    signals: [
      { d: 'M 20 100 L 76 100 L 124 148 L 124 340 L 54 410 L 54 660 L 106 712 L 106 832', duration: '6.8s', delay: '0s' },
      { d: 'M 124 340 L 280 340 L 336 284', duration: '6.4s', delay: '1.9s' },
      { d: 'M 1420 112 L 1356 112 L 1308 160 L 1308 390 L 1372 454 L 1372 700 L 1316 756', duration: '8.9s', delay: '0.8s' },
    ],
    nodes: [
      { cx: 124, cy: 340, r: 3.2, breath: '4.2s', delay: '0s', accent: true },
      { cx: 54, cy: 660, r: 2.8, breath: '5.0s', delay: '1.1s' },
      { cx: 1308, cy: 390, r: 3.2, breath: '4.5s', delay: '0.5s', accent: true },
      { cx: 1372, cy: 700, r: 2.8, breath: '5.2s', delay: '1.7s', static: true },
    ],
  },
};

export function EngineeringBackground({ pathname }: { pathname: string }) {
  const [isHidden, setIsHidden] = useState(
    () => typeof document !== 'undefined' && document.visibilityState === 'hidden',
  );

  useEffect(() => {
    const handleVisibility = () => {
      setIsHidden(document.visibilityState === 'hidden');
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const variant = resolveVariant(pathname);
  if (variant === 'twin') {
    return null;
  }

  const spec = VARIANT_SPECS[variant];

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-x-0 top-[76px] bottom-0 z-0 overflow-hidden select-none transition-opacity duration-300 ${
        isHidden ? 'eng-paused' : ''
      }`}
    >
      {/* Full-workspace muted olive dot matrix (24px spacing, ~20% opacity) */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: 'radial-gradient(circle, rgba(104, 115, 91, 0.21) 1.25px, transparent 1.25px)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* Visibly animated orthogonal & diagonal engineering mesh */}
      <svg
        key={variant}
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="w-full h-full"
      >
        {/* Corner registration ticks */}
        <g stroke="#68735B" strokeWidth="1" opacity="0.4">
          <line x1="16" y1="32" x2="36" y2="32" />
          <line x1="26" y1="22" x2="26" y2="42" />
          <line x1="1404" y1="32" x2="1424" y2="32" />
          <line x1="1414" y1="22" x2="1414" y2="42" />
        </g>

        {/* Base structural circuit paths (35-55% opacity) */}
        {spec.paths.map((p, idx) => (
          <path
            key={`${variant}-path-${idx}`}
            d={p.d}
            fill="none"
            stroke={p.tone === 'olive' ? '#68735B' : '#8A8881'}
            strokeWidth={p.width ?? 1.25}
            opacity={p.tone === 'olive' ? 0.45 : 0.38}
          />
        ))}

        {/* Staggered vermilion travelling signal points (3.5px) */}
        {spec.signals.map((sig, idx) => (
          <path
            key={`${variant}-sig-${idx}`}
            d={sig.d}
            fill="none"
            stroke="#E54830"
            strokeWidth="3.5"
            strokeLinecap="round"
            className="eng-signal"
            style={
              {
                '--eng-duration': sig.duration,
                '--eng-delay': sig.delay,
              } as CSSProperties
            }
          />
        ))}

        {/* Intersection nodes */}
        {spec.nodes.map((node, idx) => (
          <circle
            key={`${variant}-node-${idx}`}
            cx={node.cx}
            cy={node.cy}
            r={node.r}
            fill={node.accent ? '#E54830' : '#68735B'}
            opacity={node.static ? 0.5 : undefined}
            className={node.static ? undefined : 'eng-node'}
            style={
              node.static
                ? undefined
                : ({
                    '--eng-breath': node.breath,
                    '--eng-delay': node.delay,
                  } as CSSProperties)
            }
          />
        ))}
      </svg>
    </div>
  );
}
