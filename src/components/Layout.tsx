import { useState, type ReactNode } from 'react';
import {
  LayoutDashboard,
  Route,
  FolderArchive,
  MessageSquare,
  Compass,
  Wrench,
  Map as MapIcon,
  Bell,
  Menu,
  X,
  LogOut,
  Plus,
} from 'lucide-react';
import type { ActiveView, UserProfile } from '../types';

interface LayoutProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  onNewTrip: () => void;
  unreadAlerts: number;
  user: UserProfile;
  onSignOut: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: ActiveView;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'planner', label: 'Trip Planner', icon: Compass },
  { id: 'trips', label: 'My Trips', icon: Route },
  { id: 'documents', label: 'Documents', icon: FolderArchive },
  { id: 'services', label: 'Service', icon: Wrench },
  { id: 'maps', label: 'Maps', icon: MapIcon },
  { id: 'notifications', label: 'Alerts', icon: Bell },
  { id: 'assistant', label: 'Assistant', icon: MessageSquare },
];

const VIEW_TITLES: Record<ActiveView, string> = {
  dashboard: 'Dashboard',
  planner: 'AI Trip Planner',
  trips: 'My Trips',
  documents: 'Document Vault & Scanner',
  services: 'Service & Maintenance',
  maps: 'Downloaded Maps',
  notifications: 'Notifications & Alerts',
  assistant: 'AI Assistant',
};

export function Layout({
  activeView,
  onNavigate,
  onNewTrip,
  unreadAlerts,
  user,
  onSignOut,
  children,
}: LayoutProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const initials = (user.displayName || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleNav = (view: ActiveView) => {
    onNavigate(view);
    setDrawerOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 no-print z-30">
        <div className="h-16 px-6 flex items-center border-b border-slate-100">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            AutoCompanion
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            const showCount = item.id === 'notifications' && unreadAlerts > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.85} />
                  <span>{item.label}</span>
                </span>
                {showCount && (
                  <span className="font-mono tabular-nums text-xs font-semibold text-red-700">
                    {unreadAlerts}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center gap-3 min-w-0">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">{user.displayName}</p>
              <p className="text-xs text-slate-500 truncate">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[82vw] bg-white h-full flex flex-col border-r border-slate-200">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-100">
              <span className="font-display text-lg font-bold text-slate-900">AutoCompanion</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                const showCount = item.id === 'notifications' && unreadAlerts > 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {showCount && (
                      <span className="font-mono tabular-nums text-xs font-semibold text-red-700">
                        {unreadAlerts}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 space-y-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 truncate">{user.displayName}</p>
                <p className="text-xs text-slate-500 truncate">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 min-h-screen">
        <header className="sticky top-0 z-20 h-14 lg:h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400">AutoCompanion</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {VIEW_TITLES[activeView]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleNav('notifications')}
              aria-label="View alerts"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Bell className="w-3.5 h-3.5" />
              {unreadAlerts > 0 && (
                <span className="font-mono tabular-nums font-semibold text-red-700">
                  {unreadAlerts}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onNewTrip}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Trip</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Thumb Nav */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 h-14 bg-white border-t border-slate-200 grid grid-cols-5 z-20 no-print"
        aria-label="Mobile navigation"
      >
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activeView === 'dashboard' ? 'text-blue-700' : 'text-slate-500'
          }`}
        >
          <LayoutDashboard className="w-4 h-4" />
          <span>Home</span>
        </button>
        <button
          type="button"
          onClick={() => handleNav('planner')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activeView === 'planner' ? 'text-blue-700' : 'text-slate-500'
          }`}
        >
          <Compass className="w-4 h-4" />
          <span>Plan</span>
        </button>
        <button
          type="button"
          onClick={() => handleNav('documents')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activeView === 'documents' ? 'text-blue-700' : 'text-slate-500'
          }`}
        >
          <FolderArchive className="w-4 h-4" />
          <span>Docs</span>
        </button>
        <button
          type="button"
          onClick={() => handleNav('services')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activeView === 'services' ? 'text-blue-700' : 'text-slate-500'
          }`}
        >
          <Wrench className="w-4 h-4" />
          <span>Service</span>
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            ['trips', 'maps', 'notifications', 'assistant'].includes(activeView)
              ? 'text-blue-700'
              : 'text-slate-500'
          }`}
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
