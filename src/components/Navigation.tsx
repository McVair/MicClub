import React from 'react';
import { Home, FileText, Vote, Mic, User, Shield, Tv, History, Music } from 'lucide-react';

export function Navigation({
  currentPage,
  onNavigate
}: {
  currentPage: string;
  onNavigate: (page: string) => void;
}) {
  const navItems = [
    { id: 'home', label: 'Inicio', icon: Home },
    { id: 'program', label: 'Programa', icon: FileText },
    { id: 'vote', label: 'Votar', icon: Vote },
    { id: 'playlists', label: 'Playlists', icon: Music },
    { id: 'free-karaoke', label: 'Libre', icon: Mic },
    { id: 'profile', label: 'Perfil', icon: User },
  ];

  return (
    <>
      {/* Top Header Desktop & Tablet */}
      <header className="sticky top-0 z-40 bg-micclub-card/90 backdrop-blur-md border-b border-micclub-border px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div 
            onClick={() => onNavigate('home')}
            className="cursor-pointer flex items-center gap-2"
          >
            <span className="font-display text-2xl gold-gradient-text tracking-widest">MIC CLUB</span>
            <span className="hidden sm:inline-block text-[10px] text-micclub-text-muted uppercase tracking-wider">
              Las Alas de Mi Voz
            </span>
          </div>

          {/* Desktop Nav Items */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map(item => {
              const Icon = item.icon;
              const active = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    active 
                      ? 'bg-micclub-gold text-black shadow-glow-gold' 
                      : 'text-micclub-text-muted hover:text-white hover:bg-micclub-card2'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Action Links (Admin / TV / History) */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => onNavigate('playlists')}
              className={`p-2 rounded-lg text-xs transition-colors flex items-center gap-1 ${
                currentPage === 'playlists' ? 'text-micclub-gold bg-micclub-gold/10' : 'text-micclub-text-dim hover:text-white'
              }`}
              title="Playlists del Show"
            >
              <Music className="w-4 h-4" />
              <span className="hidden lg:inline text-[11px]">Playlists</span>
            </button>

            <button
              onClick={() => onNavigate('history')}
              className={`p-2 rounded-lg text-xs transition-colors flex items-center gap-1 ${
                currentPage === 'history' ? 'text-micclub-gold bg-micclub-gold/10' : 'text-micclub-text-dim hover:text-white'
              }`}
              title="Historial de Fechas"
            >
              <History className="w-4 h-4" />
              <span className="hidden lg:inline text-[11px]">Historial</span>
            </button>

            <button
              onClick={() => onNavigate('bar')}
              className={`p-2 rounded-lg text-xs transition-colors flex items-center gap-1 ${
                currentPage === 'bar' ? 'text-micclub-gold bg-micclub-gold/10' : 'text-micclub-text-dim hover:text-white'
              }`}
              title="Modo Pantalla Bar TV"
            >
              <Tv className="w-4 h-4" />
              <span className="hidden lg:inline text-[11px]">Pantalla Bar</span>
            </button>

            <button
              onClick={() => onNavigate('admin')}
              className={`p-2 rounded-lg text-xs transition-colors flex items-center gap-1 ${
                currentPage === 'admin' ? 'text-micclub-gold bg-micclub-gold/10' : 'text-micclub-text-dim hover:text-white'
              }`}
              title="Panel Admin / DJ"
            >
              <Shield className="w-4 h-4" />
              <span className="hidden lg:inline text-[11px]">Admin</span>
            </button>
          </div>
        </div>
      </header>

      {/* Bottom Nav Bar (Mobile Friendly) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-micclub-card/95 backdrop-blur-md border-t border-micclub-border px-2 py-2 flex items-center justify-around shadow-2xl">
        {navItems.map(item => {
          const Icon = item.icon;
          const active = currentPage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center gap-0.5 py-1 px-2 rounded-lg transition-all ${
                active ? 'text-micclub-gold scale-105' : 'text-micclub-text-dim hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-semibold">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
