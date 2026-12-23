import {
  ArrowRight,
  AlertTriangle,
  Calendar,
  FileCheck2,
  Compass,
  Route,
  FolderArchive,
  Wrench,
  Map as MapIcon,
  Bell,
  MessageSquare,
} from 'lucide-react';
import { HERO_IMAGE, ROUTE_TEMPLATES } from '../lib/templates';
import { formatCurrency } from '../lib/dateUtils';
import type {
  ActiveView,
  AppNotification,
  SavedMap,
  TravelDocument,
  Trip,
  TripPlannerDraft,
  VehicleService,
} from '../types';
import { SafeImage } from './SafeImage';

interface DashboardViewProps {
  trips: Trip[];
  documents: TravelDocument[];
  services: VehicleService[];
  savedMaps: SavedMap[];
  notifications: AppNotification[];
  unreadAlerts: number;
  onNavigate: (view: ActiveView) => void;
  onStartPlanning: (template?: Partial<TripPlannerDraft>) => void;
  onOpenTrip: (trip: Trip) => void;
}

export function DashboardView({
  trips,
  documents,
  services,
  savedMaps,
  notifications,
  unreadAlerts,
  onNavigate,
  onStartPlanning,
  onOpenTrip,
}: DashboardViewProps) {
  const upcomingTrips = trips.filter((t) => t.status === 'upcoming');
  const totalBudget = upcomingTrips.reduce((sum, t) => sum + (Number(t.estimatedBudget) || 0), 0);
  const primaryCurrency = upcomingTrips[0]?.currency || 'USD';

  const moduleShortcuts: Array<{
    view: ActiveView;
    label: string;
    detail: string;
    icon: typeof Compass;
    count: number;
  }> = [
    {
      view: 'planner',
      label: 'AI Trip Planner',
      detail: 'Day-by-day plans',
      icon: Compass,
      count: upcomingTrips.length,
    },
    {
      view: 'trips',
      label: 'Saved Trips',
      detail: 'Past & upcoming',
      icon: Route,
      count: trips.length,
    },
    {
      view: 'documents',
      label: 'Document Vault',
      detail: 'Scan RC, Insurance, PUC, DL',
      icon: FolderArchive,
      count: documents.length,
    },
    {
      view: 'services',
      label: 'Service & Maintenance',
      detail: 'Due dates & logs',
      icon: Wrench,
      count: services.length,
    },
    {
      view: 'maps',
      label: 'Downloaded Maps',
      detail: 'Dijkstra & offline packs',
      icon: MapIcon,
      count: savedMaps.length,
    },
    {
      view: 'notifications',
      label: 'Notifications',
      detail: 'Expiry & trip alerts',
      icon: Bell,
      count: unreadAlerts,
    },
    {
      view: 'assistant',
      label: 'AI Assistant',
      detail: 'Ask about trips & docs',
      icon: MessageSquare,
      count: 0,
    },
  ];

  const maxActivity = Math.max(trips.length, documents.length, services.length, savedMaps.length, 1);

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
              Manage AI itineraries, vehicle documents, service schedules, offline maps, and automated reminders in one hub.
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
              onClick={() => onNavigate('documents')}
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
          <p className="text-xs font-medium text-slate-500">Saved trips</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {trips.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Documents & services</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {documents.length + services.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Pending alerts</p>
          <p
            className={`font-mono tabular-nums text-2xl font-semibold mt-1 ${
              unreadAlerts > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {unreadAlerts}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Planned budget</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {formatCurrency(totalBudget, primaryCurrency)}
          </p>
        </div>
      </section>

      {/* My Features Hub (all modules) */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-900">All Modules</h3>
            <p className="text-sm text-slate-500">
              Jump directly into any trip planning, document, maintenance, or offline navigation tool.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {moduleShortcuts.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.view}
                type="button"
                onClick={() => onNavigate(mod.view)}
                className="group card-hover-lift bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-4 text-left flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <Icon
                    className="w-5 h-5 text-blue-700 shrink-0"
                    strokeWidth={1.75}
                  />
                  {mod.count > 0 && (
                    <span className="font-mono tabular-nums text-xs font-semibold text-slate-600">
                      {mod.count}
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                    {mod.label}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{mod.detail}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Activity Summary + Alerts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col gap-5">
          <div className="flex items-center justify-between gap-4">
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Workspace Activity
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('trips')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              View trips
            </button>
          </div>
          <div className="space-y-3.5 text-xs">
            {[
              { label: 'Trips saved', value: trips.length, color: 'bg-blue-700' },
              { label: 'Documents stored', value: documents.length, color: 'bg-emerald-600' },
              { label: 'Service logs', value: services.length, color: 'bg-amber-600' },
              { label: 'Offline maps', value: savedMaps.length, color: 'bg-slate-600' },
            ].map((bar) => (
              <div key={bar.label} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">{bar.label}</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {bar.value}
                  </span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full animate-bar-grow ${bar.color}`}
                    style={{ width: `${Math.max((bar.value / maxActivity) * 100, bar.value > 0 ? 8 : 0)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {upcomingTrips.length === 0 ? (
            <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-400" />
              <span>No upcoming trips yet. Start with the AI Trip Planner.</span>
            </div>
          ) : (
            <div className="pt-3 border-t border-slate-100 divide-y divide-slate-100">
              {upcomingTrips.slice(0, 2).map((trip) => (
                <button
                  key={trip.id}
                  type="button"
                  onClick={() => onOpenTrip(trip)}
                  className="w-full py-2 flex items-center justify-between gap-3 text-left hover:bg-slate-50 -mx-2 px-2 rounded-lg"
                >
                  <span className="text-sm font-medium text-slate-900 truncate">{trip.title}</span>
                  <span className="text-xs font-mono tabular-nums text-slate-600 shrink-0">
                    {formatCurrency(trip.estimatedBudget, trip.currency)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Upcoming Reminders
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              Open alerts
            </button>
          </div>
          {notifications.length === 0 ? (
            <div className="py-8 text-sm text-emerald-700 flex items-center gap-2.5">
              <FileCheck2 className="w-5 h-5 shrink-0" />
              <span>No overdue services, expiring documents, or urgent trip reminders.</span>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {notifications.slice(0, 5).map((alert) => (
                <button
                  key={alert.id}
                  type="button"
                  onClick={() => onNavigate(alert.targetView)}
                  className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0 flex items-start gap-2.5">
                    {alert.type === 'trip' ? (
                      <Calendar className="w-4 h-4 mt-0.5 text-blue-700 shrink-0" />
                    ) : (
                      <AlertTriangle
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          alert.severity === 'expired' ? 'text-red-700' : 'text-amber-700'
                        }`}
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{alert.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">{alert.subtitle}</p>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                      alert.severity === 'expired'
                        ? 'text-red-700'
                        : alert.severity === 'expiring'
                        ? 'text-amber-700'
                        : 'text-blue-700'
                    }`}
                  >
                    {alert.daysLabel}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Quick-Start Route Templates */}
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
              className="group card-hover-lift bg-white border border-slate-200 hover:border-blue-300 rounded-xl overflow-hidden text-left flex flex-col"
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
