import React, { useState, useEffect, useMemo } from 'react';
import { Card, Button, Badge } from '@/design-system';
import { EventService } from '@/services/firebase/firebase';
import { EventEntity, Participant, HistoryItem } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { 
  Trophy, Mic, Calendar, MapPin, Clock, Users, Sparkles, 
  ChevronDown, ChevronUp, Lock, Check, Music, Star, 
  Award, Flame, Search, ArrowRight, LogIn, LogOut, Shield, Crown, Heart, 
  ChevronLeft, ChevronRight, PartyPopper
} from 'lucide-react';

// 5 imágenes atmosféricas para el carrusel del Hero del Mic Club
const DEFAULT_HERO_CAROUSEL_IMAGES = [
  'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=1200&auto=format&fit=crop&q=80', // Micrófono vintage y escenario
  'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1200&auto=format&fit=crop&q=80', // Luces de concierto y multitud
  'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=1200&auto=format&fit=crop&q=80', // Noche de fiesta y club
  'https://images.unsplash.com/photo-1465847899084-d164df4dedc6?w=1200&auto=format&fit=crop&q=80', // Cantante en vivo con micrófono
  'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=1200&auto=format&fit=crop&q=80', // Escenario con reflectores y ambiente
];
const DEFAULT_EVENT_IMAGE = DEFAULT_HERO_CAROUSEL_IMAGES[0];

// Dimensiones uniformes para los botones de acción principales (Ingresar, Participar, Ver Programa)
const ACTION_BTN_CLASSES = 'w-32 sm:w-36 h-9 flex items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-all active:scale-95 whitespace-nowrap shrink-0';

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

// Estilos de tonalidad para puestos en la tabla de posiciones:
// Fade con punto más intenso en el margen izquierdo (0px), desvaneciéndose hacia la derecha,
// hasta desaparecer por completo justo donde comienza el nombre (~100px). Sin barra sólida.
function getRankRowStyle(rank: number): React.CSSProperties {
  if (rank === 1) {
    return {
      backgroundImage: 'linear-gradient(to right, rgba(223, 172, 74, 0.45) 0px, rgba(223, 172, 74, 0.24) 45px, rgba(223, 172, 74, 0.07) 75px, transparent 100px)',
    };
  }
  if (rank === 2) {
    return {
      backgroundImage: 'linear-gradient(to right, rgba(226, 232, 240, 0.40) 0px, rgba(203, 213, 225, 0.20) 45px, rgba(203, 213, 225, 0.05) 75px, transparent 100px)',
    };
  }
  if (rank === 3) {
    return {
      backgroundImage: 'linear-gradient(to right, rgba(217, 119, 6, 0.45) 0px, rgba(205, 127, 50, 0.24) 45px, rgba(205, 127, 50, 0.07) 75px, transparent 100px)',
    };
  }
  return {};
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
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeSuffix: string;
}

