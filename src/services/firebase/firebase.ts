import { initializeApp } from 'firebase/app';
import { 
  getDatabase, 
  ref, 
  onValue, 
  get
} from 'firebase/database';
import { 
  EventEntity, 
  Participant, 
  FreeKaraokeItem, 
  GuestArtist, 
  SpecialVoteDefinition, 
  BarDisplayState,
  ProgramModulesConfig,
  DEFAULT_PROGRAM_MODULES,
  SponsorItem,
  HistoryItem
} from '@/types';

const firebaseConfig = {
  apiKey: "AIzaSyCbpxxFmEKNvEEvl471odiCs8w5X64_860",
  authDomain: "micclub-59d39.firebaseapp.com",
  databaseURL: "https://micclub-59d39-default-rtdb.firebaseio.com",
  projectId: "micclub-59d39",
  storageBucket: "micclub-59d39.firebasestorage.app",
  messagingSenderId: "964473645346",
  appId: "1:964473645346:web:cc1a834feb25441ee21d7b",
  measurementId: "G-E9HPHGVKR1"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);

// ============================================================================
// CAPA DE AISLAMIENTO V2 SANDBOX (PROTECCIÓN 100% DE PRODUCCIÓN V1)
// - Lee en vivo (SOLO LECTURA) los nodos de V1 (settings, participants, history, freeKaraoke, primaveraVotes)
// - Todas las escrituras de V2 quedan estrictamente en el sandbox local (localStorage + memoria),
//   garantizando cero escrituras contra Firebase y cero errores PERMISSION_DENIED en consola.
// ============================================================================

const LOCAL_SANDBOX_KEY = 'micclub_v2_sandbox_state';

export const V2_READ_ONLY_MODE = true;
export const READ_ONLY_ERROR_MSG = 'Modo Solo Lectura activo: las modificaciones están deshabilitadas temporalmente.';

function assertWritable() {
  if (V2_READ_ONLY_MODE) {
    throw new Error(READ_ONLY_ERROR_MSG);
  }
}

interface V2SandboxState {
  events: Record<string, Partial<EventEntity>>;
  participants: Record<string, any>;
  deletedParticipants: Record<string, boolean>;
  programModules: Record<string, ProgramModulesConfig>;
  sponsors: SponsorItem[] | null;
  freeKaraoke: Record<string, Record<string, FreeKaraokeItem>>;
  deletedFreeKaraoke: Record<string, Record<string, boolean>>;
  guests: GuestArtist[] | null;
  specialVotes: Record<string, Record<string, SpecialVoteDefinition>>;
  specialVotesCast: Record<string, Record<string, any>>;
  history: Record<string, HistoryItem>;
  barDisplay: Record<string, BarDisplayState>;
}

function createEmptySandboxState(): V2SandboxState {
  return {
    events: {},
    participants: {},
    deletedParticipants: {},
    programModules: {},
    sponsors: null,
    freeKaraoke: {},
    deletedFreeKaraoke: {},
    guests: null,
    specialVotes: {},
    specialVotesCast: {},
    history: {},
    barDisplay: {}
  };
}

function loadLocalSandbox(): V2SandboxState {
  if (V2_READ_ONLY_MODE) {
    try {
      localStorage.removeItem(LOCAL_SANDBOX_KEY);
    } catch (e) {
      console.warn('Error limpiando sandbox local V2 en modo solo lectura:', e);
    }
    return createEmptySandboxState();
  }
  try {
    const raw = localStorage.getItem(LOCAL_SANDBOX_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...createEmptySandboxState(), ...parsed };
    }
  } catch (e) {
    console.warn('Error cargando sandbox local V2:', e);
  }
  return createEmptySandboxState();
}

let localSandbox: V2SandboxState = loadLocalSandbox();
const sandboxListeners = new Set<() => void>();

function notifySandboxListeners() {
  sandboxListeners.forEach(fn => {
    try { fn(); } catch (err) { console.error(err); }
  });
}

function saveLocalSandbox() {
  try {
    localStorage.setItem(LOCAL_SANDBOX_KEY, JSON.stringify(localSandbox));
  } catch (e) {
    console.warn('Error guardando sandbox local V2:', e);
  }
  notifySandboxListeners();
}

function subscribeSandbox(listener: () => void): () => void {
  sandboxListeners.add(listener);
  return () => {
    sandboxListeners.delete(listener);
  };
}

