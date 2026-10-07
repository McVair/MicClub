import React, { useState, useEffect } from 'react';
import { Card, Button, Badge, Input } from '@/design-system';
import { EventService } from '@/services/firebase/firebase';
import { 
  EventEntity, 
  Participant, 
  FreeKaraokeItem, 
  GuestArtist, 
  SponsorItem, 
  ProgramModulesConfig,
  DEFAULT_PROGRAM_MODULES 
} from '@/types';
import { 
  Sparkles, Users, Music, Trophy, Vote, Mic, 
  Search, ExternalLink, Calendar, MapPin, Clock, MessageCircle 
} from 'lucide-react';
import { getPerformerPhoto } from '@/utils/stitchAssets';

export function ProgramPage({
  activeEventId,
  onNavigate
}: {
  activeEventId: string;
  onNavigate: (page: string) => void;
}) {
  const [event, setEvent] = useState<EventEntity | null>(null);
  const [modules, setModules] = useState<ProgramModulesConfig>(DEFAULT_PROGRAM_MODULES);
  const [participants, setParticipants] = useState<Record<string, Participant>>({});
  const [freeKaraoke, setFreeKaraoke] = useState<Record<string, FreeKaraokeItem>>({});
  const [guests, setGuests] = useState<Record<string, GuestArtist>>({});
  const [sponsors, setSponsors] = useState<SponsorItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!activeEventId) return;

    const unsubEvents = EventService.onEventsChange((all) => {
      if (all[activeEventId]) {
        setEvent(all[activeEventId]);
      } else if (Object.keys(all).length > 0) {
        setEvent(Object.values(all)[0]);
      }
    });

    const unsubMods = EventService.onProgramModulesChange(activeEventId, (m) => {
      setModules(m);
    });

    const unsubParts = EventService.onParticipantsChange(activeEventId, setParticipants);
    const unsubFree = EventService.onFreeKaraokeChange(activeEventId, setFreeKaraoke);
    const unsubGuests = EventService.onGuestsChange(activeEventId, setGuests);
    const unsubSponsors = EventService.onSponsorsChange(setSponsors);

    return () => {
      unsubEvents();
      unsubMods();
      unsubParts();
      unsubFree();
      unsubGuests();
      unsubSponsors();
    };
  }, [activeEventId]);

  const partList = Object.values(participants).filter(p => p.songConfirmed || p.songTitle);
  const filteredParts = partList.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.songTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.songArtist.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const guestList = Object.values(guests);
  const freeList = Object.values(freeKaraoke);

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 pb-28 flex flex-col gap-8">
      {/* 1. Auspiciantes / Sponsors Cabecera */}
      {modules.sponsorsTop && sponsors.length > 0 && (
        <div className="text-center">
          <span className="text-[10px] font-bold uppercase tracking-widest text-micclub-text-muted block mb-3">
            Auspician este evento
          </span>
          <div className="flex flex-wrap items-center justify-center gap-4">
            {sponsors.map(sp => (
              <a
                key={sp.id}
                href={sp.link || '#'}
                target="_blank"
                rel="noreferrer"
                className="group flex items-center gap-2 px-3 py-1.5 rounded-lg bg-micclub-card border border-micclub-border hover:border-micclub-gold/50 transition-all"
              >
                {sp.img && (
                  <img src={sp.img} alt={sp.name || 'Sponsor'} className="w-6 h-6 object-cover rounded-full" />
                )}
                <span className="text-xs font-semibold text-white group-hover:text-micclub-gold transition-colors">
                  {sp.name || 'Auspiciante'}
                </span>
                <ExternalLink className="w-3 h-3 text-micclub-text-dim group-hover:text-micclub-gold" />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Cabecera del Evento */}
      <div className="text-center">
        <Badge variant="gold" className="mb-2">PROGRAMA OFICIAL</Badge>
        <h1 className="font-display text-4xl sm:text-5xl gold-gradient-text tracking-wide mb-2">
          {event?.name || 'Que personaje! Tu otro yo'}
        </h1>
        <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-micclub-text-muted">
          <span className="flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-micclub-gold" /> {event?.date || '09/10/2026'}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-micclub-gold" /> {event?.time || '21:00'} hs
          </span>
          <span className="flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-micclub-gold" /> {event?.venue || 'Stanley Bar'}
          </span>
        </div>
      </div>

      {/* 2. ¿Qué es Mic Club? (Descripción) */}
      {modules.description && (
        <Card className="border-micclub-gold/30 bg-gradient-to-r from-micclub-card to-micclub-card2">
          <h2 className="font-display text-xl text-micclub-gold mb-2 flex items-center gap-2">
            <Sparkles className="w-5 h-5" /> ¿QUÉ ES MIC CLUB?
          </h2>
          <p className="text-xs sm:text-sm text-micclub-text-muted leading-relaxed">
            Mic Club es el concurso de karaoke gamificado en vivo donde cantar es solo el principio. 
            Premia la afinación, la interpretación emocional, el vestuario, y muy especialmente a 
            la <strong>hinchada más ruidosa</strong> y la convocatoria en mesa. Todos los asistentes votan 
            en tiempo real desde su celular.
          </p>
        </Card>
      )}

      {/* 11. Botón Votación Especial / Extra (ej: Votación Hellowen) */}
      {modules.extraVote && (
        <div className="p-4 rounded-xl bg-gradient-to-r from-micclub-purple/30 via-purple-900/20 to-micclub-purple/30 border border-micclub-purple flex items-center justify-between gap-4">
          <div>
            <div className="font-display text-lg text-white">🎃 VOTACIÓN ESPECIAL HELLOWEN</div>
            <div className="text-xs text-micclub-purple-light">Elegí el Mejor Disfraz de la noche desde tu celular</div>
          </div>
          <Button variant="purple" size="sm" onClick={() => onNavigate('vote')}>
            Votar Ahora
          </Button>
        </div>
      )}

      {/* CRONOGRAMA DE LA NOCHE */}
      <div className="flex flex-col gap-4">
        <h2 className="font-display text-2xl text-micclub-gold tracking-wide border-b border-micclub-border pb-2">
          CRONOGRAMA DE LA FECHA
        </h2>

        {/* 3. Cronograma: Apertura */}
        {modules.apertura && (
          <div className="flex gap-4 items-start">
            <div className="w-16 font-display text-sm text-micclub-gold-light text-right pt-1">21:00 hs</div>
            <div className="flex-1 pb-4 border-l-2 border-micclub-gold/40 pl-4 relative">
              <div className="w-2.5 h-2.5 rounded-full bg-micclub-gold absolute -left-[6px] top-2" />
              <div className="font-bold text-sm text-white">Apertura de Puertas & Ubicación de Mesas</div>
              <div className="text-xs text-micclub-text-muted mt-0.5">
                Recepción, acreditación de participantes y confirmación de pistas con el DJ.
              </div>
            </div>
          </div>
        )}

        {/* 4. Cronograma: Artistas Invitados */}
        {modules.guests && guestList.length > 0 && (
          <div className="flex gap-4 items-start">
            <div className="w-16 font-display text-sm text-micclub-gold-light text-right pt-1">21:45 hs</div>
            <div className="flex-1 pb-4 border-l-2 border-micclub-gold/40 pl-4 relative">
              <div className="w-2.5 h-2.5 rounded-full bg-micclub-gold absolute -left-[6px] top-2" />
              <div className="font-bold text-sm text-white">Apertura Musical · Artistas Invitados</div>
              <div className="text-xs text-micclub-text-muted mt-1 flex flex-col gap-1">
                {guestList.map(g => (
                  <span key={g.id} className="text-micclub-gold-light">
                    🌟 <strong>{g.name}</strong> {g.songTitle ? `(${g.songTitle})` : ''}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 5. Cronograma: Participantes Oficiales */}
        {modules.participants && (
          <div className="flex gap-4 items-start">
            <div className="w-16 font-display text-sm text-micclub-gold-light text-right pt-1">22:15 hs</div>
            <div className="flex-1 pb-4 border-l-2 border-micclub-gold/40 pl-4 relative">
              <div className="w-2.5 h-2.5 rounded-full bg-micclub-gold absolute -left-[6px] top-2" />
              <div className="font-bold text-sm text-white flex items-center justify-between">
                <span>Certamen Oficial Mic Club ({partList.length} cantantes)</span>
                <Button variant="ghost" size="sm" onClick={() => onNavigate('register')} className="text-xs text-micclub-gold">
                  + Sumarme
                </Button>
              </div>

              {/* Buscador de canciones */}
              <div className="mt-3 mb-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-micclub-text-dim" />
                  <input
                    type="text"
                    placeholder="Buscar cantante o canción..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full bg-micclub-card2 border border-micclub-border rounded-lg pl-9 pr-3 py-1.5 text-xs text-micclub-text placeholder:text-micclub-text-dim focus:outline-none focus:border-micclub-gold"
                  />
                </div>
              </div>

              <div className="divide-y divide-border-gold/20 max-h-64 overflow-y-auto pr-1">
                {filteredParts.map((p, idx) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between text-xs hover:bg-surface-2/40 px-2 rounded-lg transition-colors">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full overflow-hidden shrink-0 border border-primary/40 bg-surface-2 flex items-center justify-center">
                        <img 
                          className="w-full h-full object-cover" 
                          src={getPerformerPhoto(p, idx)} 
                          alt={p.name} 
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-text-high truncate">#{idx + 1} {p.name}</div>
                        <div className="text-[11px] text-text-medium italic truncate">{p.songTitle} {p.songArtist ? `(${p.songArtist})` : ''}</div>
                      </div>
                    </div>
                    {p.people > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label-numeric-sm text-[10px] font-bold shrink-0 ml-2">
                        Mesa: +{p.people}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 6. Cronograma: Votación */}
        {modules.voting && (
          <div className="flex gap-4 items-start">
            <div className="w-16 font-display text-sm text-micclub-gold-light text-right pt-1">00:00 hs</div>
            <div className="flex-1 pb-4 border-l-2 border-micclub-gold/40 pl-4 relative">
              <div className="w-2.5 h-2.5 rounded-full bg-micclub-gold absolute -left-[6px] top-2" />
              <div className="font-bold text-sm text-white">Votación del Público & Evaluación del Jurado</div>
              <p className="text-xs text-micclub-text-muted mt-1 mb-2">
                Se abren los códigos QR en pantalla para votar a la Mejor Canción y Mejor Performance.
              </p>
              <Button variant="purple" size="sm" onClick={() => onNavigate('vote')} className="flex items-center gap-1.5">
                <Vote className="w-3.5 h-3.5" /> Ir a la Votación
              </Button>
            </div>
          </div>
        )}

        {/* 7. Cronograma: Premiación */}
        {modules.awards && (
          <div className="flex gap-4 items-start">
            <div className="w-16 font-display text-sm text-micclub-gold-light text-right pt-1">00:30 hs</div>
            <div className="flex-1 pb-4 border-l-2 border-micclub-gold/40 pl-4 relative">
              <div className="w-2.5 h-2.5 rounded-full bg-micclub-gold absolute -left-[6px] top-2" />
              <div className="font-bold text-sm text-white">Premiación & Revelado de Podios</div>
              <div className="text-xs text-micclub-text-muted mt-1">
                Revelado de los ganadores de la fecha en la pantalla gigante con fuegos artificiales.
              </div>
            </div>
          </div>
        )}

        {/* 8. Cronograma: Karaoke Libre */}
        {modules.karaoke && (
          <div className="flex gap-4 items-start">
            <div className="w-16 font-display text-sm text-micclub-gold-light text-right pt-1">01:00 hs</div>
            <div className="flex-1 pb-4 border-l-2 border-micclub-gold/40 pl-4 relative">
              <div className="w-2.5 h-2.5 rounded-full bg-micclub-emerald absolute -left-[6px] top-2" />
              <div className="font-bold text-sm text-white flex items-center justify-between">
                <span>Pista Abierta: Karaoke Libre ({freeList.length} pedidos)</span>
                <Button variant="secondary" size="sm" onClick={() => onNavigate('free-karaoke')} className="text-xs">
                  Anotarme a cantar
                </Button>
              </div>
              <p className="text-xs text-micclub-text-muted mt-1">
                Micrófono abierto para todos los asistentes sin competencia.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* 9. Auspiciantes Pie */}
      {modules.sponsorsBottom && sponsors.length > 0 && (
        <Card className="text-center py-6 bg-micclub-card2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-gold mb-4">
            Auspiciantes Oficiales de la Noche
          </h3>
          <div className="flex flex-wrap items-center justify-center gap-6">
            {sponsors.map(sp => (
              <a key={sp.id} href={sp.link || '#'} target="_blank" rel="noreferrer" className="text-center group">
                {sp.img && (
                  <img src={sp.img} alt={sp.name || ''} className="w-12 h-12 object-cover rounded-full mx-auto mb-1 group-hover:scale-105 transition-transform" />
                )}
                <div className="text-xs text-micclub-text-muted group-hover:text-micclub-gold transition-colors font-semibold">
                  {sp.name}
                </div>
              </a>
            ))}
          </div>
        </Card>
      )}

      {/* 10. ¿Querés ser parte? (Comunidad) */}
      {modules.joinCommunity && (
        <Card className="border-micclub-gold/40 text-center py-6">
          <h3 className="font-display text-xl text-white mb-1">¿QUERÉS SER PARTE DE MIC CLUB?</h3>
          <p className="text-xs text-micclub-text-muted max-w-md mx-auto mb-4">
            Sumate a nuestra comunidad para enterarte de las próximas fechas, temáticas y reservar tu lugar antes que nadie.
          </p>
          <div className="flex items-center justify-center gap-3">
            <a
              href="https://instagram.com/micclub"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-micclub-card2 border border-micclub-border text-xs font-bold text-white hover:text-micclub-gold transition-colors"
            >
              Instagram Oficial
            </a>
            <a
              href="https://chat.whatsapp.com/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-micclub-emerald/20 border border-micclub-emerald text-xs font-bold text-micclub-emerald hover:bg-micclub-emerald/30 transition-colors"
            >
              <MessageCircle className="w-4 h-4" /> Grupo de WhatsApp
            </a>
          </div>
        </Card>
      )}

      {/* 12. Footer */}
      {modules.footer && (
        <div className="text-center text-xs text-micclub-text-dim pt-6 border-t border-micclub-border/40">
          MIC CLUB · Las Alas de Mi Voz © 2026 · Todos los derechos reservados
        </div>
      )}
    </div>
  );
}
