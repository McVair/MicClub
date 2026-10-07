import { initializeApp } from 'firebase/app';
import { 
  getDatabase, 
  ref, 
  set, 
  onValue, 
  update 
} from 'firebase/database';
import { EventEntity, Participant, FreeKaraokeItem, GuestArtist, SpecialVoteDefinition, BarDisplayState } from '@/types';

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
// RETROCOMPATIBLE REALTIME DATA LAYER (Lectura y Escritura Real de Firebase)
// ============================================================================

export const EventService = {
  // Escuchar eventos (combina settings/events existente con /events modular)
  onEventsChange: (callback: (events: Record<string, EventEntity>) => void) => {
    return onValue(ref(db, 'settings/events'), (snapSettings) => {
      const legacyEvents = snapSettings.val() || {};
      
      // También escuchamos /events por si se crearon eventos nuevos en v2
      onValue(ref(db, 'events'), (snapV2) => {
        const v2Events = snapV2.val() || {};
        const merged: Record<string, EventEntity> = {};

        // Mapear eventos legados (event1, event2)
        Object.entries(legacyEvents).forEach(([id, ev]: [string, any]) => {
          merged[id] = {
            id,
            name: ev.name || 'Mic Club Evento',
            date: ev.date || 'Próximo',
            time: ev.time || '21:00',
            venue: ev.venue || 'Stanley Bar',
            capacity: ev.capacity || 80,
            status: 'live',
            adminPassword: '3984',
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

        // Combinar con eventos creados en v2
        Object.entries(v2Events).forEach(([id, ev]: [string, any]) => {
          merged[id] = { ...merged[id], ...ev };
        });

        callback(merged);
      });
    });
  },

  // Guardar / Crear evento (escribe en settings/events Y en /events)
  saveEvent: async (event: EventEntity) => {
    await update(ref(db, `settings/events/${event.id}`), {
      id: event.id,
      name: event.name,
      date: event.date,
      time: event.time || '21:00',
      venue: event.venue || 'Stanley Bar',
      capacity: event.capacity || 80,
      startedAt: event.createdAt || Date.now()
    });

    await update(ref(db, `events/${event.id}`), {
      ...event,
      updatedAt: Date.now()
    });
  },

  // Escuchar participantes reales (lee de /participants y adapta por evento)
  onParticipantsChange: (eventId: string, callback: (participants: Record<string, Participant>) => void) => {
    return onValue(ref(db, 'participants'), (snap) => {
      const rawData = snap.val() || {};
      const adapted: Record<string, Participant> = {};

      Object.entries(rawData).forEach(([id, p]: [string, any]) => {
        const res = p.reservations?.[eventId] || {};
        const isEvent1 = eventId === 'event1';

        // Si es event1 o tiene reserva, mapear los datos
        const songTitle = res.songTitle || (isEvent1 ? p.songTitle : '') || p.song || '';
        const songArtist = res.songArtist || (isEvent1 ? p.songArtist : '') || '';
        const karaokeLink = res.karaokeLink || (isEvent1 ? p.karaokeLink : '') || '';
        const songConfirmed = !!(res.songConfirmed || (isEvent1 && p.songConfirmed));
        const people = res.people ?? (isEvent1 ? p.people : 0) ?? 0;

        adapted[id] = {
          id,
          eventId: eventId || 'event1',
          name: p.name || 'Sin nombre',
          email: p.email || '',
          people: parseInt(people) || 0,
          songTitle,
          songArtist,
          karaokeLink,
          songConfirmed,
          attended: true,
          extraPts: parseInt(p.extraPts) || 0,
          referrerEmail: p.referrer || '',
          prizes: {
            bestSong: !!(res.prizeSong || p.prizeSong),
            bestPerf: !!(res.prizePerf || p.prizePerf),
            bestHinchada: !!(res.prizeHinchada || p.prizeHinchada),
            bestMesa: !!(res.prizeMesa || p.prizeMesa),
          },
          votes: {
            song: parseInt(res.voteSong ?? p.voteSong) || 0,
            perf: parseInt(res.votePerf ?? p.votePerf) || 0,
          },
          juryScores: {
            song: res.juryScoresSong || p.juryScoresSong || {},
            perf: res.juryScoresPerf || p.juryScoresPerf || {},
            hinchada: res.juryScoresHinchada || p.juryScoresHinchada || {},
          },
          createdAt: p.timestamp || Date.now()
        };
      });

      callback(adapted);
    });
  },

  // Guardar participante (escribe retrocompatible en /participants y reserva)
  saveParticipant: async (p: Participant) => {
    const eventId = p.eventId || 'event1';

    // 1. Guardar en el formato retrocompatible de la base de datos real
    await update(ref(db, `participants/${p.id}`), {
      name: p.name,
      email: p.email,
      people: p.people,
      songTitle: p.songTitle,
      songArtist: p.songArtist,
      song: p.songTitle && p.songArtist ? `${p.songTitle} - ${p.songArtist}` : p.songTitle,
      karaokeLink: p.karaokeLink,
      songConfirmed: p.songConfirmed,
      extraPts: p.extraPts,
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

    // 2. También guardar en nodo modular v2
    try {
      await set(ref(db, `events/${eventId}/participants/${p.id}`), p);
    } catch (e) {
      // Ignorar si las reglas no tienen /events abierto
    }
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

  // Agregar a Karaoke Libre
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

  // Escuchar Artistas Invitados (lee de settings/guestArtists)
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

  // Votaciones Especiales Dinámicas (lee de settings/events/${eventId}/extraVote o settings/extraVote)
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

      // También chequear si hay en v2
      onValue(ref(db, `events/${eventId}/specialVotes`), (snapV2) => {
        const v2Votes = snapV2.val() || {};
        callback({ ...result, ...v2Votes });
      });
    });
  },

  saveSpecialVote: async (voteDef: SpecialVoteDefinition) => {
    // Guardar en settings para compatibilidad con la base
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

  // Emisión en Pantalla Bar (lee de settings/barDisplay)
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
  }
};
