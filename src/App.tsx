import React, { useState, useEffect } from 'react';
import { Navigation } from './components/Navigation';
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

export function App() {
  const [currentPage, setCurrentPage] = useState<string>('home');
  const [selectedEventId, setSelectedEventId] = useState<string>('event1');

  useEffect(() => {
    // Escuchar parámetros de URL para acceso directo
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    const hash = window.location.hash.replace('#', '');

    if (mode === 'bar' || hash === 'bar' || hash === 'show') {
      setCurrentPage('bar');
    } else if (mode === 'vote' || hash === 'vote') {
      setCurrentPage('vote');
    } else if (mode === 'program' || hash === 'program') {
      setCurrentPage('program');
    } else if (mode === 'free-karaoke' || hash === 'free-karaoke' || mode === 'libre') {
      setCurrentPage('free-karaoke');
    } else if (mode === 'profile' || hash === 'profile') {
      setCurrentPage('profile');
    } else if (mode === 'history' || hash === 'history') {
      setCurrentPage('history');
    } else if (mode === 'admin' || hash === 'admin') {
      setCurrentPage('admin');
    } else if (mode === 'jury' || hash === 'jury') {
      setCurrentPage('jury');
    } else if (mode === 'register' || hash === 'register') {
      setCurrentPage('register');
    }
  }, []);

  const handleNavigate = (page: string) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // En modo Pantalla Bar TV, ocultar toda la navegación para que sea 100% fullscreen
  const isBarMode = currentPage === 'bar';

  return (
    <div className="min-h-screen bg-micclub-bg text-micclub-text selection:bg-micclub-gold selection:text-black">
      {!isBarMode && (
        <Navigation 
          currentPage={currentPage} 
          onNavigate={handleNavigate} 
        />
      )}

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
export default App;
