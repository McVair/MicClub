import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { Home, FileText, Vote, Mic, User, Shield, Tv, History, Music, LogIn, LogOut, Sparkles } from 'lucide-react';

export function Navigation({
  currentPage,
  onNavigate
}: {
  currentPage: string;
  onNavigate: (page: string) => void;
}) {
  const { user, isLoggedIn, isAdmin, isParticipant, openLoginModal, logout } = useAuth();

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
      <header className="sticky top-0 z-40 bg-micclub-card/90 backdrop-blur-md border-b border-micclub-border px-3 sm:px-4 py-2.5 sm:py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div 
            onClick={() => onNavigate('home')}
            className="cursor-pointer flex items-center gap-2"
          >
            <span className="font-display text-2xl sm:text-3xl gold-gradient-text tracking-widest">MIC CLUB</span>
            <span className="hidden sm:inline-block text-[10px] text-micclub-text-muted uppercase tracking-wider font-semibold">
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

          {/* Action Links & Auth */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => onNavigate('playlists')}
              className={`hidden sm:flex p-2 rounded-lg text-xs transition-colors items-center gap-1 ${
                currentPage === 'playlists' ? 'text-micclub-gold bg-micclub-gold/10' : 'text-micclub-text-dim hover:text-white'
              }`}
              title="Playlists del Show"
            >
              <Music className="w-4 h-4" />
              <span className="hidden lg:inline text-[11px]">Playlists</span>
            </button>

            <button
              onClick={() => onNavigate('history')}
              className={`hidden sm:flex p-2 rounded-lg text-xs transition-colors items-center gap-1 ${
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
              <span className="hidden lg:inline text-[11px]">Bar TV</span>
            </button>

            {/* Si es Admin, botón directo al Panel Admin */}
            {isAdmin && (
              <button
                onClick={() => onNavigate('admin')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                  currentPage === 'admin' 
                    ? 'bg-micclub-purple text-white shadow-glow-purple' 
                    : 'bg-micclub-purple/20 text-micclub-purple-light border border-micclub-purple/40 hover:bg-micclub-purple/30'
                }`}
                title="Consola de Administración"
              >
                <Shield className="w-3.5 h-3.5 text-micclub-gold" />
                <span className="hidden sm:inline">Admin</span>
              </button>
            )}

            {/* Auth Button / User Pill */}
            {isLoggedIn ? (
              <div className="flex items-center gap-1.5 bg-micclub-card2 border border-micclub-border rounded-xl px-2.5 py-1">
                <div 
                  onClick={() => onNavigate('profile')}
                  className="flex items-center gap-1.5 cursor-pointer hover:opacity-80 transition-opacity"
                  title="Ver Mi Perfil"
                >
                  {user?.photoUrl ? (
                    <img
                      src={user.photoUrl}
                      alt={user.name || 'Usuario'}
                      className="w-6 h-6 rounded-full object-cover border border-micclub-gold/40 shrink-0"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-micclub-gold to-amber-600 flex items-center justify-center text-black font-bold text-[10px] shadow-sm shrink-0">
                      {user?.name ? user.name.slice(0, 1).toUpperCase() : 'U'}
                    </div>
                  )}
                  <div className="hidden sm:block text-left">
                    <div className="text-[11px] font-bold text-white truncate max-w-[90px]">
                      {user?.name}
                    </div>
                    {isParticipant && user?.micclubPts !== undefined && (
                      <div className="text-[9px] font-semibold text-micclub-gold flex items-center gap-0.5">
                        <Sparkles className="w-2.5 h-2.5" />
                        {user.micclubPts} pts
                      </div>
                    )}
                  </div>
                </div>

                <button
                  onClick={logout}
                  className="p-1 rounded text-micclub-text-dim hover:text-micclub-red transition-colors ml-1"
                  title="Cerrar Sesión"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => openLoginModal()}
                className="gold-gradient-btn px-3 py-1.5 rounded-lg text-xs font-bold text-black flex items-center gap-1.5 shadow-glow-gold transition-all"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Ingresar</span>
              </button>
            )}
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
