import { initializeApp } from 'firebase/app';
import { 
  getDatabase, 
  ref, 
  set, 
  onValue, 
  update,
  remove,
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
// - Lee en tiempo real los nodos de V1 (settings, participants, history, freeKaraoke, primaveraVotes)
// - Todas las escrituras de V2 van exclusivamente a `v2_sandbox/...` y cache local,
//   garantizando que ninguna prueba o cambio en V2 afecte la app en producción.
// ============================================================================

const LOCAL_SANDBOX_KEY = 'micclub_v2_sandbox_state';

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

const defaultSandboxState: V2SandboxState = {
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

function loadLocalSandbox(): V2SandboxState {
  try {
    const raw = localStorage.getItem(LOCAL_SANDBOX_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...defaultSandboxState, ...parsed };
    }
  } catch (e) {
    console.warn('Error cargando sandbox local V2:', e);
  }
  return { ...defaultSandboxState };
}

let localSandbox: V2SandboxState = loadLocalSandbox();
const sandboxListeners = new Set<() => void>();

function saveLocalSandbox() {
  try {
    localStorage.setItem(LOCAL_SANDBOX_KEY, JSON.stringify(localSandbox));
  } catch (e) {
    console.warn('Error guardando sandbox local V2:', e);
  }
  sandboxListeners.forEach(fn => {
    try { fn(); } catch (err) { console.error(err); }
  });
}

function subscribeSandbox(listener: () => void): () => void {
  sandboxListeners.add(listener);
  return () => {
    sandboxListeners.delete(listener);
  };
}

// Intentar sincronizar con nodo aislado `v2_sandbox` en Firebase sin tocar nodos raíz de V1
async function safeFirebaseUpdate(subPath: string, data: any) {
  try {
    await update(ref(db, `v2_sandbox/${subPath}`), data);
  } catch (e) {
    // Si las reglas de Firebase restringen el nodo nuevo, el estado local mantiene todo funcionando
  }
}

async function safeFirebaseSet(subPath: string, data: any) {
  try {
    await set(ref(db, `v2_sandbox/${subPath}`), data);
  } catch (e) {}
}

// Helper para adaptar un participante crudo (V1 + overlay V2) al modelo Participant de V2
function adaptParticipantRecord(id: string, p: any, eventId: string): Participant {
  const res = p.reservations?.[eventId] || {};
  const isEvent1 = eventId === 'event1';

  const songTitle = res.songTitle ?? (isEvent1 ? p.songTitle : '') ?? p.song ?? '';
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

  const voteSong = hasPublicVotes ? calcSong : (parseInt(res.voteSong ?? p.voteSong) || 0);
  const votePerf = hasPublicVotes ? calcPerf : (parseInt(res.votePerf ?? p.votePerf) || 0);

  return {
    id,
    eventId: eventId || 'event1',
    name: p.name || 'Sin nombre',
    email: p.email || '',
    whatsapp: p.whatsapp || '',
    photoUrl: p.photoUrl || '',
    people: parseInt(people) || 0,
    songTitle,
    songArtist,
    karaokeLink,
    songConfirmed,
    attended: true,
    extraPts: parseInt(p.extraPts) || 0,
    micclubPts: parseInt(p.micclubPts) || 0,
    referrerEmail: p.referrer || p.referrerEmail || '',
    prizes: {
      bestSong: !!(res.prizeSong ?? p.prizeSong),
      bestPerf: !!(res.prizePerf ?? p.prizePerf),
      bestHinchada: !!(res.prizeHinchada ?? p.prizeHinchada),
      bestMesa: !!(res.prizeMesa ?? p.prizeMesa),
    },
    publicVotes,
    votes: {
      song: voteSong,
      perf: votePerf,
    },
    juryScores: {
      song: res.juryScoresSong || p.juryScoresSong || res.juryScores?.song || p.juryScores?.song || {},
      perf: res.juryScoresPerf || p.juryScoresPerf || res.juryScores?.perf || p.juryScores?.perf || {},
      hinchada: res.juryScoresHinchada || p.juryScoresHinchada || res.juryScores?.hinchada || p.juryScores?.hinchada || {},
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
  // 1. Escuchar eventos (Lee `settings` de V1 + superpone `v2_sandbox/events`)
  onEventsChange: (callback: (events: Record<string, EventEntity>) => void) => {
    let v1Settings: any = {};
    let v2RemoteEvents: Record<string, any> = {};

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
        const defaultCity = (venueName.toLowerCase().includes('humboldt') || (ev.name || '').toLowerCase().includes('humboldt'))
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

      // Superponer eventos de v2_sandbox remoto y local
      const combinedOverlay = { ...v2RemoteEvents, ...(localSandbox.events || {}) };
      Object.entries(combinedOverlay).forEach(([id, ev]: [string, any]) => {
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
    });

    const unsubV2 = onValue(ref(db, 'v2_sandbox/events'), (snap) => {
      v2RemoteEvents = snap.val() || {};
      emit();
    }, () => {
      emit();
    });

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubV2();
      unsubLocal();
    };
  },

  // Guardar / Actualizar evento y switches (SOLO en v2_sandbox, sin tocar V1)
  saveEvent: async (event: EventEntity) => {
    const updatedEvent: EventEntity = {
      ...event,
      status: event.showRunning ? 'live' : (event.status === 'live' ? 'open_registration' : event.status),
      updatedAt: Date.now()
    };

    localSandbox.events[event.id] = updatedEvent;
    saveLocalSandbox();
    await safeFirebaseSet(`events/${event.id}`, updatedEvent);
  },

  // 2. Escuchar participantes (Lee `participants` de V1 + superpone `v2_sandbox/participants`)
  onParticipantsChange: (eventId: string, callback: (participants: Record<string, Participant>) => void) => {
    let v1Parts: Record<string, any> = {};
    let v2RemoteParts: Record<string, any> = {};
    let v2RemoteDeleted: Record<string, boolean> = {};

    const emit = () => {
      const deletedMap = { ...v2RemoteDeleted, ...(localSandbox.deletedParticipants || {}) };
      const overlayParts = { ...v2RemoteParts };
      Object.entries(localSandbox.participants || {}).forEach(([id, ov]) => {
        overlayParts[id] = mergeParticipantRaw(overlayParts[id], ov);
      });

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
    });

    const unsubV2 = onValue(ref(db, 'v2_sandbox/participants'), (snap) => {
      v2RemoteParts = snap.val() || {};
      emit();
    }, () => {
      emit();
    });

    const unsubDel = onValue(ref(db, 'v2_sandbox/deletedParticipants'), (snap) => {
      v2RemoteDeleted = snap.val() || {};
      emit();
    }, () => {});

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubV2();
      unsubDel();
      unsubLocal();
    };
  },

  // Guardar participante (SOLO en v2_sandbox, sin tocar V1)
  saveParticipant: async (p: Participant) => {
    const eventId = p.eventId || 'event1';
    const existingOverlay = localSandbox.participants[p.id] || {};
    const existingRes = existingOverlay.reservations?.[eventId] || {};

    const rawUpdate: any = {
      ...existingOverlay,
      id: p.id,
      name: p.name,
      email: p.email,
      whatsapp: p.whatsapp || '',
      photoUrl: p.photoUrl !== undefined ? p.photoUrl : (existingOverlay.photoUrl || ''),
      people: p.people,
      songTitle: p.songTitle,
      songArtist: p.songArtist,
      song: p.songTitle && p.songArtist ? `${p.songTitle} - ${p.songArtist}` : p.songTitle,
      karaokeLink: p.karaokeLink,
      songConfirmed: p.songConfirmed,
      extraPts: p.extraPts,
      referrer: p.referrerEmail || existingOverlay.referrer || '',
      updatedAt: Date.now(),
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
    await safeFirebaseUpdate(`participants/${p.id}`, rawUpdate);
  },

  deleteParticipant: async (id: string) => {
    localSandbox.deletedParticipants[id] = true;
    saveLocalSandbox();
    await safeFirebaseSet(`deletedParticipants/${id}`, true);
  },

  // Voto Público Seguro por Dispositivo (voterId) - guardado en v2_sandbox
  castPublicVote: async (
    eventId: string,
    voterId: string,
    songPartId: string | null,
    perfPartId: string | null
  ) => {
    const snap = await get(ref(db, 'participants'));
    const v1Parts = snap.val() || {};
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

      const nextOverlay = {
        ...existingOverlay,
        reservations: {
          ...(existingOverlay.reservations || {}),
          [eventId]: {
            ...existingRes,
            publicVotes: nextPubVotes
          }
        }
      };

      localSandbox.participants[pid] = nextOverlay;
      await safeFirebaseUpdate(`participants/${pid}/reservations/${eventId}/publicVotes`, {
        [voterId]: Object.keys(updatedVoterEntry).length > 0 ? updatedVoterEntry : null
      });
    }

    saveLocalSandbox();
  },

  // Calificación del Jurado por Dispositivo (jurorId) - guardado en v2_sandbox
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
    await safeFirebaseUpdate(`participants/${participantId}/reservations/${eventId}`, nextRes);
  },

  // Otorgar puntos automáticos de recomendación / referido (+10 pts) en v2_sandbox
  awardReferralBonus: async (referrerEmail: string) => {
    if (!referrerEmail || !referrerEmail.includes('@')) return;
    const snap = await get(ref(db, 'participants'));
    const v1Parts = snap.val() || {};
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
        await safeFirebaseUpdate(`participants/${rId}`, { micclubPts: nextPts });
        break;
      }
    }
  },

  // Escuchar Módulos del Programa
  onProgramModulesChange: (eventId: string, callback: (mods: ProgramModulesConfig) => void) => {
    let v1Mods: any = null;
    let v2Mods: any = null;

    const emit = () => {
      const localMods = localSandbox.programModules?.[eventId];
      callback({
        ...DEFAULT_PROGRAM_MODULES,
        ...(v1Mods || {}),
        ...(v2Mods || {}),
        ...(localMods || {})
      });
    };

    const unsubV1 = onValue(ref(db, `settings/events/${eventId}/programModules`), (snap) => {
      v1Mods = snap.val();
      emit();
    });

    const unsubV2 = onValue(ref(db, `v2_sandbox/programModules/${eventId}`), (snap) => {
      v2Mods = snap.val();
      emit();
    }, () => emit());

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubV2();
      unsubLocal();
    };
  },

  saveProgramModules: async (eventId: string, mods: ProgramModulesConfig) => {
    if (!localSandbox.programModules) localSandbox.programModules = {};
    localSandbox.programModules[eventId] = mods;
    saveLocalSandbox();
    await safeFirebaseSet(`programModules/${eventId}`, mods);
  },

  // Escuchar Sponsors
  onSponsorsChange: (callback: (sponsors: SponsorItem[]) => void) => {
    let v1Sponsors: SponsorItem[] = [];
    let v2Sponsors: SponsorItem[] | null = null;

    const emit = () => {
      if (localSandbox.sponsors) {
        callback(localSandbox.sponsors);
      } else if (v2Sponsors) {
        callback(v2Sponsors);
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
    });

    const unsubV2 = onValue(ref(db, 'v2_sandbox/sponsors'), (snap) => {
      v2Sponsors = snap.val() || null;
      emit();
    }, () => emit());

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubV2();
      unsubLocal();
    };
  },

  saveSponsorsList: async (sponsors: SponsorItem[]) => {
    localSandbox.sponsors = sponsors;
    saveLocalSandbox();
    await safeFirebaseSet('sponsors', sponsors);
  },

  // Escuchar Karaoke Libre
  onFreeKaraokeChange: (eventId: string, callback: (list: Record<string, FreeKaraokeItem>) => void) => {
    let v1Free: Record<string, FreeKaraokeItem> = {};
    let v2Free: Record<string, FreeKaraokeItem> = {};

    const emit = () => {
      const deleted = localSandbox.deletedFreeKaraoke?.[eventId] || {};
      const localItems = localSandbox.freeKaraoke?.[eventId] || {};
      const combined = { ...v1Free, ...v2Free, ...localItems };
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
      const evData = data[eventId] || data['event1'] || data;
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
    });

    const unsubV2 = onValue(ref(db, `v2_sandbox/freeKaraoke/${eventId}`), (snap) => {
      v2Free = snap.val() || {};
      emit();
    }, () => emit());

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubV2();
      unsubLocal();
    };
  },

  addFreeKaraoke: async (item: FreeKaraokeItem) => {
    const eventId = item.eventId || 'event1';
    if (!localSandbox.freeKaraoke[eventId]) localSandbox.freeKaraoke[eventId] = {};
    localSandbox.freeKaraoke[eventId][item.id] = item;
    saveLocalSandbox();
    await safeFirebaseSet(`freeKaraoke/${eventId}/${item.id}`, item);
  },

  deleteFreeKaraoke: async (eventId: string, id: string) => {
    if (!localSandbox.deletedFreeKaraoke[eventId]) localSandbox.deletedFreeKaraoke[eventId] = {};
    localSandbox.deletedFreeKaraoke[eventId][id] = true;
    if (localSandbox.freeKaraoke[eventId]) {
      delete localSandbox.freeKaraoke[eventId][id];
    }
    saveLocalSandbox();
    await safeFirebaseSet(`freeKaraoke/${eventId}/${id}`, null);
  },

  // Escuchar Artistas Invitados
  onGuestsChange: (eventId: string, callback: (guests: Record<string, GuestArtist>) => void) => {
    let v1Guests: Record<string, GuestArtist> = {};
    let v2Guests: GuestArtist[] | null = null;

    const emit = () => {
      const activeList = localSandbox.guests || v2Guests;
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
    });

    const unsubV2 = onValue(ref(db, 'v2_sandbox/guests'), (snap) => {
      v2Guests = snap.val() || null;
      emit();
    }, () => emit());

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubV2();
      unsubLocal();
    };
  },

  saveGuestsList: async (guests: GuestArtist[]) => {
    localSandbox.guests = guests;
    saveLocalSandbox();
    await safeFirebaseSet('guests', guests);
  },

  // Escuchar Votaciones Especiales
  onSpecialVotesChange: (eventId: string, callback: (votes: Record<string, SpecialVoteDefinition>) => void) => {
    let v1Special: Record<string, SpecialVoteDefinition> = {};
    let v2Special: Record<string, SpecialVoteDefinition> = {};

    const emit = () => {
      const localSpecial = localSandbox.specialVotes?.[eventId] || {};
      callback({ ...v1Special, ...v2Special, ...localSpecial });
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
            label: `${c.emoji || '✨'} ${c.name || c.label}`,
            allowContestants: true,
            allowFreeKaraoke: true
          })),
          createdAt: Date.now()
        };
      }
      v1Special = result;
      emit();
    });

    const unsubV2 = onValue(ref(db, `v2_sandbox/specialVotes/${eventId}`), (snap) => {
      v2Special = snap.val() || {};
      emit();
    }, () => emit());

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubV2();
      unsubLocal();
    };
  },

  saveSpecialVote: async (voteDef: SpecialVoteDefinition) => {
    if (!localSandbox.specialVotes[voteDef.eventId]) {
      localSandbox.specialVotes[voteDef.eventId] = {};
    }
    localSandbox.specialVotes[voteDef.eventId][voteDef.id] = voteDef;
    saveLocalSandbox();
    await safeFirebaseSet(`specialVotes/${voteDef.eventId}/${voteDef.id}`, voteDef);
  },

  // Enviar Voto Especial de un dispositivo (voterId) en v2_sandbox
  castSpecialVote: async (eventId: string, voterId: string, selections: Record<string, string>) => {
    const payload = {
      ...selections,
      updatedAt: Date.now()
    };
    if (!localSandbox.specialVotesCast[eventId]) {
      localSandbox.specialVotesCast[eventId] = {};
    }
    localSandbox.specialVotesCast[eventId][voterId] = payload;
    saveLocalSandbox();
    await safeFirebaseSet(`specialVotesCast/${eventId}/${voterId}`, payload);
  },

  // Escuchar Votos Especiales emitidos para conteo de resultados
  onSpecialVotesCastChange: (eventId: string, callback: (votes: Record<string, any>) => void) => {
    let v1Votes: Record<string, any> = {};
    let v2Votes: Record<string, any> = {};

    const emit = () => {
      const localVotes = localSandbox.specialVotesCast?.[eventId] || {};
      callback({ ...v1Votes, ...v2Votes, ...localVotes });
    };

    const unsubV1 = onValue(ref(db, `settings/primaveraVotes/${eventId}`), (snap) => {
      const val = snap.val() || {};
      if (Object.keys(val).length > 0) {
        v1Votes = val;
        emit();
      } else {
        get(ref(db, `primaveraVotes/${eventId}`)).then(rootSnap => {
          v1Votes = rootSnap.val() || {};
          emit();
        }).catch(() => emit());
      }
    });

    const unsubV2 = onValue(ref(db, `v2_sandbox/specialVotesCast/${eventId}`), (snap) => {
      v2Votes = snap.val() || {};
      emit();
    }, () => emit());

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubV2();
      unsubLocal();
    };
  },

  onAllSpecialVotesChange: (callback: (allVotes: Record<string, any>) => void) => {
    let v1All: Record<string, any> = {};
    let v2All: Record<string, any> = {};

    const emit = () => {
      const merged: Record<string, any> = { ...v1All };
      Object.entries(v2All).forEach(([evId, votes]) => {
        merged[evId] = { ...(merged[evId] || {}), ...(votes as any) };
      });
      Object.entries(localSandbox.specialVotesCast || {}).forEach(([evId, votes]) => {
        merged[evId] = { ...(merged[evId] || {}), ...(votes as any) };
      });
      callback(merged);
    };

    const unsubV1 = onValue(ref(db, 'settings/primaveraVotes'), (snap) => {
      v1All = snap.val() || {};
      emit();
    });

    const unsubV2 = onValue(ref(db, 'v2_sandbox/specialVotesCast'), (snap) => {
      v2All = snap.val() || {};
      emit();
    }, () => emit());

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubV2();
      unsubLocal();
    };
  },

  // Escuchar Historial (Lee `history` de V1 + superpone `v2_sandbox/history`)
  onHistoryChange: (callback: (history: Record<string, HistoryItem>) => void) => {
    let v1History: Record<string, HistoryItem> = {};
    let v2History: Record<string, HistoryItem> = {};

    const emit = () => {
      callback({
        ...v1History,
        ...v2History,
        ...(localSandbox.history || {})
      });
    };

    const unsubV1 = onValue(ref(db, 'history'), (snap) => {
      v1History = snap.val() || {};
      emit();
    });

    const unsubV2 = onValue(ref(db, 'v2_sandbox/history'), (snap) => {
      v2History = snap.val() || {};
      emit();
    }, () => emit());

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubV2();
      unsubLocal();
    };
  },

  archiveEventSnapshot: async (
    eventId: string,
    eventInfo: any,
    participantsSnapshot: Record<string, any>,
    specialVotesSnapshot?: Record<string, any>
  ) => {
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

    // Sumar puntos al ranking general en el sandbox de V2
    Object.entries(participantsSnapshot).forEach(([id, p]: [string, any]) => {
      const addedPts = p.eventMicclubPts || p.totalScore || 0;
      const currentPts = p.micclubPts || 0;
      localSandbox.participants[id] = {
        ...(localSandbox.participants[id] || {}),
        micclubPts: currentPts + addedPts
      };
    });

    saveLocalSandbox();
    await safeFirebaseSet(`history/${timestamp}`, historyItem);
  },

  // Emisión en Pantalla Bar
  onBarDisplayChange: (eventId: string, callback: (state: BarDisplayState) => void) => {
    let v1Bar: BarDisplayState | null = null;
    let v2Bar: BarDisplayState | null = null;

    const emit = () => {
      const localBar = localSandbox.barDisplay?.[eventId];
      callback(
        localBar ||
        v2Bar ||
        v1Bar || { currentMode: 'standby', activeEventId: eventId, updatedAt: Date.now() }
      );
    };

    const unsubV1 = onValue(ref(db, `settings/barDisplay/${eventId}`), (snap) => {
      v1Bar = snap.val();
      emit();
    });

    const unsubV2 = onValue(ref(db, `v2_sandbox/barDisplay/${eventId}`), (snap) => {
      v2Bar = snap.val();
      emit();
    }, () => emit());

    const unsubLocal = subscribeSandbox(emit);

    return () => {
      unsubV1();
      unsubV2();
      unsubLocal();
    };
  },

  setBarDisplay: async (eventId: string, state: Partial<BarDisplayState>) => {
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
    await safeFirebaseSet(`barDisplay/${eventId}`, nextState);
  },

  // ==========================================
  // SIMULACIÓN & PRUEBAS (DEMO MODE AISLADO EN V2 SANDBOX)
  // ==========================================
  seedSimulationVotes: async (eventId: string) => {
    const snap = await get(ref(db, 'participants'));
    const parts = snap.val() || {};
    const partIds = Object.keys(parts);
    if (partIds.length === 0) return;

    for (const id of partIds) {
      const randomSongVotes = Math.floor(Math.random() * 8);
      const randomPerfVotes = Math.floor(Math.random() * 8);
      const existingOverlay = localSandbox.participants[id] || {};
      const existingRes = existingOverlay.reservations?.[eventId] || {};

      localSandbox.participants[id] = {
        ...existingOverlay,
        voteSong: randomSongVotes,
        votePerf: randomPerfVotes,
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
    const snap = await get(ref(db, 'participants'));
    const parts = snap.val() || {};
    for (const id of Object.keys(parts)) {
      const existingOverlay = localSandbox.participants[id] || {};
      const existingRes = existingOverlay.reservations?.[eventId] || {};

      localSandbox.participants[id] = {
        ...existingOverlay,
        voteSong: 0,
        votePerf: 0,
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
