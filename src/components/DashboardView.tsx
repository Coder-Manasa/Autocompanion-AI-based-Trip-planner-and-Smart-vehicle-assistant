import { ArrowRight, AlertTriangle, Calendar, FileCheck2 } from 'lucide-react';
import { HERO_IMAGE, ROUTE_TEMPLATES } from '../lib/templates';
import { formatCurrency, formatShortDate, getExpiryStatus } from '../lib/dateUtils';
import type { TravelDocument, Trip, TripPlannerDraft } from '../types';
import { SafeImage } from './SafeImage';

interface DashboardViewProps {
  trips: Trip[];
  documents: TravelDocument[];
  onStartPlanning: (template?: Partial<TripPlannerDraft>) => void;
  onOpenTrip: (trip: Trip) => void;
  onOpenDocuments: () => void;
  onOpenTrips: () => void;
}

export function DashboardView({
  trips,
  documents,
  onStartPlanning,
  onOpenTrip,
  onOpenDocuments,
  onOpenTrips,
}: DashboardViewProps) {
  const upcomingTrips = trips.filter((t) => t.status === 'upcoming');
  const attentionDocs = documents
    .map((d) => ({ doc: d, expiry: getExpiryStatus(d.expiryDate) }))
    .filter((x) => x.expiry.status === 'expired' || x.expiry.status === 'expiring');

  const totalBudget = upcomingTrips.reduce((sum, t) => sum + (Number(t.estimatedBudget) || 0), 0);
  const primaryCurrency = upcomingTrips[0]?.currency || 'USD';

  return (
    <div className="space-y-8">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 lg:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <h2 className="font-display text-2xl lg:text-3xl font-semibold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
              Ready for your next drive?
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Generate tailored multi-day road trip itineraries synced with your saved vehicle and travel document expiry dates.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onStartPlanning()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Plan New Trip</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenDocuments}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Scan Document
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 relative rounded-xl overflow-hidden border border-slate-200 min-h-[220px]">
          <SafeImage
            src={HERO_IMAGE}
            alt="Electric SUV cruising on a scenic alpine highway at sunset"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
          <div className="absolute bottom-4 left-5 right-5 text-white flex items-end justify-between gap-4">
            <div>
              <p className="text-xs text-slate-200">Next journey</p>
              <p className="font-display text-lg font-medium">
                {upcomingTrips[0] ? upcomingTrips[0].title : 'No upcoming trip saved yet'}
              </p>
            </div>
            {upcomingTrips[0] && (
              <button
                type="button"
                onClick={() => onOpenTrip(upcomingTrips[0])}
                className="px-3.5 py-1.5 text-xs font-medium bg-white/95 text-slate-900 rounded-lg hover:bg-white transition-colors whitespace-nowrap shrink-0"
              >
                Open Trip
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 4-Column Metric Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Upcoming trips</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {upcomingTrips.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Documents tracked</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {documents.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Expiring within 30d</p>
          <p
            className={`font-mono tabular-nums text-2xl font-semibold mt-1 ${
              attentionDocs.length > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {attentionDocs.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Planned budget</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {formatCurrency(totalBudget, primaryCurrency)}
          </p>
        </div>
      </section>

      {/* Trips & Expiry Alerts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <h3 className="font-display text-lg font-semibold text-slate-900">Upcoming itineraries</h3>
            <button
              type="button"
              onClick={onOpenTrips}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              View all
            </button>
          </div>
          {upcomingTrips.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 space-y-3">
              <Calendar className="w-6 h-6 mx-auto text-slate-400" strokeWidth={1.5} />
              <p>No upcoming trips planned yet.</p>
              <button
                type="button"
                onClick={() => onStartPlanning()}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                Create your first itinerary
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {upcomingTrips.slice(0, 4).map((trip) => (
                <button
                  key={trip.id}
                  type="button"
                  onClick={() => onOpenTrip(trip)}
                  className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{trip.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span>{trip.origin} to {trip.destination}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{trip.days}d</span>
                      <span aria-hidden="true">·</span>
                      <span>{trip.vehicleMode}</span>
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-700 shrink-0">
                    {formatCurrency(trip.estimatedBudget, trip.currency)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <h3 className="font-display text-lg font-semibold text-slate-900">Document compliance</h3>
            <button
              type="button"
              onClick={onOpenDocuments}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              Manage vault
            </button>
          </div>
          {documents.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 space-y-3">
              <FileCheck2 className="w-6 h-6 mx-auto text-slate-400" strokeWidth={1.5} />
              <p>Add your registration, license, or insurance to track renewals.</p>
              <button
                type="button"
                onClick={onOpenDocuments}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                Add first document
              </button>
            </div>
          ) : attentionDocs.length === 0 ? (
            <div className="py-6 space-y-2 text-sm text-emerald-700 flex items-center gap-2.5">
              <FileCheck2 className="w-5 h-5 shrink-0" />
              <span>All {documents.length} tracked documents are valid beyond 30 days.</span>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {attentionDocs.slice(0, 5).map(({ doc, expiry }) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={onOpenDocuments}
                  className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0 flex items-start gap-2.5">
                    <AlertTriangle
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        expiry.status === 'expired' ? 'text-red-700' : 'text-amber-700'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{doc.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {doc.category} · Expires {formatShortDate(doc.expiryDate)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                      expiry.status === 'expired' ? 'text-red-700' : 'text-amber-700'
                    }`}
                  >
                    {expiry.label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Featured Templates */}
      <section className="space-y-4">
        <div>
          <h3 className="font-display text-lg font-semibold text-slate-900">Quick-start routes</h3>
          <p className="text-sm text-slate-500">Pick a route to pre-fill the AI Trip Planner.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {ROUTE_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onStartPlanning(tpl.draft)}
              className="group bg-white border border-slate-200 hover:border-blue-300 rounded-xl overflow-hidden text-left flex flex-col transition-colors"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                <SafeImage
                  src={tpl.image}
                  alt={tpl.title}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                    {tpl.title}
                  </h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{tpl.subtitle}</p>
                </div>
                <div className="text-xs text-slate-500 font-mono tabular-nums flex items-center gap-2">
                  <span>{tpl.distance}</span>
                  <span aria-hidden="true">·</span>
                  <span>{tpl.daysLabel}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
