// ============================================================================
// MIC CLUB v2 · DOMAIN MODELS & TYPES
// ============================================================================

export type EventStatus = 
  | 'draft' 
  | 'open_registration' 
  | 'live' 
  | 'voting_open' 
  | 'voting_closed' 
  | 'finished' 
  | 'archived';

export interface EventEntity {
  id: string; // e.g. "fecha-1-octubre-2026"
  name: string;
  date: string; // YYYY-MM-DD or DD/MM/YYYY
  time?: string;
  venue?: string;
  capacity: number;
  status: EventStatus;
  adminPassword?: string;
  activeModules: {
    contestants: boolean;
    freeKaraoke: boolean;
    officialVoting: boolean;
    specialVotes: boolean;
    jury: boolean;
  };
  createdAt: number;
  updatedAt: number;
}

// Participante oficial Mic Club
export interface Participant {
  id: string;
  eventId: string;
  name: string;
  email: string;
  people: number; // Acompañantes para mesa / hinchada (+1 pt c/u)
  songTitle: string;
  songArtist: string;
  karaokeLink: string;
  songConfirmed: boolean;
  attended: boolean;
  extraPts: number;
  referrerEmail?: string;
  prizes?: {
    bestSong?: boolean;
    bestPerf?: boolean;
    bestHinchada?: boolean;
    bestMesa?: boolean;
    manualBonus?: boolean;
  };
  votes?: {
    song: number;
    perf: number;
  };
  juryScores?: {
    song?: Record<string, number>;
    perf?: Record<string, number>;
    hinchada?: Record<string, number>;
  };
  createdAt: number;
}

// Participante Karaoke Libre
export interface FreeKaraokeItem {
  id: string;
  eventId: string;
  name: string;
  songTitle: string;
  songArtist: string;
  youtubeLink: string;
  createdAt: number;
}

// Artista Invitado
export interface GuestArtist {
  id: string;
  eventId: string;
  name: string;
  songTitle: string;
  youtubeLink?: string;
  order: number;
}

// Votación Especial Dinámica (creada desde el Admin)
export interface SpecialVoteDefinition {
  id: string;
  eventId: string;
  title: string; // ej: "Rey y Reina de la Primavera", "Premios Halloween"
  isOpen: boolean;
  categories: SpecialVoteCategory[];
  createdAt: number;
}

export interface SpecialVoteCategory {
  id: string; // ej: "rey", "reina", "outfit"
  label: string; // ej: "Rey de la Noche"
  allowContestants: boolean;
  allowFreeKaraoke: boolean;
}

export interface SpecialVoteCast {
  voterId: string;
  eventId: string;
  voteDefinitionId: string;
  selections: Record<string, string>; // categoryId -> candidateName / candidateId
  timestamp: number;
}

// Emisión en Pantalla Bar / Proyector (Receptor Pasivo)
export type BarScreenMode =
  | 'locked'             // Esperando PIN de sala
  | 'standby'            // Conectado, logo animado esperando show
  | 'ranking'            // Ranking general en vivo
  | 'qr_voting'          // QR gigante de votación
  | 'guests'             // Placa de artistas invitados
  | 'screensaver'        // Salvapantallas dual (Día + Histórico)
  | 'reveal_category';   // Revelado de categoría individual a pantalla completa

export interface BarDisplayState {
  currentMode: BarScreenMode;
  revealedCategory?: {
    type: 'jury_song' | 'jury_perf' | 'jury_hinchada' | 'public_song' | 'public_perf' | 'special_vote' | 'final_podium';
    title: string;
    specialVoteId?: string;
    specialCategoryId?: string;
    podium: {
      first: { name: string; song?: string; score: number | string; badge?: string };
      second?: { name: string; song?: string; score: number | string; badge?: string };
      third?: { name: string; song?: string; score: number | string; badge?: string };
    };
  };
  activeEventId: string;
  updatedAt: number;
}
