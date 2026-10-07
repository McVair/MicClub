import React, { useState, useEffect } from 'react';
import { EventService } from '@/services/firebase/firebase';
import { BarDisplayState, Participant, EventEntity, GuestArtist, FreeKaraokeItem, SpecialVoteDefinition } from '@/types';
import { computeEventScores } from '@/modules/scoring/engine';
import { getPerformerPhoto, getMockPerformersIfEmpty } from '@/utils/stitchAssets';
import confetti from 'canvas-confetti';
import { Lock } from 'lucide-react';

export function BarScreenPage({
  eventId,
  onExit
}: {
  eventId: string;
  onExit: () => void;
}) {
  const [pinEntered, setPinEntered] = useState(false);
  const [pinInput, setPinInput] = useState('');
  
  const [displayState, setDisplayState] = useState<BarDisplayState>({
    currentMode: 'standby',
    activeEventId: eventId,
    updatedAt: Date.now()
  });

  const [participants, setParticipants] = useState<Record<string, Participant>>({});
  const [events, setEvents] = useState<Record<string, EventEntity>>({});
  const [guests, setGuests] = useState<Record<string, GuestArtist>>({});
  const [freeKaraoke, setFreeKaraoke] = useState<Record<string, FreeKaraokeItem>>({});
  const [specialVotes, setSpecialVotes] = useState<Record<string, SpecialVoteDefinition>>({});
  const [specialVotesCast, setSpecialVotesCast] = useState<Record<string, any>>({});

  useEffect(() => {
    if (!eventId || !pinEntered) return;
    const unsubDisplay = EventService.onBarDisplayChange(eventId, (st) => {
      setDisplayState(st);
      if (st.currentMode === 'reveal_category') {
        confetti({
          particleCount: 160,
          spread: 100,
          origin: { y: 0.6 }
        });
      }
    });

    const unsubParts = EventService.onParticipantsChange(eventId, setParticipants);
    const unsubEvents = EventService.onEventsChange(setEvents);
    const unsubGuests = EventService.onGuestsChange(eventId, setGuests);
    const unsubFree = EventService.onFreeKaraokeChange(eventId, setFreeKaraoke);
    const unsubSpecials = EventService.onSpecialVotesChange(eventId, setSpecialVotes);
    const unsubVotesCast = EventService.onSpecialVotesCastChange(eventId, setSpecialVotesCast);

    return () => {
      unsubDisplay();
      unsubParts();
      unsubEvents();
      unsubGuests();
      unsubFree();
      unsubSpecials();
      unsubVotesCast();
    };
  }, [eventId, pinEntered]);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput === '3984' || pinInput === 'admin') {
      setPinEntered(true);
    } else {
      alert('PIN de sala incorrecto (por defecto: 3984)');
      setPinInput('');
    }
  };

  const rawPartList = Object.values(participants);
  const partList = getMockPerformersIfEmpty(rawPartList);
  const activeEvent = events[eventId] || Object.values(events)[0] || {
    name: 'Mic Club · Temporada 2026',
    date: 'En vivo',
    bonusActive: false
  };
  const scoresMap = computeEventScores(partList, !!activeEvent?.bonusActive);

  // Rankings
  const rankedToday = [...partList].sort((a, b) => (scoresMap[b.id]?.totalScore || b.totalScore || 0) - (scoresMap[a.id]?.totalScore || a.totalScore || 0));
  const rankedSeason = [...partList].sort((a, b) => (b.micclubPts || b.totalScore || 0) - (a.micclubPts || a.totalScore || 0));

  const top3 = rankedToday.slice(0, 3);
  const rank4to8 = rankedToday.slice(3, 8);

  // Votaciones especiales
  const specialLeaders: { catLabel: string; leaderName: string; count: number }[] = [];
  Object.values(specialVotes).forEach(vDef => {
    vDef.categories?.forEach(cat => {
      const tally: Record<string, number> = {};
      Object.values(specialVotesCast).forEach((ballot: any) => {
        if (ballot && ballot[cat.id]) {
          const cand = ballot[cat.id];
          tally[cand] = (tally[cand] || 0) + 1;
        }
      });
      const sorted = Object.entries(tally).sort((a, b) => b[1] - a[1]);
      if (sorted.length > 0) {
        specialLeaders.push({
          catLabel: cat.label,
          leaderName: sorted[0][0],
          count: sorted[0][1]
        });
      }
    });
  });

  const guestList = Object.values(guests);

  // 1. PIN LOCK SCREEN
  if (!pinEntered) {
    return (
      <div className="fixed inset-0 bg-bg-root flex items-center justify-center p-4 z-50">
        <div className="max-w-md w-full bg-surface-1 border border-border-gold p-8 rounded-2xl shadow-2xl text-center">
          <div className="w-16 h-16 rounded-full bg-primary/10 border border-primary/40 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-8 h-8 text-primary" />
          </div>
          <h1 className="font-headline-lg text-4xl tracking-widest text-primary mb-1">PANTALLA DE BAR</h1>
          <p className="text-xs text-text-medium mb-6">Ingresá el PIN de la sala para conectar la transmisión de TV (3984)</p>

          <form onSubmit={handlePinSubmit} className="flex flex-col gap-4">
            <input
              type="password"
              maxLength={6}
              value={pinInput}
              onChange={e => setPinInput(e.target.value)}
              placeholder="••••"
              className="text-center font-label-numeric-lg text-3xl tracking-widest py-3 bg-surface-2 border border-border-gold rounded-xl text-text-high focus:outline-none focus:border-primary"
              autoFocus
            />

            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-gradient-to-r from-primary to-gold-dark text-on-primary font-headline-sm text-lg uppercase tracking-wider shadow-[0_0_20px_rgba(223,172,74,0.4)] hover:brightness-110"
            >
              CONECTAR PANTALLA
            </button>
            <button type="button" onClick={onExit} className="text-xs text-text-low hover:text-text-high mt-2">
              Volver al inicio
            </button>
          </form>
        </div>
      </div>
    );
  }

  // 2. BLACKOUT MODE
  if (displayState.currentMode === 'blank') {
    return <div className="fixed inset-0 bg-black z-50 select-none cursor-none" />;
  }

  // 3. STEP-BY-STEP CATEGORY REVEAL (3D Podium + Confetti)
  if (displayState.currentMode === 'reveal_category' && displayState.revealedCategory) {
    const { title, podium, rankingList, type } = displayState.revealedCategory;
    const badgeText = 
      type === 'final_podium' ? '👑 GRAN PODIO GENERAL' :
      type === 'jury_song' || type === 'jury_perf' || type === 'jury_hinchada' ? '⚖️ RÚBRICA DEL JURADO' :
      type === 'micclub_votes' ? '👥 VOTOS DIRECTOS DEL PÚBLICO' :
      type === 'special_vote' ? '✨ CATEGORÍA ESPECIAL' : '🗳️ RESULTADOS DE LA AUDIENCIA';

    return (
      <div className="fixed inset-0 bg-bg-root flex flex-col justify-between p-8 md:p-12 z-50 select-none overflow-hidden">
        {/* Spotlights */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[550px] bg-primary/10 rounded-full blur-[140px]"></div>
          <div className="absolute top-1/4 -left-36 w-[550px] h-[550px] bg-secondary-container/20 rounded-full blur-[160px]"></div>
        </div>

        <div className="text-center relative z-10">
          <span className="inline-block px-5 py-1 mb-2 rounded-full bg-secondary-container text-secondary text-sm font-bold tracking-wider shadow-[0_0_16px_rgba(180,77,255,0.4)]">
            {badgeText}
          </span>
          <h1 className="font-headline-xl text-5xl md:text-7xl tracking-wider text-primary drop-shadow-[0_0_16px_rgba(223,172,74,0.5)]">
            {title}
          </h1>
        </div>

        {/* Huge Fullscreen 3D Podium */}
        <div className="grid grid-cols-3 gap-6 max-w-5xl mx-auto w-full items-end my-auto text-center relative z-10">
          {/* 2nd Place */}
          <div className="bg-surface-1/90 border border-podium-silver/50 rounded-2xl p-6 pt-10 shadow-2xl flex flex-col items-center">
            <div className="w-12 h-12 rounded-full bg-podium-silver text-surface-dim font-headline-md text-2xl flex items-center justify-center font-bold mb-3 shadow-[0_0_20px_rgba(192,192,192,0.6)]">
              2º
            </div>
            <div className="font-headline-md text-3xl text-text-high truncate w-full">{podium.second?.name || '—'}</div>
            {podium.second?.song && (
              <div className="text-xs text-text-medium mt-1 italic truncate max-w-xs">"{podium.second.song}"</div>
            )}
            <div className="mt-3 px-4 py-1 rounded-full bg-surface-2 text-podium-silver font-label-numeric-lg text-xl font-bold">
              {podium.second?.score || ''}
            </div>
          </div>

          {/* 1st Place (Center highest) */}
          <div className="bg-gradient-to-b from-surface-1 to-surface-2 border-2 border-primary rounded-3xl p-8 pt-12 shadow-[0_0_40px_rgba(223,172,74,0.45)] scale-105 flex flex-col items-center -mt-8">
            <span className="material-symbols-outlined text-primary text-6xl animate-bounce drop-shadow-[0_0_24px_rgba(253,199,98,0.9)] mb-2" style={{ fontVariationSettings: "'FILL' 1" }}>
              workspace_premium
            </span>
            <div className="w-16 h-16 rounded-full bg-primary text-on-primary font-headline-md text-3xl flex items-center justify-center font-bold mb-3 shadow-[0_0_28px_rgba(253,199,98,0.8)]">
              1º
            </div>
            <div className="font-headline-xl text-4xl md:text-5xl text-primary font-bold truncate w-full">
              {podium.first.name}
            </div>
            {podium.first.song && (
              <div className="text-sm text-gold-light mt-1 italic truncate max-w-sm">"{podium.first.song}"</div>
            )}
            <div className="mt-4 px-6 py-1.5 rounded-full bg-primary-container text-on-primary-container font-label-numeric-lg text-2xl font-bold shadow-[0_0_24px_rgba(223,172,74,0.5)]">
              {podium.first.score}
            </div>
          </div>

          {/* 3rd Place */}
          <div className="bg-surface-1/90 border border-podium-bronze/50 rounded-2xl p-6 pt-10 shadow-2xl flex flex-col items-center">
            <div className="w-12 h-12 rounded-full bg-podium-bronze text-surface-dim font-headline-md text-2xl flex items-center justify-center font-bold mb-3 shadow-[0_0_20px_rgba(205,127,50,0.6)]">
              3º
            </div>
            <div className="font-headline-md text-2xl text-text-high truncate w-full">{podium.third?.name || '—'}</div>
            {podium.third?.song && (
              <div className="text-xs text-text-medium mt-1 italic truncate max-w-xs">"{podium.third.song}"</div>
            )}
            <div className="mt-3 px-4 py-1 rounded-full bg-surface-2 text-podium-bronze font-label-numeric-lg text-lg font-bold">
              {podium.third?.score || ''}
            </div>
          </div>
        </div>

        {rankingList && rankingList.length > 3 && (
          <div className="max-w-4xl mx-auto w-full bg-surface-1/80 border border-border-gold/30 rounded-xl p-3 mb-2 relative z-10">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {rankingList.slice(3, 7).map((item) => (
                <div key={item.rank} className="p-2 bg-surface-2 rounded-lg flex items-center justify-between border border-outline-variant/20">
                  <span className="text-text-medium">#{item.rank} {item.name}</span>
                  <span className="font-bold text-primary">{item.score}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="text-center text-xs text-text-low relative z-10">
          MIC CLUB • TRANSMISIÓN OFICIAL EN ESCENARIO
        </div>
      </div>
    );
  }

  // 4. GUEST ARTISTS FULLSCREEN
  if (displayState.currentMode === 'guests') {
    return (
      <div className="fixed inset-0 bg-bg-root p-12 flex flex-col justify-between z-50 select-none text-center">
        <div>
          <span className="inline-block px-4 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-bold uppercase mb-2">
            SHOW EN VIVO
          </span>
          <h1 className="font-headline-xl text-6xl text-primary tracking-wide">
            ARTISTAS INVITADOS
          </h1>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-8 my-auto max-w-4xl mx-auto">
          {guestList.map((g) => (
            <div key={g.id} className="bg-surface-1/90 border border-border-gold p-8 rounded-3xl shadow-[0_0_30px_rgba(223,172,74,0.3)] min-w-[280px] text-center">
              <div className="text-5xl mb-3">🌟</div>
              <h3 className="font-headline-md text-3xl text-text-high font-bold">{g.name}</h3>
              {g.songTitle && (
                <p className="text-sm text-gold-light mt-1 italic">"{g.songTitle}"</p>
              )}
            </div>
          ))}
        </div>

        <div className="text-xs text-text-low">MIC CLUB • PRESENTACIÓN ESPECIAL</div>
      </div>
    );
  }

  // 5. TRIPLE SCREENSAVER
  if (displayState.currentMode === 'screensaver') {
    return (
      <div className="fixed inset-0 bg-bg-root p-8 md:p-10 flex flex-col justify-between z-50 select-none">
        <div className="flex items-center justify-between pb-4 border-b border-border-gold/30">
          <div>
            <h1 className="font-headline-lg text-4xl text-primary tracking-widest uppercase">
              MIC CLUB • LAS ALAS DE MI VOZ
            </h1>
            <p className="text-xs text-text-medium">{activeEvent?.name} • Salón en vivo</p>
          </div>
          <span className="px-3 py-1 rounded-full bg-surface-2 text-status-danger font-label-numeric-sm text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 border border-status-danger/30">
            <span className="w-2 h-2 rounded-full bg-status-danger animate-pulse"></span>
            EN ESCENARIO
          </span>
        </div>

        {/* 3 Real-time Result Columns */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 my-auto">
          {/* Column 1: Today's Results */}
          <div className="bg-surface-1/90 border border-border-gold p-5 rounded-2xl flex flex-col justify-between shadow-2xl">
            <div>
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-border-gold/30">
                <h2 className="font-headline-sm text-lg text-primary uppercase tracking-wider flex items-center gap-1.5">
                  🏆 RESULTADOS DE HOY
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-surface-2 text-[10px] text-primary font-bold">FECHA VIVO</span>
              </div>
              <div className="flex flex-col gap-2.5">
                {rankedToday.slice(0, 5).map((p, idx) => (
                  <div key={p.id} className="flex items-center justify-between p-2.5 bg-surface-2 rounded-xl border border-outline-variant/20">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-label-numeric-md text-base font-bold text-primary w-5 text-center">#{idx + 1}</span>
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-text-high truncate">{p.name}</div>
                        <div className="text-[10px] text-text-medium truncate">{p.songTitle || 'En competencia'}</div>
                      </div>
                    </div>
                    <span className="font-label-numeric-md text-base text-primary font-bold flex-shrink-0">
                      {scoresMap[p.id]?.totalScore || 0} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="text-[10px] text-text-low text-center mt-3">
              Puntaje base + votos del público y jurado de la noche
            </div>
          </div>

          {/* Column 2: Season All-Time Standings */}
          <div className="bg-surface-1/90 border border-purple-light/40 p-5 rounded-2xl flex flex-col justify-between shadow-2xl">
            <div>
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-purple-light/30">
                <h2 className="font-headline-sm text-lg text-purple-light uppercase tracking-wider flex items-center gap-1.5">
                  ✨ TABLA GENERAL TEMPORADA
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-surface-2 text-[10px] text-purple-light font-bold">MIC CLUB PTS</span>
              </div>
              <div className="flex flex-col gap-2.5">
                {rankedSeason.slice(0, 5).map((p, idx) => (
                  <div key={p.id} className="flex items-center justify-between p-2.5 bg-surface-2 rounded-xl border border-outline-variant/20">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-label-numeric-md text-base font-bold text-purple-light w-5 text-center">#{idx + 1}</span>
                      <div className="font-bold text-xs text-text-high truncate">{p.name}</div>
                    </div>
                    <span className="font-label-numeric-md text-base text-purple-light font-bold flex-shrink-0">
                      {p.micclubPts || 0} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="text-[10px] text-text-low text-center mt-3">
              Puntos acumulados a lo largo de toda la temporada
            </div>
          </div>

          {/* Column 3: Special Vote Leaders */}
          <div className="bg-surface-1/90 border border-tertiary/40 p-5 rounded-2xl flex flex-col justify-between shadow-2xl">
            <div>
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-tertiary/30">
                <h2 className="font-headline-sm text-lg text-tertiary uppercase tracking-wider flex items-center gap-1.5">
                  👑 VOTACIONES ESPECIALES
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-surface-2 text-[10px] text-tertiary font-bold">PRIMAVERA</span>
              </div>
              <div className="flex flex-col gap-2.5">
                {specialLeaders.length > 0 ? (
                  specialLeaders.map((sl, idx) => (
                    <div key={idx} className="p-2.5 bg-surface-2 rounded-xl border border-outline-variant/20">
                      <div className="text-[10px] uppercase font-bold text-tertiary mb-0.5">{sl.catLabel}</div>
                      <div className="flex items-center justify-between">
                        <div className="font-bold text-xs text-text-high truncate">{sl.leaderName}</div>
                        <span className="font-label-numeric-sm text-xs text-tertiary font-bold">{sl.count} votos</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-6 text-center text-xs text-text-medium">
                    Esperando apertura de votaciones especiales de la fecha...
                  </div>
                )}
              </div>
            </div>
            <div className="text-[10px] text-text-low text-center mt-3">
              Candidatos de Mic Club y Karaoke Libre
            </div>
          </div>
        </div>

        <div className="bg-surface-2/80 p-3 rounded-xl border border-border-gold/30 text-center text-xs text-text-medium flex items-center justify-center gap-4">
          <span>🎤 MIC CLUB • Certamen en Vivo</span>
          <span>•</span>
          <span>Escaneá el QR en las mesas para pedir canciones y votar</span>
          <span>•</span>
          <span>{partList.length} cantantes participando</span>
        </div>
      </div>
    );
  }

  // 6. DEFAULT 16:9 BROADCAST ARENA (Stitch Proyección Escenario TV Layout)
  return (
    <div className="fixed inset-0 bg-bg-root font-body-md text-on-surface antialiased select-none overflow-y-auto z-50">
      {/* Spotlights Ambient SVG */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[550px] bg-primary/10 rounded-full blur-[140px]"></div>
        <div className="absolute top-1/4 -left-36 w-[550px] h-[550px] bg-secondary-container/20 rounded-full blur-[160px]"></div>
        <div className="absolute bottom-10 right-[-100px] w-[600px] h-[500px] bg-primary-container/10 rounded-full blur-[150px]"></div>
      </div>

      <div className="relative w-full overflow-hidden px-4 md:px-8 py-4">
        {/* STAGE HEADER BANNER */}
        <div className="relative z-10 w-full flex flex-col xl:flex-row items-center justify-between gap-4 bg-surface-1/90 backdrop-blur-md px-6 py-3 rounded-2xl border border-border-gold shadow-2xl">
          <div className="flex items-center gap-4 flex-wrap justify-center md:justify-start">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[36px] drop-shadow-[0_0_16px_rgba(223,172,74,0.6)]">mic_external_on</span>
              <span className="font-headline-lg text-3xl text-primary tracking-widest drop-shadow-[0_0_12px_rgba(223,172,74,0.4)]">MIC CLUB STAGE</span>
            </div>
            <span className="hidden md:inline text-text-low font-headline-md text-2xl">•</span>
            <div className="font-headline-md text-xl tracking-wider text-text-high uppercase">
              TORNEO EN VIVO <span className="text-primary font-headline-md">• {activeEvent?.name || 'EDICIÓN 2026'}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-status-danger/20 border border-status-danger/40">
              <span className="w-2.5 h-2.5 rounded-full bg-status-danger animate-ping"></span>
              <span className="font-label-numeric-sm text-xs tracking-widest text-status-danger uppercase font-bold">FASE FINAL</span>
            </div>
            <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-surface-2 border border-outline-variant/30">
              <span className="material-symbols-outlined text-tertiary text-[18px]">sensors</span>
              <span className="font-label-numeric-sm text-xs text-text-high font-bold">BROADCAST 4K</span>
            </div>
            <button
              onClick={onExit}
              className="text-xs text-text-low hover:text-text-high ml-2 border border-outline-variant/30 px-2 py-1 rounded"
              title="Salir de pantalla completa"
            >
              Cerrar
            </button>
          </div>
        </div>

        {/* MAIN BROADCAST GRID */}
        <div className="relative z-10 grid grid-cols-1 xl:grid-cols-12 gap-6 mt-4 items-start">
          {/* PODIUM HERO ARENA (COLS 1-8) */}
          <div className="xl:col-span-8 flex flex-col gap-4">
            <div className="flex items-center justify-between px-4 py-2 rounded-xl bg-surface-1/70 border border-outline-variant/20">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-podium-gold text-[22px]">military_tech</span>
                <span className="font-headline-sm text-sm tracking-wider text-text-high uppercase">
                  PODIO DE CAMPEONATO — TIEMPO REAL
                </span>
              </div>
              <div className="flex items-center gap-2 font-label-numeric-sm text-xs text-text-medium">
                <span>AUDIENCIA: <span className="text-tertiary font-bold">CONECTADA</span></span>
                <span>•</span>
                <span>{partList.length} CANTANTES</span>
              </div>
            </div>

            {/* 3D PODIUM STAGE CONTAINER */}
            <div className="relative w-full rounded-2xl bg-surface-1/80 backdrop-blur-xl p-6 overflow-hidden flex flex-col justify-end min-h-[520px] shadow-[0_20px_50px_rgba(0,0,0,0.85)] border border-border-gold/60">
              <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-bg-root via-surface-container-high/40 to-transparent pointer-events-none"></div>

              {/* PODIUM COLUMNS */}
              <div className="grid grid-cols-3 gap-3 md:gap-6 items-end z-10 pt-12">
                {/* 2ND PLACE (SILVER) */}
                <div className="flex flex-col items-center justify-end">
                  <div className="relative flex flex-col items-center mb-3">
                    <div className="w-10 h-10 rounded-full bg-podium-silver text-surface-dim flex items-center justify-center font-headline-sm text-xl shadow-[0_0_20px_rgba(192,192,192,0.6)] z-20 mb-[-12px] font-bold">
                      2º
                    </div>
                    <div className="relative w-24 h-24 md:w-32 md:h-32 rounded-2xl overflow-hidden shadow-2xl p-1 bg-surface-2 border-2 border-podium-silver flex items-center justify-center">
                      <img 
                        className="w-full h-full object-cover rounded-xl" 
                        src={getPerformerPhoto(top3[1], 1)} 
                        alt={top3[1]?.name || 'Plata'} 
                      />
                    </div>
                    <span className="font-headline-md text-xl text-text-high tracking-wide mt-2 text-center truncate w-full max-w-[160px]">
                      {top3[1]?.name || 'Vacante'}
                    </span>
                    <span className="font-body-sm text-xs text-text-medium italic truncate max-w-[160px]">
                      {top3[1]?.songTitle || '—'}
                    </span>
                    <div className="mt-1 px-4 py-0.5 rounded-full bg-surface-2 text-podium-silver font-label-numeric-md text-sm font-bold">
                      {top3[1] ? `${scoresMap[top3[1].id]?.totalScore || 0} PTS` : '—'}
                    </div>
                  </div>
                  {/* Silver Pedestal Column */}
                  <div className="w-full h-48 rounded-t-xl bg-surface-container flex flex-col items-center justify-between p-3 shadow-[inset_0_4px_16px_rgba(192,192,192,0.25)] border-t border-podium-silver/40">
                    <div className="w-12 h-1 rounded-full bg-podium-silver opacity-80 mt-1"></div>
                    <span className="font-headline-xl text-6xl text-podium-silver/30 font-bold">2</span>
                    <div className="w-full text-center pb-1 font-label-numeric-sm text-xs text-text-medium uppercase tracking-widest font-bold">PLATA</div>
                  </div>
                </div>

                {/* 1ST PLACE (GOLD) */}
                <div className="flex flex-col items-center justify-end relative -mt-10">
                  <div className="absolute -top-14 flex flex-col items-center z-20 animate-bounce">
                    <span className="material-symbols-outlined text-primary text-[48px] drop-shadow-[0_0_24px_rgba(253,199,98,0.9)]" style={{ fontVariationSettings: "'FILL' 1" }}>
                      workspace_premium
                    </span>
                  </div>
                  <div className="relative flex flex-col items-center mb-3 z-10">
                    <div className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center font-headline-md text-2xl shadow-[0_0_28px_rgba(253,199,98,0.8)] z-20 mb-[-14px] font-bold">
                      1º
                    </div>
                    <div className="relative w-32 h-32 md:w-40 md:h-40 rounded-2xl overflow-hidden shadow-[0_0_36px_rgba(223,172,74,0.45)] p-1.5 bg-gradient-to-b from-primary via-gold-dark to-surface-1 border-2 border-primary flex items-center justify-center">
                      <img 
                        className="w-full h-full object-cover rounded-xl" 
                        src={getPerformerPhoto(top3[0], 0)} 
                        alt={top3[0]?.name || 'Oro'} 
                      />
                      <div className="absolute bottom-1 right-1 px-2 py-0.5 rounded bg-bg-root/80 text-primary font-label-numeric-sm text-[10px] font-bold">
                        LÍDER
                      </div>
                    </div>
                    <span className="font-headline-lg text-2xl md:text-3xl text-primary tracking-widest mt-2 text-center drop-shadow-[0_0_12px_rgba(253,199,98,0.5)] truncate w-full max-w-[220px]">
                      {top3[0]?.name || 'Vacante'}
                    </span>
                    <span className="font-body-md-bold text-sm text-gold-light italic truncate max-w-[220px]">
                      {top3[0]?.songTitle || '—'}
                    </span>
                    <div className="mt-1 px-5 py-1 rounded-full bg-primary-container text-on-primary-container font-label-numeric-lg text-lg font-bold shadow-[0_0_24px_rgba(223,172,74,0.5)]">
                      {top3[0] ? `${scoresMap[top3[0].id]?.totalScore || 0} PTS` : '—'}
                    </div>
                  </div>
                  {/* Gold Pedestal Column */}
                  <div className="w-full h-64 rounded-t-2xl bg-surface-container-high flex flex-col items-center justify-between p-3 shadow-[inset_0_6px_24px_rgba(253,199,98,0.45)] border-t border-primary">
                    <div className="w-16 h-1.5 rounded-full bg-primary opacity-90 mt-1 shadow-[0_0_12px_rgba(253,199,98,0.8)]"></div>
                    <span className="font-headline-xl text-7xl text-primary/30 font-bold">1</span>
                    <div className="w-full text-center pb-1 font-label-numeric-sm text-xs text-primary tracking-widest font-bold">ORO • TOP STAGE</div>
                  </div>
                </div>

                {/* 3RD PLACE (BRONZE) */}
                <div className="flex flex-col items-center justify-end">
                  <div className="relative flex flex-col items-center mb-3">
                    <div className="w-10 h-10 rounded-full bg-podium-bronze text-surface-dim flex items-center justify-center font-headline-sm text-xl shadow-[0_0_20px_rgba(205,127,50,0.6)] z-20 mb-[-12px] font-bold">
                      3º
                    </div>
                    <div className="relative w-24 h-24 md:w-32 md:h-32 rounded-2xl overflow-hidden shadow-2xl p-1 bg-surface-2 border-2 border-podium-bronze flex items-center justify-center">
                      <img 
                        className="w-full h-full object-cover rounded-xl" 
                        src={getPerformerPhoto(top3[2], 2)} 
                        alt={top3[2]?.name || 'Bronce'} 
                      />
                    </div>
                    <span className="font-headline-md text-xl text-text-high tracking-wide mt-2 text-center truncate w-full max-w-[160px]">
                      {top3[2]?.name || 'Vacante'}
                    </span>
                    <span className="font-body-sm text-xs text-text-medium italic truncate max-w-[160px]">
                      {top3[2]?.songTitle || '—'}
                    </span>
                    <div className="mt-1 px-4 py-0.5 rounded-full bg-surface-2 text-podium-bronze font-label-numeric-md text-sm font-bold">
                      {top3[2] ? `${scoresMap[top3[2].id]?.totalScore || 0} PTS` : '—'}
                    </div>
                  </div>
                  {/* Bronze Pedestal Column */}
                  <div className="w-full h-40 rounded-t-xl bg-surface-container-low flex flex-col items-center justify-between p-3 shadow-[inset_0_4px_16px_rgba(205,127,50,0.25)] border-t border-podium-bronze/40">
                    <div className="w-12 h-1 rounded-full bg-podium-bronze opacity-80 mt-1"></div>
                    <span className="font-headline-xl text-5xl text-podium-bronze/30 font-bold">3</span>
                    <div className="w-full text-center pb-1 font-label-numeric-sm text-xs text-text-medium uppercase tracking-widest font-bold">BRONCE</div>
                  </div>
                </div>
              </div>
            </div>

            {/* STAGE METRICS TILE */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-surface-1 border border-outline-variant/20 flex items-center gap-3">
                <span className="material-symbols-outlined text-purple-light text-[24px]">how_to_vote</span>
                <div className="flex flex-col">
                  <span className="font-label-numeric-sm text-[10px] text-text-medium uppercase">VOTOS DEL PÚBLICO</span>
                  <span className="font-label-numeric-md text-sm text-text-high font-bold">
                    {partList.reduce((acc, p) => acc + Object.keys(p.publicVotes || {}).length, 0)}
                  </span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface-1 border border-outline-variant/20 flex items-center gap-3">
                <span className="material-symbols-outlined text-tertiary text-[24px]">graphic_eq</span>
                <div className="flex flex-col">
                  <span className="font-label-numeric-sm text-[10px] text-text-medium uppercase">ESTADO DE AUDIO</span>
                  <span className="font-label-numeric-md text-sm text-tertiary font-bold">EN LÍNEA</span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface-1 border border-outline-variant/20 flex items-center gap-3">
                <span className="material-symbols-outlined text-status-warning text-[24px]" style={{ fontVariationSettings: "'FILL' 1" }}>local_fire_department</span>
                <div className="flex flex-col">
                  <span className="font-label-numeric-sm text-[10px] text-text-medium uppercase">VIBRA DEL CLUB</span>
                  <span className="font-label-numeric-md text-sm text-status-warning font-bold">98% CALIENTE</span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface-1 border border-outline-variant/20 flex items-center gap-3">
                <span className="material-symbols-outlined text-primary text-[24px]">confirmation_number</span>
                <div className="flex flex-col">
                  <span className="font-label-numeric-sm text-[10px] text-text-medium uppercase">BONUS FECHA</span>
                  <span className="font-label-numeric-md text-sm text-primary font-bold">
                    {activeEvent?.bonusActive ? '+5 ACTIVO' : 'INACTIVO'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* SIDE COLUMN: QR HERO CARD & RANKINGS 4 TO 8 (COLS 9-12) */}
          <div className="xl:col-span-4 flex flex-col gap-4">
            {/* PROMINENT QR CODE HERO CARD */}
            <div className="relative rounded-2xl bg-gradient-to-br from-surface-1 via-surface-2 to-surface-1 p-5 overflow-hidden shadow-2xl border border-border-gold">
              <div className="flex items-center justify-between pb-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-status-danger animate-pulse"></span>
                  <span className="font-label-sm text-xs text-primary uppercase font-bold tracking-wider">
                    VOTACIÓN PÚBLICA ACTIVA
                  </span>
                </div>
                <span className="font-label-numeric-sm text-xs text-text-medium">SCAN RÁPIDO</span>
              </div>

              <div className="flex items-center gap-4 mt-2 bg-surface-container-lowest/80 p-3 rounded-xl border border-outline-variant/30">
                {/* Stylized QR Code SVG */}
                <div className="w-24 h-24 shrink-0 bg-text-high p-2 rounded-xl flex items-center justify-center shadow-[0_0_20px_rgba(253,199,98,0.4)]">
                  <svg className="w-full h-full text-bg-root" fill="currentColor" viewBox="0 0 100 100">
                    <rect height="26" rx="4" width="26" x="5" y="5"></rect>
                    <rect fill="white" height="18" width="18" x="9" y="9"></rect>
                    <rect height="10" width="10" x="13" y="13"></rect>
                    <rect height="26" rx="4" width="26" x="69" y="5"></rect>
                    <rect fill="white" height="18" width="18" x="73" y="9"></rect>
                    <rect height="10" width="10" x="77" y="13"></rect>
                    <rect height="26" rx="4" width="26" x="5" y="69"></rect>
                    <rect fill="white" height="18" width="18" x="9" y="73"></rect>
                    <rect height="10" width="10" x="13" y="77"></rect>
                    <rect height="6" width="6" x="36" y="8"></rect>
                    <rect height="6" width="6" x="46" y="8"></rect>
                    <rect height="6" width="6" x="56" y="14"></rect>
                    <rect height="6" width="8" x="46" y="24"></rect>
                    <rect height="8" width="8" x="36" y="38"></rect>
                    <rect height="6" width="6" x="48" y="38"></rect>
                    <rect height="6" width="6" x="58" y="38"></rect>
                    <rect height="6" width="12" x="50" y="52"></rect>
                    <rect height="8" width="8" x="58" y="66"></rect>
                    <rect height="6" width="8" x="64" y="82"></rect>
                  </svg>
                </div>
                <div className="flex flex-col justify-center min-w-0">
                  <span className="font-headline-sm text-base text-text-high tracking-wider uppercase leading-tight">
                    ESCANEA PARA VOTAR
                  </span>
                  <span className="font-body-sm text-xs text-podium-gold font-bold mt-0.5">
                    micclub.live/votar
                  </span>
                  <div className="mt-2 inline-flex items-center gap-1 text-text-medium font-label-numeric-sm text-[11px]">
                    <span className="material-symbols-outlined text-[16px] text-tertiary">table_restaurant</span>
                    <span>DESDE TU MESA</span>
                  </div>
                </div>
              </div>
            </div>

            {/* RANKINGS 4 TO 8 */}
            <div className="flex flex-col bg-surface-1/90 rounded-2xl p-4 shadow-2xl border border-border-gold/30">
              <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-text-medium text-[18px]">format_list_numbered</span>
                  <span className="font-headline-sm text-sm tracking-wider text-text-high uppercase">
                    TABLA DE POSICIONES (4º A 8º)
                  </span>
                </div>
                <span className="font-label-numeric-sm text-xs text-text-medium">TOP 8</span>
              </div>

              <div className="flex flex-col gap-2 mt-2">
                {rank4to8.length === 0 ? (
                  <div className="p-4 text-center text-xs text-text-medium">
                    Aguardando resto de posiciones...
                  </div>
                ) : (
                  rank4to8.map((p, idx) => (
                    <div 
                      key={p.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-surface-2 border border-outline-variant/20 hover:bg-surface-container-high transition-all"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-surface-container flex items-center justify-center font-label-numeric-md text-xs text-text-high shrink-0 font-bold">
                          {idx + 4}
                        </span>
                        <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 bg-surface-1 flex items-center justify-center border border-outline-variant/30">
                          <img 
                            className="w-full h-full object-cover" 
                            src={getPerformerPhoto(p, idx + 3)} 
                            alt={p.name} 
                          />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-body-md-bold text-xs text-text-high truncate">{p.name}</span>
                          <span className="font-body-sm text-[10px] text-text-medium truncate">{p.songTitle || '—'}</span>
                        </div>
                      </div>
                      <div className="font-label-numeric-md text-xs text-primary font-bold shrink-0 ml-2">
                        {scoresMap[p.id]?.totalScore || 0} <span className="font-label-sm text-[9px] text-text-medium">PTS</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
export default BarScreenPage;
