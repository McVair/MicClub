import React, { useState, useEffect } from 'react';
import { EventService } from '@/services/firebase/firebase';
import { EventEntity, Participant } from '@/types';
import { computeEventScores } from '@/modules/scoring/engine';
import { getPerformerPhoto, getMockPerformersIfEmpty } from '@/utils/stitchAssets';
import { Trophy, Mic, Vote, Flame, Calendar } from 'lucide-react';

export function HomePage({
  onNavigate,
  selectedEventId,
  onSelectEvent
}: {
  onNavigate: (page: string) => void;
  selectedEventId: string;
  onSelectEvent: (id: string) => void;
}) {
  const [events, setEvents] = useState<Record<string, EventEntity>>({});
  const [participants, setParticipants] = useState<Record<string, Participant>>({});

  useEffect(() => {
    const unsub = EventService.onEventsChange((all) => {
      setEvents(all);
      if ((!selectedEventId || selectedEventId === 'default' || !all[selectedEventId]) && Object.keys(all).length > 0) {
        onSelectEvent(Object.keys(all)[0]);
      }
    });
    return () => unsub();
  }, [selectedEventId]);

  useEffect(() => {
    if (!selectedEventId) return;
    const unsub = EventService.onParticipantsChange(selectedEventId, (parts) => {
      setParticipants(parts);
    });
    return () => unsub();
  }, [selectedEventId]);

  const activeEvent = events[selectedEventId] || Object.values(events)[0] || {
    id: 'default',
    name: 'Mic Club · Noche de Gala',
    date: 'En vivo',
    capacity: 50,
    status: 'live'
  };

  const rawPartList = Object.values(participants);
  const partList = getMockPerformersIfEmpty(rawPartList);
  const scoresMap = computeEventScores(partList, !!activeEvent.bonusActive);
  const ranked = [...partList].sort((a, b) => (scoresMap[b.id]?.totalScore || b.totalScore || 0) - (scoresMap[a.id]?.totalScore || a.totalScore || 0));

  const currentSinger = ranked.length > 0 ? ranked[0] : null;
  const nextSinger = ranked.length > 1 ? ranked[1] : null;
  const top3 = ranked.slice(0, 3);
  const restRank = ranked.slice(3, 10);

  return (
    <div className="relative w-full max-w-3xl mx-auto px-4 py-6 pb-36 text-on-surface">
      {/* Ambient Stage Glow Spotlights (Stitch Neon Stage) */}
      <div className="absolute -top-10 -left-12 w-64 h-64 rounded-full bg-secondary-container/25 blur-[80px] pointer-events-none"></div>
      <div className="absolute top-48 -right-16 w-72 h-72 rounded-full bg-primary-container/20 blur-[90px] pointer-events-none"></div>
      <div className="absolute top-[680px] left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-purple-light/15 blur-[100px] pointer-events-none"></div>

      {/* Event Selector & Live Status Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 bg-surface-1/80 backdrop-blur-md p-4 rounded-xl border border-border-gold shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-surface-2 flex items-center justify-center text-primary shadow-[0_0_12px_rgba(223,172,74,0.3)]">
            <span className="material-symbols-outlined text-[24px]">mic</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-headline-sm text-lg text-primary tracking-wider uppercase">MIC CLUB LIVE</span>
              <span className="h-5 px-2 rounded-full bg-surface-2 flex items-center gap-1 text-[10px] font-bold text-status-danger uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-status-danger animate-pulse"></span>
                {activeEvent.status === 'live' ? 'EN VIVO' : 'PROGRAMADO'}
              </span>
            </div>
            <p className="text-xs text-text-medium">{activeEvent.name} • {activeEvent.date}</p>
          </div>
        </div>

        {Object.keys(events).length > 1 && (
          <div className="flex items-center gap-2">
            <select
              value={selectedEventId}
              onChange={(e) => onSelectEvent(e.target.value)}
              className="bg-surface-2 border border-outline-variant/40 rounded-lg px-3 py-1.5 text-xs text-text-high focus:outline-none focus:border-primary cursor-pointer"
            >
              {Object.values(events).map(ev => (
                <option key={ev.id} value={ev.id}>
                  {ev.name} ({ev.date})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Bonus Banner (+5 pts) */}
      {activeEvent.bonusActive && (
        <div className="mb-6 p-3.5 rounded-xl bg-gradient-to-r from-primary-container/20 via-surface-1 to-status-warning/20 border border-primary/40 shadow-[0_0_20px_rgba(223,172,74,0.25)] flex items-center justify-between animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-surface-2 flex items-center justify-center text-status-warning">
              <span className="material-symbols-outlined text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>local_fire_department</span>
            </div>
            <div>
              <div className="font-headline-sm text-xs text-primary uppercase tracking-wider">¡BONUS DE LA FECHA ACTIVO!</div>
              <div className="text-[11px] text-text-medium">+5 puntos para todos los participantes por confirmación de mesa</div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container font-label-numeric-sm text-xs font-bold shadow-[0_0_10px_rgba(223,172,74,0.4)]">
            +5 PTS
          </span>
        </div>
      )}

      {/* SECTION 1: HERO NOW ON STAGE */}
      <section className="relative w-full mb-6">
        <div className="relative w-full rounded-2xl bg-surface-1 shadow-[0_12px_32px_-4px_rgba(0,0,0,0.8)] overflow-hidden border border-border-gold">
          {/* Top Metallic Edge Accent */}
          <div className="h-1.5 w-full bg-gradient-to-r from-primary via-purple-light to-primary shadow-[0_0_12px_rgba(223,172,74,0.6)]"></div>

          <div className="p-4 sm:p-5 flex flex-col gap-4 bg-gradient-to-b from-surface-2/60 via-transparent to-surface-1">
            {/* Live Performer Header Badge & Vibe Pill */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-high shadow-inner border border-outline-variant/30">
                <span className="w-2 h-2 rounded-full bg-status-danger animate-ping"></span>
                <span className="w-2 h-2 -ml-3 rounded-full bg-status-danger"></span>
                <span className="font-headline-sm text-xs text-primary tracking-widest uppercase">EN EL ESCENARIO</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-2 shadow-[0_0_12px_rgba(255,122,53,0.3)]">
                <span className="material-symbols-outlined text-status-warning text-[16px]" style={{ fontVariationSettings: "'FILL' 1" }}>local_fire_department</span>
                <span className="font-label-numeric-sm text-xs text-status-warning font-bold">98% VIBE</span>
              </div>
            </div>

            {/* Singer Profile & Song */}
            {currentSinger ? (
              <div className="flex items-center gap-4">
                <div className="relative shrink-0">
                  <div className="w-16 h-16 rounded-full overflow-hidden shadow-[0_0_20px_rgba(223,172,74,0.4)] bg-surface-2 flex items-center justify-center border-2 border-primary">
                    <img 
                      className="w-full h-full object-cover" 
                      src={getPerformerPhoto(currentSinger, 0)} 
                      alt={currentSinger.name} 
                    />
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-primary flex items-center justify-center shadow-[0_0_10px_rgba(223,172,74,0.6)]">
                    <span className="material-symbols-outlined text-on-primary text-[14px]">mic</span>
                  </div>
                </div>
                <div className="flex flex-col min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-body-md-bold text-base text-text-high truncate">{currentSinger.name}</span>
                    <span className="material-symbols-outlined text-primary text-[18px]">verified</span>
                  </div>
                  <span className="font-body-sm text-sm text-gold-light truncate font-medium">
                    {currentSinger.songTitle || 'Canción en curso'}
                  </span>
                  <span className="font-label-sm text-xs text-text-medium truncate uppercase tracking-wider">
                    {currentSinger.genre || 'Mic Club Official Show'} • Mesa {currentSinger.tableNumber || 'VIP'}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-center py-6 text-text-medium">
                <p className="font-body-sm text-sm">Esperando inicio de la ronda de canciones...</p>
              </div>
            )}

            {/* Animated Soundwave Visualizer */}
            <div className="flex items-end justify-between h-9 px-2 py-1 rounded-lg bg-surface-container-lowest">
              <span className="w-1.5 rounded-full bg-primary animate-pulse h-4"></span>
              <span className="w-1.5 rounded-full bg-purple-light animate-pulse h-7 [animation-delay:120ms]"></span>
              <span className="w-1.5 rounded-full bg-primary animate-pulse h-8 [animation-delay:240ms]"></span>
              <span className="w-1.5 rounded-full bg-gold-light animate-pulse h-5 [animation-delay:80ms]"></span>
              <span className="w-1.5 rounded-full bg-purple-light animate-pulse h-9 [animation-delay:300ms]"></span>
              <span className="w-1.5 rounded-full bg-primary animate-pulse h-6 [animation-delay:180ms]"></span>
              <span className="w-1.5 rounded-full bg-purple-light animate-pulse h-8 [animation-delay:350ms]"></span>
              <span className="w-1.5 rounded-full bg-gold-light animate-pulse h-3 [animation-delay:90ms]"></span>
              <span className="w-1.5 rounded-full bg-primary animate-pulse h-7 [animation-delay:210ms]"></span>
              <span className="w-1.5 rounded-full bg-purple-light animate-pulse h-9 [animation-delay:150ms]"></span>
              <span className="w-1.5 rounded-full bg-primary animate-pulse h-5 [animation-delay:270ms]"></span>
              <span className="w-1.5 rounded-full bg-gold-light animate-pulse h-4 [animation-delay:110ms]"></span>
            </div>

            {/* Progress Timeline & Score Tag */}
            <div className="flex flex-col gap-1.5">
              <div className="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                <div className="h-full bg-gradient-to-r from-primary to-purple-light w-[65%] rounded-full shadow-[0_0_10px_rgba(223,172,74,0.5)]"></div>
              </div>
              <div className="flex justify-between items-center text-text-medium">
                <span className="font-label-numeric-sm text-xs">02:45</span>
                <span className="font-label-numeric-sm text-xs text-primary font-bold">
                  {currentSinger ? `${scoresMap[currentSinger.id]?.totalScore || 0} PTS EN DIRECTO` : 'EN ESPERA'}
                </span>
                <span className="font-label-numeric-sm text-xs">04:30</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: LIVE LEADERBOARD HEADER & PODIUM */}
      <section className="flex flex-col w-full mb-8">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[24px] drop-shadow-[0_0_12px_rgba(223,172,74,0.6)]">emoji_events</span>
            <h2 className="font-headline-md text-xl sm:text-2xl text-text-high tracking-wider uppercase">TABLA DE CLASIFICACIÓN</h2>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-surface-2 font-label-numeric-sm text-xs text-tertiary uppercase font-bold tracking-wider">
            EN VIVO
          </span>
        </div>

        {/* Gamified Podium (Top 3) */}
        <div className="grid grid-cols-3 gap-2 sm:gap-4 items-end pt-8 pb-4 px-2 sm:px-4 rounded-2xl bg-surface-container-lowest relative overflow-hidden mb-6 border border-border-gold/50 shadow-2xl">
          {/* 2ND PLACE (SILVER - LEFT) */}
          <div className="flex flex-col items-center text-center z-10">
            <div className="relative mb-2">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden shadow-[0_0_16px_rgba(192,192,192,0.4)] bg-surface-2 flex items-center justify-center border-2 border-podium-silver">
                <img 
                  className="w-full h-full object-cover" 
                  src={getPerformerPhoto(top3[1], 1)} 
                  alt={top3[1]?.name || 'Plata'} 
                />
              </div>
              <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-podium-silver text-surface-dim flex items-center justify-center font-headline-sm text-xs font-bold shadow-md">
                2
              </div>
            </div>
            <span className="font-body-sm-bold text-xs sm:text-sm text-text-high truncate w-full mt-1">
              {top3[1]?.name || 'Vacante'}
            </span>
            <span className="font-body-sm text-[11px] leading-tight text-text-medium truncate w-full">
              {top3[1]?.songTitle || '—'}
            </span>
            <div className="mt-1 px-2 py-0.5 rounded-full bg-surface-2 font-label-numeric-sm text-xs text-podium-silver font-bold">
              {top3[1] ? `${scoresMap[top3[1].id]?.totalScore || 0} pts` : '—'}
            </div>
            {/* Silver Pedestal Height Block */}
            <div className="w-full h-16 sm:h-20 mt-3 rounded-t-xl bg-gradient-to-t from-surface-1 to-surface-2 flex items-center justify-center shadow-inner border-t border-podium-silver/40">
              <span className="material-symbols-outlined text-podium-silver text-[20px] opacity-60">military_tech</span>
            </div>
          </div>

          {/* 1ST PLACE (GOLD - CENTER HIGHEST) */}
          <div className="flex flex-col items-center text-center z-10 -mt-6">
            <span className="material-symbols-outlined text-primary text-[28px] animate-bounce drop-shadow-[0_0_12px_rgba(223,172,74,0.8)]" style={{ fontVariationSettings: "'FILL' 1" }}>
              workspace_premium
            </span>
            <div className="relative mb-2">
              <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-full overflow-hidden shadow-[0_0_24px_rgba(223,172,74,0.65)] bg-surface-2 flex items-center justify-center border-2 border-primary">
                <img 
                  className="w-full h-full object-cover" 
                  src={getPerformerPhoto(top3[0], 0)} 
                  alt={top3[0]?.name || 'Oro'} 
                />
              </div>
              <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center font-headline-sm text-sm shadow-[0_0_12px_rgba(223,172,74,0.7)] font-bold">
                1
              </div>
            </div>
            <span className="font-body-sm-bold text-xs sm:text-base text-gold-light truncate w-full mt-1">
              {top3[0]?.name || 'Vacante'}
            </span>
            <span className="font-body-sm text-[11px] leading-tight text-text-high truncate w-full">
              {top3[0]?.songTitle || '—'}
            </span>
            <div className="mt-1 px-3 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label-numeric-sm text-xs font-bold shadow-[0_0_12px_rgba(223,172,74,0.35)]">
              {top3[0] ? `${scoresMap[top3[0].id]?.totalScore || 0} pts` : '—'}
            </div>
            {/* Gold Champion Pedestal Height Block */}
            <div className="w-full h-24 sm:h-28 mt-3 rounded-t-xl bg-gradient-to-t from-primary/20 via-surface-1 to-surface-2 flex items-center justify-center shadow-lg relative overflow-hidden border-t border-primary/60">
              <span className="material-symbols-outlined text-primary text-[28px] drop-shadow-[0_0_8px_rgba(223,172,74,0.6)]" style={{ fontVariationSettings: "'FILL' 1" }}>
                trophy
              </span>
            </div>
          </div>

          {/* 3RD PLACE (BRONZE - RIGHT) */}
          <div className="flex flex-col items-center text-center z-10">
            <div className="relative mb-2">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden shadow-[0_0_16px_rgba(205,127,50,0.4)] bg-surface-2 flex items-center justify-center border-2 border-podium-bronze">
                <img 
                  className="w-full h-full object-cover" 
                  src={getPerformerPhoto(top3[2], 2)} 
                  alt={top3[2]?.name || 'Bronce'} 
                />
              </div>
              <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-podium-bronze text-surface-dim flex items-center justify-center font-headline-sm text-xs font-bold shadow-md">
                3
              </div>
            </div>
            <span className="font-body-sm-bold text-xs sm:text-sm text-text-high truncate w-full mt-1">
              {top3[2]?.name || 'Vacante'}
            </span>
            <span className="font-body-sm text-[11px] leading-tight text-text-medium truncate w-full">
              {top3[2]?.songTitle || '—'}
            </span>
            <div className="mt-1 px-2 py-0.5 rounded-full bg-surface-2 font-label-numeric-sm text-xs text-podium-bronze font-bold">
              {top3[2] ? `${scoresMap[top3[2].id]?.totalScore || 0} pts` : '—'}
            </div>
            {/* Bronze Pedestal Height Block */}
            <div className="w-full h-12 sm:h-16 mt-3 rounded-t-xl bg-gradient-to-t from-surface-1 to-surface-2 flex items-center justify-center shadow-inner border-t border-podium-bronze/40">
              <span className="material-symbols-outlined text-podium-bronze text-[18px] opacity-60">military_tech</span>
            </div>
          </div>
        </div>

        {/* POSITIONS 4 TO 10 (Scrollable Live Ranking Table) */}
        <div className="flex flex-col rounded-2xl bg-surface-1 overflow-hidden shadow-[0_12px_32px_-4px_rgba(0,0,0,0.7)] border border-border-gold/40">
          <div className="px-4 py-2.5 bg-surface-2 flex justify-between items-center border-b border-outline-variant/30">
            <span className="font-label-sm text-xs text-text-medium uppercase tracking-wider">Cantante & Selección</span>
            <span className="font-label-sm text-xs text-text-medium uppercase tracking-wider">Puntaje</span>
          </div>

          {restRank.length === 0 ? (
            <div className="p-6 text-center text-text-medium text-xs">
              Los participantes adicionales aparecerán aquí a medida que comience el show.
            </div>
          ) : (
            restRank.map((p, idx) => (
              <div 
                key={p.id}
                className="flex items-center justify-between p-3 border-b border-outline-variant/15 hover:bg-surface-2/60 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-label-numeric-md text-sm text-text-medium w-6 text-center font-bold">
                    0{idx + 4}
                  </span>
                  <div className="w-9 h-9 rounded-full overflow-hidden shrink-0 bg-surface-2 flex items-center justify-center border border-outline-variant/30">
                    <img 
                      className="w-full h-full object-cover" 
                      src={getPerformerPhoto(p, idx + 3)} 
                      alt={p.name} 
                    />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-body-sm-bold text-xs text-text-high truncate">{p.name}</span>
                    <span className="font-body-sm text-[11px] text-text-medium truncate">{p.songTitle || 'Sin canción'}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0 pl-2">
                  <span className="font-label-numeric-md text-sm text-gold-light font-bold">
                    {scoresMap[p.id]?.totalScore || 0}
                  </span>
                  <span className="font-label-sm text-[10px] text-text-low">pts</span>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* SECTION 3: QUICK TOURNAMENT STATS MINI BENTO */}
      <section className="grid grid-cols-2 gap-3 mb-8">
        <div className="p-4 rounded-xl bg-surface-1 flex flex-col gap-1 shadow-md border border-outline-variant/20">
          <div className="flex items-center justify-between text-text-medium">
            <span className="font-label-sm text-xs uppercase tracking-wider">Próximo en Cola</span>
            <span className="material-symbols-outlined text-[18px] text-purple-light">schedule</span>
          </div>
          <span className="font-headline-sm text-base text-text-high truncate">
            {nextSinger?.name || 'A definir'}
          </span>
          <span className="font-body-sm text-xs text-text-medium truncate">
            {nextSinger?.songTitle || 'Siguiente turno'}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-surface-1 flex flex-col gap-1 shadow-md border border-outline-variant/20">
          <div className="flex items-center justify-between text-text-medium">
            <span className="font-label-sm text-xs uppercase tracking-wider">Premio de la Noche</span>
            <span className="material-symbols-outlined text-[18px] text-primary">redeem</span>
          </div>
          <span className="font-headline-sm text-base text-primary truncate">Copa + Pase Anual</span>
          <span className="font-body-sm text-xs text-text-medium truncate">Mic Club Champions</span>
        </div>
      </section>

      {/* SECTION 4: FLOATING LIVE ACTION TRAY */}
      <aside className="fixed bottom-20 left-0 right-0 z-40 max-w-lg mx-auto px-4">
        <div className="w-full p-2 rounded-full bg-surface-1/95 backdrop-blur-xl shadow-[0_12px_32px_-4px_rgba(0,0,0,0.95)] border border-border-gold flex items-center justify-between gap-2">
          {/* Button 1: Pedir Cancion */}
          <button 
            onClick={() => onNavigate('free-karaoke')}
            className="flex-1 h-12 px-3 rounded-full bg-surface-2 hover:bg-surface-bright text-text-high flex items-center justify-center gap-1.5 transition-all active:scale-95 border border-outline-variant/30"
          >
            <span className="material-symbols-outlined text-primary text-[18px]">queue_music</span>
            <span className="font-body-sm-bold text-xs whitespace-nowrap">Pedir Canción</span>
          </button>

          {/* Button 2: VOTAR AHORA (Hero Animated CTA) */}
          <button 
            onClick={() => onNavigate('vote')}
            className="flex-1 h-12 px-4 rounded-full bg-gradient-to-r from-primary via-primary-container to-gold-dark text-on-primary font-headline-sm text-base tracking-wider flex items-center justify-center gap-1.5 shadow-[0_0_20px_rgba(223,172,74,0.5)] hover:shadow-[0_0_28px_rgba(223,172,74,0.7)] transition-all active:scale-95"
          >
            <span className="material-symbols-outlined text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>how_to_vote</span>
            <span>VOTAR</span>
          </button>

          {/* Button 3: Mi Reserva */}
          <button 
            onClick={() => onNavigate('register')}
            className="h-12 w-12 shrink-0 rounded-full bg-surface-2 hover:bg-surface-bright text-text-high flex items-center justify-center transition-all active:scale-95 border border-outline-variant/30" 
            title="Mi Mesa y Reserva"
          >
            <span className="material-symbols-outlined text-[20px] text-purple-light">confirmation_number</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
