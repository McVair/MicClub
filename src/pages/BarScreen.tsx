import React, { useState, useEffect } from 'react';
import { Card, Button, Badge } from '@/design-system';
import { EventService } from '@/services/firebase/firebase';
import { BarDisplayState, Participant, EventEntity, GuestArtist, FreeKaraokeItem, SpecialVoteDefinition } from '@/types';
import { computeEventScores } from '@/modules/scoring/engine';
import confetti from 'canvas-confetti';
import { Trophy, QrCode, Sparkles, Lock, Tv, Mic, Users, Star, Award, Crown } from 'lucide-react';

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
          particleCount: 140,
          spread: 90,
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

  const partList = Object.values(participants);
  const activeEvent = events[eventId] || Object.values(events)[0];
  const scoresMap = computeEventScores(partList, !!activeEvent?.bonusActive);

  // 1. Resultados de la fecha de hoy
  const rankedToday = [...partList].sort((a, b) => (scoresMap[b.id]?.totalScore || 0) - (scoresMap[a.id]?.totalScore || 0));

  // 2. Resultados históricos acumulados de la temporada (Mic Club Pts)
  const rankedSeason = [...partList].sort((a, b) => (b.micclubPts || 0) - (a.micclubPts || 0));

  // 3. Resultados calculados de las votaciones especiales
  const specialLeaders: { catLabel: string; leaderName: string; count: number }[] = [];
  Object.values(specialVotes).forEach(vDef => {
    vDef.categories.forEach(cat => {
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

  // 1. PANTALLA DE BLOQUEO POR PIN (16:9 Widescreen)
  if (!pinEntered) {
    return (
      <div className="fixed inset-0 bg-micclub-bg flex items-center justify-center p-4 z-50">
        <div className="max-w-md w-full bg-micclub-card border border-micclub-border p-8 rounded-2xl shadow-2xl text-center">
          <div className="w-16 h-16 rounded-full bg-micclub-gold/10 border border-micclub-gold/40 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-8 h-8 text-micclub-gold" />
          </div>
          <h1 className="font-display text-3xl tracking-widest text-micclub-gold mb-1">PANTALLA DE BAR</h1>
          <p className="text-xs text-micclub-text-muted mb-6">Ingresá el PIN de la sala para conectar esta TV</p>

          <form onSubmit={handlePinSubmit} className="flex flex-col gap-4">
            <input
              type="password"
              maxLength={6}
              value={pinInput}
              onChange={e => setPinInput(e.target.value)}
              placeholder="••••"
              className="text-center font-display text-4xl tracking-widest py-3 bg-micclub-card2 border border-micclub-border rounded-xl text-white focus:outline-none focus:border-micclub-gold"
              autoFocus
            />

            <Button type="submit" variant="primary" size="lg" className="w-full">
              CONECTAR PANTALLA
            </Button>
            <button type="button" onClick={onExit} className="text-xs text-micclub-text-dim hover:text-white mt-2">
              Volver
            </button>
          </form>
        </div>
      </div>
    );
  }

  // 2. APAGÓN DE ESCENARIO (BLANK / BLACKOUT)
  if (displayState.currentMode === 'blank') {
    return (
      <div className="fixed inset-0 bg-black z-50 select-none cursor-none flex items-center justify-center">
        {/* Pantalla completamente negra para transiciones de show */}
      </div>
    );
  }

  // 3. REVELADO PASO A PASO POR CATEGORÍA
  if (displayState.currentMode === 'reveal_category' && displayState.revealedCategory) {
    const { title, podium, rankingList, type } = displayState.revealedCategory;
    const badgeText = 
      type === 'final_podium' ? '👑 GRAN PODIO GENERAL' :
      type === 'jury_song' || type === 'jury_perf' || type === 'jury_hinchada' ? '⚖️ RÚBRICA DEL JURADO' :
      type === 'micclub_votes' ? '👥 VOTOS DIRECTOS DEL PÚBLICO' :
      type === 'special_vote' ? '✨ VOTACIÓN TEMÁTICA' : '🗳️ RESULTADOS DEL PÚBLICO';

    return (
      <div className="fixed inset-0 bg-[#0A090D] flex flex-col justify-between p-8 md:p-12 z-50 select-none">
        <div className="text-center">
          <Badge variant="purple" className="text-sm px-5 py-1 mb-2 tracking-wider">
            {badgeText}
          </Badge>
          <h1 className="font-display text-4xl md:text-6xl tracking-wider text-micclub-gold">
            {title}
          </h1>
        </div>

        {/* Podio 3D gigante a pantalla completa */}
        <div className="grid grid-cols-3 gap-6 max-w-5xl mx-auto w-full items-end my-auto text-center">
          {/* 2° Lugar */}
          <div className="bg-micclub-card/80 border border-silver/40 rounded-2xl p-6 pt-10 shadow-2xl">
            <div className="text-5xl mb-2">🥈</div>
            <div className="font-display text-2xl md:text-3xl text-white truncate">{podium.second?.name || '—'}</div>
            {podium.second?.song && (
              <div className="text-xs text-micclub-text-muted mt-1 italic truncate">"{podium.second.song}"</div>
            )}
            <div className="font-display text-xl text-silver mt-2">{podium.second?.score || ''}</div>
          </div>

          {/* 1° Lugar (Centro, más alto) */}
          <div className="bg-gradient-to-b from-micclub-card to-micclub-card2 border-2 border-micclub-gold rounded-2xl p-8 pt-14 shadow-glow-gold scale-105">
            <div className="text-7xl mb-2 animate-bounce">👑</div>
            <div className="font-display text-3xl md:text-5xl text-micclub-gold font-bold truncate">
              {podium.first.name}
            </div>
            {podium.first.song && (
              <div className="text-base text-micclub-text-muted mt-1 italic truncate">"{podium.first.song}"</div>
            )}
            <div className="font-display text-2xl md:text-3xl text-micclub-gold-light font-bold mt-4">
              {podium.first.score}
            </div>
          </div>

          {/* 3° Lugar */}
          <div className="bg-micclub-card/80 border border-amber-700/40 rounded-2xl p-6 pt-8 shadow-2xl">
            <div className="text-4xl mb-2">🥉</div>
            <div className="font-display text-xl md:text-2xl text-white truncate">{podium.third?.name || '—'}</div>
            {podium.third?.song && (
              <div className="text-xs text-micclub-text-muted mt-1 italic truncate">"{podium.third.song}"</div>
            )}
            <div className="font-display text-lg text-amber-500 mt-2">{podium.third?.score || ''}</div>
          </div>
        </div>

        {/* Tabla adicional de clasificados si viene provista (para votos directos o votación especial) */}
        {rankingList && rankingList.length > 3 && (
          <div className="max-w-4xl mx-auto w-full bg-micclub-card/60 border border-micclub-border/40 rounded-xl p-3 mb-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {rankingList.slice(3, 7).map((item) => (
                <div key={item.rank} className="p-2 bg-micclub-card2 rounded-lg flex items-center justify-between">
                  <span className="text-micclub-text-muted">#{item.rank} {item.name}</span>
                  <span className="font-bold text-micclub-gold">{item.score}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="text-center text-xs text-micclub-text-dim">
          MIC CLUB · EMISIÓN OFICIAL EN ESCENARIO
        </div>
      </div>
    );
  }

  // 4. ARTISTAS INVITADOS A PANTALLA COMPLETA
  if (displayState.currentMode === 'guests') {
    return (
      <div className="fixed inset-0 bg-[#0A090D] p-12 flex flex-col justify-between z-50 select-none text-center">
        <div>
          <Badge variant="gold" className="text-sm px-4 py-1 mb-2">SHOW EN VIVO</Badge>
          <h1 className="font-display text-6xl gold-gradient-text tracking-wide">
            ARTISTAS INVITADOS
          </h1>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-8 my-auto max-w-4xl mx-auto">
          {guestList.map((g, idx) => (
            <div key={g.id} className="bg-micclub-card/90 border border-micclub-border p-8 rounded-3xl shadow-glow-gold min-w-[260px] text-center">
              <div className="text-5xl mb-3">🌟</div>
              <h3 className="font-display text-3xl text-white font-bold">{g.name}</h3>
              {g.songTitle && (
                <p className="text-sm text-micclub-gold-light mt-1 italic">"{g.songTitle}"</p>
              )}
            </div>
          ))}
        </div>

        <div className="text-xs text-micclub-text-dim">MIC CLUB · PRESENTACIÓN ESPECIAL</div>
      </div>
    );
  }

  // 5. LISTA DE PARTICIPANTES A PANTALLA COMPLETA
  if (displayState.currentMode === 'participants') {
    return (
      <div className="fixed inset-0 bg-[#0A090D] p-10 flex flex-col justify-between z-50 select-none">
        <div className="flex items-center justify-between pb-4 border-b border-micclub-border/40">
          <div>
            <h1 className="font-display text-4xl gold-gradient-text tracking-wide">PARTICIPANTES DE LA FECHA</h1>
            <p className="text-xs text-micclub-text-muted">{activeEvent?.name} · {partList.length} cantantes en competencia</p>
          </div>
          <Badge variant="gold">🔴 EN ESCENARIO</Badge>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 my-auto max-h-[75vh] overflow-y-auto">
          {partList.map((p, idx) => (
            <div key={p.id} className="p-3.5 bg-micclub-card/80 border border-micclub-border/40 rounded-xl flex items-center justify-between">
              <div>
                <div className="font-bold text-sm text-white">#{idx + 1} {p.name}</div>
                <div className="text-xs text-micclub-text-muted italic truncate max-w-[200px]">
                  {p.songTitle || 'Tema a confirmar'}
                </div>
              </div>
              {p.people > 0 && <Badge variant="gold">+{p.people}</Badge>}
            </div>
          ))}
        </div>

        <div className="text-center text-xs text-micclub-text-dim">MIC CLUB · CERTAMEN OFICIAL</div>
      </div>
    );
  }

  // 6. SALVAPANTALLAS TRIPLE & DUAL (Hoy + Histórico Temporada + Votaciones Especiales)
  if (displayState.currentMode === 'screensaver') {
    return (
      <div className="fixed inset-0 bg-[#0A090D] p-8 md:p-10 flex flex-col justify-between z-50 select-none">
        {/* Header Pantalla */}
        <div className="flex items-center justify-between pb-4 border-b border-micclub-border/40">
          <div>
            <h1 className="font-display text-3xl md:text-4xl gold-gradient-text tracking-widest">
              MIC CLUB · LAS ALAS DE MI VOZ
            </h1>
            <p className="text-xs text-micclub-text-muted">
              {activeEvent?.name} · {activeEvent?.venue || 'Stanley Bar'} · Salón en vivo
            </p>
          </div>
          <Badge variant="gold" className="text-xs px-3 py-1 animate-pulse">
            🔴 EN ESCENARIO
          </Badge>
        </div>

        {/* 3 Columnas de Resultados en Tiempo Real */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 my-auto">
          {/* COLUMNA 1: RESULTADOS DE LA FECHA DE HOY */}
          <div className="bg-micclub-card/70 border border-micclub-gold/40 p-5 rounded-2xl flex flex-col justify-between shadow-2xl">
            <div>
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-micclub-gold/30">
                <h2 className="font-display text-lg text-micclub-gold flex items-center gap-1.5">
                  <Trophy className="w-5 h-5" /> RESULTADOS DE HOY
                </h2>
                <Badge variant="gold">Fecha Actual</Badge>
              </div>

              <div className="flex flex-col gap-2.5">
                {rankedToday.slice(0, 5).map((p, idx) => (
                  <div key={p.id} className="flex items-center justify-between p-2.5 bg-micclub-card2 rounded-xl border border-micclub-border/40">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-display text-base font-bold text-micclub-gold w-5 text-center">
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-white truncate">{p.name}</div>
                        <div className="text-[10px] text-micclub-text-muted truncate">
                          {p.songTitle || 'En competencia'}
                        </div>
                      </div>
                    </div>
                    <span className="font-display text-base text-micclub-gold font-bold flex-shrink-0">
                      {scoresMap[p.id]?.totalScore || 0} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="text-[10px] text-micclub-text-dim text-center mt-3">
              Puntaje base + votos del público y jurado de la noche
            </div>
          </div>

          {/* COLUMNA 2: TABLA GENERAL DE LA TEMPORADA (HISTÓRICO ACUMULADO) */}
          <div className="bg-micclub-card/70 border border-micclub-purple/40 p-5 rounded-2xl flex flex-col justify-between shadow-2xl">
            <div>
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-micclub-purple/30">
                <h2 className="font-display text-lg text-micclub-purple-light flex items-center gap-1.5">
                  <Sparkles className="w-5 h-5" /> TABLA GENERAL TEMPORADA
                </h2>
                <Badge variant="purple">Mic Club Pts</Badge>
              </div>

              <div className="flex flex-col gap-2.5">
                {rankedSeason.slice(0, 5).map((p, idx) => (
                  <div key={p.id} className="flex items-center justify-between p-2.5 bg-micclub-card2 rounded-xl border border-micclub-border/40">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-display text-base font-bold text-micclub-purple-light w-5 text-center">
                        #{idx + 1}
                      </span>
                      <div className="font-bold text-xs text-white truncate">{p.name}</div>
                    </div>
                    <span className="font-display text-base text-micclub-purple-light font-bold flex-shrink-0">
                      {p.micclubPts || 0} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="text-[10px] text-micclub-text-dim text-center mt-3">
              Puntos acumulados en todas las fechas del certamen
            </div>
          </div>

          {/* COLUMNA 3: RESULTADOS VOTACIONES ESPECIALES O FLYER */}
          {specialLeaders.length > 0 ? (
            <div className="bg-micclub-card/70 border border-emerald-500/40 p-5 rounded-2xl flex flex-col justify-between shadow-2xl">
              <div>
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-emerald-500/30">
                  <h2 className="font-display text-lg text-emerald-400 flex items-center gap-1.5">
                    <Crown className="w-5 h-5" /> VOTACIONES ESPECIALES
                  </h2>
                  <Badge variant="emerald">Temáticas</Badge>
                </div>

                <div className="flex flex-col gap-2.5">
                  {specialLeaders.map((sl, idx) => (
                    <div key={idx} className="p-2.5 bg-micclub-card2 rounded-xl border border-micclub-border/40">
                      <div className="text-[10px] uppercase font-bold text-emerald-400 mb-0.5">
                        {sl.catLabel}
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="font-bold text-xs text-white truncate">{sl.leaderName}</div>
                        <span className="font-display text-sm text-emerald-300 font-bold">
                          {sl.count} votos
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="text-[10px] text-micclub-text-dim text-center mt-3">
                Candidatos de Mic Club y Karaoke Libre
              </div>
            </div>
          ) : activeEvent?.nextEventFlyer ? (
            <div className="bg-micclub-card/70 border border-micclub-border p-5 rounded-2xl flex flex-col justify-between shadow-2xl text-center">
              <h2 className="font-display text-lg text-micclub-gold mb-2 flex items-center justify-center gap-1.5">
                <Star className="w-5 h-5" /> PRÓXIMA FECHA ESPECIAL
              </h2>
              <img 
                src={activeEvent.nextEventFlyer} 
                alt="Flyer Próxima Fecha" 
                className="max-h-56 object-contain mx-auto rounded-xl shadow-lg border border-micclub-border"
              />
              <div className="text-[10px] text-micclub-text-muted mt-2">
                ¡Pedí tus entradas en la mesa con el staff!
              </div>
            </div>
          ) : (
            <div className="bg-micclub-card/70 border border-micclub-border p-5 rounded-2xl flex flex-col justify-center items-center text-center shadow-2xl">
              <QrCode className="w-16 h-16 text-micclub-gold mb-3 animate-pulse" />
              <h3 className="font-display text-lg text-white mb-1">¡VOTÁ DESDE TU MESA!</h3>
              <p className="text-xs text-micclub-text-muted max-w-xs">
                Escaneá el código QR ubicado en tu mesa para elegir a tus cantantes favoritos.
              </p>
            </div>
          )}
        </div>

        {/* Footer Marquee */}
        <div className="bg-micclub-card2/80 p-3 rounded-xl border border-micclub-border/40 text-center text-xs text-micclub-text-muted flex items-center justify-center gap-4">
          <span>🎤 MIC CLUB · Certamen en Vivo</span>
          <span>•</span>
          <span>Escaneá el QR en las mesas para pedir canciones y votar</span>
          <span>•</span>
          <span>{partList.length} cantantes participando</span>
        </div>
      </div>
    );
  }

  // 7. QR DE VOTACIÓN GIGANTE
  if (displayState.currentMode === 'qr_voting') {
    return (
      <div className="fixed inset-0 bg-[#0A090D] flex flex-col items-center justify-center p-8 z-50 text-center select-none">
        <Badge variant="purple" className="text-sm px-4 py-1 mb-4">VOTACIÓN PÚBLICA</Badge>
        <h1 className="font-display text-6xl text-micclub-gold tracking-wider mb-2">
          ¡VOTÁ A TU FAVORITO!
        </h1>
        <p className="text-base text-micclub-text-muted mb-8 max-w-md">
          Abrí la cámara de tu celular y escaneá para ingresar a la votación en tiempo real.
        </p>

        <div className="p-8 bg-white rounded-3xl shadow-glow-gold mb-6">
          <QrCode className="w-64 h-64 text-black" />
        </div>

        <p className="font-display text-2xl text-micclub-gold-light tracking-widest">
          1 VOTO POR DISPOSITIVO
        </p>
      </div>
    );
  }

  // 8. STANDBY POR DEFECTO
  return (
    <div className="fixed inset-0 bg-[#0A090D] flex flex-col items-center justify-center p-8 z-50 text-center select-none">
      <div className="w-24 h-24 rounded-full bg-micclub-gold/10 border-2 border-micclub-gold flex items-center justify-center mb-6 shadow-glow-gold animate-pulse">
        <Trophy className="w-12 h-12 text-micclub-gold" />
      </div>
      <h1 className="font-display text-7xl gold-gradient-text tracking-widest mb-2">
        MIC CLUB
      </h1>
      <p className="text-sm text-micclub-text-muted tracking-wider uppercase mb-8">
        Las Alas de Mi Voz · Esperando señal del show...
      </p>

      <button onClick={onExit} className="text-xs text-micclub-text-dim hover:text-white">
        Salir de modo TV
      </button>
    </div>
  );
}
export default BarScreenPage;
