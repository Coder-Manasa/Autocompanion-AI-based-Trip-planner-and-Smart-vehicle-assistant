import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Loader2, X } from 'lucide-react';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase';
import { ensureUserProfile, subscribeDocuments, subscribeTrips } from './lib/db';
import type { ActiveView, TravelDocument, Trip, TripPlannerDraft, UserProfile } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingView } from './components/LandingView';
import { Layout } from './components/Layout';
import { DashboardView } from './components/DashboardView';
import { TripPlannerView } from './components/TripPlannerView';
import { TripsLibraryView } from './components/TripsLibraryView';
import { DocumentsView } from './components/DocumentsView';
import { AssistantView } from './components/AssistantView';

function AutoCompanionApp() {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [trips, setTrips] = useState<Trip[]>([]);
  const [documents, setDocuments] = useState<TravelDocument[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [plannerDraft, setPlannerDraft] = useState<Partial<TripPlannerDraft> | undefined>(undefined);
  const [queuedPrompt, setQueuedPrompt] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        try {
          const loadedProfile = await ensureUserProfile(user);
          setProfile(loadedProfile);
        } catch (err) {
          console.error('Profile sync error:', err);
          setProfile({
            uid: user.uid,
            displayName: user.displayName || user.email?.split('@')[0] || 'Traveler',
            email: user.email || '',
            photoURL: user.photoURL || '',
            defaultVehicle: 'EV',
            defaultCurrency: 'USD',
          });
        }
      } else {
        setProfile(null);
        setTrips([]);
        setDocuments([]);
        setSelectedTripId(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const uid = authUser?.uid;

  useEffect(() => {
    if (!authReady || !uid) return;
    const unsubTrips = subscribeTrips(
      uid,
      (rows) => setTrips(rows),
      (err) => setBannerError(err.message)
    );
    const unsubDocs = subscribeDocuments(
      uid,
      (rows) => setDocuments(rows),
      (err) => setBannerError(err.message)
    );
    return () => {
      unsubTrips();
      unsubDocs();
    };
  }, [authReady, uid]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setActiveView('dashboard');
  };

  const handleStartPlanning = (template?: Partial<TripPlannerDraft>) => {
    setPlannerDraft(template);
    setActiveView('planner');
  };

  const handleOpenTrip = (trip: Trip) => {
    setSelectedTripId(trip.id);
    setActiveView('trips');
  };

  const handleAskAssistant = (prompt: string) => {
    setQueuedPrompt(prompt);
    setActiveView('assistant');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-blue-700 animate-spin" />
      </div>
    );
  }

  if (!authUser || !profile) {
    return <LandingView onSignIn={handleSignIn} signingIn={signingIn} error={authError} />;
  }

  return (
    <Layout
      activeView={activeView}
      onNavigate={setActiveView}
      onNewTrip={() => handleStartPlanning()}
      user={profile}
      onSignOut={handleSignOut}
    >
      {bannerError && (
        <div className="mb-5 flex items-start justify-between gap-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          <span className="break-words">{bannerError}</span>
          <button
            type="button"
            onClick={() => setBannerError(null)}
            aria-label="Dismiss error"
            className="text-red-700 hover:text-red-900 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {activeView === 'dashboard' && (
        <DashboardView
          trips={trips}
          documents={documents}
          onStartPlanning={handleStartPlanning}
          onOpenTrip={handleOpenTrip}
          onOpenDocuments={() => setActiveView('documents')}
          onOpenTrips={() => setActiveView('trips')}
        />
      )}

      {activeView === 'planner' && (
        <TripPlannerView
          uid={authUser.uid}
          initialDraft={plannerDraft}
          documents={documents}
          onSaved={(tripId) => {
            setSelectedTripId(tripId);
            setActiveView('trips');
          }}
        />
      )}

      {activeView === 'trips' && (
        <TripsLibraryView
          trips={trips}
          selectedTripId={selectedTripId}
          onSelectTrip={setSelectedTripId}
          onPlanNew={() => handleStartPlanning()}
          onAskAboutTrip={handleAskAssistant}
          onError={setBannerError}
        />
      )}

      {activeView === 'documents' && (
        <DocumentsView
          uid={authUser.uid}
          documents={documents}
          onAskAboutDocument={handleAskAssistant}
          onError={setBannerError}
        />
      )}

      {activeView === 'assistant' && (
        <AssistantView
          trips={trips}
          documents={documents}
          queuedPrompt={queuedPrompt}
          onConsumeQueuedPrompt={() => setQueuedPrompt(null)}
        />
      )}
    </Layout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AutoCompanionApp />
    </ErrorBoundary>
  );
}
