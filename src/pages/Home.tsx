import React, { useState, useEffect, useMemo } from 'react';
import { Card, Button, Badge } from '@/design-system';
import { EventService } from '@/services/firebase/firebase';
import { EventEntity, Participant, HistoryItem } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { 
  Trophy, Mic, Calendar, MapPin, Clock, Users, Sparkles, 
  ChevronDown, ChevronUp, Lock, Check, Music, Star, 
  Award, Flame, Search, ArrowRight, LogIn, Crown, Heart, Radio
} from 'lucide-react';

// Imagen de fondo predeterminada para eventos sin flyer
const DEFAULT_EVENT_IMAGE = 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=800&auto=format&fit=crop&q=80';

// Avatar genérico para participantes (preparado para foto real)
function ParticipantAvatar({
  name,
  photoUrl,
  size = 'md',
  className = ''
}: {
  name: string;
  photoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const initials = useMemo(() => {
    if (!name) return 'MC';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  }, [name]);

  const sizeClasses = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-14 h-14 text-base'
  };

  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={name}
        className={`${sizeClasses[size]} rounded-full object-cover border border-micclub-gold/60 shadow-md ${className}`}
      />
    );
  }

  return (
    <div 
      className={`${sizeClasses[size]} rounded-full bg-gradient-to-tr from-purple-900 via-neutral-900 to-amber-700/80 border border-micclub-gold/50 flex items-center justify-center font-bold text-white shadow-md relative overflow-hidden shrink-0 select-none ${className}`}
      title={name}
    >
      <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
      <span className="relative z-10 font-display tracking-wider text-micclub-gold">
        {initials}
      </span>
    </div>
  );
}

