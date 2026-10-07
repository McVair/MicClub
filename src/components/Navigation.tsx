import React from 'react';
import { Home, FileText, Vote, Mic, User, Shield, Tv, History, Music, Gavel } from 'lucide-react';

export function Navigation({
  currentPage,
  onNavigate
}: {
  currentPage: string;
  onNavigate: (page: string) => void;
}) {
  const navItems = [
    { id: 'home', label: 'Escenario', icon: Home },
    { id: 'program', label: 'Programa', icon: FileText },
    { id: 'vote', label: 'Votar', icon: Vote },
    { id: 'playlists', label: 'Playlists', icon: Music },
    { id: 'free-karaoke', label: 'Libre', icon: Mic },
    { id: 'jury', label: 'Jurado', icon: Gavel },
  ];

  return (
    <>
      {/* Top Header Desktop & Tablet */}
      <header className="sticky top-0 z-40 bg-surface-1/90 backdrop-blur-xl border-b border-border-gold shadow-[0_1px_12px_rgba(0,0,0,0.6)]">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          {/* Logo & Live Badge */}
          <div className="flex items-center gap-3">
            <div 
              onClick={() => onNavigate('home')}
              className="cursor-pointer flex items-center gap-2 group"
            >
              <div className="flex items-center gap-1">
                <span className="material-symbols-outlined text-primary text-[24px] drop-shadow-[0_0_10px_rgba(223,172,74,0.6)]">mic</span>
                <span className="font-headline-md tracking-wider text-primary drop-shadow-[0_0_12px_rgba(223,172,74,0.4)] text-2xl">MIC CLUB</span>
              </div>
            </div>

            <div className="h-6 px-2.5 rounded-full bg-surface-2 flex items-center gap-1.5 shadow-[0_0_12px_rgba(255,61,107,0.25)] border border-outline-variant/30">
              <span className="w-2 h-2 rounded-full bg-status-danger animate-pulse"></span>
              <span className="font-label-numeric-sm text-[10px] uppercase text-text-high font-bold tracking-wider">EN VIVO</span>
            </div>

            <div className="hidden lg:flex items-center gap-1 px-3 py-1 rounded-full bg-surface-container text-xs text-on-surface-variant">
              <span className="font-label-sm truncate max-w-[150px]">Edición Primavera 2026</span>
            </div>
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
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    active 
                      ? 'bg-primary-container text-on-primary-container font-bold shadow-[0_0_16px_rgba(223,172,74,0.4)]' 
                      : 'text-text-medium hover:text-text-high hover:bg-surface-2'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Quick Action Links (TV, History, Admin, Profile) */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => onNavigate('bar')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 border ${
                currentPage === 'bar' 
                  ? 'bg-secondary-container text-on-secondary-container border-purple-light shadow-[0_0_14px_rgba(180,77,255,0.4)]' 
                  : 'bg-surface-2 text-text-medium hover:text-text-high border-transparent'
              }`}
              title="Modo Pantalla Bar TV"
            >
              <Tv className="w-3.5 h-3.5 text-purple-light" />
              <span className="hidden sm:inline">TV 16:9</span>
            </button>

            <button
              onClick={() => onNavigate('admin')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 border ${
                currentPage === 'admin' 
                  ? 'bg-primary-container text-on-primary-container border-primary shadow-[0_0_14px_rgba(223,172,74,0.4)]' 
                  : 'bg-surface-2 text-text-medium hover:text-text-high border-transparent'
              }`}
              title="Panel de Control y Eventos"
            >
              <Shield className="w-3.5 h-3.5 text-primary" />
              <span className="hidden sm:inline">Admin</span>
            </button>

            <button
              onClick={() => onNavigate('history')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 border ${
                currentPage === 'history' 
                  ? 'bg-primary-container text-on-primary-container border-primary shadow-[0_0_14px_rgba(223,172,74,0.4)]' 
                  : 'bg-surface-2 text-text-medium hover:text-text-high border-transparent'
              }`}
              title="Historial de Fechas Anteriores"
            >
              <History className="w-3.5 h-3.5 text-gold-light" />
              <span className="hidden sm:inline">Historial</span>
            </button>

            <button
              onClick={() => onNavigate('profile')}
              className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0 shadow-[0_0_10px_rgba(223,172,74,0.4)] hover:scale-105 transition-transform"
              title="Mi Perfil"
            >
              <User className="w-4 h-4 text-on-primary" />
            </button>
          </div>
        </div>
      </header>

      {/* Floating Bottom Nav Bar (Mobile - Stitch Pill Style) */}
      <nav className="md:hidden fixed bottom-0 w-full z-50 pb-safe pointer-events-none mb-2">
        <div className="px-4 flex justify-center w-full">
          <div className="pointer-events-auto h-16 w-full max-w-md rounded-full bg-surface-1/90 backdrop-blur-xl shadow-[0_12px_32px_-4px_rgba(0,0,0,0.85)] border border-border-gold flex items-center justify-around px-2">
            {navItems.map(item => {
              const Icon = item.icon;
              const active = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className={`flex flex-col items-center justify-center min-w-[48px] h-12 transition-all ${
                    active 
                      ? 'text-primary drop-shadow-[0_0_12px_rgba(223,172,74,0.5)] scale-105' 
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <Icon className="w-5 h-5 mb-0.5" />
                  <span className="font-label-sm text-[10px]">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>
    </>
  );
}
