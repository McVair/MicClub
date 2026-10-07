import React, { useState, useEffect } from 'react';
import { Card, Button, Input, Badge } from '@/design-system';
import { EventService } from '@/services/firebase/firebase';
import { GuestArtist, Participant, FreeKaraokeItem, EventEntity } from '@/types';
import { downloadPlaylistFile } from '@/modules/playlists/htmlExporter';
import { Music, ExternalLink, Download, Search, Mic, Star, Users, ArrowLeft, Copy, Check } from 'lucide-react';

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

  const currentEvent = events[activeEventId] || Object.values(events)[0];

  const guestList = Object.values(guests).sort((a, b) => (a.order || 0) - (b.order || 0));
  const partList = Object.values(participants)
    .filter(p => p.songConfirmed || p.songTitle)
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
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
    <div className="max-w-5xl mx-auto px-4 py-6 pb-28">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-micclub-border">
        <div>
          <button 
            onClick={onBack}
            className="flex items-center gap-1.5 text-xs text-micclub-text-muted hover:text-micclub-gold mb-1 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Volver al Inicio
          </button>
          <h1 className="font-display text-2xl md:text-3xl tracking-wider text-micclub-gold flex items-center gap-2">
            <Music className="w-7 h-7 text-micclub-gold" /> PLAYLISTS DEL SHOW
          </h1>
          <p className="text-xs text-micclub-text-muted mt-0.5">
            {currentEvent?.name || 'Evento'} · {totalSongs} pistas registradas en tiempo real
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onSelectEvent && Object.keys(events).length > 1 && (
            <select
              value={activeEventId}
              onChange={e => onSelectEvent(e.target.value)}
              className="bg-micclub-card border border-micclub-border rounded-lg px-3 py-1.5 text-xs text-micclub-text"
            >
              {Object.values(events).map(ev => (
                <option key={ev.id} value={ev.id}>{ev.name}</option>
              ))}
            </select>
          )}

          <Button 
            variant="primary" 
            size="sm" 
            onClick={handleDownloadHTML} 
            className="flex items-center gap-1.5 shadow-glow-gold"
          >
            <Download className="w-4 h-4" /> DESCARGAR HTML OFFLINE
          </Button>
        </div>
      </div>

      {/* Buscador Rápido */}
      <div className="mb-8">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-micclub-text-muted" />
          <input
            type="text"
            placeholder="Buscar por cantante, tema o artista..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-micclub-card2 border border-micclub-border rounded-xl text-sm text-white placeholder-micclub-text-dim focus:outline-none focus:border-micclub-gold"
          />
          {searchQuery && (
            <button 
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-2.5 text-xs text-micclub-text-dim hover:text-white"
            >
              Limpiar
            </button>
          )}
        </div>
      </div>

      {/* SECCIÓN 1: ARTISTAS INVITADOS */}
      <div className="mb-10">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-micclub-gold/30">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-micclub-gold/10 border border-micclub-gold/40 flex items-center justify-center text-micclub-gold">
              <Star className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-lg text-micclub-gold tracking-wider">
                1. ARTISTAS INVITADOS
              </h2>
              <p className="text-[11px] text-micclub-text-muted">Apertura y momentos especiales del show</p>
            </div>
          </div>
          <Badge variant="gold">{filteredGuests.length} Pistas</Badge>
        </div>

        {filteredGuests.length === 0 ? (
          <Card className="text-center py-6 text-xs text-micclub-text-dim italic">
            No hay canciones cargadas en esta sección.
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredGuests.map((g, idx) => (
              <div 
                key={g.id} 
                className="p-3.5 bg-micclub-card rounded-xl border border-micclub-border flex items-center justify-between gap-3 hover:border-micclub-gold/40 transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-micclub-gold/10 text-micclub-gold font-display font-bold text-sm flex items-center justify-center flex-shrink-0">
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-white truncate">{g.name}</div>
                    <div className="text-xs text-micclub-text-muted italic truncate">
                      {g.songTitle || 'Pista especial'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {g.youtubeLink ? (
                    <>
                      <button
                        onClick={() => handleCopy(g.youtubeLink!, g.id)}
                        title="Copiar enlace"
                        className="p-1.5 rounded-lg text-micclub-text-muted hover:text-white bg-micclub-card2 hover:bg-micclub-border transition-colors"
                      >
                        {copiedId === g.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <a
                        href={g.youtubeLink}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-micclub-gold text-black font-bold text-xs hover:brightness-110 shadow-glow-gold transition-all"
                      >
                        <span>Abrir</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </>
                  ) : (
                    <span className="text-[11px] text-micclub-text-dim italic">Sin enlace</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECCIÓN 2: PARTICIPANTES MIC CLUB */}
      <div className="mb-10">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-micclub-purple/40">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-micclub-purple/10 border border-micclub-purple/40 flex items-center justify-center text-micclub-purple-light">
              <Mic className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-lg text-micclub-purple-light tracking-wider">
                2. PARTICIPANTES MIC CLUB
              </h2>
              <p className="text-[11px] text-micclub-text-muted">Competencia oficial · Orden de presentación</p>
            </div>
          </div>
          <Badge variant="purple">{filteredParts.length} Cantantes</Badge>
        </div>

        {filteredParts.length === 0 ? (
          <Card className="text-center py-6 text-xs text-micclub-text-dim italic">
            No hay participantes con pista confirmada todavía.
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredParts.map((p, idx) => (
              <div 
                key={p.id} 
                className="p-3.5 bg-micclub-card rounded-xl border border-micclub-border flex items-center justify-between gap-3 hover:border-micclub-purple/50 transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-micclub-purple/20 text-micclub-purple-light font-display font-bold text-sm flex items-center justify-center flex-shrink-0">
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-white truncate">{p.name}</span>
                      {p.people > 0 && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-micclub-card2 text-micclub-gold border border-micclub-gold/30">
                          +{p.people}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-micclub-text-muted italic truncate">
                      {p.songTitle} {p.songArtist && `— ${p.songArtist}`}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {p.karaokeLink ? (
                    <>
                      <button
                        onClick={() => handleCopy(p.karaokeLink, p.id)}
                        title="Copiar enlace"
                        className="p-1.5 rounded-lg text-micclub-text-muted hover:text-white bg-micclub-card2 hover:bg-micclub-border transition-colors"
                      >
                        {copiedId === p.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <a
                        href={p.karaokeLink}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-micclub-purple text-white font-bold text-xs hover:brightness-110 shadow-glow-purple transition-all"
                      >
                        <span>Abrir</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </>
                  ) : (
                    <span className="text-[11px] text-micclub-text-dim italic">Sin enlace</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECCIÓN 3: KARAOKE LIBRE */}
      <div>
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-micclub-emerald/40">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-micclub-emerald/10 border border-micclub-emerald/40 flex items-center justify-center text-emerald-400">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-lg text-emerald-400 tracking-wider">
                3. KARAOKE LIBRE
              </h2>
              <p className="text-[11px] text-micclub-text-muted">Fuera de certamen · Cola de solicitudes</p>
            </div>
          </div>
          <Badge variant="emerald">{filteredFree.length} Canciones</Badge>
        </div>

        {filteredFree.length === 0 ? (
          <Card className="text-center py-6 text-xs text-micclub-text-dim italic">
            No hay solicitudes de karaoke libre anotadas aún.
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredFree.map((f, idx) => (
              <div 
                key={f.id} 
                className="p-3.5 bg-micclub-card rounded-xl border border-micclub-border flex items-center justify-between gap-3 hover:border-emerald-500/40 transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-400 font-display font-bold text-sm flex items-center justify-center flex-shrink-0">
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-white truncate">{f.name}</div>
                    <div className="text-xs text-micclub-text-muted italic truncate">
                      {f.songTitle} {f.songArtist && `— ${f.songArtist}`}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {f.youtubeLink ? (
                    <>
                      <button
                        onClick={() => handleCopy(f.youtubeLink, f.id)}
                        title="Copiar enlace"
                        className="p-1.5 rounded-lg text-micclub-text-muted hover:text-white bg-micclub-card2 hover:bg-micclub-border transition-colors"
                      >
                        {copiedId === f.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <a
                        href={f.youtubeLink}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-xs hover:brightness-110 shadow-glow-emerald transition-all"
                      >
                        <span>Abrir</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </>
                  ) : (
                    <span className="text-[11px] text-micclub-text-dim italic">Sin enlace</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
export default PlaylistsPage;
