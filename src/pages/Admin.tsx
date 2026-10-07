import React, { useState, useEffect } from 'react';
import { Card, Button, Input, Badge } from '@/design-system';
import { EventService } from '@/services/firebase/firebase';
import { EventEntity, Participant, FreeKaraokeItem, GuestArtist, SpecialVoteDefinition } from '@/types';
import { downloadPlaylistFile } from '@/modules/playlists/htmlExporter';
import { computeEventScores } from '@/modules/scoring/engine';
import { 
  ArrowLeft, Download, Plus, Eye, Trophy, Sparkles, 
  Tv, Lock, Shield, Check, Music, Trash2 
} from 'lucide-react';

export function AdminPage({
  activeEventId,
  onSelectEvent,
  onBack
}: {
  activeEventId: string;
  onSelectEvent: (id: string) => void;
  onBack: () => void;
}) {
  const [authed, setAuthed] = useState(false);
  const [passInput, setPassInput] = useState('');
  
  const [events, setEvents] = useState<Record<string, EventEntity>>({});
  const [participants, setParticipants] = useState<Record<string, Participant>>({});
  const [freeKaraoke, setFreeKaraoke] = useState<Record<string, FreeKaraokeItem>>({});
  const [guests, setGuests] = useState<Record<string, GuestArtist>>({});
  const [specialVotes, setSpecialVotes] = useState<Record<string, SpecialVoteDefinition>>({});

  // Formulario nueva votación especial
  const [newVoteTitle, setNewVoteTitle] = useState('');
  const [newCatLabel, setNewCatLabel] = useState('');
  const [categoriesList, setCategoriesList] = useState<{ id: string; label: string }[]>([]);

  // Formulario nuevo evento
  const [newEventName, setNewEventName] = useState('');
  const [newEventDate, setNewEventDate] = useState('');

  useEffect(() => {
    const unsubEvents = EventService.onEventsChange(setEvents);
    return () => unsubEvents();
  }, []);

  useEffect(() => {
    if (!activeEventId) return;
    const unsubParts = EventService.onParticipantsChange(activeEventId, setParticipants);
    const unsubFree = EventService.onFreeKaraokeChange(activeEventId, setFreeKaraoke);
    const unsubGuests = EventService.onGuestsChange(activeEventId, setGuests);
    const unsubSpecials = EventService.onSpecialVotesChange(activeEventId, setSpecialVotes);

    return () => {
      unsubParts();
      unsubFree();
      unsubGuests();
      unsubSpecials();
    };
  }, [activeEventId]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (passInput === '3984' || passInput === 'admin') {
      setAuthed(true);
    } else {
      alert('Contraseña incorrecta (por defecto: 3984)');
    }
  };

  const handleDownloadPlaylist = () => {
    const curEvent = events[activeEventId];
    downloadPlaylistFile({
      eventName: curEvent?.name || 'Mic Club',
      eventDate: curEvent?.date || 'Fecha 2026',
      guests: Object.values(guests),
      contestants: Object.values(participants),
      freeKaraoke: Object.values(freeKaraoke)
    });
  };

  const handleCreateEvent = async () => {
    if (!newEventName) return;
    const id = `ev_${Date.now()}`;
    await EventService.saveEvent({
      id,
      name: newEventName,
      date: newEventDate || 'Hoy',
      capacity: 50,
      status: 'live',
      adminPassword: '3984',
      activeModules: {
        contestants: true,
        freeKaraoke: true,
        officialVoting: true,
        specialVotes: true,
        jury: true
      },
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    setNewEventName('');
    setNewEventDate('');
    onSelectEvent(id);
    alert('¡Evento creado exitosamente!');
  };

  const handleAddCategoryToDraft = () => {
    if (!newCatLabel) return;
    const catId = `cat_${Date.now()}`;
    setCategoriesList([...categoriesList, { id: catId, label: newCatLabel }]);
    setNewCatLabel('');
  };

  const handleSaveSpecialVote = async () => {
    if (!newVoteTitle || categoriesList.length === 0) {
      alert('Ingresá el título y al menos una categoría.');
      return;
    }

    const voteDef: SpecialVoteDefinition = {
      id: `vote_${Date.now()}`,
      eventId: activeEventId,
      title: newVoteTitle,
      isOpen: true,
      categories: categoriesList.map(c => ({
        id: c.id,
        label: c.label,
        allowContestants: true,
        allowFreeKaraoke: true
      })),
      createdAt: Date.now()
    };

    await EventService.saveSpecialVote(voteDef);
    setNewVoteTitle('');
    setCategoriesList([]);
    alert('¡Votación especial creada y publicada!');
  };

  // Acciones de Emisión en Pantalla Bar
  const handleBroadcast = async (mode: any, extraData?: any) => {
    await EventService.setBarDisplay(activeEventId, {
      currentMode: mode,
      ...extraData
    });
  };

  // Revelado paso a paso por categoría
  const handleRevealCategory = async (type: string, title: string, podium: any) => {
    await handleBroadcast('reveal_category', {
      revealedCategory: {
        type,
        title,
        podium
      }
    });
  };

  const partList = Object.values(participants);
  const scoresMap = computeEventScores(partList);
  const ranked = [...partList].sort((a, b) => (scoresMap[b.id]?.totalScore || 0) - (scoresMap[a.id]?.totalScore || 0));

  if (!authed) {
    return (
      <div className="max-w-sm mx-auto px-4 py-16 text-center">
        <Card className="p-8">
          <Shield className="w-12 h-12 text-micclub-gold mx-auto mb-4" />
          <h2 className="font-display text-2xl text-white mb-2">ACCESO ADMIN</h2>
          <p className="text-xs text-micclub-text-muted mb-6">Ingresá la clave de control</p>
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <Input
              type="password"
              placeholder="Contraseña (3984)"
              value={passInput}
              onChange={e => setPassInput(e.target.value)}
              autoFocus
            />
            <Button type="submit" variant="primary" className="w-full">
              INGRESAR
            </Button>
            <button type="button" onClick={onBack} className="text-xs text-micclub-text-dim hover:text-white mt-2">
              Volver al inicio
            </button>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-24">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-micclub-border">
        <div>
          <button onClick={onBack} className="text-xs text-micclub-text-muted hover:text-micclub-gold flex items-center gap-1 mb-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Salir del panel
          </button>
          <h1 className="font-display text-2xl tracking-wider text-micclub-gold">CONSOLA DE CONTROL & DJ</h1>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="primary" size="sm" onClick={handleDownloadPlaylist} className="flex items-center gap-1.5">
            <Download className="w-4 h-4" /> Descargar Playlist HTML
          </Button>
        </div>
      </div>

      {/* Selector de Eventos Simultáneos */}
      <Card className="mb-6 bg-micclub-card2">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex-1 min-w-[200px]">
            <label className="text-xs font-bold text-micclub-gold uppercase tracking-wider block mb-1">
              Evento en Administración:
            </label>
            <select
              value={activeEventId}
              onChange={e => onSelectEvent(e.target.value)}
              className="w-full bg-micclub-card border border-micclub-border rounded-lg px-3 py-2 text-sm text-micclub-text"
            >
              {Object.values(events).map(ev => (
                <option key={ev.id} value={ev.id}>{ev.name} ({ev.date})</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <Input
              placeholder="Nuevo nombre de evento"
              value={newEventName}
              onChange={e => setNewEventName(e.target.value)}
              className="w-48 text-xs py-2"
            />
            <Button variant="secondary" size="sm" onClick={handleCreateEvent}>
              + Crear Evento
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* COLUMNA 1: DIRECTOR DE PANTALLA BAR & REVELADO */}
        <div className="flex flex-col gap-6">
          <Card className="border-micclub-gold/40">
            <h2 className="font-display text-lg text-micclub-gold mb-3 flex items-center gap-2">
              <Tv className="w-5 h-5" /> EMISIÓN EN PANTALLA BAR / TV
            </h2>
            <p className="text-xs text-micclub-text-muted mb-4">
              Controlá en tiempo real qué se proyecta en la pantalla de los clientes.
            </p>

            <div className="grid grid-cols-2 gap-2 mb-6">
              <Button variant="secondary" size="sm" onClick={() => handleBroadcast('ranking')}>
                📊 Ranking General
              </Button>
              <Button variant="secondary" size="sm" onClick={() => handleBroadcast('qr_voting')}>
                📱 QR de Votación
              </Button>
              <Button variant="secondary" size="sm" onClick={() => handleBroadcast('screensaver')}>
                🔄 Salvapantallas Dual
              </Button>
              <Button variant="secondary" size="sm" onClick={() => handleBroadcast('standby')}>
                ⏸️ Standby / Logo
              </Button>
            </div>

            <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-purple-light mb-3">
              🎉 REVELADO PASO A PASO (Crear Suspenso)
            </h3>
            <div className="flex flex-col gap-2">
              <Button 
                variant="purple" 
                size="sm"
                onClick={() => {
                  const sortedSong = [...partList].sort((a,b) => (b.votes?.song || 0) - (a.votes?.song || 0));
                  handleRevealCategory('public_song', 'VOTO PÚBLICO · MEJOR CANCIÓN', {
                    first: { name: sortedSong[0]?.name || 'Vacante', song: sortedSong[0]?.songTitle, score: `${sortedSong[0]?.votes?.song || 0} votos` },
                    second: { name: sortedSong[1]?.name || '—', score: `${sortedSong[1]?.votes?.song || 0} v` },
                    third: { name: sortedSong[2]?.name || '—', score: `${sortedSong[2]?.votes?.song || 0} v` },
                  });
                }}
              >
                🏆 Revelar: Mejor Canción (Público)
              </Button>

              <Button 
                variant="purple" 
                size="sm"
                onClick={() => {
                  const sortedPerf = [...partList].sort((a,b) => (b.votes?.perf || 0) - (a.votes?.perf || 0));
                  handleRevealCategory('public_perf', 'VOTO PÚBLICO · MEJOR PERFORMANCE', {
                    first: { name: sortedPerf[0]?.name || 'Vacante', song: sortedPerf[0]?.songTitle, score: `${sortedPerf[0]?.votes?.perf || 0} votos` },
                    second: { name: sortedPerf[1]?.name || '—', score: `${sortedPerf[1]?.votes?.perf || 0} v` },
                    third: { name: sortedPerf[2]?.name || '—', score: `${sortedPerf[2]?.votes?.perf || 0} v` },
                  });
                }}
              >
                ✨ Revelar: Mejor Performance (Público)
              </Button>

              <Button 
                variant="primary" 
                size="sm"
                onClick={() => {
                  handleRevealCategory('final_podium', 'GRAN PODIO DE LA FECHA', {
                    first: { name: ranked[0]?.name || 'Campeón', song: ranked[0]?.songTitle, score: `${scoresMap[ranked[0]?.id]?.totalScore || 0} pts` },
                    second: { name: ranked[1]?.name || '—', score: `${scoresMap[ranked[1]?.id]?.totalScore || 0} pts` },
                    third: { name: ranked[2]?.name || '—', score: `${scoresMap[ranked[2]?.id]?.totalScore || 0} pts` },
                  });
                }}
              >
                👑 Revelar: Gran Podio Final (Fuegos Artificiales)
              </Button>
            </div>
          </Card>
        </div>

        {/* COLUMNA 2: GESTIÓN DE VOTACIONES DINÁMICAS */}
        <div className="flex flex-col gap-6">
          <Card className="border-micclub-purple/40">
            <h2 className="font-display text-lg text-micclub-purple-light mb-3 flex items-center gap-2">
              <Sparkles className="w-5 h-5" /> + CREAR VOTACIÓN ESPECIAL
            </h2>
            <div className="flex flex-col gap-3 mb-4">
              <Input
                label="Título de la Votación"
                placeholder="Ej: Rey & Reina de la Primavera"
                value={newVoteTitle}
                onChange={e => setNewVoteTitle(e.target.value)}
              />
              <div className="flex gap-2 items-end">
                <Input
                  label="Agregar Categoría"
                  placeholder="Ej: Mejor Outfit"
                  value={newCatLabel}
                  onChange={e => setNewCatLabel(e.target.value)}
                />
                <Button variant="secondary" size="sm" onClick={handleAddCategoryToDraft} className="mb-0.5">
                  + Agregar
                </Button>
              </div>

              {categoriesList.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {categoriesList.map(c => (
                    <Badge key={c.id} variant="purple">
                      {c.label}
                    </Badge>
                  ))}
                </div>
              )}

              <Button 
                variant="purple" 
                size="md" 
                onClick={handleSaveSpecialVote}
                disabled={!newVoteTitle || categoriesList.length === 0}
                className="mt-2"
              >
                Publicar Votación Especial
              </Button>
            </div>
          </Card>

          {/* Lista de Participantes & Puntos Directos */}
          <Card>
            <h2 className="font-display text-lg text-micclub-gold mb-3 flex items-center justify-between">
              <span>🎤 PARTICIPANTES ({partList.length})</span>
            </h2>
            <div className="divide-y divide-micclub-border/40 max-h-96 overflow-y-auto">
              {partList.map(p => (
                <div key={p.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-white">{p.name}</div>
                    <div className="text-micclub-text-muted">{p.songTitle || 'Sin canción'} · Mesa: +{p.people}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-sm text-micclub-gold font-bold mr-2">
                      {scoresMap[p.id]?.totalScore || 0} pts
                    </span>
                    <button
                      onClick={async () => {
                        await EventService.saveParticipant({
                          ...p,
                          extraPts: (p.extraPts || 0) + 5
                        });
                      }}
                      className="px-2 py-1 bg-micclub-card2 rounded border border-micclub-border text-micclub-gold hover:bg-micclub-gold hover:text-black transition-colors"
                      title="Sumar +5 pts extra"
                    >
                      +5 pts
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
