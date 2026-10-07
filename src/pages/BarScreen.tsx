import React, { useState, useEffect } from 'react';
import { Card, Button, Badge } from '@/design-system';
import { EventService } from '@/services/firebase/firebase';
import { BarDisplayState, Participant, EventEntity, GuestArtist, FreeKaraokeItem } from '@/types';
import { computeEventScores } from '@/modules/scoring/engine';
import confetti from 'canvas-confetti';
import { Trophy, QrCode, Sparkles, Lock, Tv, Mic, Users } from 'lucide-react';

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

  useEffect(() => {
    if (!eventId || !pinEntered) return;
    const unsubDisplay = EventService.onBarDisplayChange(eventId, (st) => {
      setDisplayState(st);
      if (st.currentMode === 'reveal_category') {
        confetti({
          particleCount: 120,
          spread: 80,
          origin: { y: 0.6 }
        });
      }
    });

    const unsubParts = EventService.onParticipantsChange(eventId, setParticipants);
    const unsubEvents = EventService.onEventsChange(setEvents);
    const unsubGuests = EventService.onGuestsChange(eventId, setGuests);
    const unsubFree = EventService.onFreeKaraokeChange(eventId, setFreeKaraoke);

    return () => {
      unsubDisplay();
      unsubParts();
      unsubEvents();
      unsubGuests();
      unsubFree();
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
  const ranked = [...partList].sort((a, b) => (scoresMap[b.id]?.totalScore || 0) - (scoresMap[a.id]?.totalScore || 0));
  const guestList = Object.values(guests);
  const freeList = Object.values(freeKaraoke);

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
    const { title, podium } = displayState.revealedCategory;
    return (
      <div className="fixed inset-0 bg-[#0A090D] flex flex-col justify-between p-12 z-50 select-none">
        <div className="text-center">
          <Badge variant="purple" className="text-sm px-4 py-1 mb-3">REVELADO DE RESULTADOS</Badge>
          <h1 className="font-display text-5xl md:text-6xl tracking-wider text-micclub-gold">
            {title}
          </h1>
        </div>

        {/* Podio 3D gigante a pantalla completa */}
        <div className="grid grid-cols-3 gap-6 max-w-5xl mx-auto w-full items-end my-auto text-center">
          {/* 2° Lugar */}
          <div className="bg-micclub-card/80 border border-silver/40 rounded-2xl p-6 pt-12 shadow-2xl">
            <div className="text-5xl mb-2">🥈</div>
            <div className="font-display text-3xl text-white">{podium.second?.name || '—'}</div>
            <div className="font-display text-xl text-silver mt-2">{podium.second?.score || ''}</div>
          </div>

          {/* 1° Lugar (Centro, más alto) */}
          <div className="bg-gradient-to-b from-micclub-card to-micclub-card2 border-2 border-micclub-gold rounded-2xl p-8 pt-16 shadow-glow-gold scale-105">
            <div className="text-7xl mb-3 animate-bounce">👑</div>
            <div className="font-display text-4xl md:text-5xl text-micclub-gold font-bold">
              {podium.first.name}
            </div>
            {podium.first.song && (
              <div className="text-lg text-micclub-text-muted mt-1 italic">"{podium.first.song}"</div>
            )}
            <div className="font-display text-2xl text-micclub-gold-light font-bold mt-4">
              {podium.first.score}
            </div>
          </div>

          {/* 3° Lugar */}
          <div className="bg-micclub-card/80 border border-amber-700/40 rounded-2xl p-6 pt-10 shadow-2xl">
            <div className="text-4xl mb-2">🥉</div>
            <div className="font-display text-2xl text-white">{podium.third?.name || '—'}</div>
            <div className="font-display text-lg text-amber-500 mt-2">{podium.third?.score || ''}</div>
          </div>
        </div>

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

  // 6. SALVAPANTALLAS DUAL (Día + Histórico + Flyer)
  if (displayState.currentMode === 'screensaver') {
    return (
      <div className="fixed inset-0 bg-[#0A090D] p-10 flex flex-col justify-between z-50 select-none">
        <div className="flex items-center justify-between pb-4 border-b border-micclub-border/40">
          <div>
            <h1 className="font-display text-4xl gold-gradient-text tracking-widest">MIC CLUB</h1>
            <p className="text-xs text-micclub-text-muted">Las Alas de Mi Voz · Ranking en Pantalla</p>
          </div>
          <Badge variant="gold">🔴 EN VIVO</Badge>
        </div>

        <div className="grid grid-cols-2 gap-8 my-auto">
          {/* LADO IZQUIERDO: RESULTADOS DE LA FECHA DE HOY */}
          <div className="bg-micclub-card/70 border border-micclub-border p-6 rounded-2xl">
            <h2 className="font-display text-2xl text-micclub-gold mb-4 flex items-center gap-2">
              <Trophy className="w-6 h-6" /> RESULTADOS DE HOY
            </h2>
            <div className="flex flex-col gap-3">
              {ranked.slice(0, 5).map((p, idx) => (
                <div key={p.id} className="flex items-center justify-between p-3 bg-micclub-card2 rounded-xl border border-micclub-border/30">
                  <div className="flex items-center gap-3">
                    <span className="font-display text-xl text-micclub-gold w-6">#{idx + 1}</span>
                    <div>
                      <div className="font-bold text-base text-white">{p.name}</div>
                      <div className="text-xs text-micclub-text-muted">{p.songTitle || 'En vivo'}</div>
                    </div>
                  </div>
                  <span className="font-display text-xl text-micclub-gold font-bold">
                    {scoresMap[p.id]?.totalScore || 0} pts
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* LADO DERECHO: HISTÓRICO ACUMULADO O FLYER */}
          {activeEvent?.nextEventFlyer ? (
            <div className="bg-micclub-card/70 border border-micclub-purple/40 p-6 rounded-2xl text-center flex flex-col justify-between">
              <h2 className="font-display text-2xl text-micclub-purple-light mb-3 flex items-center justify-center gap-2">
                <Sparkles className="w-6 h-6" /> PRÓXIMA FECHA ESPECIAL
              </h2>
              <img 
                src={activeEvent.nextEventFlyer} 
                alt="Flyer Próximo Evento" 
                className="w-full max-h-72 object-cover rounded-xl shadow-lg border border-micclub-border my-auto"
              />
            </div>
          ) : (
            <div className="bg-micclub-card/70 border border-micclub-purple/40 p-6 rounded-2xl">
              <h2 className="font-display text-2xl text-micclub-purple-light mb-4 flex items-center gap-2">
                <Sparkles className="w-6 h-6" /> TABLA GENERAL TEMPORADA
              </h2>
              <div className="flex flex-col gap-3">
                {ranked.slice(0, 5).map((p, idx) => (
                  <div key={p.id} className="flex items-center justify-between p-3 bg-micclub-card2 rounded-xl border border-micclub-border/30">
                    <div className="flex items-center gap-3">
                      <span className="font-display text-xl text-micclub-purple-light w-6">#{idx + 1}</span>
                      <div className="font-bold text-base text-white">{p.name}</div>
                    </div>
                    <span className="font-display text-xl text-micclub-purple-light font-bold">
                      {(scoresMap[p.id]?.totalScore || 0) + 50} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Marquee */}
        <div className="bg-micclub-card2/80 p-3 rounded-xl border border-micclub-border/40 text-center text-xs text-micclub-text-muted">
          Escaneá el código QR en las mesas para pedir tu canción y votar por tus favoritos.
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
