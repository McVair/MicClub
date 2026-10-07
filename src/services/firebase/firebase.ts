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
// COMPLETE REALTIME DATA LAYER (Lectura y Escritura Real de Firebase)
// ============================================================================

export const EventService = {
  // Escuchar eventos
  onEventsChange: (callback: (events: Record<string, EventEntity>) => void) => {
    return onValue(ref(db, 'settings'), (snapSettings) => {
      const s = snapSettings.val() || {};
      const legacyEvents = s.events || {};
      const globalVotingOpen = s.votingOpen !== undefined ? !!s.votingOpen : true;
      const globalBonusActive = !!s.bonus;
      const globalShowRunning = !!s.showRunning;
      const globalFlyer = s.nextEventImage || '';

      onValue(ref(db, 'events'), (snapV2) => {
        const v2Events = snapV2.val() || {};
        const merged: Record<string, EventEntity> = {};

        Object.entries(legacyEvents).forEach(([id, ev]: [string, any]) => {
          merged[id] = {
            id,
            name: ev.name || 'Mic Club Evento',
            date: ev.date || 'Próximo',
            time: ev.time || '21:00',
            venue: ev.venue || 'Stanley Bar',
            capacity: ev.capacity || 80,
            freeKaraokeCap: ev.freeKaraokeCap || 20,
            status: 'live',
            adminPassword: '3984',
            votingOpen: ev.votingOpen !== undefined ? !!ev.votingOpen : globalVotingOpen,
            bonusActive: ev.bonusActive !== undefined ? !!ev.bonusActive : globalBonusActive,
            showRunning: ev.showRunning !== undefined ? !!ev.showRunning : globalShowRunning,
            nextEventFlyer: ev.nextEventFlyer || globalFlyer,
            programModules: ev.programModules || s.programModules || DEFAULT_PROGRAM_MODULES,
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

        Object.entries(v2Events).forEach(([id, ev]: [string, any]) => {
          merged[id] = { ...merged[id], ...ev };
        });

        // Garantizar que siempre haya al menos un evento activo configurado
        if (Object.keys(merged).length === 0) {
          merged['event1'] = {
            id: 'event1',
            name: 'Mic Club · Las Alas de Mi Voz',
            date: 'Viernes 21:00 hs',
            time: '21:00',
            venue: 'Stanley Bar',
            capacity: 80,
            freeKaraokeCap: 20,
            status: 'live',
            adminPassword: '3984',
            votingOpen: true,
            bonusActive: false,
            showRunning: true,
            nextEventFlyer: '',
            programModules: DEFAULT_PROGRAM_MODULES,
            activeModules: {
              contestants: true,
              freeKaraoke: true,
              officialVoting: true,
              specialVotes: true,
              jury: true
            },
            createdAt: Date.now(),
            updatedAt: Date.now()
          };
        }

        callback(merged);
      });
    });
  },

  // Guardar / Actualizar evento y switches
  saveEvent: async (event: EventEntity) => {
    await update(ref(db, `settings/events/${event.id}`), {
      id: event.id,
      name: event.name,
      date: event.date,
      time: event.time || '21:00',
      venue: event.venue || 'Stanley Bar',
      capacity: event.capacity || 80,
      freeKaraokeCap: event.freeKaraokeCap || 20,
      startedAt: event.createdAt || Date.now(),
      programModules: event.programModules || DEFAULT_PROGRAM_MODULES,
      votingOpen: !!event.votingOpen,
      bonusActive: !!event.bonusActive,
      showRunning: !!event.showRunning,
      nextEventFlyer: event.nextEventFlyer || ''
    });

    // Actualizar switches globales en settings para retrocompatibilidad
    await update(ref(db, 'settings'), {
      votingOpen: !!event.votingOpen,
      bonus: !!event.bonusActive,
      showRunning: !!event.showRunning,
      nextEventImage: event.nextEventFlyer || ''
    });

    await update(ref(db, `events/${event.id}`), {
      ...event,
      updatedAt: Date.now()
    });
  },

  // Escuchar participantes
  onParticipantsChange: (eventId: string, callback: (participants: Record<string, Participant>) => void) => {
    return onValue(ref(db, 'participants'), (snap) => {
      const rawData = snap.val() || {};
      const adapted: Record<string, Participant> = {};

      Object.entries(rawData).forEach(([id, p]: [string, any]) => {
        const res = p.reservations?.[eventId] || {};
        const isEvent1 = eventId === 'event1';

        const songTitle = res.songTitle || (isEvent1 ? p.songTitle : '') || p.song || '';
        const songArtist = res.songArtist || (isEvent1 ? p.songArtist : '') || '';
        const karaokeLink = res.karaokeLink || (isEvent1 ? p.karaokeLink : '') || '';
        const songConfirmed = !!(res.songConfirmed || (isEvent1 && p.songConfirmed));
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

        adapted[id] = {
          id,
          eventId: eventId || 'event1',
          name: p.name || 'Sin nombre',
          email: p.email || '',
          whatsapp: p.whatsapp || '',
          people: parseInt(people) || 0,
          songTitle,
          songArtist,
          karaokeLink,
          songConfirmed,
          attended: true,
          extraPts: parseInt(p.extraPts) || 0,
          micclubPts: parseInt(p.micclubPts) || 0,
          referrerEmail: p.referrer || '',
          prizes: {
            bestSong: !!(res.prizeSong || p.prizeSong),
            bestPerf: !!(res.prizePerf || p.prizePerf),
            bestHinchada: !!(res.prizeHinchada || p.prizeHinchada),
            bestMesa: !!(res.prizeMesa || p.prizeMesa),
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
          createdAt: p.timestamp || Date.now()
        };
      });

      callback(adapted);
    });
  },

  // Guardar participante
  saveParticipant: async (p: Participant) => {
    const eventId = p.eventId || 'event1';

    await update(ref(db, `participants/${p.id}`), {
      name: p.name,
      email: p.email,
      whatsapp: p.whatsapp || '',
      people: p.people,
      songTitle: p.songTitle,
      songArtist: p.songArtist,
      song: p.songTitle && p.songArtist ? `${p.songTitle} - ${p.songArtist}` : p.songTitle,
      karaokeLink: p.karaokeLink,
      songConfirmed: p.songConfirmed,
      extraPts: p.extraPts,
      micclubPts: p.micclubPts ?? 0,
      voteSong: p.votes?.song || 0,
      votePerf: p.votes?.perf || 0,
      updatedAt: Date.now(),
      [`reservations/${eventId}`]: {
        people: p.people,
        songTitle: p.songTitle,
        songArtist: p.songArtist,
        karaokeLink: p.karaokeLink,
        songConfirmed: p.songConfirmed,
        voteSong: p.votes?.song || 0,
        votePerf: p.votes?.perf || 0,
        prizeSong: p.prizes?.bestSong || false,
        prizePerf: p.prizes?.bestPerf || false,
        prizeHinchada: p.prizes?.bestHinchada || false,
        prizeMesa: p.prizes?.bestMesa || false,
        juryScoresSong: p.juryScores?.song || {},
        juryScoresPerf: p.juryScores?.perf || {},
        juryScoresHinchada: p.juryScores?.hinchada || {},
      }
    });

    try {
      await set(ref(db, `events/${eventId}/participants/${p.id}`), p);
    } catch (e) {}
  },

  deleteParticipant: async (id: string) => {
    await remove(ref(db, `participants/${id}`));
  },

  // Voto Público Seguro por Dispositivo (voterId)
  castPublicVote: async (
    eventId: string,
    voterId: string,
    songPartId: string | null,
    perfPartId: string | null
  ) => {
    const snap = await get(ref(db, 'participants'));
    const allParts = snap.val() || {};
    const updates: Record<string, any> = {};

    Object.entries(allParts).forEach(([pid, p]: [string, any]) => {
      const isEvent1 = eventId === 'event1';
      const res = p.reservations?.[eventId] || {};
      const target = (isEvent1 && (!p.reservations || !p.reservations.event1)) ? p : res;
      const pathPrefix = (isEvent1 && (!p.reservations || !p.reservations.event1))
        ? `participants/${pid}/`
        : `participants/${pid}/reservations/${eventId}/`;

      const prevV = target.publicVotes?.[voterId] || {};
      const isSongSelected = pid === songPartId;
      const wasSongSelected = !!prevV.song;
      const isPerfSelected = pid === perfPartId;
      const wasPerfSelected = !!prevV.perf;

      if (isSongSelected !== wasSongSelected) {
        updates[`${pathPrefix}publicVotes/${voterId}/song`] = isSongSelected ? true : null;
      }
      if (isPerfSelected !== wasPerfSelected) {
        updates[`${pathPrefix}publicVotes/${voterId}/perf`] = isPerfSelected ? true : null;
      }
    });

    if (Object.keys(updates).length > 0) {
      await update(ref(db), updates);
    }
  },

  // Calificación del Jurado por Dispositivo (jurorId) sin sobrescribir otros jurados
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
    const isEvent1 = eventId === 'event1';
    const updates: Record<string, any> = {};

    if (scores.song) {
      updates[`participants/${participantId}/reservations/${eventId}/juryScoresSong/${jurorId}`] = scores.song;
      if (isEvent1) updates[`participants/${participantId}/juryScoresSong/${jurorId}`] = scores.song;
    }
    if (scores.perf) {
      updates[`participants/${participantId}/reservations/${eventId}/juryScoresPerf/${jurorId}`] = scores.perf;
      if (isEvent1) updates[`participants/${participantId}/juryScoresPerf/${jurorId}`] = scores.perf;
    }
    if (scores.hinchada) {
      updates[`participants/${participantId}/reservations/${eventId}/juryScoresHinchada/${jurorId}`] = scores.hinchada;
      if (isEvent1) updates[`participants/${participantId}/juryScoresHinchada/${jurorId}`] = scores.hinchada;
    }

    if (Object.keys(updates).length > 0) {
      await update(ref(db), updates);
    }
  },

  // Otorgar puntos automáticos de recomendación / referido (+10 pts)
  awardReferralBonus: async (referrerEmail: string) => {
    if (!referrerEmail || !referrerEmail.includes('@')) return;
    const snap = await get(ref(db, 'participants'));
    const allParts = snap.val() || {};
    const emailClean = referrerEmail.trim().toLowerCase();

    const referrerEntry = Object.entries(allParts).find(([, p]: [string, any]) =>
      p.email && p.email.trim().toLowerCase() === emailClean
    );

    if (referrerEntry) {
      const [rId, rp]: [string, any] = referrerEntry;
      const currentPts = parseInt(rp.micclubPts) || 0;
      await update(ref(db, `participants/${rId}`), {
        micclubPts: currentPts + 10
      });
    }
  },

  // Escuchar Módulos del Programa
  onProgramModulesChange: (eventId: string, callback: (mods: ProgramModulesConfig) => void) => {
    return onValue(ref(db, `settings/events/${eventId}/programModules`), (snap) => {
      const val = snap.val();
      if (val) {
        callback({ ...DEFAULT_PROGRAM_MODULES, ...val });
      } else {
        onValue(ref(db, 'settings/programModules'), (snapGlobal) => {
          callback({ ...DEFAULT_PROGRAM_MODULES, ...(snapGlobal.val() || {}) });
        });
      }
    });
  },

  saveProgramModules: async (eventId: string, mods: ProgramModulesConfig) => {
    await update(ref(db, `settings/events/${eventId}/programModules`), mods);
    await update(ref(db, `settings/programModules`), mods);
  },

  // Escuchar Sponsors
  onSponsorsChange: (callback: (sponsors: SponsorItem[]) => void) => {
    return onValue(ref(db, 'settings/sponsors'), (snap) => {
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
      callback(list);
    });
  },

  saveSponsorsList: async (sponsors: SponsorItem[]) => {
    await set(ref(db, 'settings/sponsors'), sponsors.map(s => ({
      name: s.name || '',
      img: s.img || '',
      link: s.link || ''
    })));
  },

  // Escuchar Karaoke Libre
  onFreeKaraokeChange: (eventId: string, callback: (list: Record<string, FreeKaraokeItem>) => void) => {
    return onValue(ref(db, 'freeKaraoke'), (snap) => {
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
      callback(result);
    });
  },

  addFreeKaraoke: async (item: FreeKaraokeItem) => {
    const eventId = item.eventId || 'event1';
    await set(ref(db, `freeKaraoke/${eventId}/${item.id}`), {
      name: item.name,
      songTitle: item.songTitle,
      songArtist: item.songArtist,
      song: item.songTitle && item.songArtist ? `${item.songTitle} - ${item.songArtist}` : item.songTitle,
      youtubeLink: item.youtubeLink,
      createdAt: item.createdAt
    });
  },

  deleteFreeKaraoke: async (eventId: string, id: string) => {
    await remove(ref(db, `freeKaraoke/${eventId}/${id}`));
  },

  // Escuchar Artistas Invitados
  onGuestsChange: (eventId: string, callback: (guests: Record<string, GuestArtist>) => void) => {
    return onValue(ref(db, 'settings/guestArtists'), (snap) => {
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
      callback(result);
    });
  },

  saveGuestsList: async (guests: GuestArtist[]) => {
    await set(ref(db, 'settings/guestArtists'), guests.map(g => ({
      name: g.name,
      song: g.songTitle,
      youtubeLink: g.youtubeLink || ''
    })));
  },

  // Escuchar Votaciones Especiales
  onSpecialVotesChange: (eventId: string, callback: (votes: Record<string, SpecialVoteDefinition>) => void) => {
    return onValue(ref(db, `settings/events/${eventId}/extraVote`), (snap) => {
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

      onValue(ref(db, `events/${eventId}/specialVotes`), (snapV2) => {
        const v2Votes = snapV2.val() || {};
        callback({ ...result, ...v2Votes });
      });
    });
  },

  saveSpecialVote: async (voteDef: SpecialVoteDefinition) => {
    await update(ref(db, `settings/events/${voteDef.eventId}/extraVote`), {
      enabled: voteDef.isOpen,
      title: voteDef.title,
      categories: voteDef.categories.map(c => ({
        id: c.id,
        name: c.label,
        emoji: '✨'
      }))
    });
    await set(ref(db, `events/${voteDef.eventId}/specialVotes/${voteDef.id}`), voteDef);
  },

  // Enviar Voto Especial de un dispositivo (voterId)
  castSpecialVote: async (eventId: string, voterId: string, selections: Record<string, string>) => {
    const payload = {
      ...selections,
      updatedAt: Date.now()
    };
    await update(ref(db, `settings/primaveraVotes/${eventId}/${voterId}`), payload);
    try {
      await update(ref(db, `primaveraVotes/${eventId}/${voterId}`), payload);
    } catch (e) {}
  },

  // Escuchar Votos Especiales emitidos para conteo de resultados
  onSpecialVotesCastChange: (eventId: string, callback: (votes: Record<string, any>) => void) => {
    return onValue(ref(db, `settings/primaveraVotes/${eventId}`), (snap) => {
      const val = snap.val() || {};
      if (Object.keys(val).length > 0) {
        callback(val);
      } else {
        get(ref(db, `primaveraVotes/${eventId}`)).then(rootSnap => {
          callback(rootSnap.val() || {});
        });
      }
    });
  },

  // Escuchar Historial
  onHistoryChange: (callback: (history: Record<string, HistoryItem>) => void) => {
    return onValue(ref(db, 'history'), (snap) => {
      callback(snap.val() || {});
    });
  },

  archiveEventSnapshot: async (eventId: string, eventInfo: any, participantsSnapshot: Record<string, any>) => {
    const timestamp = Date.now();
    const dateFormatted = new Date().toLocaleDateString('es-AR');

    await set(ref(db, `history/${timestamp}`), {
      closedAt: timestamp,
      closedDate: dateFormatted,
      eventInfo: {
        name: eventInfo.name,
        date: eventInfo.date,
        venue: eventInfo.venue || 'Stanley Bar',
        time: eventInfo.time || '21hs',
        startedAt: eventInfo.startedAt || timestamp
      },
      participants: participantsSnapshot
    });

    Object.entries(participantsSnapshot).forEach(async ([id, p]: [string, any]) => {
      const addedPts = p.eventMicclubPts || p.totalScore || 0;
      const currentPts = p.micclubPts || 0;
      await update(ref(db, `participants/${id}`), {
        micclubPts: currentPts + addedPts
      });
    });
  },

  // Emisión en Pantalla Bar
  onBarDisplayChange: (eventId: string, callback: (state: BarDisplayState) => void) => {
    return onValue(ref(db, `settings/barDisplay/${eventId}`), (snap) => {
      callback(snap.val() || { currentMode: 'standby', activeEventId: eventId, updatedAt: Date.now() });
    });
  },

  setBarDisplay: async (eventId: string, state: Partial<BarDisplayState>) => {
    await update(ref(db, `settings/barDisplay/${eventId}`), {
      ...state,
      activeEventId: eventId,
      updatedAt: Date.now()
    });
  },

  // ==========================================
  // SIMULACIÓN & PRUEBAS (DEMO MODE)
  // ==========================================
  seedSimulationVotes: async (eventId: string) => {
    const snap = await get(ref(db, 'participants'));
    const parts = snap.val() || {};
    const partIds = Object.keys(parts);
    if (partIds.length === 0) return;

    for (const id of partIds) {
      const randomSongVotes = Math.floor(Math.random() * 8);
      const randomPerfVotes = Math.floor(Math.random() * 8);
      await update(ref(db, `participants/${id}/reservations/${eventId}`), {
        voteSong: randomSongVotes,
        votePerf: randomPerfVotes
      });
      await update(ref(db, `participants/${id}`), {
        voteSong: randomSongVotes,
        votePerf: randomPerfVotes
      });
    }
  },

  clearSimulationVotes: async (eventId: string) => {
    const snap = await get(ref(db, 'participants'));
    const parts = snap.val() || {};
    for (const id of Object.keys(parts)) {
      await update(ref(db, `participants/${id}/reservations/${eventId}`), {
        voteSong: 0,
        votePerf: 0
      });
      await update(ref(db, `participants/${id}`), {
        voteSong: 0,
        votePerf: 0
      });
    }
  }
};
