import { useState, type CSSProperties, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../app/AuthContext.js';
import { ApiClientError } from '../../services/api.js';

export function LoginPage() {
  const { operator, loading, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && operator) {
    return <Navigate to="/app/overview" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/app/overview', { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Unable to sign in. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = () => {
    setEmail('operator@twinops.local');
    setPassword('ChangeMeLocalDemo!2026');
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-text)] flex flex-col">
      <header className="h-16 px-6 md:px-12 border-b border-[var(--color-line)] flex items-center justify-between bg-[var(--color-canvas)]">
        <Link to="/" className="text-[20px] font-semibold tracking-[-0.03em]">
          twinops<span className="text-[var(--color-accent)]">.</span>
        </Link>
        <Link
          to="/"
          className="text-[14px] font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
        >
          Back to overview
        </Link>
      </header>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        {/* Left Section: Warm Ivory Form */}
        <section className="lg:col-span-5 flex items-center justify-center px-6 py-12 md:px-14 bg-[var(--color-canvas)]">
          <div className="w-full max-w-sm route-transition">
            <h1 className="text-[34px] font-semibold tracking-[-0.03em]">Welcome back.</h1>
            <p className="mt-2 text-[14px] text-[var(--color-text-secondary)]">
              Sign in to access the TwinOps facility workspace and live telemetry controls.
            </p>

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-8 space-y-5">
              <div>
                <label htmlFor="login-email" className="block text-[14px] font-medium mb-1.5">
                  Operator email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@twinops.local"
                  className="w-full h-11 px-3.5 rounded-[4px] bg-[var(--color-paper)] border border-[var(--color-line-strong)] text-[15px] transition-colors focus:border-[var(--color-accent-ink)]"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-[14px] font-medium mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter operator password"
                    className="w-full h-11 pl-3.5 pr-11 rounded-[4px] bg-[var(--color-paper)] border border-[var(--color-line-strong)] text-[15px] transition-colors focus:border-[var(--color-accent-ink)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center rounded-[4px] text-[var(--color-text-secondary)] hover:text-[var(--color-text)] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="text-[13px] px-3 py-2 rounded-[4px] bg-[var(--color-critical-tint)] text-[var(--color-critical-ink)]"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-[4px] bg-[var(--color-accent-ink)] hover:bg-[var(--color-accent-hover)] text-[var(--color-canvas)] text-[14px] font-semibold transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Signing in...' : 'Sign in'}
              </button>
            </form>

            <div className="mt-8 pt-6 border-t border-[var(--color-line)]">
              <p className="text-[13px] text-[var(--color-text-secondary)]">
                Local assessment demo operator:
              </p>
              <button
                type="button"
                onClick={fillDemo}
                className="mt-2 text-[13px] font-medium text-[var(--color-accent-ink)] hover:underline cursor-pointer"
              >
                Fill seeded demo credentials
              </button>
            </div>
          </div>
        </section>

        {/* Right Section: Animated Engineering Blueprint (Dark Graphite + Subtle Olive Undertone) */}
        <aside
          aria-label="TwinOps architectural blueprint concept"
          className="lg:col-span-7 relative overflow-hidden border-t lg:border-t-0 lg:border-l border-[var(--color-line)] px-8 py-14 md:px-16 flex flex-col items-center justify-center"
          style={{ backgroundColor: '#2d332f', color: 'var(--color-canvas)' }}
        >
          {/* Fine Engineering Grid */}
          <div
            aria-hidden="true"
            className="bp-grid-enter absolute inset-0 pointer-events-none opacity-20"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(220,225,211,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(220,225,211,0.18) 1px, transparent 1px)',
              backgroundSize: '32px 32px',
            }}
          />

          <div className="relative z-10 w-full max-w-xl flex items-center justify-center">
            <svg
              viewBox="0 0 560 400"
              role="img"
              aria-label="Isometric engineering blueprint showing interconnected infrastructure layers"
              className="w-full h-auto"
            >
              {/* Restrained Architectural Dimension Lines */}
              <g stroke="#DCE1D3" strokeOpacity="0.4" strokeWidth="0.9" fill="none">
                <line x1="72" y1="88" x2="72" y2="314" strokeDasharray="3 3" />
                <line x1="66" y1="88" x2="78" y2="88" />
                <line x1="66" y1="200" x2="78" y2="200" />
                <line x1="66" y1="314" x2="78" y2="314" />
                <text x="34" y="92" fill="#DCE1D3" fontSize="10" fontFamily="monospace">
                  L03
                </text>
                <text x="34" y="204" fill="#DCE1D3" fontSize="10" fontFamily="monospace">
                  L02
                </text>
                <text x="34" y="318" fill="#DCE1D3" fontSize="10" fontFamily="monospace">
                  L01
                </text>
              </g>

              {/* Level 01 Isometric Floor Plate */}
              <polygon
                points="280,248 456,314 280,378 104,314"
                fill="#262626"
                fillOpacity="0.35"
                stroke="#F5F0E6"
                strokeWidth="1.2"
                className="bp-draw"
                style={{ '--bp-len': 760, '--bp-delay': '80ms' } as CSSProperties}
              />

              {/* Level 02 Isometric Floor Plate */}
              <polygon
                points="280,146 436,204 280,262 124,204"
                fill="#68735B"
                fillOpacity="0.14"
                stroke="#F5F0E6"
                strokeWidth="1.15"
                className="bp-draw"
                style={{ '--bp-len': 680, '--bp-delay': '240ms' } as CSSProperties}
              />

              {/* Level 03 Isometric Floor Plate */}
              <polygon
                points="280,48 408,96 280,144 152,96"
                fill="#68735B"
                fillOpacity="0.18"
                stroke="#F5F0E6"
                strokeWidth="1.15"
                className="bp-draw"
                style={{ '--bp-len': 560, '--bp-delay': '400ms' } as CSSProperties}
              />

              {/* Structural Corner Columns */}
              <g
                stroke="#DCE1D3"
                strokeOpacity="0.5"
                strokeWidth="1"
                strokeDasharray="4 3"
                className="bp-draw"
                style={{ '--bp-len': 260, '--bp-delay': '500ms' } as CSSProperties}
              >
                <line x1="152" y1="96" x2="104" y2="314" />
                <line x1="408" y1="96" x2="456" y2="314" />
                <line x1="280" y1="144" x2="280" y2="378" />
              </g>

              {/* Simplified Equipment Outlines (L01 Racks, L02 Core, L03 Reserve) */}
              <g
                fill="none"
                stroke="#F5F0E6"
                strokeWidth="1.1"
                className="bp-draw"
                style={{ '--bp-len': 320, '--bp-delay': '620ms' } as CSSProperties}
              >
                {/* Level 01 Racks */}
                <polygon points="210,295 232,303 210,312 188,303" />
                <polygon points="256,312 278,320 256,329 234,320" />
                <polygon points="304,312 326,320 304,329 282,320" />
                <polygon points="350,295 372,303 350,312 328,303" />
                {/* Level 02 Network & Power */}
                <polygon points="236,192 260,201 236,210 212,201" />
                <polygon points="324,192 348,201 324,210 300,201" />
                {/* Level 03 Resilience */}
                <polygon points="280,82 304,91 280,100 256,91" />
                <polygon points="238,98 258,106 238,114 218,106" />
              </g>

              {/* Static Base Connection Routes */}
              <g stroke="#DCE1D3" strokeOpacity="0.45" strokeWidth="1.1" fill="none">
                <path d="M 280 91 L 236 201 L 210 303" />
                <path d="M 236 201 L 256 320" />
                <path d="M 236 201 L 304 320" />
                <path d="M 324 201 L 350 303" />
              </g>

              {/* Animated Vermilion Signal Pulses Along Selected Paths */}
              <g stroke="#E54830" strokeWidth="2" strokeLinecap="round" fill="none">
                <path d="M 236 201 L 280 91 L 238 106" className="bp-signal" />
                <path
                  d="M 236 201 L 210 303"
                  className="bp-signal"
                  style={{ animationDelay: '1.6s' }}
                />
                <path
                  d="M 236 201 L 304 320"
                  className="bp-signal"
                  style={{ animationDelay: '3.0s' }}
                />
              </g>

              {/* Breathing Vermilion Connection Points */}
              <g fill="#E54830">
                <circle cx="280" cy="91" r="4" className="bp-node" />
                <circle
                  cx="236"
                  cy="201"
                  r="4.5"
                  className="bp-node"
                  style={{ animationDelay: '0.8s' }}
                />
                <circle
                  cx="324"
                  cy="201"
                  r="3.5"
                  className="bp-node"
                  style={{ animationDelay: '1.4s' }}
                />
                <circle
                  cx="210"
                  cy="303"
                  r="3.5"
                  className="bp-node"
                  style={{ animationDelay: '2.0s' }}
                />
                <circle
                  cx="304"
                  cy="320"
                  r="3.5"
                  className="bp-node"
                  style={{ animationDelay: '2.6s' }}
                />
              </g>
            </svg>
          </div>
        </aside>
      </main>
    </div>
  );
}
