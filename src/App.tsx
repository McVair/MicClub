import React, { useState, useEffect } from 'react';
import { HomePage } from './pages/Home';
import { RegisterPage } from './pages/Register';
import { VotePage } from './pages/Vote';
import { JuryPage } from './pages/Jury';
import { AdminPage } from './pages/Admin';
import { BarScreenPage } from './pages/BarScreen';

export function App() {
  const [currentPage, setCurrentPage] = useState<string>('home');
  const [selectedEventId, setSelectedEventId] = useState<string>('default');

  useEffect(() => {
    // Escuchar parámetros de URL para acceso directo (?mode=bar, ?mode=vote, ?mode=admin)
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    const hash = window.location.hash.replace('#', '');

    if (mode === 'bar' || hash === 'bar' || hash === 'show') {
      setCurrentPage('bar');
    } else if (mode === 'vote' || hash === 'vote') {
      setCurrentPage('vote');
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

  return (
    <div className="min-h-screen bg-micclub-bg text-micclub-text">
      {currentPage === 'home' && (
        <HomePage
          onNavigate={handleNavigate}
          selectedEventId={selectedEventId}
          onSelectEvent={setSelectedEventId}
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

      {currentPage === 'jury' && (
        <JuryPage
          eventId={selectedEventId}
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
    </div>
  );
}
export default App;
