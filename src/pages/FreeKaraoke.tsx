import React, { useState, useEffect } from 'react';
import { Card, Button, Input, Badge } from '@/design-system';
import { EventService, V2_READ_ONLY_MODE } from '@/services/firebase/firebase';
import { FreeKaraokeItem, EventEntity } from '@/types';
import { ReadOnlyBanner } from '@/components/ReadOnlyBanner';
import { Mic, CheckCircle2, Clock, Music, AlertCircle } from 'lucide-react';

export function FreeKaraokePage({
  activeEventId,
  onBack
}: {
  activeEventId: string;
  onBack: () => void;
}) {
  const [event, setEvent] = useState<EventEntity | null>(null);
  const [freeList, setFreeList] = useState<Record<string, FreeKaraokeItem>>({});
  const [name, setName] = useState('');
  const [songTitle, setSongTitle] = useState('');
  const [songArtist, setSongArtist] = useState('');
  const [youtubeLink, setYoutubeLink] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!activeEventId) return;

    const unsubEvents = EventService.onEventsChange((all) => {
      if (all[activeEventId]) setEvent(all[activeEventId]);
    });

    const unsubFree = EventService.onFreeKaraokeChange(activeEventId, setFreeList);

    return () => {
      unsubEvents();
      unsubFree();
    };
  }, [activeEventId]);

  const items = Object.values(freeList);
  const cap = event?.freeKaraokeCap || 20;
  const isFull = items.length >= cap;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (V2_READ_ONLY_MODE || !name.trim() || !songTitle.trim() || isFull) return;

    setLoading(true);
    const newItem: FreeKaraokeItem = {
      id: `free_${Date.now()}`,
      eventId: activeEventId || 'event1',
      name: name.trim(),
      songTitle: songTitle.trim(),
      songArtist: songArtist.trim(),
      youtubeLink: youtubeLink.trim(),
      createdAt: Date.now()
    };

    try {
      await EventService.addFreeKaraoke(newItem);
      setSubmitted(true);
      setName('');
      setSongTitle('');
      setSongArtist('');
      setYoutubeLink('');
    } catch (e) {
      console.error(e);
      alert('Error anotándose al karaoke libre.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-8 pb-28 flex flex-col gap-6">
      <div className="text-center">
        <Badge variant="emerald" className="mb-2">MICRÓFONO ABIERTO</Badge>
        <h1 className="font-display text-4xl gold-gradient-text tracking-wide mb-1">
          KARAOKE LIBRE
        </h1>
        <p className="text-xs text-micclub-text-muted">
          Pedí tu canción para cantar fuera de competencia después del certamen oficial.
        </p>
      </div>

      <ReadOnlyBanner />

      {/* Banner de Cupos */}
      <Card className={`border ${isFull ? 'border-micclub-red/50 bg-micclub-red/10' : 'border-micclub-emerald/40 bg-micclub-card2'}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isFull ? (
              <AlertCircle className="w-5 h-5 text-micclub-red" />
            ) : (
              <Mic className="w-5 h-5 text-micclub-emerald" />
            )}
            <div>
              <div className="font-bold text-sm text-white">
                {isFull ? '¡CUPOS AGOTADOS!' : 'Lugares Disponibles'}
              </div>
              <div className="text-xs text-micclub-text-muted">
                {isFull 
                  ? 'Se alcanzó el límite máximo para la noche.' 
                  : `Se reciben hasta ${cap} canciones por orden de llegada.`}
              </div>
            </div>
          </div>
          <Badge variant={isFull ? 'gray' : 'emerald'}>
            {items.length} / {cap} pedidos
          </Badge>
        </div>
      </Card>

      {/* Formulario de Inscripción */}
      {submitted ? (
        <Card className="text-center p-8 border-micclub-emerald/50">
          <CheckCircle2 className="w-12 h-12 text-micclub-emerald mx-auto mb-3" />
          <h2 className="font-display text-2xl text-white mb-1">¡CANCIÓN ANOTADA!</h2>
          <p className="text-xs text-micclub-text-muted mb-4">
            Quedaste en la lista de turnos de Karaoke Libre. Atento cuando te llame el DJ.
          </p>
          <Button variant="secondary" size="sm" onClick={() => setSubmitted(false)}>
            Anotar otra canción
          </Button>
        </Card>
      ) : isFull ? (
        <Card className="text-center py-8">
          <p className="text-sm text-micclub-text-muted">
            La lista de canciones de karaoke libre para esta fecha está completa.
          </p>
        </Card>
      ) : (
        <Card>
          <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-gold mb-3 flex items-center gap-2">
            <Music className="w-4 h-4" /> Anotá tu tema
          </h3>
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <Input
              label="Tu Nombre"
              placeholder="Ej: Marcelo"
              value={name}
              onChange={e => setName(e.target.value)}
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                label="Canción"
                placeholder="Ej: De música ligera"
                value={songTitle}
                onChange={e => setSongTitle(e.target.value)}
                required
              />
              <Input
                label="Artista"
                placeholder="Ej: Soda Stereo"
                value={songArtist}
                onChange={e => setSongArtist(e.target.value)}
              />
            </div>
            <Input
              label="Link de YouTube (Pista de Karaoke)"
              placeholder="https://youtube.com/watch?v=..."
              value={youtubeLink}
              onChange={e => setYoutubeLink(e.target.value)}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={V2_READ_ONLY_MODE || loading || !name || !songTitle}
              className="mt-2"
            >
              {V2_READ_ONLY_MODE ? 'SOLO LECTURA · INSCRIPCIÓN DESHABILITADA' : loading ? 'Anotando...' : 'ANOTARME A LA COLA DE KARAOKE'}
            </Button>
          </form>
        </Card>
      )}

      {/* Lista de Turnos */}
      <Card>
        <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-gold mb-3 flex items-center justify-between">
          <span>Lista de Turnos ({items.length})</span>
          <Clock className="w-4 h-4 text-micclub-text-dim" />
        </h3>

        {items.length === 0 ? (
          <p className="text-xs text-micclub-text-dim text-center py-4">Aún no hay canciones anotadas.</p>
        ) : (
          <div className="divide-y divide-micclub-border/30">
            {items.map((item, idx) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <span className="font-display text-sm text-micclub-text-muted w-4">#{idx + 1}</span>
                  <div>
                    <div className="font-bold text-white">{item.name}</div>
                    <div className="text-micclub-text-muted">{item.songTitle} {item.songArtist ? `(${item.songArtist})` : ''}</div>
                  </div>
                </div>
                {item.youtubeLink && (
                  <a href={item.youtubeLink} target="_blank" rel="noreferrer" className="text-micclub-gold hover:underline">
                    Ver Pista 🎵
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
