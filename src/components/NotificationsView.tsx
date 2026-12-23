import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCheck,
  MessageSquare,
  RotateCcw,
  ArrowRight,
} from 'lucide-react';
import type { ActiveView, AppNotification } from '../types';

interface NotificationsViewProps {
  notifications: AppNotification[];
  dismissedIds: Set<string>;
  onDismiss: (id: string) => void;
  onDismissAll: () => void;
  onRestoreAll: () => void;
  onNavigate: (view: ActiveView, targetId?: string) => void;
  onAskAssistant: (prompt: string) => void;
}

export function NotificationsView({
  notifications,
  dismissedIds,
  onDismiss,
  onDismissAll,
  onRestoreAll,
  onNavigate,
  onAskAssistant,
}: NotificationsViewProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | 'service' | 'document' | 'trip'>('all');
  const [showDismissed, setShowDismissed] = useState(false);

  const visible = useMemo(() => {
    return notifications.filter((n) => {
      const isDismissed = dismissedIds.has(n.id);
      if (!showDismissed && isDismissed) return false;
      if (typeFilter !== 'all' && n.type !== typeFilter) return false;
      return true;
    });
  }, [notifications, dismissedIds, typeFilter, showDismissed]);

  const activeCount = notifications.filter((n) => !dismissedIds.has(n.id)).length;
  const expiredCount = notifications.filter(
    (n) => !dismissedIds.has(n.id) && n.severity === 'expired'
  ).length;
  const expiringCount = notifications.filter(
    (n) => !dismissedIds.has(n.id) && n.severity === 'expiring'
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Notifications & Alerts
          </h2>
          <p className="text-sm text-slate-500">
            Automated reminders generated from vehicle service dates, document expiries, and upcoming trips.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {dismissedIds.size > 0 && (
            <button
              type="button"
              onClick={onRestoreAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore dismissed</span>
            </button>
          )}
          {activeCount > 0 && (
            <button
              type="button"
              onClick={onDismissAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark all read</span>
            </button>
          )}
        </div>
      </div>

      {/* Counts Row */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Active alerts</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {activeCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Expired / Overdue</p>
          <p
            className={`font-mono tabular-nums text-2xl font-semibold mt-1 ${
              expiredCount > 0 ? 'text-red-700' : 'text-slate-900'
            }`}
          >
            {expiredCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Expiring within 30d</p>
          <p
            className={`font-mono tabular-nums text-2xl font-semibold mt-1 ${
              expiringCount > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {expiringCount}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
          {(
            [
              ['all', 'All'],
              ['service', 'Services'],
              ['document', 'Documents'],
              ['trip', 'Trips'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setTypeFilter(val)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                typeFilter === val
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showDismissed}
            onChange={(e) => setShowDismissed(e.target.checked)}
            className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
          />
          <span>Show dismissed ({dismissedIds.size})</span>
        </label>
      </div>

      {/* Alerts List */}
      {visible.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <Bell className="w-8 h-8 mx-auto text-slate-400" strokeWidth={1.5} />
          <h3 className="font-display text-lg font-semibold text-slate-900">All caught up</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            No pending alerts match your filter. Add service logs or document expiry dates to receive automatic reminders here.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {visible.map((alert) => {
            const isDismissed = dismissedIds.has(alert.id);
            const isExpired = alert.severity === 'expired';
            const isExpiring = alert.severity === 'expiring';

            return (
              <div
                key={alert.id}
                className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isDismissed ? 'opacity-60' : ''
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  {alert.type === 'trip' ? (
                    <Calendar className="w-4 h-4 mt-1 text-blue-700 shrink-0" />
                  ) : (
                    <AlertTriangle
                      className={`w-4 h-4 mt-1 shrink-0 ${
                        isExpired ? 'text-red-700' : isExpiring ? 'text-amber-700' : 'text-blue-700'
                      }`}
                    />
                  )}
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-slate-900">{alert.title}</p>
                      <span
                        className={`text-xs font-medium ${
                          isExpired
                            ? 'text-red-700'
                            : isExpiring
                            ? 'text-amber-700'
                            : 'text-blue-700'
                        }`}
                      >
                        {alert.daysLabel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {alert.type === 'service'
                        ? 'Service'
                        : alert.type === 'document'
                        ? 'Document'
                        : 'Trip'}{' '}
                      · {alert.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={() =>
                      onAskAssistant(
                        `Help me handle this AutoCompanion alert: "${alert.title}" (${alert.subtitle}, ${alert.daysLabel}). What steps should I take next?`
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Ask AI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate(alert.targetView, alert.targetId)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 whitespace-nowrap"
                  >
                    <span>Open</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                  {!isDismissed && (
                    <button
                      type="button"
                      onClick={() => onDismiss(alert.id)}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 whitespace-nowrap"
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