// Helper para adaptar un participante crudo (V1 + overlay local V2) al modelo Participant de V2
function adaptParticipantRecord(id: string, p: any, eventId: string): Participant {
  const res = p.reservations?.[eventId] || {};
  const isEvent1 = eventId === 'event1';

  const songTitle = res.songTitle ?? (isEvent1 ? p.songTitle : '') ?? '';
  const songArtist = res.songArtist ?? (isEvent1 ? p.songArtist : '') ?? '';
  const karaokeLink = res.karaokeLink ?? (isEvent1 ? p.karaokeLink : '') ?? '';
  const songConfirmed = !!(res.songConfirmed ?? (isEvent1 && p.songConfirmed));
  const people = res.people ?? (isEvent1 ? p.people : 0) ?? 0;

  // Calcular votos del público a partir de publicVotes si existen
  const publicVotes = res.publicVotes || (isEvent1 ? p.publicVotes : null) || {};
  let calcSong = 0;
  let calcPerf = 0;
  let hasPublicVotes = false;
  Object.values(publicVotes).forEach((v: any) => {
    if (v && typeof v === 'object') {
      hasPublicVotes = true;
      if (v.song) calcSong++;
      if (v.perf) calcPerf++;
    }
  });

  const voteSong = hasPublicVotes ? calcSong : (parseInt(res.voteSong ?? (isEvent1 ? p.voteSong : 0)) || 0);
  const votePerf = hasPublicVotes ? calcPerf : (parseInt(res.votePerf ?? (isEvent1 ? p.votePerf : 0)) || 0);

  return {
    id,
    eventId: eventId || 'event1',
    name: p.name || 'Sin nombre',
    email: p.email || '',
    whatsapp: p.whatsapp || '',
    photoUrl: p.photoUrl || '',
    people: parseInt(people) || 0,
    songTitle: songTitle || (isEvent1 && p.song ? String(p.song) : ''),
    songArtist,
    karaokeLink,
    songConfirmed,
    attended: true,
    extraPts: parseInt(p.extraPts) || 0,
    micclubPts: parseInt(p.micclubPts) || 0,
    referrerEmail: p.referrer || p.referrerEmail || '',
    prizes: {
      bestSong: !!(res.prizeSong ?? (isEvent1 && p.prizeSong)),
      bestPerf: !!(res.prizePerf ?? (isEvent1 && p.prizePerf)),
      bestHinchada: !!(res.prizeHinchada ?? (isEvent1 && p.prizeHinchada)),
      bestMesa: !!(res.prizeMesa ?? (isEvent1 && p.prizeMesa)),
    },
    publicVotes,
    votes: {
      song: voteSong,
      perf: votePerf,
    },
    juryScores: {
      song: res.juryScoresSong || (isEvent1 ? p.juryScoresSong : null) || res.juryScores?.song || (isEvent1 ? p.juryScores?.song : null) || {},
      perf: res.juryScoresPerf || (isEvent1 ? p.juryScoresPerf : null) || res.juryScores?.perf || (isEvent1 ? p.juryScores?.perf : null) || {},
      hinchada: res.juryScoresHinchada || (isEvent1 ? p.juryScoresHinchada : null) || res.juryScores?.hinchada || (isEvent1 ? p.juryScores?.hinchada : null) || {},
    },
    createdAt: p.timestamp || p.createdAt || Date.now()
  };
}

function mergeParticipantRaw(basePart: any, overlayPart: any): any {
  if (!basePart && !overlayPart) return null;
  if (!basePart) return { ...overlayPart };
  if (!overlayPart) return { ...basePart };

  const mergedReservations: Record<string, any> = {
    ...(basePart.reservations || {})
  };
  if (overlayPart.reservations) {
    Object.entries(overlayPart.reservations).forEach(([evId, ovRes]: [string, any]) => {
      const baseRes = mergedReservations[evId] || {};
      mergedReservations[evId] = {
        ...baseRes,
        ...ovRes,
        publicVotes: {
          ...(baseRes.publicVotes || {}),
          ...(ovRes.publicVotes || {})
        },
        juryScoresSong: {
          ...(baseRes.juryScoresSong || {}),
          ...(ovRes.juryScoresSong || {})
        },
        juryScoresPerf: {
          ...(baseRes.juryScoresPerf || {}),
          ...(ovRes.juryScoresPerf || {})
        },
        juryScoresHinchada: {
          ...(baseRes.juryScoresHinchada || {}),
          ...(ovRes.juryScoresHinchada || {})
        }
      };
    });
  }

  return {
    ...basePart,
    ...overlayPart,
    reservations: mergedReservations
  };
}