const OFFICIAL_CATEGORIES: OfficialCategoryDef[] = [
  {
    key: 'puntos_mic',
    title: 'Puntos Mic Club',
    subtitle: '(totales de la fecha)',
    icon: Trophy,
    badgeSuffix: 'pts Mic'
  },
  {
    key: 'perf_jurado',
    title: 'Mejor Performance',
    subtitle: '(Jurado)',
    icon: Crown,
    badgeSuffix: 'pts Jurado'
  },
  {
    key: 'cancion_jurado',
    title: 'Mejor Canción',
    subtitle: '(Jurado)',
    icon: Mic,
    badgeSuffix: 'pts Jurado'
  },
  {
    key: 'perf_publico',
    title: 'Mejor Performance',
    subtitle: '(Público)',
    icon: Sparkles,
    badgeSuffix: 'votos'
  },
  {
    key: 'cancion_publico',
    title: 'Mejor Canción',
    subtitle: '(Público)',
    icon: Music,
    badgeSuffix: 'votos'
  },
  {
    key: 'hinchada',
    title: 'Mejor Hinchada',
    subtitle: '(alientos, pancartas y outfits)',
    icon: Users,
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
  const { user, isLoggedIn, isParticipant, isAdmin, openLoginModal, logout } = useAuth();

  // Estados de datos en Firebase
  const [events, setEvents] = useState<Record<string, EventEntity>>({});
  const [allParticipants, setAllParticipants] = useState<Record<string, Participant>>({});
  const [historyRecords, setHistoryRecords] = useState<Record<string, HistoryItem>>({});
  const [allSpecialVotes, setAllSpecialVotes] = useState<Record<string, any>>({});

  // Estados de navegación para Próximas Fechas y carrusel de 5 fotos
  const [activeUpcomingIndex, setActiveUpcomingIndex] = useState(0);
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);

  // Estados de interfaz para Ranking
  const [isRankingExpanded, setIsRankingExpanded] = useState(false);
  const [rankingSearch, setRankingSearch] = useState('');

  // Estados de navegación para Resultados y Votaciones Especiales
  const [selectedHistoryKey, setSelectedHistoryKey] = useState<string>('');
  const [selectedCategoryKey, setSelectedCategoryKey] = useState<OfficialCategoryKey>('puntos_mic');
  const [isResultsExpanded, setIsResultsExpanded] = useState(false);
  const [selectedSpecialCategory, setSelectedSpecialCategory] = useState<string>('');
  const [isSpecialVotesExpanded, setIsSpecialVotesExpanded] = useState(false);

  // Reiniciar expansión de resultados al cambiar de fecha o categoría
  useEffect(() => {
    setIsResultsExpanded(false);
  }, [selectedHistoryKey, selectedCategoryKey]);

  // Carrusel automático para el Hero (secuencia de 5 imágenes cada 4.5s)
  useEffect(() => {
    const timer = setInterval(() => {
      setHeroSlideIndex((prev) => (prev + 1) % 5);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  // 1. Escuchar eventos activos
  useEffect(() => {
    const unsub = EventService.onEventsChange((all) => {
      setEvents(all);
      const keys = Object.keys(all);
      if (keys.length > 0) {
        if (!selectedEventId || !all[selectedEventId]) {
          onSelectEvent(keys[0]);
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

  // Helper para buscar foto de participante por ID, email o nombre
  const resolveParticipantPhoto = (idOrName?: string, directPhoto?: string) => {
    if (directPhoto) return directPhoto;
    if (!idOrName) return '';
    if (allParticipants[idOrName]?.photoUrl) return allParticipants[idOrName].photoUrl || '';
    const clean = idOrName.trim().toLowerCase();
    const found = Object.values(allParticipants).find(
      p => (p.name && p.name.trim().toLowerCase() === clean) || (p.email && p.email.trim().toLowerCase() === clean)
    );
    return found?.photoUrl || '';
  };

  // Lista de eventos próximos para las tarjetas
  const upcomingEvents = useMemo(() => {
    const list = Object.values(events);
    if (list.length === 0) {
      return [{
        id: 'event1',
        name: 'Que personaje! Tu otro yo',
        date: '09/10/2026',
        time: '21:00',
        venue: 'Stanley Bar',
        address: '25 de Mayo 3301',
        city: 'Santa Fe',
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

  // Evento activo de la tarjeta de fecha
  const currentUpcomingEvent = useMemo(() => {
    if (activeUpcomingIndex >= 0 && activeUpcomingIndex < upcomingEvents.length) {
      return upcomingEvents[activeUpcomingIndex];
    }
    return upcomingEvents[0];
  }, [upcomingEvents, activeUpcomingIndex]);

  // Ranking general de puntos MicClub con regla estricta de empates ("1224")
  const leaderboard = useMemo(() => {
    const list = Object.values(allParticipants).map(p => ({
      id: p.id,
      name: p.name || 'Cantante Mic Club',
      email: p.email || '',
      photoUrl: p.photoUrl || '',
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

  // Índice del evento seleccionado en resultados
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

  // Cálculo de puntajes por categoría para los participantes del evento seleccionado (Fiel al motor V1)
  const computedCategoryResults = useMemo(() => {
    if (!currentHistoryEvent || !currentHistoryEvent.participants) return [];

    const rawEntries = Object.entries(currentHistoryEvent.participants);

    const sumJuryMap = (scoresObj: any): number => {
      if (!scoresObj || typeof scoresObj !== 'object') return 0;
      let sum = 0;
      Object.values(scoresObj).forEach((j: any) => {
        if (j && typeof j === 'object') {
          Object.values(j).forEach((v: any) => {
            sum += Number(v) || 0;
          });
        } else {
          sum += Number(j) || 0;
        }
      });
      return sum;
    };

    const parsedParts = rawEntries.map(([key, p]: [string, any]) => {
      const id = p.id || key || p.email || p.name;
      const name = p.name || 'Participante';
      const songTitleVal = p.songTitle || (p.song && p.song.includes(' — ') ? p.song.split(' — ')[0] : p.song || '');
      const songArtistVal = p.songArtist || (p.song && p.song.includes(' — ') ? p.song.split(' — ')[1] : '');
      const song = songTitleVal
        ? `${songTitleVal}${songArtistVal ? ' — ' + songArtistVal : ''}`
        : 'Canción en vivo';

      const voteSong = Number(p.voteSong ?? p.votes?.song ?? 0);
      const votePerf = Number(p.votePerf ?? p.votes?.perf ?? 0);

      let jurySong = sumJuryMap(p.juryScoresSong || p.juryScores?.song);
      if (jurySong === 0 && (p.prizeSong || p.prizes?.bestSong)) jurySong = 25;

      let juryPerf = sumJuryMap(p.juryScoresPerf || p.juryScores?.perf);
      if (juryPerf === 0 && (p.prizePerf || p.prizes?.bestPerf)) juryPerf = 25;

      let juryHinchada = sumJuryMap(p.juryScoresHinchada || p.juryScores?.hinchada);
      const people = Number(p.people || 0);
      if (juryHinchada === 0 && (people > 0 || p.prizeHinchada || p.prizes?.bestHinchada)) {
        juryHinchada = people + ((p.prizeHinchada || p.prizes?.bestHinchada) ? 10 : 0);
      }

      // Base score según regla oficial Mic Club
      const extra = Number(p.extraPts || 0);
      const hasSong = !!(p.songConfirmed || p.songTitle || p.song);
      const hasPrizes = !!(p.prizeSong || p.prizePerf || p.prizeHinchada || p.prizeMesa || p.prizePublicoSong || p.prizePublicoPerf);
      let basePts = 0;
      if (hasSong || people > 0 || extra > 0 || hasPrizes) {
        basePts = 5 + people + (p.songConfirmed ? 3 : 0) + extra;
        if (p.prizeSong) basePts += 10;
        if (p.prizePerf) basePts += 10;
        if (p.prizeHinchada) basePts += 8;
        if (p.prizeMesa) basePts += 8;
      }

      return {
        id,
        name,
        song,
        photoUrl: resolveParticipantPhoto(id, p.photoUrl) || resolveParticipantPhoto(name),
        rawMicPts: Number(p.eventMicclubPts ?? p.totalScore ?? 0),
        basePts,
        voteSong,
        votePerf,
        jurySong,
        juryPerf,
        juryHinchada
      };
    });

    // Calcular puntos de podio (1º = +5, 2º = +3, 3º = +2) por si algún snapshot no trajo eventMicclubPts precalculado
    const assignPodiumBonus = (getter: (item: typeof parsedParts[0]) => number) => {
      const positives = parsedParts.filter(x => getter(x) > 0);
      const ranked = computeCompetitionRanks(positives, getter);
      const map: Record<string, number> = {};
      ranked.forEach(r => {
        if (r.rank === 1) map[r.id] = 5;
        else if (r.rank === 2) map[r.id] = 3;
        else if (r.rank === 3) map[r.id] = 2;
      });
      return map;
    };

    const pubSongBonus = assignPodiumBonus(x => x.voteSong);
    const pubPerfBonus = assignPodiumBonus(x => x.votePerf);
    const jurySongBonus = assignPodiumBonus(x => x.jurySong);
    const juryPerfBonus = assignPodiumBonus(x => x.juryPerf);
    const juryHinchadaBonus = assignPodiumBonus(x => x.juryHinchada);

    return parsedParts.map(item => {
      const calculatedTotal =
        item.basePts +
        (pubSongBonus[item.id] || 0) +
        (pubPerfBonus[item.id] || 0) +
        (jurySongBonus[item.id] || 0) +
        (juryPerfBonus[item.id] || 0) +
        (juryHinchadaBonus[item.id] || 0);

      const puntosMic = item.rawMicPts > 0 ? item.rawMicPts : calculatedTotal;

      return {
        id: item.id,
        name: item.name,
        song: item.song,
        photoUrl: item.photoUrl,
        scores: {
          puntos_mic: puntosMic,
          perf_jurado: item.juryPerf,
          cancion_jurado: item.jurySong,
          perf_publico: item.votePerf,
          cancion_publico: item.voteSong,
          hinchada: item.juryHinchada
        }
      };
    });
  }, [currentHistoryEvent, allParticipants]);

  // Lógica estricta de EMPATES ("1224") para la categoría seleccionada
  const { allRanked, activeDef } = useMemo(() => {
    const activeDef = OFFICIAL_CATEGORIES.find(c => c.key === selectedCategoryKey) || OFFICIAL_CATEGORIES[0];

    const rankedWithCompetitionRule = computeCompetitionRanks(
      computedCategoryResults,
      p => p.scores[selectedCategoryKey]
    );

    return { allRanked: rankedWithCompetitionRule, activeDef };
  }, [computedCategoryResults, selectedCategoryKey]);

  // Votaciones especiales asociadas ESTRICTAMENTE a la fecha seleccionada
  const specialVotesData = useMemo(() => {
    if (!currentHistoryEvent) return null;

    let eventVotes = currentHistoryEvent.specialVotes;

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

  const currentSpecialCatKey = useMemo(() => {
    if (!specialVotesData) return '';
    if (selectedSpecialCategory && specialVotesData.categories.includes(selectedSpecialCategory)) {
      return selectedSpecialCategory;
    }
    return specialVotesData.categories[0] || '';
  }, [specialVotesData, selectedSpecialCategory]);

  const specialCategoryRanking = useMemo(() => {
    if (!specialVotesData || !currentSpecialCatKey) return { fullList: [] };

    const counts = specialVotesData.tallies[currentSpecialCatKey] || {};
    const rawList = Object.entries(counts).map(([name, votes]) => ({
      name,
      votes,
      photoUrl: resolveParticipantPhoto(name)
    }));

    const ranked = computeCompetitionRanks(rawList, s => s.votes);
    return { fullList: ranked };
  }, [specialVotesData, currentSpecialCatKey, allParticipants]);

  const formatSpecialCatName = (cat: string) => {
    switch (cat.toLowerCase()) {
      case 'rey': return 'Rey del Mic Club';
      case 'reina': return 'Reina del Mic Club';
      case 'outfit': return 'Mejor Outfit / Look';
      case 'mejor_disfraz': return 'Mejor Disfraz';
      case 'personaje': return 'Mejor Personaje';
      default: return cat.charAt(0).toUpperCase() + cat.slice(1);
    }
  };

  // Manejo de clic en "Participar": si no está logueado abre el modal y luego redirige a la inscripción de la fecha
  const handleParticipar = () => {
    const targetEventId = currentUpcomingEvent.id || 'event1';
    if (!isLoggedIn) {
      openLoginModal({
        defaultTab: 'participant',
        onSuccess: (loggedInUser) => {
          onSelectEvent(targetEventId);
          onNavigate(loggedInUser.role === 'admin' ? 'admin' : 'register');
        }
      });
    } else {
      onSelectEvent(targetEventId);
      onNavigate('register');
    }
  };

  const CategoryIcon = activeDef.icon;

  return (
    <div className="max-w-2xl mx-auto px-4 py-5 pb-28 space-y-7 animate-fadeIn">
      
      {/* ─────────────────────────────────────────────────────────────
          1. HEADER: MIC CLUB con Las Alas de Mi Voz al lado (150%, blanco) y botón Ingresar
      ───────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between border-b border-micclub-border/40 pb-3 gap-2">
        <div className="flex items-baseline gap-2.5 sm:gap-3 flex-wrap">
          <h1 className="font-display text-3xl sm:text-4xl tracking-widest gold-gradient-text leading-none">
            MIC CLUB
          </h1>
          <span className="text-white text-lg sm:text-xl font-medium tracking-wide leading-none">
            Las Alas de Mi Voz
          </span>
        </div>

        <div>
          {isLoggedIn ? (
            <div className="flex items-center gap-1.5 sm:gap-2 bg-micclub-card2 border border-micclub-border rounded-xl px-2.5 py-1.5">
              {isAdmin ? (
                <button
                  onClick={() => onNavigate('admin')}
                  className="flex items-center gap-1.5 text-xs font-bold text-micclub-gold hover:text-white transition-colors px-1"
                  title="Abrir Panel de Administración"
                >
                  <Shield className="w-4 h-4 text-micclub-gold shrink-0" />
                  <span>Panel Admin</span>
                </button>
              ) : (
                <div 
                  onClick={() => onNavigate('profile')}
                  className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity"
                  title="Ver Mi Perfil y Foto"
                >
                  <ParticipantAvatar
                    name={user?.name || 'U'}
                    photoUrl={user?.photoUrl || resolveParticipantPhoto(user?.participantId || user?.email || user?.name)}
                    size="sm"
                  />
                  <div className="text-left">
                    <div className="text-xs font-bold text-white leading-tight max-w-[100px] sm:max-w-[140px] truncate">
                      {user?.name}
                    </div>
                    <div className="text-[10px] text-micclub-gold font-semibold">
                      {user?.micclubPts || 0} pts · Perfil
                    </div>
                  </div>
                </div>
              )}

              <button
                onClick={logout}
                className="p-1.5 rounded-lg text-micclub-text-dim hover:text-micclub-red hover:bg-white/5 transition-colors ml-0.5"
                title="Cerrar sesión"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => openLoginModal()}
              className={`${ACTION_BTN_CLASSES} gold-gradient-btn text-black shadow-glow-gold hover:brightness-110`}
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              <span>Ingresar</span>
            </button>
          )}
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          2. PRÓXIMAS FECHAS / PRÓXIMA FECHA
          - Fila: título (PRÓXIMA FECHA o PRÓXIMAS FECHAS con flechas suaves) y botón "Participar"
          - Foto: badge "Inscripciones abiertas" con fondo oscuro semitransparente
          - Renglón 1 abajo: Fecha y hora (sin 'y') + botón "Ver Programa"
          - Renglón 2 abajo: Lugar, dirección y localidad
      ───────────────────────────────────────────────────────────── */}
      <section className="space-y-3">
        {/* Fila del Título y botón "Participar" */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-xl sm:text-2xl text-white tracking-wide">
              {upcomingEvents.length > 1 ? 'PRÓXIMAS FECHAS' : 'PRÓXIMA FECHA'}
            </h2>

            {/* Botones de navegación suaves si hay más de una fecha */}
            {upcomingEvents.length > 1 && (
              <div className="flex items-center gap-1 ml-2">
                <button
                  onClick={() => setActiveUpcomingIndex(prev => prev > 0 ? prev - 1 : upcomingEvents.length - 1)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-micclub-text-muted hover:text-white border border-white/10 transition-colors"
                  title="Fecha anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-[11px] text-micclub-text-dim px-1 font-mono">
                  {activeUpcomingIndex + 1}/{upcomingEvents.length}
                </span>
                <button
                  onClick={() => setActiveUpcomingIndex(prev => prev < upcomingEvents.length - 1 ? prev + 1 : 0)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-micclub-text-muted hover:text-white border border-white/10 transition-colors"
                  title="Fecha siguiente"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Botón de "Participar" / "Anotarse" con tamaño uniforme */}
          <button
            onClick={handleParticipar}
            className={`${ACTION_BTN_CLASSES} gold-gradient-btn text-black shadow-glow-gold hover:brightness-110`}
          >
            <Mic className="w-3.5 h-3.5 shrink-0" />
            <span>{isParticipant ? 'Anotarse' : 'Participar'}</span>
          </button>
        </div>

        {/* Tarjeta de la fecha con carrusel de 5 fotos */}
        {(() => {
          const ev = currentUpcomingEvent;
          const flyerUrl = ev.nextEventFlyer;
          const heroImages = flyerUrl
            ? [flyerUrl, ...DEFAULT_HERO_CAROUSEL_IMAGES.filter(img => img !== flyerUrl).slice(0, 4)]
            : DEFAULT_HERO_CAROUSEL_IMAGES;

          const rawTime = (ev.time || '21:00').replace(/\s*hs\.?$/i, '').trim();
          const formattedTime = rawTime ? (rawTime.includes(':') ? rawTime : `${rawTime}:00`) : '21:00';
          const venueName = ev.venue || 'Stanley Bar';
          
          const isStanley = venueName.toLowerCase().includes('stanley');
          const address = (ev as any).address || (isStanley ? '25 de Mayo 3301' : 'San Martín y Belgrano');
          const isHumboldt =
            venueName.toLowerCase().includes('humboldt') || venueName.toLowerCase().includes('humbolt') ||
            ev.name.toLowerCase().includes('humboldt') || ev.name.toLowerCase().includes('humbolt');
          const city = (ev as any).city || (isHumboldt ? 'Humboldt' : 'Santa Fe');

          return (
            <div className="rounded-2xl overflow-hidden border border-micclub-border bg-micclub-card shadow-card">
              {/* Foto del evento con Carrusel de 5 imágenes */}
              <div className="relative h-48 sm:h-56 w-full overflow-hidden">
                {heroImages.map((imgSrc, idx) => (
                  <img
                    key={imgSrc + idx}
                    src={imgSrc}
                    alt={`${ev.name} ${idx + 1}`}
                    onError={(e) => {
                      if (e.currentTarget.src !== DEFAULT_EVENT_IMAGE) {
                        e.currentTarget.src = DEFAULT_EVENT_IMAGE;
                      }
                    }}
                    className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-1000 ease-in-out ${
                      idx === heroSlideIndex ? 'opacity-100' : 'opacity-0 pointer-events-none'
                    }`}
                  />
                ))}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/20 pointer-events-none" />

                {/* Badge "Inscripciones abiertas" semitransparente */}
                <div className="absolute top-3 right-3 z-10">
                  <div className="bg-black/40 backdrop-blur-md border border-white/20 text-white font-medium text-xs px-3 py-1 rounded-full shadow-md flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-micclub-emerald animate-pulse" />
                    <span>Inscripciones abiertas</span>
                  </div>
                </div>

                {/* Título sobre la foto y controles del carrusel */}
                <div className="absolute bottom-3 left-4 right-4 z-10 flex items-end justify-between gap-3">
                  <h3 className="font-display text-2xl sm:text-3xl text-white drop-shadow-md leading-tight">
                    {ev.name}
                  </h3>

                  {/* Indicadores carrusel (5 fotos) */}
                  <div className="flex items-center gap-1.5 pb-1 shrink-0">
                    {heroImages.map((_, dotIdx) => (
                      <button
                        key={dotIdx}
                        onClick={() => setHeroSlideIndex(dotIdx)}
                        className={`transition-all rounded-full ${
                          dotIdx === heroSlideIndex
                            ? 'w-4 h-1.5 bg-micclub-gold shadow-sm'
                            : 'w-1.5 h-1.5 bg-white/40 hover:bg-white/70'
                        }`}
                        title={`Foto ${dotIdx + 1}`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Debajo de la foto */}
              <div className="p-4 bg-gradient-to-b from-micclub-card to-micclub-card2 space-y-3">
                {/* Renglón 1: Fecha y hora (sin 'y') + Botón Ver Programa */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-white">
                    <Calendar className="w-4 h-4 text-micclub-gold shrink-0" />
                    <span className="font-semibold text-sm sm:text-base">
                      {ev.date} · {formattedTime} hs
                    </span>
                  </div>

                  {/* Botón Ver Programa (mismo tamaño que Ingresar y Participar) */}
                  <button
                    onClick={() => {
                      onSelectEvent(ev.id || 'event1');
                      onNavigate('program');
                    }}
                    className={`${ACTION_BTN_CLASSES} bg-micclub-card border border-micclub-border hover:border-micclub-gold text-white hover:text-micclub-gold shadow-sm`}
                  >
                    <Music className="w-3.5 h-3.5 text-micclub-gold shrink-0" />
                    <span>Ver Programa</span>
                  </button>
                </div>

                {/* Renglón 2: Lugar, dirección y localidad (sin bold) */}
                <div className="pt-2 border-t border-micclub-border/40 flex items-center gap-2 text-xs sm:text-sm text-micclub-text-muted">
                  <MapPin className="w-4 h-4 text-micclub-gold shrink-0" />
                  <span className="text-white/85 font-normal">
                    {venueName}, {address}, {city}
                  </span>
                </div>
              </div>
            </div>
          );
        })()}
      </section>

      {/* ─────────────────────────────────────────────────────────────
          3. RANKING MICCLUB, puntajes totales (todo en un renglón, sin pill 46 cantantes, sin textos redundantes)
      ───────────────────────────────────────────────────────────── */}
      <section className="space-y-3">
        {/* Título en un solo renglón */}
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl sm:text-2xl text-white tracking-wide flex items-center gap-2">
            <Trophy className="w-5 h-5 text-micclub-gold" />
            <span>RANKING MICCLUB, puntajes totales</span>
          </h2>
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
                const rowStyle = getRankRowStyle(p.rank);
                const badgeStyles = getRankBadgeStyles(p.rank);

                return (
                  <div
                    key={p.id}
                    style={rowStyle}
                    className="flex items-center justify-between p-3.5 transition-colors hover:bg-white/[0.02]"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-7 text-center font-display text-base font-bold flex items-center justify-center">
                        {p.rank === 1 ? (
                          <Crown className="w-4 h-4 text-micclub-gold" />
                        ) : p.rank === 2 ? (
                          <Award className="w-4 h-4 text-slate-300" />
                        ) : p.rank === 3 ? (
                          <Award className="w-4 h-4 text-amber-500" />
                        ) : (
                          <span className={badgeStyles}>{p.rank}</span>
                        )}
                      </div>

                      <ParticipantAvatar name={p.name} photoUrl={p.photoUrl} size="md" />

                      <div>
                        <div className="font-semibold text-sm text-white flex items-center gap-1.5">
                          <span>{p.name}</span>
                          {p.rank === 1 && (
                            <span className="text-[10px] text-micclub-gold bg-micclub-gold/15 px-1.5 py-0.5 rounded font-bold uppercase">
                              Líder
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="font-display text-base font-bold text-micclub-gold">
                        {p.micclubPts} pts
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
                    <ChevronDown className="w-4 h-4" /> Ver ranking completo ({leaderboard.length})
                  </>
                )}
              </button>
            </div>
          )}
        </Card>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          4. ÚLTIMOS RESULTADOS
          - Título en blanco: ÚLTIMOS RESULTADOS
          - Navegador de eventos: solo flechas discretas, nombre, fecha y lugar
          - Navegador de categorías: solo flechas discretas, título y subtítulo entre paréntesis
          - Solo la tabla limpia (sin podio, sin textos de categorías ni posición/participante)
      ───────────────────────────────────────────────────────────── */}
      {currentHistoryEvent && (
        <section className="space-y-4 pt-2">
          
          <div>
            <h2 className="font-display text-2xl sm:text-3xl text-white tracking-wide">
              ÚLTIMOS RESULTADOS
            </h2>
          </div>

          {/* NAVEGADOR DE FECHAS: solo flechas discretas, nombre, fecha y lugar */}
          <div className="flex items-center justify-between bg-micclub-card2 border border-micclub-border rounded-2xl p-2.5 sm:p-3 shadow-md">
            <button
              onClick={handlePrevEvent}
              disabled={currentEventIndex >= availableHistoricalEvents.length - 1}
              className="p-1.5 rounded-lg text-micclub-text-dim hover:text-micclub-gold disabled:opacity-20 disabled:pointer-events-none transition-colors"
              title="Anterior"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            <div className="text-center px-3 flex-1 min-w-0">
              <div className="font-display text-lg sm:text-2xl text-white truncate drop-shadow-sm leading-tight">
                {currentHistoryEvent.name}
              </div>
              <div className="text-xs sm:text-sm text-micclub-gold font-medium mt-0.5 truncate">
                {currentHistoryEvent.date} · {currentHistoryEvent.venue}
              </div>
            </div>

            <button
              onClick={handleNextEvent}
              disabled={currentEventIndex <= 0}
              className="p-1.5 rounded-lg text-micclub-text-dim hover:text-micclub-gold disabled:opacity-20 disabled:pointer-events-none transition-colors"
              title="Siguiente"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>

          {/* NAVEGADOR DE CATEGORÍAS: solo flechas discretas, título y subtítulo */}
          <div className="flex items-center justify-between bg-micclub-card2 border border-micclub-border rounded-2xl p-2.5 sm:p-3 shadow-md">
            <button
              onClick={handlePrevCategory}
              className="p-1.5 rounded-lg text-micclub-text-dim hover:text-micclub-gold transition-colors"
              title="Anterior"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            <div className="text-center px-3 flex-1 min-w-0">
              <div className="font-display text-lg sm:text-2xl text-micclub-gold truncate drop-shadow-sm flex items-center justify-center gap-2">
                <CategoryIcon className="w-5 h-5 text-micclub-gold shrink-0" />
                <span>{activeDef.title}</span>
              </div>
              <div className="text-xs sm:text-sm text-micclub-text-muted mt-0.5 font-medium">
                {activeDef.subtitle}
              </div>
            </div>

            <button
              onClick={handleNextCategory}
              className="p-1.5 rounded-lg text-micclub-text-dim hover:text-micclub-gold transition-colors"
              title="Siguiente"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>

          {/* TABLA DE POSICIONES LIMPIA (Sin podio, sin encabezados redundantes, sin barra de scroll interno) */}
          {(() => {
            const displayedResults = isResultsExpanded ? allRanked : allRanked.slice(0, 10);

            return (
              <Card className="p-0 border-micclub-border overflow-hidden">
                <div className="divide-y divide-micclub-border/40">
                  {displayedResults.length === 0 ? (
                    <div className="p-6 text-center text-xs text-micclub-text-dim">
                      No se registraron puntajes para esta categoría en esta fecha.
                    </div>
                  ) : (
                    displayedResults.map((p) => {
                      const rowStyle = getRankRowStyle(p.rank);
                      const badgeStyles = getRankBadgeStyles(p.rank);

                      return (
                        <div 
                          key={p.id} 
                          style={rowStyle}
                          className="p-3 sm:p-3.5 flex items-center justify-between text-xs sm:text-sm transition-colors hover:bg-white/[0.02]"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-7 text-center font-display text-base flex items-center justify-center">
                              {p.rank === 1 ? (
                                <Crown className="w-4 h-4 text-micclub-gold" />
                              ) : p.rank === 2 ? (
                                <Award className="w-4 h-4 text-slate-300" />
                              ) : p.rank === 3 ? (
                                <Award className="w-4 h-4 text-amber-500" />
                              ) : (
                                <span className={badgeStyles}>{p.rank}</span>
                              )}
                            </div>

                            <ParticipantAvatar name={p.name} photoUrl={p.photoUrl} size="sm" />

                            <div>
                              <div className="font-bold text-white leading-tight">
                                {p.name}
                              </div>
                              <div className="text-[11px] text-micclub-text-muted italic truncate max-w-[200px] sm:max-w-xs">
                                {p.song}
                              </div>
                            </div>
                          </div>

                          <div className="text-right">
                            <span className="font-display text-sm sm:text-base font-bold text-micclub-gold">
                              {p.scores[selectedCategoryKey]} {activeDef.badgeSuffix}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {allRanked.length > 10 && (
                  <div className="p-3 border-t border-micclub-border/60 bg-micclub-card2 text-center">
                    <button
                      onClick={() => setIsResultsExpanded(!isResultsExpanded)}
                      className="text-xs font-bold text-micclub-gold hover:text-white flex items-center justify-center gap-1.5 mx-auto transition-colors"
                    >
                      {isResultsExpanded ? (
                        <>
                          <ChevronUp className="w-4 h-4" /> Mostrar solo los primeros 10
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-4 h-4" /> Ver resultados completos ({allRanked.length})
                        </>
                      )}
                    </button>
                  </div>
                )}
              </Card>
            );
          })()}

          {/* ─────────────────────────────────────────────────────────────
              5. VOTACIONES ESPECIALES (SOLO SI SE VOTÓ EN ESTA FECHA)
          ───────────────────────────────────────────────────────────── */}
          {specialVotesData && specialVotesData.categories.length > 0 && (
            <div className="space-y-3 pt-6 border-t border-micclub-border/70">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl text-white tracking-wide flex items-center gap-2">
                  <PartyPopper className="w-5 h-5 text-micclub-gold" />
                  <span>VOTACIONES ESPECIALES</span>
                </h3>
              </div>

              {/* Selector discreto de categorías especiales con botones */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                {specialVotesData.categories.map(catKey => {
                  const isSelected = catKey === currentSpecialCatKey;
                  return (
                    <button
                      key={catKey}
                      onClick={() => {
                        setSelectedSpecialCategory(catKey);
                        setIsSpecialVotesExpanded(false);
                      }}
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

              {/* Tabla de Votos Especiales Limpia (Primeros 6, sin scrollbar, con botón expandible) */}
              {(() => {
                const displayedSpecialList = isSpecialVotesExpanded
                  ? specialCategoryRanking.fullList
                  : specialCategoryRanking.fullList.slice(0, 6);

                return (
                  <Card className="p-0 border-micclub-border overflow-hidden">
                    <div className="divide-y divide-micclub-border/40">
                      {displayedSpecialList.map((s) => {
                        const rowStyle = getRankRowStyle(s.rank);
                        const badgeStyles = getRankBadgeStyles(s.rank);

                        return (
                          <div 
                            key={s.name} 
                            style={rowStyle}
                            className="p-2.5 sm:p-3 flex items-center justify-between text-xs sm:text-sm transition-colors hover:bg-white/[0.02]"
                          >
                            <div className="flex items-center gap-2.5">
                              <div className="w-6 text-center font-display font-bold flex items-center justify-center">
                                {s.rank === 1 ? (
                                  <Crown className="w-4 h-4 text-micclub-gold" />
                                ) : s.rank === 2 ? (
                                  <Award className="w-4 h-4 text-slate-300" />
                                ) : s.rank === 3 ? (
                                  <Award className="w-4 h-4 text-amber-500" />
                                ) : (
                                  <span className={badgeStyles}>{s.rank}</span>
                                )}
                              </div>
                              <ParticipantAvatar name={s.name} photoUrl={s.photoUrl} size="sm" />
                              <span className="font-semibold text-white">{s.name}</span>
                            </div>

                            <span className="font-display font-bold text-micclub-gold text-sm">
                              {s.votes} {s.votes === 1 ? 'voto' : 'votos'}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {specialCategoryRanking.fullList.length > 6 && (
                      <div className="p-3 border-t border-micclub-border/60 bg-micclub-card2 text-center">
                        <button
                          onClick={() => setIsSpecialVotesExpanded(!isSpecialVotesExpanded)}
                          className="text-xs font-bold text-micclub-gold hover:text-white flex items-center justify-center gap-1.5 mx-auto transition-colors"
                        >
                          {isSpecialVotesExpanded ? (
                            <>
                              <ChevronUp className="w-4 h-4" /> Mostrar solo los primeros 6
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-4 h-4" /> Ver todas las votaciones ({specialCategoryRanking.fullList.length})
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </Card>
                );
              })()}
            </div>
          )}

        </section>
      )}

    </div>
  );
}
