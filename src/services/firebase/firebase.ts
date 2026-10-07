import { initializeApp } from 'firebase/app';
import { 
  getDatabase, 
  ref, 
  set, 
  get, 
  onValue, 
  push, 
  update, 
  remove 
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
// MODULAR REPOSITORIES (Multi-Event Engine)
// ============================================================================

export const EventService = {
  // Escuchar todos los eventos
  onEventsChange: (callback: (events: Record<string, EventEntity>) => void) => {
    return onValue(ref(db, 'events'), (snap) => {
      callback(snap.val() || {});
    });
  },

  // Guardar / Actualizar evento
  saveEvent: async (event: EventEntity) => {
    await update(ref(db, `events/${event.id}`), {
      ...event,
      updatedAt: Date.now()
    });

    // MANTENER ESPEJO CON v1 EN /settings/events/event1 si es el evento activo
    try {
      await update(ref(db, `settings/events/event1`), {
        name: event.name,
        date: event.date,
        capacity: event.capacity,
        time: event.time || '21:00'
      });
    } catch (e) {
      console.warn('Error sincronizando espejo con v1:', e);
    }
  },

  // Escuchar participantes de un evento
  onParticipantsChange: (eventId: string, callback: (participants: Record<string, Participant>) => void) => {
    return onValue(ref(db, `events/${eventId}/participants`), (snap) => {
      callback(snap.val() || {});
    });
  },

  // Guardar participante (escribe en /events/{eventId}/participants Y en /participants para v1)
  saveParticipant: async (p: Participant) => {
    // 1. Escritura modular v2
    await set(ref(db, `events/${p.eventId}/participants/${p.id}`), p);

    // 2. Espejo retrocompatible para v1
    try {
      await update(ref(db, `participants/${p.id}`), {
        name: p.name,
        email: p.email,
        people: p.people,
        songTitle: p.songTitle,
        songArtist: p.songArtist,
        song: p.songTitle && p.songArtist ? `${p.songTitle} - ${p.songArtist}` : (p.songTitle || ''),
        karaokeLink: p.karaokeLink,
        songConfirmed: p.songConfirmed,
        extraPts: p.extraPts,
        voteSong: p.votes?.song || 0,
        votePerf: p.votes?.perf || 0,
        reservations: {
          event1: {
            people: p.people,
            songTitle: p.songTitle,
            songArtist: p.songArtist,
            karaokeLink: p.karaokeLink,
            songConfirmed: p.songConfirmed,
            voteSong: p.votes?.song || 0,
            votePerf: p.votes?.perf || 0
          }
        }
      });
    } catch (e) {
      console.warn('Error en sync espejo de participante:', e);
    }
  },

  // Escuchar Karaoke Libre
  onFreeKaraokeChange: (eventId: string, callback: (list: Record<string, FreeKaraokeItem>) => void) => {
    return onValue(ref(db, `events/${eventId}/freeKaraoke`), (snap) => {
      callback(snap.val() || {});
    });
  },

  // Agregar a Karaoke Libre (escribe en v2 y espejo v1)
  addFreeKaraoke: async (item: FreeKaraokeItem) => {
    await set(ref(db, `events/${item.eventId}/freeKaraoke/${item.id}`), item);
    try {
      await set(ref(db, `freeKaraoke/event1/${item.id}`), {
        name: item.name,
        song: item.songTitle && item.songArtist ? `${item.songTitle} - ${item.songArtist}` : item.songTitle,
        songTitle: item.songTitle,
        songArtist: item.songArtist,
        youtubeLink: item.youtubeLink,
        createdAt: item.createdAt
      });
    } catch (e) {
      console.warn('Error espejo free karaoke:', e);
    }
  },

  // Escuchar Artistas Invitados
  onGuestsChange: (eventId: string, callback: (guests: Record<string, GuestArtist>) => void) => {
    return onValue(ref(db, `events/${eventId}/guests`), (snap) => {
      callback(snap.val() || {});
    });
  },

  // Guardar Artista Invitado
  saveGuest: async (guest: GuestArtist) => {
    await set(ref(db, `events/${guest.eventId}/guests/${guest.id}`), guest);
  },

  // Votaciones Especiales Dinámicas
  onSpecialVotesChange: (eventId: string, callback: (votes: Record<string, SpecialVoteDefinition>) => void) => {
    return onValue(ref(db, `events/${eventId}/specialVotes`), (snap) => {
      callback(snap.val() || {});
    });
  },

  saveSpecialVote: async (voteDef: SpecialVoteDefinition) => {
    await set(ref(db, `events/${voteDef.eventId}/specialVotes/${voteDef.id}`), voteDef);
  },

  // Emisión en Pantalla Bar
  onBarDisplayChange: (eventId: string, callback: (state: BarDisplayState) => void) => {
    return onValue(ref(db, `events/${eventId}/barDisplay`), (snap) => {
      callback(snap.val() || { currentMode: 'locked', activeEventId: eventId, updatedAt: Date.now() });
    });
  },

  setBarDisplay: async (eventId: string, state: Partial<BarDisplayState>) => {
    await update(ref(db, `events/${eventId}/barDisplay`), {
      ...state,
      activeEventId: eventId,
      updatedAt: Date.now()
    });
  }
};
