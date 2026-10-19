import React, { useState, useEffect } from 'react';
import { AuthProvider } from './context/AuthContext';
import { Navigation } from './components/Navigation';
import { LoginModal } from './components/LoginModal';
import { HomePage } from './pages/Home';
import { ProgramPage } from './pages/Program';
import { RegisterPage } from './pages/Register';
import { VotePage } from './pages/Vote';
import { FreeKaraokePage } from './pages/FreeKaraoke';
import { ProfilePage } from './pages/Profile';
import { JuryPage } from './pages/Jury';
import { AdminPage } from './pages/Admin';
import { BarScreenPage } from './pages/BarScreen';
import { HistoryPage } from './pages/History';
import { PlaylistsPage } from './pages/Playlists';

export function AppContent() {
  const [currentPage, setCurrentPage] = useState<string>('home');
  const [selectedEventId, setSelectedEventId] = useState<string>('event1');

  const getPageFromUrl = () => {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    const hash = window.location.hash.replace('#', '');
    const target = mode || hash;

    if (target === 'bar' || target === 'show') return 'bar';
    if (target === 'vote') return 'vote';
    if (target === 'program') return 'program';
    if (target === 'free-karaoke' || target === 'libre') return 'free-karaoke';
    if (target === 'playlists' || target === 'playlist') return 'playlists';
    if (target === 'profile') return 'profile';
    if (target === 'history') return 'history';
    if (target === 'admin') return 'admin';
    if (target === 'jury') return 'jury';
    if (target === 'register') return 'register';
    return 'home';
  };

  useEffect(() => {
    setCurrentPage(getPageFromUrl());

    const handlePopState = () => {
      setCurrentPage(getPageFromUrl());
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleNavigate = (page: string) => {
    setCurrentPage(page);
    const newUrl = page === 'home' ? window.location.pathname : `?mode=${page}`;
    window.history.pushState({ page }, '', newUrl);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // En modo Pantalla Bar TV o en la pantalla principal Home, ocultar las barras de navegación completas
  const isBarMode = currentPage === 'bar';
  const showNavigation = !isBarMode && currentPage !== 'home';

  return (
    <div className="min-h-screen bg-micclub-bg text-micclub-text selection:bg-micclub-gold selection:text-black">
      {showNavigation && (
        <Navigation 
          currentPage={currentPage} 
          onNavigate={handleNavigate} 
        />
      )}

      {/* Modal global de inicio de sesión (Participante / Admin) */}
      <LoginModal />

      <main className="w-full">
        {currentPage === 'home' && (
          <HomePage
            onNavigate={handleNavigate}
            selectedEventId={selectedEventId}
            onSelectEvent={setSelectedEventId}
          />
        )}

        {currentPage === 'program' && (
          <ProgramPage
            activeEventId={selectedEventId}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'register' && (
          <RegisterPage
            eventId={selectedEventId}
            onSelectEvent={setSelectedEventId}
            onBack={() => handleNavigate('home')}
          />
        )}

        {currentPage === 'vote' && (
          <VotePage
            eventId={selectedEventId}
            onBack={() => handleNavigate('home')}
          />
        )}

        {currentPage === 'free-karaoke' && (
          <FreeKaraokePage
            activeEventId={selectedEventId}
            onBack={() => handleNavigate('home')}
          />
        )}

        {currentPage === 'profile' && (
          <ProfilePage
            activeEventId={selectedEventId}
            onSelectEvent={setSelectedEventId}
            onBack={() => handleNavigate('home')}
          />
        )}

        {currentPage === 'jury' && (
          <JuryPage
            eventId={selectedEventId}
            onBack={() => handleNavigate('home')}
          />
        )}

        {currentPage === 'history' && (
          <HistoryPage
            onBack={() => handleNavigate('home')}
          />
        )}

        {currentPage === 'admin' && (
          <AdminPage
            activeEventId={selectedEventId}
            onSelectEvent={setSelectedEventId}
            onBack={() => handleNavigate('home')}
          />
        )}

        {currentPage === 'playlists' && (
          <PlaylistsPage
            activeEventId={selectedEventId}
            onSelectEvent={setSelectedEventId}
            onBack={() => handleNavigate('home')}
          />
        )}

        {currentPage === 'bar' && (
          <BarScreenPage
            eventId={selectedEventId}
            onExit={() => handleNavigate('home')}
          />
        )}
      </main>
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
