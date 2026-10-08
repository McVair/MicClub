import React, { useState, useEffect, useMemo } from 'react';
import { Card, Button, Badge } from '@/design-system';
import { EventService } from '@/services/firebase/firebase';
import { EventEntity, Participant, HistoryItem } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { 
  Trophy, Mic, Calendar, MapPin, Clock, Users, Sparkles, 
  ChevronDown, ChevronUp, Lock, Check, Music, Star, 
  Award, Flame, Search, ArrowRight, LogIn, Crown, Heart, 
  ChevronLeft, ChevronRight, PartyPopper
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

// Función helper: Ranking de Competencia Estándar ("1224") con empates
function computeCompetitionRanks<T>(
  items: T[], 
  getScore: (item: T) => number
): (T & { rank: number; isTied: boolean })[] {
  const sorted = [...items].sort((a, b) => getScore(b) - getScore(a));
  if (sorted.length === 0) return [];

  const scoreCounts: Record<number, number> = {};
  sorted.forEach(item => {
    const s = getScore(item);
    scoreCounts[s] = (scoreCounts[s] || 0) + 1;
  });

  const result: (T & { rank: number; isTied: boolean })[] = [];
  let currentRank = 1;

  for (let i = 0; i < sorted.length; i++) {
    const score = getScore(sorted[i]);
    if (i > 0 && score === getScore(sorted[i - 1])) {
      result.push({
        ...sorted[i],
        rank: result[i - 1].rank,
        isTied: true
      });
    } else {
      currentRank = i + 1;
      result.push({
        ...sorted[i],
        rank: currentRank,
        isTied: (scoreCounts[score] || 0) > 1
      });
    }
  }

  return result;
}

// Estilos de tonalidad para puestos en la tabla de posiciones
function getRankRowStyles(rank: number) {
  if (rank === 1) {
    return 'bg-gradient-to-r from-amber-500/20 via-amber-600/10 to-transparent border-l-4 border-l-micclub-gold';
  }
  if (rank === 2) {
    return 'bg-gradient-to-r from-slate-300/15 via-slate-400/10 to-transparent border-l-4 border-l-slate-300';
  }
  if (rank === 3) {
    return 'bg-gradient-to-r from-amber-800/25 via-amber-900/15 to-transparent border-l-4 border-l-amber-700';
  }
  return 'hover:bg-white/[0.02] border-l-4 border-l-transparent';
}

function getRankBadgeStyles(rank: number) {
  if (rank === 1) return 'text-micclub-gold font-bold';
  if (rank === 2) return 'text-slate-300 font-bold';
  if (rank === 3) return 'text-amber-500 font-bold';
  return 'text-micclub-text-muted';
}

// Tipos de categorías oficiales para los resultados
type OfficialCategoryKey = 
  | 'puntos_mic' 
  | 'perf_jurado' 
  | 'cancion_jurado' 
  | 'perf_publico' 
  | 'cancion_publico' 
  | 'hinchada';

interface OfficialCategoryDef {
  key: OfficialCategoryKey;
  label: string;
  shortLabel: string;
  icon: string;
  badgeSuffix: string;
}

const OFFICIAL_CATEGORIES: OfficialCategoryDef[] = [
  {
    key: 'puntos_mic',
    label: 'Puntos Mic Club',
    shortLabel: 'Puntos Mic Club (Fecha)',
    icon: '🏆',
    badgeSuffix: 'pts Mic'
  },
  {
    key: 'perf_jurado',
    label: 'Mejor Performance (Jurado)',
    shortLabel: 'Perf. Jurado',
    icon: '👑',
    badgeSuffix: 'pts Jurado'
  },
  {
    key: 'cancion_jurado',
    label: 'Mejor Canción (Jurado)',
    shortLabel: 'Canción Jurado',
    icon: '🎤',
    badgeSuffix: 'pts Jurado'
  },
  {
    key: 'perf_publico',
    label: 'Mejor Performance (Publico)',
    shortLabel: 'Perf. Público',
    icon: '✨',
    badgeSuffix: 'votos'
  },
  {
    key: 'cancion_publico',
    label: 'Mejor Canción (Publico)',
    shortLabel: 'Canción Público',
    icon: '🎵',
    badgeSuffix: 'votos'
  },
  {
    key: 'hinchada',
    label: 'Mejor Hinchada',
    shortLabel: 'Mejor Hinchada',
    icon: '👥',
    badgeSuffix: 'pts hinchada'
  }
];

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
  const [allSpecialVotes, setAllSpecialVotes] = useState<Record<string, any>>({});

  // Estados de interfaz para Ranking
  const [isRankingExpanded, setIsRankingExpanded] = useState(false);
  const [rankingSearch, setRankingSearch] = useState('');
  const [selectedOpenEventId, setSelectedOpenEventId] = useState<string>('');

  // Estados de navegación para Resultados
  const [selectedHistoryKey, setSelectedHistoryKey] = useState<string>('');
  const [selectedCategoryKey, setSelectedCategoryKey] = useState<OfficialCategoryKey>('puntos_mic');
  const [selectedSpecialCategory, setSelectedSpecialCategory] = useState<string>('');

  // 1. Escuchar eventos activos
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

  // 2. Escuchar todos los participantes para el Ranking MicClub
  useEffect(() => {
    const unsub = EventService.onParticipantsChange('event1', (parts) => {
      setAllParticipants(parts);
    });
    return () => unsub();
  }, []);

  // 3. Escuchar historial de eventos
  useEffect(() => {
    const unsub = EventService.onHistoryChange((hist) => {
      setHistoryRecords(hist);
      const histKeys = Object.keys(hist);
      if (histKeys.length > 0 && !selectedHistoryKey) {
        // Seleccionar por defecto el evento más reciente que tenga participantes
        const sorted = Object.entries(hist)
          .filter(([_, item]) => item.participants && Object.keys(item.participants).length > 0)
          .sort((a, b) => (Number(b[1].closedAt) || 0) - (Number(a[1].closedAt) || 0));
        if (sorted.length > 0) {
          setSelectedHistoryKey(sorted[0][0]);
        }
      }
    });
    return () => unsub();
  }, []);

  // 4. Escuchar todas las votaciones especiales
  useEffect(() => {
    const unsub = EventService.onAllSpecialVotesChange((votes) => {
      setAllSpecialVotes(votes);
    });
    return () => unsub();
  }, []);

  // Lista de eventos próximos para las tarjetas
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

  // Ranking general de puntos MicClub con regla estricta de empates ("1224")
  const leaderboard = useMemo(() => {
    const list = Object.values(allParticipants).map(p => ({
      id: p.id,
      name: p.name || 'Cantante Mic Club',
      email: p.email || '',
      micclubPts: p.micclubPts ?? 0,
      whatsapp: p.whatsapp || ''
    }));

    return computeCompetitionRanks(list, p => p.micclubPts);
  }, [allParticipants]);

  // Filtrado de búsqueda en ranking
  const filteredLeaderboard = useMemo(() => {
    if (!rankingSearch.trim()) return leaderboard;
    const q = rankingSearch.toLowerCase();
    return leaderboard.filter(p => p.name.toLowerCase().includes(q));
  }, [leaderboard, rankingSearch]);

  const displayedRanking = isRankingExpanded ? filteredLeaderboard : filteredLeaderboard.slice(0, 10);

  // Lista de TODOS los eventos disponibles para navegar resultados
  const availableHistoricalEvents = useMemo(() => {
    const list = Object.entries(historyRecords)
      .map(([key, item]) => ({
        key,
        name: item.eventInfo?.name || 'Fecha de Mic Club',
        date: item.eventInfo?.date || item.closedDate || 'Fecha cerrada',
        venue: item.eventInfo?.venue || 'Stanley Bar',
        participantsCount: item.participants ? Object.keys(item.participants).length : 0,
        participants: item.participants || {},
        specialVotes: (item as any).primaveraVotes || (item as any).specialVotes || null,
        closedAt: Number(item.closedAt) || 0
      }))
      .filter(e => e.participantsCount > 0)
      .sort((a, b) => b.closedAt - a.closedAt);

    return list;
  }, [historyRecords]);

  // Índice del evento seleccionado
  const currentEventIndex = useMemo(() => {
    const idx = availableHistoricalEvents.findIndex(e => e.key === selectedHistoryKey);
    return idx >= 0 ? idx : 0;
  }, [availableHistoricalEvents, selectedHistoryKey]);

  const currentHistoryEvent = useMemo(() => {
    return availableHistoricalEvents[currentEventIndex] || null;
  }, [availableHistoricalEvents, currentEventIndex]);

  // Navegación de Fechas (< Fecha >)
  const handlePrevEvent = () => {
    if (currentEventIndex < availableHistoricalEvents.length - 1) {
      setSelectedHistoryKey(availableHistoricalEvents[currentEventIndex + 1].key);
    }
  };

  const handleNextEvent = () => {
    if (currentEventIndex > 0) {
      setSelectedHistoryKey(availableHistoricalEvents[currentEventIndex - 1].key);
    }
  };

  // Navegación de Categorías (< Categoría >)
  const currentCatIndex = useMemo(() => {
    const idx = OFFICIAL_CATEGORIES.findIndex(c => c.key === selectedCategoryKey);
    return idx >= 0 ? idx : 0;
  }, [selectedCategoryKey]);

  const handlePrevCategory = () => {
    const prevIdx = currentCatIndex > 0 ? currentCatIndex - 1 : OFFICIAL_CATEGORIES.length - 1;
    setSelectedCategoryKey(OFFICIAL_CATEGORIES[prevIdx].key);
  };

  const handleNextCategory = () => {
    const nextIdx = currentCatIndex < OFFICIAL_CATEGORIES.length - 1 ? currentCatIndex + 1 : 0;
    setSelectedCategoryKey(OFFICIAL_CATEGORIES[nextIdx].key);
  };

  // Cálculo de puntajes por categoría para los participantes del evento seleccionado
  const computedCategoryResults = useMemo(() => {
    if (!currentHistoryEvent || !currentHistoryEvent.participants) return [];

    const rawParts = Object.values(currentHistoryEvent.participants);

    return rawParts.map((p: any) => {
      const name = p.name || 'Participante';
      const song = p.songTitle || p.song || 'Canción en vivo';

      // 1. Puntos Mic Club de la fecha
      let puntosMic = Number(p.eventMicclubPts ?? p.totalScore ?? 0);
      if (puntosMic === 0) {
        const j = Number(p.eventJuryTotal || 0);
        const pub = Number(p.eventVotesPublico || (Number(p.voteSong || 0) + Number(p.votePerf || 0)));
        puntosMic = j + pub + Number(p.extraPts || 0);
      }

      // 2. Mejor Performance (Jurado)
      let perfJurado = 0;
      if (p.juryScoresPerf && typeof p.juryScoresPerf === 'object') {
        Object.values(p.juryScoresPerf).forEach((j: any) => {
          if (j && typeof j === 'object') {
            Object.values(j).forEach((v: any) => {
              perfJurado += Number(v) || 0;
            });
          } else if (typeof j === 'number') {
            perfJurado += j;
          }
        });
      }
      if (perfJurado === 0 && p.prizePerf) perfJurado = 25;

      // 3. Mejor Canción (Jurado)
      let cancionJurado = 0;
      if (p.juryScoresSong && typeof p.juryScoresSong === 'object') {
        Object.values(p.juryScoresSong).forEach((j: any) => {
          if (j && typeof j === 'object') {
            Object.values(j).forEach((v: any) => {
              cancionJurado += Number(v) || 0;
            });
          } else if (typeof j === 'number') {
            cancionJurado += j;
          }
        });
      }
      if (cancionJurado === 0 && p.prizeSong) cancionJurado = 25;

      // 4. Mejor Performance (Público)
      const perfPublico = Number(p.votePerf || 0) + (p.prizePublicoPerf ? 10 : 0);

      // 5. Mejor Canción (Público)
      const cancionPublico = Number(p.voteSong || 0) + (p.prizePublicoSong ? 10 : 0);

      // 6. Mejor Hinchada
      let hinchadaJury = 0;
      if (p.juryScoresHinchada && typeof p.juryScoresHinchada === 'object') {
        Object.values(p.juryScoresHinchada).forEach((j: any) => {
          if (j && typeof j === 'object') {
            Object.values(j).forEach((v: any) => {
              hinchadaJury += Number(v) || 0;
            });
          } else if (typeof j === 'number') {
            hinchadaJury += j;
          }
        });
      }
      const people = Number(p.people || 0);
      const hinchadaPrize = p.prizeHinchada ? 10 : 0;
      const hinchada = hinchadaJury + people + hinchadaPrize;

      return {
        id: p.id || p.email,
        name,
        song,
        scores: {
          puntos_mic: puntosMic,
          perf_jurado: perfJurado,
          cancion_jurado: cancionJurado,
          perf_publico: perfPublico,
          cancion_publico: cancionPublico,
          hinchada: hinchada
        }
      };
    });
  }, [currentHistoryEvent]);

  // Lógica estricta de EMPATES ("1224") para la categoría seleccionada
  const { rank1, rank2, rank3, allRanked, activeDef } = useMemo(() => {
    const activeDef = OFFICIAL_CATEGORIES.find(c => c.key === selectedCategoryKey) || OFFICIAL_CATEGORIES[0];

    // Aplicar función de ranking de competencia con regla de empates
    const rankedWithCompetitionRule = computeCompetitionRanks(
      computedCategoryResults,
      p => p.scores[selectedCategoryKey]
    );

    // Filtrar participantes para podio (solo con puntaje mayor a 0)
    const validPodium = rankedWithCompetitionRule.filter(p => p.scores[selectedCategoryKey] > 0);

    const rank1 = validPodium.filter(p => p.rank === 1);
    // Encontrar el rango del segundo grupo (el menor rank > 1)
    const secondRanks = validPodium.filter(p => p.rank > 1);
    const minRank2 = secondRanks.length > 0 ? Math.min(...secondRanks.map(p => p.rank)) : null;
    const rank2 = minRank2 !== null ? validPodium.filter(p => p.rank === minRank2) : [];

    // Encontrar el rango del tercer grupo
    const thirdRanks = validPodium.filter(p => minRank2 !== null && p.rank > minRank2);
    const minRank3 = thirdRanks.length > 0 ? Math.min(...thirdRanks.map(p => p.rank)) : null;
    const rank3 = minRank3 !== null ? validPodium.filter(p => p.rank === minRank3) : [];

    return { rank1, rank2, rank3, allRanked: rankedWithCompetitionRule, activeDef };
  }, [computedCategoryResults, selectedCategoryKey]);

  // Votaciones especiales asociadas ESTRICTAMENTE a la fecha seleccionada
  const specialVotesData = useMemo(() => {
    if (!currentHistoryEvent) return null;

    let eventVotes = currentHistoryEvent.specialVotes;

    // Si no está embebido en el objeto, verificar si la fecha coincide con la edición donde se registraron votos en settings (Primavera / Humboldt)
    if (!eventVotes) {
      const isPrimaveraDate = 
        currentHistoryEvent.name.toLowerCase().includes('primavera') ||
        currentHistoryEvent.date.includes('09/2026') ||
        currentHistoryEvent.date.includes('11/09') ||
        currentHistoryEvent.date.includes('18/09');
      
      if (isPrimaveraDate && allSpecialVotes['event1']) {
        eventVotes = allSpecialVotes['event1'];
      }
    }

    if (!eventVotes || typeof eventVotes !== 'object' || Object.keys(eventVotes).length === 0) {
      return null;
    }

    // Calcular conteo por categoría
    const tallies: Record<string, Record<string, number>> = {};
    Object.values(eventVotes).forEach((v: any) => {
      if (!v || typeof v !== 'object') return;
      Object.entries(v).forEach(([catKey, nominee]: [string, any]) => {
        if (catKey === 'updatedAt' || !nominee || typeof nominee !== 'string') return;
        const cleanNominee = nominee.trim();
        if (!tallies[catKey]) tallies[catKey] = {};
        tallies[catKey][cleanNominee] = (tallies[catKey][cleanNominee] || 0) + 1;
      });
    });

    const categories = Object.keys(tallies);
    if (categories.length === 0) return null;

    return { tallies, categories };
  }, [currentHistoryEvent, allSpecialVotes]);

  // Categoría especial activa (por defecto la primera si no está seleccionada)
  const currentSpecialCatKey = useMemo(() => {
    if (!specialVotesData) return '';
    if (selectedSpecialCategory && specialVotesData.categories.includes(selectedSpecialCategory)) {
      return selectedSpecialCategory;
    }
    return specialVotesData.categories[0] || '';
  }, [specialVotesData, selectedSpecialCategory]);

  // Lógica de empates ("1224") para la categoría especial activa
  const specialCategoryRanking = useMemo(() => {
    if (!specialVotesData || !currentSpecialCatKey) return { rank1: [], rank2: [], rank3: [], fullList: [] };

    const counts = specialVotesData.tallies[currentSpecialCatKey] || {};
    const rawList = Object.entries(counts).map(([name, votes]) => ({ name, votes }));

    const ranked = computeCompetitionRanks(rawList, s => s.votes);
    const valid = ranked.filter(s => s.votes > 0);

    const rank1 = valid.filter(s => s.rank === 1);
    const secondGroup = valid.filter(s => s.rank > 1);
    const minRank2 = secondGroup.length > 0 ? Math.min(...secondGroup.map(s => s.rank)) : null;
    const rank2 = minRank2 !== null ? valid.filter(s => s.rank === minRank2) : [];

    const thirdGroup = valid.filter(s => minRank2 !== null && s.rank > minRank2);
    const minRank3 = thirdGroup.length > 0 ? Math.min(...thirdGroup.map(s => s.rank)) : null;
    const rank3 = minRank3 !== null ? valid.filter(s => s.rank === minRank3) : [];

    return { rank1, rank2, rank3, fullList: ranked };
  }, [specialVotesData, currentSpecialCatKey]);

  const formatSpecialCatName = (cat: string) => {
    switch (cat.toLowerCase()) {
      case 'rey': return '👑 Rey del Mic Club';
      case 'reina': return '👸 Reina del Mic Club';
      case 'outfit': return '👗 Mejor Outfit / Look';
      case 'mejor_disfraz': return '🎭 Mejor Disfraz';
      case 'personaje': return '✨ Mejor Personaje';
      default: return `✨ ${cat.charAt(0).toUpperCase() + cat.slice(1)}`;
    }
  };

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
                  
                  {/* Badge de estado */}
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
            <button
              onClick={handleRegisterClick}
              className="gold-gradient-btn flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-xl font-bold text-sm text-black shadow-glow-gold transition-all duration-200 active:scale-95 hover:brightness-110"
            >
              <Mic className="w-4 h-4" />
              <span>Anotarse al Próximo Mic Club</span>
              <ArrowRight className="w-4 h-4 text-black ml-auto" />
            </button>
          ) : (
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
          4. RANKING DE PUNTOS MICCLUB (Con Regla 1224 y Tonalidades)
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

        {/* Tabla / Lista del Ranking con Tonalidades Dorada / Plateada / Bronce */}
        <Card className="p-0 overflow-hidden border-micclub-border bg-micclub-card">
          <div className="divide-y divide-micclub-border/40">
            {displayedRanking.length === 0 ? (
              <div className="p-6 text-center text-xs text-micclub-text-dim">
                No se encontraron participantes con ese criterio.
              </div>
            ) : (
              displayedRanking.map((p) => {
                const rankStyles = getRankRowStyles(p.rank);
                const badgeStyles = getRankBadgeStyles(p.rank);

                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between p-3.5 transition-colors ${rankStyles}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-7 text-center font-display text-base font-bold">
                        {p.rank === 1 ? (
                          <span className="text-lg">👑</span>
                        ) : p.rank === 2 ? (
                          <span className="text-lg">🥈</span>
                        ) : p.rank === 3 ? (
                          <span className="text-lg">🥉</span>
                        ) : (
                          <span className={badgeStyles}>{p.rank}</span>
                        )}
                      </div>

                      <ParticipantAvatar name={p.name} size="md" />

                      <div>
                        <div className="font-semibold text-sm text-white flex items-center gap-1.5">
                          <span>{p.name}</span>
                          {p.rank === 1 && (
                            <span className="text-[10px] text-micclub-gold bg-micclub-gold/15 px-1.5 py-0.5 rounded font-bold uppercase">
                              Líder
                            </span>
                          )}
                          {p.isTied && (
                            <span className="text-[9px] text-micclub-gold/80 bg-micclub-gold/10 px-1 rounded font-medium">
                              (empate #{p.rank})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-micclub-text-muted">
                          Cantante Mic Club
                        </div>
                      </div>
                    </div>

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
          5. RESULTADOS DE LOS SHOWS
          - Navegación entre fechas: < Fecha >
          - Navegación entre categorías: < Categoría >
          - Podio UNIFICADO si coinciden participantes
          - Tabla con tonalidad dorada / plateada / bronce
      ───────────────────────────────────────────────────────────── */}
      {currentHistoryEvent && (
        <section className="space-y-4 pt-2">
          
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-micclub-gold block mb-1">
              HISTORIAL & EDICIONES
            </span>
            <h2 className="font-display text-xl sm:text-2xl text-white tracking-wide">
              RESULTADOS DE LOS SHOWS
            </h2>
          </div>

          {/* NAVEGADOR DE FECHAS: < Fecha > */}
          <div className="flex items-center justify-between bg-micclub-card2 border border-micclub-border rounded-2xl p-2 sm:p-2.5 shadow-md">
            <button
              onClick={handlePrevEvent}
              disabled={currentEventIndex >= availableHistoricalEvents.length - 1}
              className="p-2 sm:px-3 sm:py-2 rounded-xl bg-micclub-card text-micclub-gold hover:bg-micclub-gold hover:text-black border border-micclub-border/60 disabled:opacity-30 disabled:pointer-events-none transition-all flex items-center gap-1 text-xs font-bold shrink-0"
              title="Fecha Anterior"
            >
              <ChevronLeft className="w-5 h-5" />
              <span className="hidden sm:inline">Anterior</span>
            </button>

            <div className="text-center px-2 flex-1 min-w-0">
              <div className="text-[10px] text-micclub-text-muted uppercase font-bold tracking-wider">
                Fecha {availableHistoricalEvents.length - currentEventIndex} de {availableHistoricalEvents.length}
              </div>
              <div className="font-display text-base sm:text-xl text-white truncate drop-shadow-sm">
                {currentHistoryEvent.name}
              </div>
              <div className="text-[11px] text-micclub-gold font-medium truncate">
                {currentHistoryEvent.date} · {currentHistoryEvent.venue} ({currentHistoryEvent.participantsCount} cantantes)
              </div>
            </div>

            <button
              onClick={handleNextEvent}
              disabled={currentEventIndex <= 0}
              className="p-2 sm:px-3 sm:py-2 rounded-xl bg-micclub-card text-micclub-gold hover:bg-micclub-gold hover:text-black border border-micclub-border/60 disabled:opacity-30 disabled:pointer-events-none transition-all flex items-center gap-1 text-xs font-bold shrink-0"
              title="Fecha Siguiente"
            >
              <span className="hidden sm:inline">Siguiente</span>
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* NAVEGADOR DE CATEGORÍAS: < Categoría > */}
          <div className="flex items-center justify-between bg-micclub-card2 border border-micclub-border rounded-2xl p-2 sm:p-2.5 shadow-md">
            <button
              onClick={handlePrevCategory}
              className="p-2 sm:px-3 sm:py-2 rounded-xl bg-micclub-card text-micclub-gold hover:bg-micclub-gold hover:text-black border border-micclub-border/60 transition-all flex items-center gap-1 text-xs font-bold shrink-0"
              title="Categoría Anterior"
            >
              <ChevronLeft className="w-5 h-5" />
              <span className="hidden sm:inline">Anterior</span>
            </button>

            <div className="text-center px-2 flex-1 min-w-0">
              <div className="text-[10px] text-micclub-text-muted uppercase font-bold tracking-wider">
                Categoría {currentCatIndex + 1} de {OFFICIAL_CATEGORIES.length}
              </div>
              <div className="font-display text-base sm:text-xl text-micclub-gold truncate drop-shadow-sm flex items-center justify-center gap-2">
                <span>{activeDef.icon}</span>
                <span>{activeDef.label}</span>
              </div>
              <div className="text-[11px] text-micclub-text-dim">
                {activeDef.shortLabel}
              </div>
            </div>

            <button
              onClick={handleNextCategory}
              className="p-2 sm:px-3 sm:py-2 rounded-xl bg-micclub-card text-micclub-gold hover:bg-micclub-gold hover:text-black border border-micclub-border/60 transition-all flex items-center gap-1 text-xs font-bold shrink-0"
              title="Categoría Siguiente"
            >
              <span className="hidden sm:inline">Siguiente</span>
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* PODIO UNIFICADO (Un solo pedestal por puesto, con fotos, nombres y canciones abajo) */}
          {rank1.length > 0 ? (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-micclub-gold flex items-center gap-1.5">
                  <Crown className="w-4 h-4 text-micclub-gold" /> Podio Oficial · {activeDef.label}
                </span>
                {(rank1.length > 1 || rank2.length > 1 || rank3.length > 1) && (
                  <Badge variant="purple">
                    ⚡ Empate en podio
                  </Badge>
                )}
              </div>

              {/* Grid de Podio Unificado: 2° (Plata) | 1° (Oro) | 3° (Bronce) */}
              <div className="grid grid-cols-3 gap-2 text-center items-end">
                
                {/* 🥈 PEDESTAL UNIFICADO: 2° LUGAR (Plata) */}
                <div className="order-1">
                  {rank2.length === 0 ? (
                    <Card className="pt-5 pb-4 border-silver/30 bg-micclub-card/50 text-micclub-text-dim text-xs">
                      <div className="text-xl mb-1">🥈</div>
                      <div>Sin 2° puesto</div>
                    </Card>
                  ) : (
                    <Card className="pt-5 pb-4 border-silver/50 bg-gradient-to-t from-micclub-card to-micclub-card2 shadow-md relative">
                      <div className="text-xl mb-1">🥈</div>
                      {rank2.length > 1 && (
                        <span className="inline-block px-1.5 py-0.5 rounded text-[9px] font-bold bg-silver/20 text-white uppercase mb-1">
                          Empate ({rank2.length})
                        </span>
                      )}

                      {/* Fotos de los artistas juntos */}
                      <div className="flex items-center justify-center -space-x-2 mb-2 overflow-hidden">
                        {rank2.map(p => (
                          <ParticipantAvatar key={p.id} name={p.name} size="sm" className="ring-2 ring-silver" />
                        ))}
                      </div>

                      {/* Nombres de los artistas */}
                      <div className="font-bold text-xs text-white leading-tight mb-1">
                        {rank2.map(p => p.name).join(' & ')}
                      </div>

                      {/* Canción de cada uno abajo */}
                      <div className="space-y-0.5 text-[10px] text-micclub-text-muted leading-tight mb-2">
                        {rank2.map(p => (
                          <div key={p.id} className="truncate" title={`${p.name}: ${p.song}`}>
                            {rank2.length > 1 && <span className="text-white font-medium">{p.name}: </span>}
                            <span>{p.song}</span>
                          </div>
                        ))}
                      </div>

                      {/* Puntaje compartido */}
                      <div className="text-sm font-display text-micclub-gold font-bold">
                        {rank2[0].scores[selectedCategoryKey]} {activeDef.badgeSuffix}
                      </div>
                    </Card>
                  )}
                </div>

                {/* 👑 PEDESTAL UNIFICADO: 1° LUGAR (Oro) */}
                <div className="order-2">
                  <Card className="pt-7 pb-6 border-micclub-gold shadow-glow-gold bg-gradient-to-b from-micclub-card to-micclub-card2 relative border-2">
                    <div className="text-2xl mb-1">👑</div>
                    {rank1.length > 1 && (
                      <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-micclub-gold/25 text-micclub-gold uppercase mb-1">
                        1° Puesto Empate ({rank1.length})
                      </span>
                    )}

                    {/* Fotos de los ganadores juntos */}
                    <div className="flex items-center justify-center -space-x-2 mb-2 overflow-hidden">
                      {rank1.map(p => (
                        <ParticipantAvatar key={p.id} name={p.name} size="md" className="ring-2 ring-micclub-gold" />
                      ))}
                    </div>

                    {/* Nombres de los ganadores */}
                    <div className="font-bold text-sm text-micclub-gold leading-tight mb-1">
                      {rank1.map(p => p.name).join(' & ')}
                    </div>

                    {/* Canción de cada uno abajo */}
                    <div className="space-y-0.5 text-[10px] text-micclub-text-muted leading-tight mb-2">
                      {rank1.map(p => (
                        <div key={p.id} className="truncate" title={`${p.name}: ${p.song}`}>
                          {rank1.length > 1 && <span className="text-white font-medium">{p.name}: </span>}
                          <span>{p.song}</span>
                        </div>
                      ))}
                    </div>

                    {/* Puntaje compartido */}
                    <div className="text-base font-display text-micclub-gold font-bold">
                      {rank1[0].scores[selectedCategoryKey]} {activeDef.badgeSuffix}
                    </div>
                  </Card>
                </div>

                {/* 🥉 PEDESTAL UNIFICADO: 3° LUGAR (Bronce) */}
                <div className="order-3">
                  {rank3.length === 0 ? (
                    <Card className="pt-4 pb-3 border-amber-800/30 bg-micclub-card/50 text-micclub-text-dim text-xs">
                      <div className="text-lg mb-1">🥉</div>
                      <div>Sin 3° puesto</div>
                    </Card>
                  ) : (
                    <Card className="pt-4 pb-3 border-amber-800/50 bg-gradient-to-t from-micclub-card to-micclub-card2 shadow-md relative">
                      <div className="text-lg mb-1">🥉</div>
                      {rank3.length > 1 && (
                        <span className="inline-block px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-800/20 text-amber-500 uppercase mb-1">
                          Empate ({rank3.length})
                        </span>
                      )}

                      {/* Fotos de los artistas juntos */}
                      <div className="flex items-center justify-center -space-x-2 mb-2 overflow-hidden">
                        {rank3.map(p => (
                          <ParticipantAvatar key={p.id} name={p.name} size="sm" className="ring-2 ring-amber-700" />
                        ))}
                      </div>

                      {/* Nombres de los artistas */}
                      <div className="font-bold text-xs text-white leading-tight mb-1">
                        {rank3.map(p => p.name).join(' & ')}
                      </div>

                      {/* Canción de cada uno abajo */}
                      <div className="space-y-0.5 text-[10px] text-micclub-text-muted leading-tight mb-2">
                        {rank3.map(p => (
                          <div key={p.id} className="truncate" title={`${p.name}: ${p.song}`}>
                            {rank3.length > 1 && <span className="text-white font-medium">{p.name}: </span>}
                            <span>{p.song}</span>
                          </div>
                        ))}
                      </div>

                      {/* Puntaje compartido */}
                      <div className="text-sm font-display text-micclub-gold font-bold">
                        {rank3[0].scores[selectedCategoryKey]} {activeDef.badgeSuffix}
                      </div>
                    </Card>
                  )}
                </div>

              </div>
            </div>
          ) : (
            <div className="p-6 text-center text-xs text-micclub-text-dim bg-micclub-card rounded-xl border border-micclub-border">
              No se registraron puntajes mayores a cero para esta categoría en esta fecha.
            </div>
          )}

          {/* TABLA DE POSICIONES CON TONALIDADES (Oro #1, Plata #2, Bronce #3) */}
          <Card className="p-0 border-micclub-border overflow-hidden">
            <div className="p-3 bg-black/40 border-b border-micclub-border text-xs font-bold text-micclub-text-muted flex justify-between">
              <span>Posición & Participante</span>
              <span>{activeDef.label}</span>
            </div>

            <div className="divide-y divide-micclub-border/40 max-h-80 overflow-y-auto">
              {allRanked.map((p) => {
                const rankStyles = getRankRowStyles(p.rank);
                const badgeStyles = getRankBadgeStyles(p.rank);

                return (
                  <div key={p.id} className={`p-3 flex items-center justify-between text-xs transition-colors ${rankStyles}`}>
                    <div className="flex items-center gap-2.5">
                      <span className={`w-8 text-center font-display text-sm ${badgeStyles}`}>
                        #{p.rank}
                      </span>
                      <ParticipantAvatar name={p.name} size="sm" />
                      <div>
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <span>{p.name}</span>
                          {p.isTied && (
                            <span className="text-[9px] text-micclub-gold/80 bg-micclub-gold/10 px-1 rounded font-normal">
                              (empate #{p.rank})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-micclub-text-muted italic">{p.song}</div>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="font-display text-sm font-bold text-micclub-gold">
                        {p.scores[selectedCategoryKey]} {activeDef.badgeSuffix}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* ─────────────────────────────────────────────────────────────
              6. VOTACIONES ESPECIALES (SOLO SI SE VOTÓ EN ESTA FECHA)
          ───────────────────────────────────────────────────────────── */}
          {specialVotesData && specialVotesData.categories.length > 0 && (
            <div className="space-y-3 pt-6 border-t border-micclub-border/70">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-micclub-purple-light block">
                    VOTACIONES POPULARES DE ESTA FECHA
                  </span>
                  <h3 className="font-display text-xl text-white tracking-wide flex items-center gap-2">
                    <PartyPopper className="w-5 h-5 text-micclub-gold" /> VOTACIONES ESPECIALES
                  </h3>
                </div>
                <Badge variant="purple">Voto Especial</Badge>
              </div>

              {/* Selector de Categorías Especiales con botones */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                {specialVotesData.categories.map(catKey => {
                  const isSelected = catKey === currentSpecialCatKey;
                  return (
                    <button
                      key={catKey}
                      onClick={() => setSelectedSpecialCategory(catKey)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                        isSelected
                          ? 'bg-gradient-to-r from-micclub-purple to-purple-800 text-white shadow-glow-purple border border-purple-500'
                          : 'bg-micclub-card2 text-micclub-text-muted hover:text-white border border-micclub-border'
                      }`}
                    >
                      {formatSpecialCatName(catKey)}
                    </button>
                  );
                })}
              </div>

              {/* Podio Especial UNIFICADO con regla de empates */}
              {specialCategoryRanking.rank1.length > 0 && (
                <div className="grid grid-cols-3 gap-2 text-center items-end pt-2">
                  
                  {/* 🥈 2° Lugar Especial (Plata) */}
                  <div className="order-1">
                    {specialCategoryRanking.rank2.length === 0 ? (
                      <Card className="pt-4 pb-3 border-silver/30 bg-micclub-card/50 text-micclub-text-dim text-xs">
                        <div className="text-lg mb-1">🥈</div>
                        <div>Sin 2° puesto</div>
                      </Card>
                    ) : (
                      <Card className="pt-4 pb-3 border-silver/50 bg-micclub-card2">
                        <div className="text-lg mb-1">🥈</div>
                        {specialCategoryRanking.rank2.length > 1 && (
                          <span className="text-[9px] font-bold text-silver bg-silver/20 px-1 rounded uppercase mb-1 inline-block">
                            Empate ({specialCategoryRanking.rank2.length})
                          </span>
                        )}
                        <div className="flex items-center justify-center -space-x-1 mb-1.5 overflow-hidden">
                          {specialCategoryRanking.rank2.map(s => (
                            <ParticipantAvatar key={s.name} name={s.name} size="sm" />
                          ))}
                        </div>
                        <div className="font-bold text-xs truncate text-white">
                          {specialCategoryRanking.rank2.map(s => s.name).join(' & ')}
                        </div>
                        <div className="text-sm font-display text-micclub-gold font-bold mt-1">
                          {specialCategoryRanking.rank2[0].votes} {specialCategoryRanking.rank2[0].votes === 1 ? 'voto' : 'votos'}
                        </div>
                      </Card>
                    )}
                  </div>

                  {/* 👑 1° Lugar Especial (Oro) */}
                  <div className="order-2">
                    <Card className="pt-6 pb-5 border-micclub-purple shadow-glow-purple bg-gradient-to-b from-micclub-card to-micclub-card2 border-2">
                      <div className="text-2xl mb-1">👑</div>
                      {specialCategoryRanking.rank1.length > 1 && (
                        <span className="text-[10px] font-bold text-micclub-gold bg-micclub-gold/25 px-1.5 py-0.5 rounded uppercase mb-1 inline-block">
                          1° Puesto Empate ({specialCategoryRanking.rank1.length})
                        </span>
                      )}
                      <div className="flex items-center justify-center -space-x-2 mb-2 overflow-hidden">
                        {specialCategoryRanking.rank1.map(s => (
                          <ParticipantAvatar key={s.name} name={s.name} size="md" className="border-2 border-purple-500" />
                        ))}
                      </div>
                      <div className="font-bold text-sm text-micclub-gold leading-tight">
                        {specialCategoryRanking.rank1.map(s => s.name).join(' & ')}
                      </div>
                      <div className="text-base font-display text-micclub-gold font-bold mt-1">
                        {specialCategoryRanking.rank1[0].votes} {specialCategoryRanking.rank1[0].votes === 1 ? 'voto' : 'votos'}
                      </div>
                    </Card>
                  </div>

                  {/* 🥉 3° Lugar Especial (Bronce) */}
                  <div className="order-3">
                    {specialCategoryRanking.rank3.length === 0 ? (
                      <Card className="pt-4 pb-3 border-amber-800/30 bg-micclub-card/50 text-micclub-text-dim text-xs">
                        <div className="text-lg mb-1">🥉</div>
                        <div>Sin 3° puesto</div>
                      </Card>
                    ) : (
                      <Card className="pt-4 pb-3 border-amber-800/50 bg-micclub-card2">
                        <div className="text-lg mb-1">🥉</div>
                        {specialCategoryRanking.rank3.length > 1 && (
                          <span className="text-[9px] font-bold text-amber-500 bg-amber-800/20 px-1 rounded uppercase mb-1 inline-block">
                            Empate ({specialCategoryRanking.rank3.length})
                          </span>
                        )}
                        <div className="flex items-center justify-center -space-x-1 mb-1.5 overflow-hidden">
                          {specialCategoryRanking.rank3.map(s => (
                            <ParticipantAvatar key={s.name} name={s.name} size="sm" />
                          ))}
                        </div>
                        <div className="font-bold text-xs truncate text-white">
                          {specialCategoryRanking.rank3.map(s => s.name).join(' & ')}
                        </div>
                        <div className="text-sm font-display text-micclub-gold font-bold mt-1">
                          {specialCategoryRanking.rank3[0].votes} {specialCategoryRanking.rank3[0].votes === 1 ? 'voto' : 'votos'}
                        </div>
                      </Card>
                    )}
                  </div>

                </div>
              )}

              {/* Tabla de Votos Especiales con Tonalidades y Regla "1224" */}
              <Card className="p-0 border-micclub-border overflow-hidden">
                <div className="p-2.5 bg-black/40 border-b border-micclub-border text-xs font-bold text-micclub-text-muted flex justify-between">
                  <span>Nominado / Candidato</span>
                  <span>Votos Recibidos</span>
                </div>

                <div className="divide-y divide-micclub-border/40 max-h-56 overflow-y-auto">
                  {specialCategoryRanking.fullList.map((s) => {
                    const rowStyles = getRankRowStyles(s.rank);
                    const badgeStyles = getRankBadgeStyles(s.rank);

                    return (
                      <div key={s.name} className={`p-2.5 flex items-center justify-between text-xs transition-colors ${rowStyles}`}>
                        <div className="flex items-center gap-2">
                          <span className={`w-6 text-center font-display font-bold ${badgeStyles}`}>
                            #{s.rank}
                          </span>
                          <ParticipantAvatar name={s.name} size="sm" />
                          <span className="font-semibold text-white">{s.name}</span>
                          {s.isTied && (
                            <span className="text-[9px] text-micclub-gold/80 bg-micclub-gold/10 px-1 rounded font-normal">
                              (empate #{s.rank})
                            </span>
                          )}
                        </div>

                        <span className="font-display font-bold text-micclub-gold">
                          {s.votes} {s.votes === 1 ? 'voto' : 'votos'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>
          )}

        </section>
      )}

    </div>
  );
}
