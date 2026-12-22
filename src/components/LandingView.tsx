import { Route, ShieldCheck, FileScan, ArrowRight } from 'lucide-react';
import { HERO_IMAGE, ROUTE_TEMPLATES } from '../lib/templates';
import { SafeImage } from './SafeImage';

interface LandingViewProps {
  onSignIn: () => void;
  signingIn: boolean;
  error: string | null;
}

export function LandingView({ onSignIn, signingIn, error }: LandingViewProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="w-full max-w-[1200px] mx-auto px-6 lg:px-8 h-16 flex items-center justify-between gap-8 border-b border-slate-200/80">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          AutoCompanion
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <a href="#features" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Features
          </a>
          <a href="#routes" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Sample Routes
          </a>
          <a href="#documents" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Document Vault
          </a>
        </nav>
        <button
          type="button"
          onClick={onSignIn}
          disabled={signingIn}
          className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          {signingIn ? 'Signing in...' : 'Sign In'}
        </button>
      </header>

      <main className="flex-1 w-full max-w-[1200px] mx-auto px-6 lg:px-8 py-12 lg:py-16 space-y-16">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center space-y-6">
            <h1 className="font-display text-4xl lg:text-5xl font-semibold tracking-tight text-slate-900 leading-[1.1] [text-wrap:balance]">
              Every route planned, every document ready.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-[52ch]">
              AutoCompanion pairs AI-generated day-by-day road trip itineraries with a private vehicle and travel document vault that extracts dates and flags upcoming expiries.
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onSignIn}
                disabled={signingIn}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <span>{signingIn ? 'Connecting account...' : 'Continue with Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            {error && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                {error}
              </p>
            )}
          </div>

          <div className="lg:col-span-7 relative rounded-xl overflow-hidden border border-slate-200 min-h-[280px] lg:min-h-[380px]">
            <SafeImage
              src={HERO_IMAGE}
              alt="Modern electric SUV driving along a scenic mountain highway at golden hour"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/15 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 text-white">
              <p className="text-xs font-medium text-slate-200 tracking-wide">
                EV, Hybrid & Multi-Day Road Trips
              </p>
              <p className="font-display text-lg font-medium mt-0.5">
                Built around charging legs, budget tracking, and compliance checklists
              </p>
            </div>
          </div>
        </section>

        <section
          id="features"
          className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-slate-200 pt-10"
        >
          <div className="space-y-2">
            <Route className="w-5 h-5 text-blue-700" strokeWidth={1.75} />
            <h2 className="text-base font-semibold text-slate-900">AI Itinerary Generator</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Generate day-by-day driving legs, EV charging or fuel stops, realistic budget splits, and tailored packing checklists in seconds.
            </p>
          </div>
          <div id="documents" className="space-y-2">
            <FileScan className="w-5 h-5 text-blue-700" strokeWidth={1.75} />
            <h2 className="text-base font-semibold text-slate-900">Smart Document Scanning</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Upload photos or PDFs of registrations, licenses, insurance policies, or bookings to extract key fields and expiry dates automatically.
            </p>
          </div>
          <div className="space-y-2">
            <ShieldCheck className="w-5 h-5 text-blue-700" strokeWidth={1.75} />
            <h2 className="text-base font-semibold text-slate-900">Private Cloud Vault</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Sign in securely with Google to save your itineraries and document metadata privately across desktop, tablet, and mobile devices.
            </p>
          </div>
        </section>

        <section id="routes" className="space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-slate-900">
                Sample routes to launch from
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Sign in to customize any template with your own vehicle mode, dates, and budget.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {ROUTE_TEMPLATES.map((tpl) => (
              <div
                key={tpl.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <SafeImage
                    src={tpl.image}
                    alt={tpl.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{tpl.title}</h3>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">{tpl.subtitle}</p>
                  </div>
                  <div className="text-xs text-slate-500 font-mono tabular-nums flex items-center gap-2">
                    <span>{tpl.distance}</span>
                    <span aria-hidden="true">·</span>
                    <span>{tpl.daysLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-sans">{tpl.draft.vehicleMode}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="w-full max-w-[1200px] mx-auto px-6 lg:px-8 py-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
        <span>AutoCompanion</span>
        <span>Private trip planner & document manager</span>
      </footer>
    </div>
  );
}
