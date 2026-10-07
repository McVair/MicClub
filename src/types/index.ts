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

export interface ProgramModulesConfig {
  sponsorsTop: boolean;
  description: boolean;
  apertura: boolean;
  guests: boolean;
  participants: boolean;
  voting: boolean;
  awards: boolean;
  karaoke: boolean;
  sponsorsBottom: boolean;
  joinCommunity: boolean;
  extraVote: boolean;
  footer: boolean;
}

export const DEFAULT_PROGRAM_MODULES: ProgramModulesConfig = {
  sponsorsTop: true,
  description: true,
  apertura: true,
  guests: true,
  participants: true,
  voting: true,
  awards: true,
  karaoke: true,
  sponsorsBottom: true,
  joinCommunity: true,
  extraVote: true,
  footer: true
};

export interface SponsorItem {
  id: string;
  name?: string;
  img?: string;
  link?: string;
}

export interface HistoryItem {
  closedAt: number;
  closedDate?: string;
  eventInfo: {
    name: string;
    date: string;
    time?: string;
    venue?: string;
    startedAt?: number;
  };
  participants?: Record<string, any>;
}

export interface EventEntity {
  id: string;
  name: string;
  date: string;
  time?: string;
  venue?: string;
  capacity: number;
  freeKaraokeCap?: number;
  status: EventStatus;
  adminPassword?: string;
  votingOpen?: boolean;
  bonusActive?: boolean;
  showRunning?: boolean;
  nextEventFlyer?: string;
  programModules?: ProgramModulesConfig;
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
  whatsapp?: string;
  people: number;
  songTitle: string;
  songArtist: string;
  karaokeLink: string;
  songConfirmed: boolean;
  attended: boolean;
  extraPts: number;
  micclubPts?: number;
  referrerEmail?: string;
  photoUrl?: string;
  turnOrder?: number;
  tableNumber?: string | number;
  genre?: string;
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
  publicVotes?: Record<string, { song?: boolean; perf?: boolean }>;
  juryScores?: {
    song?: Record<string, any>;
    perf?: Record<string, any>;
    hinchada?: Record<string, any>;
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
  youtubeLink?: string;
  karaokeLink?: string;
  createdAt: number;
}

// Artista Invitado
export interface GuestArtist {
  id: string;
  eventId: string;
  name: string;
  songTitle: string;
  youtubeLink?: string;
  karaokeLink?: string;
  order: number;
}

// Votación Especial Dinámica
export interface SpecialVoteDefinition {
  id: string;
  eventId: string;
  title: string;
  name?: string;
  description?: string;
  isOpen: boolean;
  categories: SpecialVoteCategory[];
  createdAt: number;
}

export interface SpecialVoteCategory {
  id: string;
  label: string;
  allowContestants: boolean;
  allowFreeKaraoke: boolean;
}

// Emisión en Pantalla Bar / Proyector
export type BarScreenMode =
  | 'locked'
  | 'standby'
  | 'ranking'
  | 'qr_voting'
  | 'guests'
  | 'participants'
  | 'free'
  | 'blank'
  | 'screensaver'
  | 'reveal_category';

export interface BarDisplayState {
  currentMode: BarScreenMode;
  revealedCategory?: {
    type: 'jury_song' | 'jury_perf' | 'jury_hinchada' | 'public_song' | 'public_perf' | 'micclub_votes' | 'special_vote' | 'final_podium';
    title: string;
    specialVoteId?: string;
    specialCategoryId?: string;
    podium: {
      first: { name: string; song?: string; score: number | string; badge?: string };
      second?: { name: string; song?: string; score: number | string; badge?: string };
      third?: { name: string; song?: string; score: number | string; badge?: string };
    };
    rankingList?: { rank: number; name: string; score: number | string; song?: string; badge?: string }[];
  };
  activeEventId: string;
  updatedAt: number;
}