export const EventService = {
  // Reiniciar pruebas locales del sandbox V2 sin afectar V1
  resetLocalSandbox: () => {
    localSandbox = createEmptySandboxState();
    try {
      localStorage.removeItem(LOCAL_SANDBOX_KEY);
    } catch (e) {
      console.warn('Error limpiando sandbox local V2:', e);
    }
    notifySandboxListeners();
  },

  // 1. Escuchar eventos (Lee `settings` de V1 + superpone sandbox local V2)
  onEventsChange: (callback: (events: Record<string, EventEntity>) => void) => {
    let v1Settings: any = {};

    const emit = () => {
      const legacyEvents = v1Settings.events || (v1Settings.currentEvent ? { [v1Settings.currentEvent.id || 'event1']: v1Settings.currentEvent } : {});
      const globalVotingOpen = v1Settings.votingOpen !== undefined ? !!v1Settings.votingOpen : false;
      const globalBonusActive = !!v1Settings.bonus;
      const globalShowRunning = !!v1Settings.showRunning;
      const globalFlyer = v1Settings.nextEventImage || '';

      const merged: Record<string, EventEntity> = {};

      Object.entries(legacyEvents).forEach(([id, ev]: [string, any]) => {
        if (!ev) return;
        const venueName = ev.venue || 'Stanley Bar';
        const isStanley = venueName.toLowerCase().includes('stanley');
        const defaultAddress = isStanley ? '25 de Mayo 3301' : 'San Martín y Belgrano';
        const venueLower = venueName.toLowerCase();
        const nameLower = (ev.name || '').toLowerCase();
        const defaultCity = (
          venueLower.includes('humboldt') || venueLower.includes('humbolt') ||
          nameLower.includes('humboldt') || nameLower.includes('humbolt')
        )
          ? 'Humboldt'
          : 'Santa Fe';
        const isRunning = ev.showRunning !== undefined ? !!ev.showRunning : false;

        merged[id] = {
          id,
          name: ev.name || 'Mic Club Evento',
          date: ev.date || 'Próximo',
          time: ev.time || '21:00',
          venue: venueName,
          address: ev.address || defaultAddress,
          city: ev.city || defaultCity,
          capacity: Number(ev.capacity) || 80,
          freeKaraokeCap: Number(ev.freeKaraokeCap) || 20,
          status: isRunning ? 'live' : 'open_registration',
          adminPassword: v1Settings.adminPassword || '3984',
          votingOpen: ev.votingOpen !== undefined ? !!ev.votingOpen : globalVotingOpen,
          bonusActive: ev.bonusActive !== undefined ? !!ev.bonusActive : globalBonusActive,
          showRunning: ev.showRunning !== undefined ? !!ev.showRunning : globalShowRunning,
          nextEventFlyer: ev.nextEventFlyer || globalFlyer,
          programModules: ev.programModules || v1Settings.programModules || DEFAULT_PROGRAM_MODULES,
          activeModules: {
            contestants: true,
            freeKaraoke: true,
            officialVoting: true,
            specialVotes: !!ev.extraVote,
            jury: true
          },
          createdAt: ev.startedAt || Date.now(),
          updatedAt: Date.now()
        };
      });

      // Superponer eventos del sandbox local V2
      Object.entries(localSandbox.events || {}).forEach(([id, ev]: [string, any]) => {
        if (!ev) return;
        merged[id] = {
          ...(merged[id] || {
            id,
            name: 'Mic Club Evento',
            date: 'Próximo',
            time: '21:00',
            venue: 'Stanley Bar',
            address: '25 de Mayo 3301',
            city: 'Santa Fe',
            capacity: 80,
            freeKaraokeCap: 20,
            status: 'open_registration',
            programModules: DEFAULT_PROGRAM_MODULES,
            activeModules: {
              contestants: true,
              freeKaraoke: true,
              officialVoting: true,
              specialVotes: false,
              jury: true
            },
            createdAt: Date.now(),
            updatedAt: Date.now()
          }),
          ...ev
        };
      });

      callback(merged);
    };

    const unsubV1 = onValue(ref(db, 'settings'), (snap) => {
      v1Settings = snap.val() || {};
      emit();
    }, () => {
      emit();
    });

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubLocal();
    };
  },

  // Guardar / Actualizar evento y switches (SOLO en sandbox local V2, sin tocar V1)
  saveEvent: async (event: EventEntity) => {
    assertWritable();
    const updatedEvent: EventEntity = {
      ...event,
      status: event.showRunning ? 'live' : (event.status === 'live' ? 'open_registration' : event.status),
      updatedAt: Date.now()
    };

    localSandbox.events[event.id] = updatedEvent;
    saveLocalSandbox();
  },

  // 2. Escuchar participantes (Lee `participants` de V1 + superpone sandbox local V2)
  onParticipantsChange: (eventId: string, callback: (participants: Record<string, Participant>) => void) => {
    let v1Parts: Record<string, any> = {};

    const emit = () => {
      const deletedMap = localSandbox.deletedParticipants || {};
      const overlayParts = localSandbox.participants || {};

      const allIds = new Set([...Object.keys(v1Parts), ...Object.keys(overlayParts)]);
      const adapted: Record<string, Participant> = {};

      allIds.forEach((id) => {
        if (deletedMap[id]) return;
        const mergedRaw = mergeParticipantRaw(v1Parts[id], overlayParts[id]);
        if (!mergedRaw) return;
        adapted[id] = adaptParticipantRecord(id, mergedRaw, eventId || 'event1');
      });

      callback(adapted);
    };

    const unsubV1 = onValue(ref(db, 'participants'), (snap) => {
      v1Parts = snap.val() || {};
      emit();
    }, () => {
      emit();
    });

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubLocal();
    };
  },

  // Guardar participante (SOLO en sandbox local V2, sin pisar V1 ni otras fechas)
  saveParticipant: async (p: Participant) => {
    assertWritable();
    const eventId = p.eventId || 'event1';
    const isEvent1 = eventId === 'event1';
    const existingOverlay = localSandbox.participants[p.id] || {};
    const existingRes = existingOverlay.reservations?.[eventId] || {};

    const rawUpdate: any = {
      ...existingOverlay,
      id: p.id,
      name: p.name,
      email: p.email,
      whatsapp: p.whatsapp || '',
      photoUrl: p.photoUrl !== undefined ? p.photoUrl : (existingOverlay.photoUrl || ''),
      extraPts: p.extraPts,
      referrer: p.referrerEmail || existingOverlay.referrer || '',
      updatedAt: Date.now(),
      ...(isEvent1
        ? {
            people: p.people,
            songTitle: p.songTitle,
            songArtist: p.songArtist,
            song: p.songTitle && p.songArtist ? `${p.songTitle} - ${p.songArtist}` : p.songTitle,
            karaokeLink: p.karaokeLink,
            songConfirmed: p.songConfirmed,
          }
        : {}),
      reservations: {
        ...(existingOverlay.reservations || {}),
        [eventId]: {
          ...existingRes,
          people: p.people,
          songTitle: p.songTitle,
          songArtist: p.songArtist,
          karaokeLink: p.karaokeLink,
          songConfirmed: p.songConfirmed,
          voteSong: p.votes?.song ?? existingRes.voteSong ?? 0,
          votePerf: p.votes?.perf ?? existingRes.votePerf ?? 0,
          prizeSong: p.prizes?.bestSong ?? existingRes.prizeSong ?? false,
          prizePerf: p.prizes?.bestPerf ?? existingRes.prizePerf ?? false,
          prizeHinchada: p.prizes?.bestHinchada ?? existingRes.prizeHinchada ?? false,
          prizeMesa: p.prizes?.bestMesa ?? existingRes.prizeMesa ?? false,
          juryScoresSong: p.juryScores?.song || existingRes.juryScoresSong || {},
          juryScoresPerf: p.juryScores?.perf || existingRes.juryScoresPerf || {},
          juryScoresHinchada: p.juryScores?.hinchada || existingRes.juryScoresHinchada || {},
        }
      }
    };

    if (p.micclubPts !== undefined) {
      rawUpdate.micclubPts = p.micclubPts;
    }

    if (localSandbox.deletedParticipants[p.id]) {
      delete localSandbox.deletedParticipants[p.id];
    }

    localSandbox.participants[p.id] = rawUpdate;
    saveLocalSandbox();
  },

  deleteParticipant: async (id: string) => {
    assertWritable();
    localSandbox.deletedParticipants[id] = true;
    saveLocalSandbox();
  },

  // Voto Público Seguro por Dispositivo (voterId) - guardado solo en sandbox local V2
  castPublicVote: async (
    eventId: string,
    voterId: string,
    songPartId: string | null,
    perfPartId: string | null
  ) => {
    assertWritable();
    let v1Parts: Record<string, any> = {};
    try {
      const snap = await get(ref(db, 'participants'));
      v1Parts = snap.val() || {};
    } catch {
      v1Parts = {};
    }

    const allIds = new Set([...Object.keys(v1Parts), ...Object.keys(localSandbox.participants || {})]);

    for (const pid of allIds) {
      const existingOverlay = localSandbox.participants[pid] || {};
      const existingRes = existingOverlay.reservations?.[eventId] || {};
      const existingPubVotes = existingRes.publicVotes || {};

      const isSongSelected = pid === songPartId;
      const isPerfSelected = pid === perfPartId;

      const updatedVoterEntry: Record<string, boolean> = {};
      if (isSongSelected) updatedVoterEntry.song = true;
      if (isPerfSelected) updatedVoterEntry.perf = true;

      const nextPubVotes = { ...existingPubVotes };
      if (Object.keys(updatedVoterEntry).length > 0) {
        nextPubVotes[voterId] = updatedVoterEntry;
      } else {
        delete nextPubVotes[voterId];
      }

      localSandbox.participants[pid] = {
        ...existingOverlay,
        reservations: {
          ...(existingOverlay.reservations || {}),
          [eventId]: {
            ...existingRes,
            publicVotes: nextPubVotes
          }
        }
      };
    }

    saveLocalSandbox();
  },

  // Calificación del Jurado por Dispositivo (jurorId) - guardado solo en sandbox local V2
  submitJurorScores: async (
    eventId: string,
    jurorId: string,
    participantId: string,
    scores: {
      song?: Record<string, number>;
      perf?: Record<string, number>;
      hinchada?: Record<string, number>;
    }
  ) => {
    assertWritable();
    const existingOverlay = localSandbox.participants[participantId] || {};
    const existingRes = existingOverlay.reservations?.[eventId] || {};

    const nextRes = {
      ...existingRes,
      juryScoresSong: {
        ...(existingRes.juryScoresSong || {}),
        ...(scores.song ? { [jurorId]: scores.song } : {})
      },
      juryScoresPerf: {
        ...(existingRes.juryScoresPerf || {}),
        ...(scores.perf ? { [jurorId]: scores.perf } : {})
      },
      juryScoresHinchada: {
        ...(existingRes.juryScoresHinchada || {}),
        ...(scores.hinchada ? { [jurorId]: scores.hinchada } : {})
      }
    };

    localSandbox.participants[participantId] = {
      ...existingOverlay,
      reservations: {
        ...(existingOverlay.reservations || {}),
        [eventId]: nextRes
      }
    };

    saveLocalSandbox();
  },

  // Otorgar puntos automáticos de recomendación / referido (+10 pts) en sandbox local V2
  awardReferralBonus: async (referrerEmail: string) => {
    assertWritable();
    if (!referrerEmail || !referrerEmail.includes('@')) return;
    let v1Parts: Record<string, any> = {};
    try {
      const snap = await get(ref(db, 'participants'));
      v1Parts = snap.val() || {};
    } catch {
      v1Parts = {};
    }
    const emailClean = referrerEmail.trim().toLowerCase();

    const allIds = new Set([...Object.keys(v1Parts), ...Object.keys(localSandbox.participants || {})]);
    for (const rId of allIds) {
      const merged = mergeParticipantRaw(v1Parts[rId], localSandbox.participants[rId]);
      if (merged?.email && merged.email.trim().toLowerCase() === emailClean) {
        const currentPts = parseInt(merged.micclubPts) || 0;
        const nextPts = currentPts + 10;
        localSandbox.participants[rId] = {
          ...(localSandbox.participants[rId] || {}),
          micclubPts: nextPts
        };
        saveLocalSandbox();
        break;
      }
    }
  },

  // Escuchar Módulos del Programa
  onProgramModulesChange: (eventId: string, callback: (mods: ProgramModulesConfig) => void) => {
    let v1Mods: any = null;

    const emit = () => {
      const localMods = localSandbox.programModules?.[eventId];
      callback({
        ...DEFAULT_PROGRAM_MODULES,
        ...(v1Mods || {}),
        ...(localMods || {})
      });
    };

    const unsubV1 = onValue(ref(db, `settings/events/${eventId}/programModules`), (snap) => {
      v1Mods = snap.val();
      emit();
    }, () => emit());

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubLocal();
    };
  },

  saveProgramModules: async (eventId: string, mods: ProgramModulesConfig) => {
    assertWritable();
    if (!localSandbox.programModules) localSandbox.programModules = {};
    localSandbox.programModules[eventId] = mods;
    saveLocalSandbox();
  },

  // Escuchar Sponsors
  onSponsorsChange: (callback: (sponsors: SponsorItem[]) => void) => {
    let v1Sponsors: SponsorItem[] = [];

    const emit = () => {
      if (localSandbox.sponsors) {
        callback(localSandbox.sponsors);
      } else {
        callback(v1Sponsors);
      }
    };

    const unsubV1 = onValue(ref(db, 'settings/sponsors'), (snap) => {
      const raw = snap.val() || [];
      const list: SponsorItem[] = [];
      if (Array.isArray(raw)) {
        raw.forEach((s, idx) => {
          if (s) list.push({ id: `sp_${idx}`, name: s.name, img: s.img, link: s.link });
        });
      } else if (typeof raw === 'object') {
        Object.entries(raw).forEach(([k, s]: [string, any]) => {
          if (s) list.push({ id: k, name: s.name, img: s.img, link: s.link });
        });
      }
      v1Sponsors = list;
      emit();
    }, () => emit());

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubLocal();
    };
  },

  saveSponsorsList: async (sponsors: SponsorItem[]) => {
    assertWritable();
    localSandbox.sponsors = sponsors;
    saveLocalSandbox();
  },

  // Escuchar Karaoke Libre
  onFreeKaraokeChange: (eventId: string, callback: (list: Record<string, FreeKaraokeItem>) => void) => {
    let v1Free: Record<string, FreeKaraokeItem> = {};

    const emit = () => {
      const deleted = localSandbox.deletedFreeKaraoke?.[eventId] || {};
      const localItems = localSandbox.freeKaraoke?.[eventId] || {};
      const combined = { ...v1Free, ...localItems };
      const finalResult: Record<string, FreeKaraokeItem> = {};
      Object.entries(combined).forEach(([id, item]) => {
        if (!deleted[id] && item && item.name) {
          finalResult[id] = item;
        }
      });
      callback(finalResult);
    };

    const unsubV1 = onValue(ref(db, 'freeKaraoke'), (snap) => {
      const data = snap.val() || {};
      const evData = data[eventId] || (eventId === 'event1' ? (data['event1'] || data) : {});
      const result: Record<string, FreeKaraokeItem> = {};

      if (evData && typeof evData === 'object') {
        Object.entries(evData).forEach(([id, item]: [string, any]) => {
          if (item && item.name) {
            result[id] = {
              id,
              eventId,
              name: item.name,
              songTitle: item.songTitle || item.song || '',
              songArtist: item.songArtist || '',
              youtubeLink: item.youtubeLink || item.link || '',
              createdAt: item.createdAt || Date.now()
            };
          }
        });
      }
      v1Free = result;
      emit();
    }, () => emit());

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubLocal();
    };
  },

  addFreeKaraoke: async (item: FreeKaraokeItem) => {
    assertWritable();
    const eventId = item.eventId || 'event1';
    if (!localSandbox.freeKaraoke[eventId]) localSandbox.freeKaraoke[eventId] = {};
    localSandbox.freeKaraoke[eventId][item.id] = item;
    saveLocalSandbox();
  },

  deleteFreeKaraoke: async (eventId: string, id: string) => {
    assertWritable();
    if (!localSandbox.deletedFreeKaraoke[eventId]) localSandbox.deletedFreeKaraoke[eventId] = {};
    localSandbox.deletedFreeKaraoke[eventId][id] = true;
    if (localSandbox.freeKaraoke[eventId]) {
      delete localSandbox.freeKaraoke[eventId][id];
    }
    saveLocalSandbox();
  },

  // Escuchar Artistas Invitados
  onGuestsChange: (eventId: string, callback: (guests: Record<string, GuestArtist>) => void) => {
    let v1Guests: Record<string, GuestArtist> = {};

    const emit = () => {
      const activeList = localSandbox.guests;
      if (activeList) {
        const res: Record<string, GuestArtist> = {};
        activeList.forEach((g, idx) => {
          const id = g.id || `g_${idx}`;
          res[id] = { ...g, id, order: idx };
        });
        callback(res);
      } else {
        callback(v1Guests);
      }
    };

    const unsubV1 = onValue(ref(db, 'settings/guestArtists'), (snap) => {
      const rawGuests = snap.val() || [];
      const result: Record<string, GuestArtist> = {};
      if (Array.isArray(rawGuests)) {
        rawGuests.forEach((g: any, idx: number) => {
          if (g && g.name) {
            const id = `g_${idx}`;
            result[id] = {
              id,
              eventId,
              name: g.name,
              songTitle: g.song || g.songTitle || 'Artista Invitado',
              youtubeLink: g.youtubeLink || g.url || '',
              order: idx
            };
          }
        });
      }
      v1Guests = result;
      emit();
    }, () => emit());

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubLocal();
    };
  },

  saveGuestsList: async (guests: GuestArtist[]) => {
    assertWritable();
    localSandbox.guests = guests;
    saveLocalSandbox();
  },

  // Escuchar Votaciones Especiales
  onSpecialVotesChange: (eventId: string, callback: (votes: Record<string, SpecialVoteDefinition>) => void) => {
    let v1Special: Record<string, SpecialVoteDefinition> = {};

    const emit = () => {
      const localSpecial = localSandbox.specialVotes?.[eventId] || {};
      callback({ ...v1Special, ...localSpecial });
    };

    const unsubV1 = onValue(ref(db, `settings/events/${eventId}/extraVote`), (snap) => {
      const extra = snap.val();
      const result: Record<string, SpecialVoteDefinition> = {};
      if (extra && extra.enabled) {
        result['extraVote'] = {
          id: 'extraVote',
          eventId,
          title: extra.title || 'Votación Especial',
          isOpen: true,
          categories: (extra.categories || []).map((c: any) => ({
            id: c.id,
            label: `${c.emoji ? c.emoji + ' ' : ''}${c.name || c.label}`,
            allowContestants: true,
            allowFreeKaraoke: true
          })),
          createdAt: Date.now()
        };
      }
      v1Special = result;
      emit();
    }, () => emit());

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubLocal();
    };
  },

  saveSpecialVote: async (voteDef: SpecialVoteDefinition) => {
    assertWritable();
    if (!localSandbox.specialVotes[voteDef.eventId]) {
      localSandbox.specialVotes[voteDef.eventId] = {};
    }
    localSandbox.specialVotes[voteDef.eventId][voteDef.id] = voteDef;
    saveLocalSandbox();
  },

  // Enviar Voto Especial de un dispositivo (voterId) en sandbox local V2
  castSpecialVote: async (eventId: string, voterId: string, selections: Record<string, string>) => {
    assertWritable();
    const payload = {
      ...selections,
      updatedAt: Date.now()
    };
    if (!localSandbox.specialVotesCast[eventId]) {
      localSandbox.specialVotesCast[eventId] = {};
    }
    localSandbox.specialVotesCast[eventId][voterId] = payload;
    saveLocalSandbox();
  },

  // Escuchar Votos Especiales emitidos para conteo de resultados (ambos nodos V1 + sandbox local)
  onSpecialVotesCastChange: (eventId: string, callback: (votes: Record<string, any>) => void) => {
    let v1SettingsVotes: Record<string, any> = {};
    let v1RootVotes: Record<string, any> = {};

    const emit = () => {
      const localVotes = localSandbox.specialVotesCast?.[eventId] || {};
      callback({ ...v1RootVotes, ...v1SettingsVotes, ...localVotes });
    };

    const unsubV1Settings = onValue(ref(db, `settings/primaveraVotes/${eventId}`), (snap) => {
      v1SettingsVotes = snap.val() || {};
      emit();
    }, () => emit());

    const unsubV1Root = onValue(ref(db, `primaveraVotes/${eventId}`), (snap) => {
      v1RootVotes = snap.val() || {};
      emit();
    }, () => emit());

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1Settings();
      unsubV1Root();
      unsubLocal();
    };
  },

  // Escuchar TODAS las votaciones especiales de V1 (`settings/primaveraVotes` Y `primaveraVotes`) + sandbox local V2
  onAllSpecialVotesChange: (callback: (allVotes: Record<string, any>) => void) => {
    let v1SettingsAll: Record<string, any> = {};
    let v1RootAll: Record<string, any> = {};

    const emit = () => {
      const merged: Record<string, any> = {};
      const mergeSource = (source: Record<string, any>) => {
        Object.entries(source || {}).forEach(([evId, votes]) => {
          if (votes && typeof votes === 'object') {
            merged[evId] = { ...(merged[evId] || {}), ...votes };
          }
        });
      };

      mergeSource(v1RootAll);
      mergeSource(v1SettingsAll);
      mergeSource(localSandbox.specialVotesCast || {});

      callback(merged);
    };

    const unsubV1Settings = onValue(ref(db, 'settings/primaveraVotes'), (snap) => {
      v1SettingsAll = snap.val() || {};
      emit();
    }, () => emit());

    const unsubV1Root = onValue(ref(db, 'primaveraVotes'), (snap) => {
      v1RootAll = snap.val() || {};
      emit();
    }, () => emit());

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1Settings();
      unsubV1Root();
      unsubLocal();
    };
  },

  // Escuchar Historial (Lee `history` de V1 + superpone sandbox local V2)
  onHistoryChange: (callback: (history: Record<string, HistoryItem>) => void) => {
    let v1History: Record<string, HistoryItem> = {};

    const emit = () => {
      callback({
        ...v1History,
        ...(localSandbox.history || {})
      });
    };

    const unsubV1 = onValue(ref(db, 'history'), (snap) => {
      v1History = snap.val() || {};
      emit();
    }, () => emit());

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubLocal();
    };
  },

  archiveEventSnapshot: async (
    _eventId: string,
    eventInfo: any,
    participantsSnapshot: Record<string, any>,
    specialVotesSnapshot?: Record<string, any>
  ) => {
    assertWritable();
    const timestamp = Date.now();
    const dateFormatted = new Date().toLocaleDateString('es-AR');

    const historyItem: HistoryItem = {
      closedAt: timestamp,
      closedDate: dateFormatted,
      eventInfo: {
        name: eventInfo.name,
        date: eventInfo.date,
        venue: eventInfo.venue || 'Stanley Bar',
        address: eventInfo.address || '',
        city: eventInfo.city || '',
        time: eventInfo.time || '21:00',
        startedAt: eventInfo.startedAt || timestamp
      },
      participants: participantsSnapshot,
      ...(specialVotesSnapshot ? { specialVotes: specialVotesSnapshot } : {})
    };

    localSandbox.history[String(timestamp)] = historyItem;

    // Sumar puntos al ranking general en el sandbox local de V2
    Object.entries(participantsSnapshot).forEach(([id, p]: [string, any]) => {
      const addedPts = p.eventMicclubPts || p.totalScore || 0;
      const currentPts = p.micclubPts || 0;
      localSandbox.participants[id] = {
        ...(localSandbox.participants[id] || {}),
        micclubPts: currentPts + addedPts
      };
    });

    saveLocalSandbox();
  },

  // Emisión en Pantalla Bar
  onBarDisplayChange: (eventId: string, callback: (state: BarDisplayState) => void) => {
    let v1Bar: BarDisplayState | null = null;

    const emit = () => {
      const localBar = localSandbox.barDisplay?.[eventId];
      callback(
        localBar ||
        v1Bar ||
        { currentMode: 'standby', activeEventId: eventId, updatedAt: Date.now() }
      );
    };

    const unsubV1 = onValue(ref(db, `settings/barDisplay/${eventId}`), (snap) => {
      v1Bar = snap.val();
      emit();
    }, () => emit());

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubLocal();
    };
  },

  setBarDisplay: async (eventId: string, state: Partial<BarDisplayState>) => {
    assertWritable();
    const existing = localSandbox.barDisplay?.[eventId] || {
      currentMode: 'standby',
      activeEventId: eventId,
      updatedAt: Date.now()
    };
    const nextState: BarDisplayState = {
      ...existing,
      ...state,
      activeEventId: eventId,
      updatedAt: Date.now()
    };
    if (!localSandbox.barDisplay) localSandbox.barDisplay = {};
    localSandbox.barDisplay[eventId] = nextState;
    saveLocalSandbox();
  },

  // ==========================================
  // SIMULACIÓN & PRUEBAS (DEMO MODE AISLADO EN SANDBOX LOCAL V2)
  // ==========================================
  seedSimulationVotes: async (eventId: string) => {
    assertWritable();
    let v1Parts: Record<string, any> = {};
    try {
      const snap = await get(ref(db, 'participants'));
      v1Parts = snap.val() || {};
    } catch {
      v1Parts = {};
    }
    const partIds = Array.from(new Set([...Object.keys(v1Parts), ...Object.keys(localSandbox.participants || {})]));
    if (partIds.length === 0) return;

    const isEvent1 = eventId === 'event1';
    for (const id of partIds) {
      const randomSongVotes = Math.floor(Math.random() * 8);
      const randomPerfVotes = Math.floor(Math.random() * 8);
      const existingOverlay = localSandbox.participants[id] || {};
      const existingRes = existingOverlay.reservations?.[eventId] || {};

      localSandbox.participants[id] = {
        ...existingOverlay,
        ...(isEvent1 ? { voteSong: randomSongVotes, votePerf: randomPerfVotes } : {}),
        reservations: {
          ...(existingOverlay.reservations || {}),
          [eventId]: {
            ...existingRes,
            voteSong: randomSongVotes,
            votePerf: randomPerfVotes
          }
        }
      };
    }
    saveLocalSandbox();
  },

  clearSimulationVotes: async (eventId: string) => {
    assertWritable();
    let v1Parts: Record<string, any> = {};
    try {
      const snap = await get(ref(db, 'participants'));
      v1Parts = snap.val() || {};
    } catch {
      v1Parts = {};
    }
    const partIds = Array.from(new Set([...Object.keys(v1Parts), ...Object.keys(localSandbox.participants || {})]));
    const isEvent1 = eventId === 'event1';

    for (const id of partIds) {
      const existingOverlay = localSandbox.participants[id] || {};
      const existingRes = existingOverlay.reservations?.[eventId] || {};

      localSandbox.participants[id] = {
        ...existingOverlay,
        ...(isEvent1 ? { voteSong: 0, votePerf: 0 } : {}),
        reservations: {
          ...(existingOverlay.reservations || {}),
          [eventId]: {
            ...existingRes,
            voteSong: 0,
            votePerf: 0,
            publicVotes: {}
          }
        }
      };
    }
    saveLocalSandbox();
  }
};
