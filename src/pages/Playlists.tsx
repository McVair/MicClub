import React, { useState, useEffect } from 'react';
import { EventService } from '@/services/firebase/firebase';
import { GuestArtist, Participant, FreeKaraokeItem, EventEntity } from '@/types';
import { downloadPlaylistFile } from '@/modules/playlists/htmlExporter';
import { getPerformerPhoto } from '@/utils/stitchAssets';
import { ArrowLeft, ExternalLink, Download, Search, Copy, Check } from 'lucide-react';

export function PlaylistsPage({
  activeEventId,
  onBack,
  onSelectEvent
}: {
  activeEventId: string;
  onBack: () => void;
  onSelectEvent?: (id: string) => void;
}) {
  const [events, setEvents] = useState<Record<string, EventEntity>>({});
  const [guests, setGuests] = useState<Record<string, GuestArtist>>({});
  const [participants, setParticipants] = useState<Record<string, Participant>>({});
  const [freeKaraoke, setFreeKaraoke] = useState<Record<string, FreeKaraokeItem>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const unsubEvents = EventService.onEventsChange(setEvents);
    const unsubGuests = EventService.onGuestsChange(activeEventId, setGuests);
    const unsubParts = EventService.onParticipantsChange(activeEventId, setParticipants);
    const unsubFree = EventService.onFreeKaraokeChange(activeEventId, setFreeKaraoke);

    return () => {
      unsubEvents();
      unsubGuests();
      unsubParts();
      unsubFree();
    };
  }, [activeEventId]);

  const currentEvent = events[activeEventId] || Object.values(events)[0] || {
    name: 'Mic Club',
    date: 'En vivo'
  };

  const guestList = Object.values(guests).sort((a, b) => (a.order || 0) - (b.order || 0));
  const partList = Object.values(participants)
    .filter(p => p.songConfirmed || p.songTitle)
    .sort((a, b) => (a.turnOrder || 99) - (b.turnOrder || 99));
  const freeList = Object.values(freeKaraoke).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

  const handleDownloadHTML = () => {
    downloadPlaylistFile({
      eventName: currentEvent?.name || 'Mic Club',
      eventDate: currentEvent?.date || 'Fecha Oficial',
      guests: guestList,
      contestants: partList,
      freeKaraoke: freeList
    });
  };

  const handleCopy = (url: string, id: string) => {
    if (!url) return;
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const q = searchQuery.toLowerCase().trim();

  const filteredGuests = guestList.filter(g =>
    !q || g.name.toLowerCase().includes(q) || (g.songTitle && g.songTitle.toLowerCase().includes(q))
  );

  const filteredParts = partList.filter(p =>
    !q || p.name.toLowerCase().includes(q) ||
    (p.songTitle && p.songTitle.toLowerCase().includes(q)) ||
    (p.songArtist && p.songArtist.toLowerCase().includes(q))
  );

  const filteredFree = freeList.filter(f =>
    !q || f.name.toLowerCase().includes(q) ||
    (f.songTitle && f.songTitle.toLowerCase().includes(q)) ||
    (f.songArtist && f.songArtist.toLowerCase().includes(q))
  );

  const totalSongs = guestList.length + partList.length + freeList.length;

  return (
    <div className="relative w-full max-w-5xl mx-auto px-4 py-6 pb-28 text-on-surface">
      {/* Top DJ Header Bar (Stitch DJ Console Style) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-surface-1 p-5 rounded-2xl border border-border-gold shadow-2xl mb-6 relative overflow-hidden">
        <div className="absolute -right-20 -top-20 w-64 h-64 bg-podium-gold/5 rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-wrap items-center gap-4 z-10">
          <div>
            <button 
              onClick={onBack}
              className="flex items-center gap-1.5 text-xs text-text-medium hover:text-primary mb-1 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Volver al Escenario
            </button>
            <div className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-tertiary shadow-[0_0_12px_rgba(62,140,110,0.8)] animate-pulse"></span>
              <h1 className="font-headline-lg text-2xl md:text-3xl tracking-wider text-text-high uppercase m-0">
                CABINA DJ & PLAYLISTS
              </h1>
            </div>
          </div>

          <div className="hidden sm:block h-8 w-px bg-outline-variant/30"></div>

          <div className="flex items-center gap-2 font-label-numeric-sm text-xs text-text-medium">
            <span>SESIÓN:</span>
            <span className="text-primary font-bold">{currentEvent?.name}</span>
          </div>

          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-2 border border-outline-variant/20 text-xs">
            <span className="font-label-numeric-sm text-tertiary font-bold">{totalSongs} Pistas</span>
          </div>
        </div>

        <div className="flex items-center gap-2 z-10">
          <button
            onClick={handleDownloadHTML}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-primary to-gold-dark text-on-primary font-headline-sm text-sm uppercase tracking-wider flex items-center gap-2 shadow-[0_0_16px_rgba(223,172,74,0.4)] hover:brightness-110 active:scale-95 transition-all"
          >
            <Download className="w-4 h-4" />
            <span>Descargar HTML Offline</span>
          </button>
        </div>
      </div>

      {/* Search & Event Filter */}
      <div className="flex flex-col sm:flex-row items-center gap-3 mb-6">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-3 top-3 text-text-medium" />
          <input
            type="text"
            placeholder="Buscar por cantante, tema o artista..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-surface-1 border border-outline-variant/30 rounded-xl pl-9 pr-4 py-2.5 text-xs text-text-high placeholder:text-text-low focus:outline-none focus:border-primary"
          />
        </div>

        {Object.keys(events).length > 1 && onSelectEvent && (
          <select
            value={activeEventId}
            onChange={(e) => onSelectEvent(e.target.value)}
            className="bg-surface-1 border border-outline-variant/30 rounded-xl px-3 py-2.5 text-xs text-text-high focus:outline-none focus:border-primary cursor-pointer w-full sm:w-auto"
          >
            {Object.values(events).map(ev => (
              <option key={ev.id} value={ev.id}>
                {ev.name} ({ev.date})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* 3 SECTIONS: ARTISTAS INVITADOS, CONCURSANTES MIC CLUB, KARAOKE LIBRE */}
      <div className="flex flex-col gap-8">
        {/* SECTION 1: ARTISTAS INVITADOS */}
        {filteredGuests.length > 0 && (
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">stars</span>
                <h2 className="font-headline-md text-xl text-primary tracking-wider uppercase">
                  1. Artistas Invitados ({filteredGuests.length})
                </h2>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-primary/20 text-primary text-[10px] font-bold">
                SHOWCASE
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredGuests.map((g, idx) => (
                <div key={g.id} className="p-4 rounded-xl bg-surface-1 border border-border-gold flex items-center justify-between gap-3 shadow-lg">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-surface-2 flex items-center justify-center font-label-numeric-md text-xs text-primary font-bold shrink-0">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-body-md-bold text-sm text-text-high truncate">{g.name}</div>
                      <div className="text-xs text-gold-light italic truncate">"{g.songTitle || 'A coordinar'}"</div>
                    </div>
                  </div>

                  {g.karaokeLink && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleCopy(g.karaokeLink!, g.id)}
                        className="p-2 rounded-lg bg-surface-2 hover:bg-surface-bright text-text-medium hover:text-text-high transition-colors"
                        title="Copiar link"
                      >
                        {copiedId === g.id ? <Check className="w-3.5 h-3.5 text-tertiary" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <a
                        href={g.karaokeLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary-container font-label-sm text-xs font-bold flex items-center gap-1 shadow-sm hover:brightness-110"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Abrir Pista</span>
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* SECTION 2: PARTICIPANTES MIC CLUB */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-purple-light text-[20px]">mic</span>
              <h2 className="font-headline-md text-xl text-text-high tracking-wider uppercase">
                2. Participantes Mic Club ({filteredParts.length})
              </h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-secondary text-[10px] font-bold">
              COMPETENCIA
            </span>
          </div>

          {filteredParts.length === 0 ? (
            <div className="p-8 text-center text-xs text-text-medium bg-surface-1 rounded-2xl border border-outline-variant/30">
              No hay concursantes registrados para esta fecha aún.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredParts.map((p, idx) => (
                <div key={p.id} className="p-4 rounded-xl bg-surface-1 border border-outline-variant/30 flex items-center justify-between gap-3 shadow-md hover:border-border-gold transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-surface-2 flex items-center justify-center font-label-numeric-md text-xs text-purple-light font-bold shrink-0">
                      #{idx + 1}
                    </span>
                    <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 border border-purple-light/40 bg-surface-2">
                      <img 
                        className="w-full h-full object-cover" 
                        src={getPerformerPhoto(p, idx)} 
                        alt={p.name} 
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-body-md-bold text-sm text-text-high truncate">{p.name}</span>
                        {p.tableNumber && (
                          <span className="px-1.5 py-0.2 rounded bg-surface-2 text-[10px] text-text-medium font-label-numeric-sm">
                            M{p.tableNumber}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-purple-light italic truncate">
                        "{p.songTitle || 'Canción pendiente'}"
                      </div>
                      {p.songArtist && (
                        <div className="text-[10px] text-text-low truncate">{p.songArtist}</div>
                      )}
                    </div>
                  </div>

                  {p.karaokeLink ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleCopy(p.karaokeLink!, p.id)}
                        className="p-2 rounded-lg bg-surface-2 hover:bg-surface-bright text-text-medium hover:text-text-high transition-colors"
                        title="Copiar link"
                      >
                        {copiedId === p.id ? <Check className="w-3.5 h-3.5 text-tertiary" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <a
                        href={p.karaokeLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-secondary-container text-secondary font-label-sm text-xs font-bold flex items-center gap-1 shadow-sm hover:brightness-110"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Abrir</span>
                      </a>
                    </div>
                  ) : (
                    <span className="text-[10px] text-text-low italic">Sin link</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 3: KARAOKE LIBRE */}
        {filteredFree.length > 0 && (
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-tertiary text-[20px]">queue_music</span>
                <h2 className="font-headline-md text-xl text-tertiary tracking-wider uppercase">
                  3. Karaoke Libre ({filteredFree.length})
                </h2>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-tertiary-container/30 text-tertiary text-[10px] font-bold">
                OPEN MIC
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredFree.map((f, idx) => (
                <div key={f.id} className="p-4 rounded-xl bg-surface-1 border border-outline-variant/30 flex items-center justify-between gap-3 shadow-md hover:border-tertiary/60 transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-surface-2 flex items-center justify-center font-label-numeric-md text-xs text-tertiary font-bold shrink-0">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-body-md-bold text-sm text-text-high truncate">{f.name}</div>
                      <div className="text-xs text-tertiary italic truncate">"{f.songTitle}"</div>
                      {f.songArtist && <div className="text-[10px] text-text-low truncate">{f.songArtist}</div>}
                    </div>
                  </div>

                  {f.karaokeLink && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleCopy(f.karaokeLink!, f.id)}
                        className="p-2 rounded-lg bg-surface-2 hover:bg-surface-bright text-text-medium hover:text-text-high transition-colors"
                        title="Copiar link"
                      >
                        {copiedId === f.id ? <Check className="w-3.5 h-3.5 text-tertiary" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <a
                        href={f.karaokeLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-bright text-tertiary border border-tertiary/40 font-label-sm text-xs font-bold flex items-center gap-1 shadow-sm"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Pista</span>
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
export default PlaylistsPage;