export function HomePage({
  onNavigate,
  selectedEventId,
  onSelectEvent
}: {
  onNavigate: (page: string) => void;
  selectedEventId: string;
  onSelectEvent: (id: string) => void;
}) {
  const { user, isLoggedIn, isParticipant, isAdmin, openLoginModal } = useAuth();

  // Estados de datos en Firebase
  const [events, setEvents] = useState<Record<string, EventEntity>>({});
  const [allParticipants, setAllParticipants] = useState<Record<string, Participant>>({});
  const [historyRecords, setHistoryRecords] = useState<Record<string, HistoryItem>>({});

  // Estados de interfaz
  const [isRankingExpanded, setIsRankingExpanded] = useState(false);
  const [rankingSearch, setRankingSearch] = useState('');
  const [selectedOpenEventId, setSelectedOpenEventId] = useState<string>('');
  const [historyCategory, setHistoryCategory] = useState<'podio' | 'voz' | 'presencia' | 'publico' | 'especial'>('podio');

  // 1. Escuchar eventos
  useEffect(() => {
    const unsub = EventService.onEventsChange((all) => {
      setEvents(all);
      const keys = Object.keys(all);
      if (keys.length > 0) {
        if (!selectedEventId || !all[selectedEventId]) {
          onSelectEvent(keys[0]);
        }
        if (!selectedOpenEventId || !all[selectedOpenEventId]) {
          setSelectedOpenEventId(keys[0]);
        }
      }
    });
    return () => unsub();
  }, [selectedEventId]);

  // 2. Escuchar todos los participantes de la comunidad para el Ranking MicClub
  useEffect(() => {
    const unsub = EventService.onParticipantsChange('event1', (parts) => {
      setAllParticipants(parts);
    });
    return () => unsub();
  }, []);

  // 3. Escuchar historial para los resultados del último Mic Club
  useEffect(() => {
    const unsub = EventService.onHistoryChange((hist) => {
      setHistoryRecords(hist);
    });
    return () => unsub();
  }, []);

  // Lista de eventos próximos
  const upcomingEvents = useMemo(() => {
    const list = Object.values(events);
    if (list.length === 0) {
      return [{
        id: 'event1',
        name: 'Que personaje! Tu otro yo',
        date: '09/10/2026',
        time: '21:00 hs',
        venue: 'Stanley Bar',
        capacity: 80,
        status: 'open_registration' as const,
        nextEventFlyer: '',
        activeModules: { contestants: true, freeKaraoke: true, officialVoting: true, specialVotes: true, jury: true },
        createdAt: Date.now(),
        updatedAt: Date.now()
      }];
    }
    return list;
  }, [events]);

  // Fechas abiertas para anotarse
  const openEvents = useMemo(() => {
    return upcomingEvents.filter(ev => ev.status !== 'archived' && ev.status !== 'finished');
  }, [upcomingEvents]);

  // Ranking general de puntos MicClub
  const leaderboard = useMemo(() => {
    const list = Object.values(allParticipants);
    return list
      .map(p => ({
        id: p.id,
        name: p.name || 'Cantante Mic Club',
        email: p.email || '',
        micclubPts: p.micclubPts ?? 0,
        whatsapp: p.whatsapp || ''
      }))
      .sort((a, b) => b.micclubPts - a.micclubPts);
  }, [allParticipants]);

  // Filtrado de búsqueda en ranking
  const filteredLeaderboard = useMemo(() => {
    if (!rankingSearch.trim()) return leaderboard;
    const q = rankingSearch.toLowerCase();
    return leaderboard.filter(p => p.name.toLowerCase().includes(q));
  }, [leaderboard, rankingSearch]);

  const displayedRanking = isRankingExpanded ? filteredLeaderboard : filteredLeaderboard.slice(0, 10);

  // Obtener último evento del historial con datos
  const lastEventHistory = useMemo(() => {
    const records = Object.entries(historyRecords)
      .map(([key, item]) => ({ key, ...item }))
      .filter(item => item.participants && Object.keys(item.participants).length > 0)
      .sort((a, b) => (Number(b.closedAt) || 0) - (Number(a.closedAt) || 0));

    if (records.length > 0) {
      return records[0];
    }
    return null;
  }, [historyRecords]);

  // Participantes del último evento procesados para categorías
  const lastEventResults = useMemo(() => {
    if (!lastEventHistory || !lastEventHistory.participants) return [];
    return Object.values(lastEventHistory.participants).map((p: any) => ({
      id: p.id || p.email,
      name: p.name || 'Participante',
      song: p.songTitle || p.song || 'Canción en vivo',
      eventMicclubPts: Number(p.eventMicclubPts ?? p.totalScore ?? 0),
      eventJuryTotal: Number(p.eventJuryTotal ?? (p.juryScoresSong ? 50 : 0)),
      eventVotesPublico: Number(p.eventVotesPublico ?? (Number(p.voteSong || 0) + Number(p.votePerf || 0))),
      voteSong: Number(p.voteSong || 0),
      votePerf: Number(p.votePerf || 0),
      prizeSong: !!(p.prizeSong || p.prizePublicoSong),
      prizePerf: !!(p.prizePerf || p.prizePublicoPerf),
      prizeHinchada: !!p.prizeHinchada,
      prizeMesa: !!p.prizeMesa
    }));
  }, [lastEventHistory]);

  // Ranking clasificado por categoría para el último evento
  const categorizedResults = useMemo(() => {
    const list = [...lastEventResults];
    switch (historyCategory) {
      case 'podio':
        return list.sort((a, b) => b.eventMicclubPts - a.eventMicclubPts);
      case 'voz':
        return list.sort((a, b) => (b.voteSong + b.eventJuryTotal) - (a.voteSong + a.eventJuryTotal));
      case 'presencia':
        return list.sort((a, b) => (b.votePerf + (b.prizePerf ? 20 : 0)) - (a.votePerf + (a.prizePerf ? 20 : 0)));
      case 'publico':
        return list.sort((a, b) => b.eventVotesPublico - a.eventVotesPublico);
      case 'especial':
        return list.filter(p => p.prizeHinchada || p.prizeMesa || p.prizePerf || p.prizeSong)
          .concat(list.filter(p => !p.prizeHinchada && !p.prizeMesa && !p.prizePerf && !p.prizeSong));
      default:
        return list.sort((a, b) => b.eventMicclubPts - a.eventMicclubPts);
    }
  }, [lastEventResults, historyCategory]);

  // Manejo de clic en "Anotarse para el próximo Mic Club"
  const handleRegisterClick = () => {
    if (!isLoggedIn) {
      openLoginModal();
      return;
    }
    const targetEvent = selectedOpenEventId || (openEvents[0]?.id || 'event1');
    onSelectEvent(targetEvent);
    onNavigate('register');
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-5 pb-28 space-y-8 animate-fadeIn">
      
      {/* ─────────────────────────────────────────────────────────────
          1. HEADER PRINCIPAL Y ESTADO DE USUARIO
      ───────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between border-b border-micclub-border/60 pb-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl tracking-widest gold-gradient-text leading-tight">
            MIC CLUB
          </h1>
          <p className="text-xs text-micclub-text-muted">
            Las Alas de Mi Voz · La experiencia de karaoke en vivo
          </p>
        </div>

        {/* Badge o botón de estado */}
        <div>
          {isLoggedIn ? (
            <Badge variant={isAdmin ? 'purple' : 'gold'} className="py-1 px-3">
              {isAdmin ? '👑 ADMIN' : `🎤 ${user?.name?.split(' ')[0]}`}
            </Badge>
          ) : (
            <button
              onClick={openLoginModal}
              className="text-xs text-micclub-gold hover:underline flex items-center gap-1 font-semibold"
            >
              <LogIn className="w-3.5 h-3.5" /> Ingresar
            </button>
          )}
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          2. PRÓXIMAS FECHAS (Foto, Fecha, Lugar y Horario)
      ───────────────────────────────────────────────────────────── */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl sm:text-2xl text-white tracking-wide flex items-center gap-2">
            <Calendar className="w-5 h-5 text-micclub-gold" /> PRÓXIMAS FECHAS
          </h2>
          <span className="text-[11px] text-micclub-gold font-bold uppercase tracking-wider">
            {upcomingEvents.length} {upcomingEvents.length === 1 ? 'Fecha' : 'Fechas'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {upcomingEvents.map((ev) => {
            const flyerUrl = ev.nextEventFlyer || DEFAULT_EVENT_IMAGE;
            return (
              <div
                key={ev.id}
                className="group relative rounded-2xl overflow-hidden border border-micclub-border bg-micclub-card shadow-card hover:border-micclub-gold/60 transition-all duration-300"
              >
                {/* Imagen del evento */}
                <div className="relative h-44 sm:h-52 w-full overflow-hidden">
                  <img
                    src={flyerUrl}
                    alt={ev.name}
                    className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-micclub-card via-black/40 to-transparent" />
                  
                  {/* Badge de estado en la foto */}
                  <div className="absolute top-3 right-3">
                    <Badge variant={ev.status === 'live' ? 'emerald' : 'gold'}>
                      {ev.status === 'live' ? '🔴 EN VIVO' : '✨ INSCRIPCIONES ABIERTAS'}
                    </Badge>
                  </div>

                  {/* Título en la imagen */}
                  <div className="absolute bottom-3 left-3 right-3">
                    <h3 className="font-display text-2xl sm:text-3xl text-white drop-shadow-md leading-tight">
                      {ev.name}
                    </h3>
                  </div>
                </div>

                {/* Detalles: Fecha, Lugar y Horario */}
                <div className="p-4 grid grid-cols-3 gap-2 bg-gradient-to-b from-micclub-card to-micclub-card2 text-xs">
                  <div className="flex items-center gap-2 text-white">
                    <Calendar className="w-4 h-4 text-micclub-gold shrink-0" />
                    <div>
                      <div className="text-[10px] text-micclub-text-muted uppercase font-bold">Fecha</div>
                      <div className="font-semibold">{ev.date || 'Próximamente'}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-white">
                    <MapPin className="w-4 h-4 text-micclub-gold shrink-0" />
                    <div>
                      <div className="text-[10px] text-micclub-text-muted uppercase font-bold">Lugar</div>
                      <div className="font-semibold truncate">{ev.venue || 'Stanley Bar'}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-white">
                    <Clock className="w-4 h-4 text-micclub-gold shrink-0" />
                    <div>
                      <div className="text-[10px] text-micclub-text-muted uppercase font-bold">Horario</div>
                      <div className="font-semibold">{ev.time || '21:00'} hs</div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          3. BOTONES DE ACCIÓN PRINCIPALES
          - Acceder al Programa Oficial
          - Anotarse para el Próximo Mic Club (Apagado si no está logueado)
      ───────────────────────────────────────────────────────────── */}
      <section className="space-y-4 pt-2">
        {/* Selector de fecha para anotarse si hay más de una fecha abierta */}
        {openEvents.length > 1 && (
          <div className="p-3 rounded-xl bg-micclub-card2 border border-micclub-border flex items-center justify-between gap-3">
            <span className="text-xs text-micclub-text-muted flex items-center gap-1.5 font-medium">
              <Calendar className="w-3.5 h-3.5 text-micclub-gold" />
              Elegir fecha para anotarse:
            </span>
            <select
              value={selectedOpenEventId}
              onChange={(e) => setSelectedOpenEventId(e.target.value)}
              className="bg-micclub-card border border-micclub-border rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-micclub-gold font-bold"
            >
              {openEvents.map(ev => (
                <option key={ev.id} value={ev.id}>
                  {ev.name} ({ev.date})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Botón 1: Acceder al Programa Oficial */}
          <button
            onClick={() => onNavigate('program')}
            className="flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-xl font-bold text-sm bg-micclub-card2 text-white border border-micclub-border hover:border-micclub-gold/70 hover:shadow-glow-gold transition-all duration-200 active:scale-95"
          >
            <Music className="w-4 h-4 text-micclub-gold" />
            <span>Ver Programa Oficial</span>
            <ArrowRight className="w-4 h-4 text-micclub-text-muted ml-auto" />
          </button>

          {/* Botón 2: Anotarse para el próximo Mic Club */}
          {isLoggedIn ? (
            // ENCENDIDO: Logueado como participante o admin
            <button
              onClick={handleRegisterClick}
              className="gold-gradient-btn flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-xl font-bold text-sm text-black shadow-glow-gold transition-all duration-200 active:scale-95 hover:brightness-110"
            >
              <Mic className="w-4 h-4" />
              <span>Anotarse al Próximo Mic Club</span>
              <ArrowRight className="w-4 h-4 text-black ml-auto" />
            </button>
          ) : (
            // APAGADO: No logueado
            <button
              onClick={openLoginModal}
              title="Iniciá sesión para anotarte al evento"
              className="opacity-50 cursor-not-allowed bg-micclub-card2/50 text-micclub-text-dim border border-dashed border-micclub-border rounded-xl py-3.5 px-4 text-sm font-semibold flex items-center justify-center gap-2 transition-all hover:opacity-70"
            >
              <Lock className="w-4 h-4 text-micclub-text-dim" />
              <span>Anotarse al Próximo Mic Club</span>
              <span className="text-[10px] text-micclub-gold underline ml-auto font-normal">
                Ingresar
              </span>
            </button>
          )}
        </div>

        {/* Nota informativa si está apagado */}
        {!isLoggedIn && (
          <div className="p-2.5 rounded-lg bg-micclub-card2/80 border border-micclub-border/60 text-center">
            <p className="text-[11px] text-micclub-text-muted">
              🔒 El botón de anotarse se activa al iniciar sesión.{' '}
              <button 
                onClick={openLoginModal}
                className="text-micclub-gold font-bold underline hover:brightness-125"
              >
                Hacé clic acá para ingresar
              </button>
            </p>
          </div>
        )}
      </section>

      {/* ─────────────────────────────────────────────────────────────
          4. RANKING DE PUNTOS MICCLUB
          - Primeros 10 puestos por defecto
          - Ampliar y ver todos los puntajes
          - Foto genérica (preparada para foto real) + Nombre + Puntos
      ───────────────────────────────────────────────────────────── */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl sm:text-2xl text-white tracking-wide flex items-center gap-2">
              <Trophy className="w-5 h-5 text-micclub-gold" /> RANKING MICCLUB
            </h2>
            <p className="text-xs text-micclub-text-muted">
              Puntajes oficiales acumulados en la temporada
            </p>
          </div>

          <Badge variant="gold">
            {leaderboard.length} Cantantes
          </Badge>
        </div>

        {/* Buscador cuando el ranking está ampliado */}
        {isRankingExpanded && (
          <div className="relative">
            <Search className="w-4 h-4 text-micclub-text-dim absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Buscar participante por nombre..."
              value={rankingSearch}
              onChange={(e) => setRankingSearch(e.target.value)}
              className="w-full bg-micclub-card2 border border-micclub-border rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder:text-micclub-text-dim focus:outline-none focus:border-micclub-gold"
            />
          </div>
        )}

        {/* Tabla / Lista del Ranking */}
        <Card className="p-0 overflow-hidden border-micclub-border bg-micclub-card">
          <div className="divide-y divide-micclub-border/40">
            {displayedRanking.length === 0 ? (
              <div className="p-6 text-center text-xs text-micclub-text-dim">
                No se encontraron participantes con ese criterio.
              </div>
            ) : (
              displayedRanking.map((p, index) => {
                const rankNumber = index + 1;
                const isTop1 = rankNumber === 1;
                const isTop2 = rankNumber === 2;
                const isTop3 = rankNumber === 3;

                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between p-3.5 transition-colors ${
                      isTop1 
                        ? 'bg-gradient-to-r from-micclub-gold/10 via-transparent to-transparent' 
                        : 'hover:bg-white/[0.02]'
                    }`}
                  >
                    {/* Posición + Foto + Nombre */}
                    <div className="flex items-center gap-3">
                      {/* Puesto */}
                      <div className="w-7 text-center font-display text-base font-bold">
                        {isTop1 ? (
                          <span className="text-lg">👑</span>
                        ) : isTop2 ? (
                          <span className="text-lg">🥈</span>
                        ) : isTop3 ? (
                          <span className="text-lg">🥉</span>
                        ) : (
                          <span className="text-micclub-text-muted text-sm">{rankNumber}</span>
                        )}
                      </div>

                      {/* Foto genérica del participante */}
                      <ParticipantAvatar name={p.name} size="md" />

                      {/* Nombre y detalles */}
                      <div>
                        <div className="font-semibold text-sm text-white flex items-center gap-1.5">
                          <span>{p.name}</span>
                          {isTop1 && (
                            <span className="text-[10px] text-micclub-gold bg-micclub-gold/15 px-1.5 py-0.5 rounded font-bold uppercase">
                              Líder
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-micclub-text-muted">
                          Cantante Mic Club
                        </div>
                      </div>
                    </div>

                    {/* Puntos MicClub */}
                    <div className="text-right">
                      <div className="font-display text-base font-bold text-micclub-gold">
                        {p.micclubPts} pts
                      </div>
                      <div className="text-[9px] text-micclub-text-dim uppercase tracking-wider">
                        Mic Points
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Botón para Ampliar o Contraer Ranking */}
          {leaderboard.length > 10 && (
            <div className="p-3 border-t border-micclub-border/60 bg-micclub-card2 text-center">
              <button
                onClick={() => {
                  setIsRankingExpanded(!isRankingExpanded);
                  if (isRankingExpanded) setRankingSearch('');
                }}
                className="text-xs font-bold text-micclub-gold hover:text-white flex items-center justify-center gap-1.5 mx-auto transition-colors"
              >
                {isRankingExpanded ? (
                  <>
                    <ChevronUp className="w-4 h-4" /> Mostrar solo los primeros 10
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-4 h-4" /> Ver todos los puntajes ({leaderboard.length} cantantes)
                  </>
                )}
              </button>
            </div>
          )}
        </Card>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          5. RESULTADOS DEL ÚLTIMO MIC CLUB
          - Información de la última fecha
          - Alternar entre diferentes categorías
          - Podio general con cuántos puntos Mic sumó cada uno en esa fecha
      ───────────────────────────────────────────────────────────── */}
      {lastEventHistory && (
        <section className="space-y-4 pt-2">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="gray">EDICIÓN ANTERIOR</Badge>
              <span className="text-[11px] text-micclub-text-muted">
                {lastEventHistory.eventInfo?.date} · {lastEventHistory.eventInfo?.venue || 'Stanley Bar'}
              </span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl text-white tracking-wide">
              RESULTADOS DEL ÚLTIMO MIC CLUB
            </h2>
            <p className="text-xs text-micclub-gold font-semibold">
              {lastEventHistory.eventInfo?.name}
            </p>
          </div>

          {/* Selector de Categorías (Tabs) */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none">
            <button
              onClick={() => setHistoryCategory('podio')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                historyCategory === 'podio'
                  ? 'bg-micclub-gold text-black shadow-glow-gold'
                  : 'bg-micclub-card2 text-micclub-text-muted hover:text-white border border-micclub-border'
              }`}
            >
              🏆 Podio General (Puntos Mic)
            </button>

            <button
              onClick={() => setHistoryCategory('voz')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                historyCategory === 'voz'
                  ? 'bg-micclub-gold text-black shadow-glow-gold'
                  : 'bg-micclub-card2 text-micclub-text-muted hover:text-white border border-micclub-border'
              }`}
            >
              🎤 Mejor Voz / Afinación
            </button>

            <button
              onClick={() => setHistoryCategory('presencia')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                historyCategory === 'presencia'
                  ? 'bg-micclub-gold text-black shadow-glow-gold'
                  : 'bg-micclub-card2 text-micclub-text-muted hover:text-white border border-micclub-border'
              }`}
            >
              ✨ Presencia Escénica
            </button>

            <button
              onClick={() => setHistoryCategory('publico')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                historyCategory === 'publico'
                  ? 'bg-micclub-gold text-black shadow-glow-gold'
                  : 'bg-micclub-card2 text-micclub-text-muted hover:text-white border border-micclub-border'
              }`}
            >
              👥 Voto del Público
            </button>

            <button
              onClick={() => setHistoryCategory('especial')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                historyCategory === 'especial'
                  ? 'bg-micclub-gold text-black shadow-glow-gold'
                  : 'bg-micclub-card2 text-micclub-text-muted hover:text-white border border-micclub-border'
              }`}
            >
              🎭 Menciones y Premios
            </button>
          </div>

          {/* Podio Top 3 de la Categoría */}
          {categorizedResults.length >= 3 && (
            <div className="grid grid-cols-3 gap-2 text-center items-end pt-4 pb-2">
              {/* 2° Lugar */}
              <Card className="order-1 pt-5 pb-4 border-silver/40 bg-gradient-to-t from-micclub-card to-micclub-card2">
                <div className="text-xl mb-1">🥈</div>
                <ParticipantAvatar name={categorizedResults[1].name} size="sm" className="mx-auto mb-2" />
                <div className="font-bold text-xs truncate text-white">{categorizedResults[1].name}</div>
                <div className="text-[10px] text-micclub-text-muted truncate mb-2">{categorizedResults[1].song}</div>
                <div className="text-sm font-display text-micclub-gold font-bold">
                  {historyCategory === 'podio' 
                    ? `+${categorizedResults[1].eventMicclubPts} pts`
                    : historyCategory === 'publico'
                    ? `${categorizedResults[1].eventVotesPublico} votos`
                    : `${categorizedResults[1].eventMicclubPts} pts`}
                </div>
              </Card>

              {/* 1° Lugar */}
              <Card className="order-2 pt-7 pb-6 border-micclub-gold shadow-glow-gold bg-gradient-to-b from-micclub-card to-micclub-card2 relative">
                <div className="text-2xl mb-1">👑</div>
                <ParticipantAvatar name={categorizedResults[0].name} size="md" className="mx-auto mb-2 border-2 border-micclub-gold" />
                <div className="font-bold text-sm truncate text-micclub-gold">{categorizedResults[0].name}</div>
                <div className="text-[10px] text-micclub-text-muted truncate mb-2">{categorizedResults[0].song}</div>
                <div className="text-base font-display text-micclub-gold font-bold">
                  {historyCategory === 'podio' 
                    ? `+${categorizedResults[0].eventMicclubPts} pts`
                    : historyCategory === 'publico'
                    ? `${categorizedResults[0].eventVotesPublico} votos`
                    : `${categorizedResults[0].eventMicclubPts} pts`}
                </div>
              </Card>

              {/* 3° Lugar */}
              <Card className="order-3 pt-3 pb-3 border-amber-800/40 bg-gradient-to-t from-micclub-card to-micclub-card2">
                <div className="text-lg mb-1">🥉</div>
                <ParticipantAvatar name={categorizedResults[2].name} size="sm" className="mx-auto mb-2" />
                <div className="font-bold text-xs truncate text-white">{categorizedResults[2].name}</div>
                <div className="text-[10px] text-micclub-text-muted truncate mb-2">{categorizedResults[2].song}</div>
                <div className="text-sm font-display text-micclub-gold font-bold">
                  {historyCategory === 'podio' 
                    ? `+${categorizedResults[2].eventMicclubPts} pts`
                    : historyCategory === 'publico'
                    ? `${categorizedResults[2].eventVotesPublico} votos`
                    : `${categorizedResults[2].eventMicclubPts} pts`}
                </div>
              </Card>
            </div>
          )}

          {/* Lista completa de los resultados de esa fecha */}
          <Card className="p-0 border-micclub-border overflow-hidden">
            <div className="p-3 bg-black/40 border-b border-micclub-border text-xs font-bold text-micclub-text-muted flex justify-between">
              <span>Cantante y Canción</span>
              <span>{historyCategory === 'publico' ? 'Votos del bar' : 'Puntos sumados'}</span>
            </div>

            <div className="divide-y divide-micclub-border/40 max-h-80 overflow-y-auto">
              {categorizedResults.map((p, idx) => (
                <div key={p.id} className="p-3 flex items-center justify-between text-xs hover:bg-white/[0.02]">
                  <div className="flex items-center gap-2.5">
                    <span className="w-5 text-center font-display text-micclub-text-muted font-bold">
                      #{idx + 1}
                    </span>
                    <ParticipantAvatar name={p.name} size="sm" />
                    <div>
                      <div className="font-bold text-white">{p.name}</div>
                      <div className="text-[11px] text-micclub-text-muted italic">{p.song}</div>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="font-display text-sm font-bold text-micclub-gold">
                      {historyCategory === 'publico'
                        ? `${p.eventVotesPublico} votos`
                        : `+${p.eventMicclubPts} pts`}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </section>
      )}

    </div>
  );
}
