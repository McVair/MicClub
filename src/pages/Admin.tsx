import React, { useState, useEffect } from 'react';
import { Card, Button, Input, Badge } from '@/design-system';
import { EventService } from '@/services/firebase/firebase';
import { 
  EventEntity, 
  Participant, 
  FreeKaraokeItem, 
  GuestArtist, 
  SpecialVoteDefinition, 
  SponsorItem,
  ProgramModulesConfig,
  DEFAULT_PROGRAM_MODULES 
} from '@/types';
import { downloadPlaylistFile } from '@/modules/playlists/htmlExporter';
import { computeEventScores } from '@/modules/scoring/engine';
import { 
  ArrowLeft, Download, Plus, Tv, Lock, Shield, 
  Check, Sparkles, FileText, Users, Award, 
  Trash2, Edit, FileSpreadsheet, X 
} from 'lucide-react';

const PROGRAM_MODULES_LIST: { key: keyof ProgramModulesConfig; label: string }[] = [
  { key: 'sponsorsTop', label: '1. Auspiciantes (Cabecera)' },
  { key: 'description', label: '2. ¿Qué es Mic Club? (Descripción)' },
  { key: 'apertura', label: '3. Cronograma: Apertura' },
  { key: 'guests', label: '4. Cronograma: Artistas Invitados' },
  { key: 'participants', label: '5. Cronograma: Participantes' },
  { key: 'voting', label: '6. Cronograma: Votación' },
  { key: 'awards', label: '7. Cronograma: Premiación' },
  { key: 'karaoke', label: '8. Cronograma: Karaoke Libre' },
  { key: 'sponsorsBottom', label: '9. Auspiciantes (Pie)' },
  { key: 'joinCommunity', label: '10. Comunidad WhatsApp / Instagram' },
  { key: 'extraVote', label: '11. Botón Votación Especial / Extra' },
  { key: 'footer', label: '12. Pie de página (Footer)' },
];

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
  const [adminTab, setAdminTab] = useState<'director' | 'program' | 'participants' | 'special_votes'>('director');
  
  const [events, setEvents] = useState<Record<string, EventEntity>>({});
  const [participants, setParticipants] = useState<Record<string, Participant>>({});
  const [freeKaraoke, setFreeKaraoke] = useState<Record<string, FreeKaraokeItem>>({});
  const [guests, setGuests] = useState<Record<string, GuestArtist>>({});
  const [sponsors, setSponsors] = useState<SponsorItem[]>([]);
  const [specialVotes, setSpecialVotes] = useState<Record<string, SpecialVoteDefinition>>({});
  const [programModules, setProgramModules] = useState<ProgramModulesConfig>(DEFAULT_PROGRAM_MODULES);

  // Formulario nuevo evento
  const [newEventName, setNewEventName] = useState('');
  const [newEventDate, setNewEventDate] = useState('');

  // Formulario nueva votación especial
  const [newVoteTitle, setNewVoteTitle] = useState('');
  const [newCatLabel, setNewCatLabel] = useState('');
  const [categoriesList, setCategoriesList] = useState<{ id: string; label: string }[]>([]);

  // Formulario nuevo sponsor
  const [newSponsorName, setNewSponsorName] = useState('');
  const [newSponsorLink, setNewSponsorLink] = useState('');

  // Formulario nuevo artista invitado
  const [newGuestName, setNewGuestName] = useState('');
  const [newGuestSong, setNewGuestSong] = useState('');

  // Modal editar participante
  const [editingPart, setEditingPart] = useState<Participant | null>(null);

  useEffect(() => {
    const unsubEvents = EventService.onEventsChange(setEvents);
    const unsubSponsors = EventService.onSponsorsChange(setSponsors);

    return () => {
      unsubEvents();
      unsubSponsors();
    };
  }, []);

  useEffect(() => {
    if (!activeEventId) return;
    const unsubParts = EventService.onParticipantsChange(activeEventId, setParticipants);
    const unsubFree = EventService.onFreeKaraokeChange(activeEventId, setFreeKaraoke);
    const unsubGuests = EventService.onGuestsChange(activeEventId, setGuests);
    const unsubSpecials = EventService.onSpecialVotesChange(activeEventId, setSpecialVotes);
    const unsubMods = EventService.onProgramModulesChange(activeEventId, setProgramModules);

    return () => {
      unsubParts();
      unsubFree();
      unsubGuests();
      unsubSpecials();
      unsubMods();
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

  const handleExportCSV = () => {
    const curEvent = events[activeEventId];
    const headers = ['Nombre', 'Email', 'WhatsApp', 'Cancion', 'Artista', 'Link Karaoke', 'Mesa / Hinchada', 'Puntos Fecha', 'Puntos Temporada'];
    const partList = Object.values(participants);
    const scoresMap = computeEventScores(partList);

    const rows = partList.map(p => [
      `"${p.name || ''}"`,
      `"${p.email || ''}"`,
      `"${p.whatsapp || ''}"`,
      `"${p.songTitle || ''}"`,
      `"${p.songArtist || ''}"`,
      `"${p.karaokeLink || ''}"`,
      p.people || 0,
      scoresMap[p.id]?.totalScore || 0,
      p.micclubPts || 0
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reservas-${(curEvent?.name || 'micclub').replace(/\\s+/g, '-').toLowerCase()}-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleEndShow = async () => {
    if (!confirm('¿Estás seguro de que deseas cerrar el show y archivar los resultados en el historial inmutable?')) return;
    const curEvent = events[activeEventId];
    const partList = Object.values(participants);
    const scoresMap = computeEventScores(partList);

    const snapshotData: Record<string, any> = {};
    partList.forEach(p => {
      snapshotData[p.id] = {
        name: p.name,
        email: p.email,
        songTitle: p.songTitle,
        songArtist: p.songArtist,
        eventVotesPublico: (p.votes?.song || 0) + (p.votes?.perf || 0),
        eventMicclubPts: scoresMap[p.id]?.totalScore || 0,
        micclubPts: p.micclubPts || 0
      };
    });

    await EventService.archiveEventSnapshot(activeEventId, curEvent, snapshotData);
    alert('¡Show cerrado y archivado en el Historial con éxito!');
  };

  const handleToggleModule = async (key: keyof ProgramModulesConfig) => {
    const updated = { ...programModules, [key]: !programModules[key] };
    setProgramModules(updated);
    await EventService.saveProgramModules(activeEventId, updated);
  };

  const handleAddSponsor = async () => {
    if (!newSponsorName.trim()) return;
    const updated = [...sponsors, { id: `sp_${Date.now()}`, name: newSponsorName.trim(), link: newSponsorLink.trim() }];
    setSponsors(updated);
    await EventService.saveSponsorsList(updated);
    setNewSponsorName('');
    setNewSponsorLink('');
  };

  const handleDeleteSponsor = async (id: string) => {
    const updated = sponsors.filter(s => s.id !== id);
    setSponsors(updated);
    await EventService.saveSponsorsList(updated);
  };

  const handleAddGuest = async () => {
    if (!newGuestName.trim()) return;
    const currentGuests = Object.values(guests);
    const updated = [...currentGuests, { id: `g_${Date.now()}`, eventId: activeEventId, name: newGuestName.trim(), songTitle: newGuestSong.trim(), order: currentGuests.length }];
    await EventService.saveGuestsList(updated);
    setNewGuestName('');
    setNewGuestSong('');
  };

  const handleDeleteGuest = async (id: string) => {
    const updated = Object.values(guests).filter(g => g.id !== id);
    await EventService.saveGuestsList(updated);
  };

  const handleAssignPrize = async (p: Participant, prizeKey: 'bestSong' | 'bestPerf' | 'bestHinchada' | 'bestMesa') => {
    const currentPrizes = p.prizes || {};
    const updated = {
      ...p,
      prizes: {
        ...currentPrizes,
        [prizeKey]: !currentPrizes[prizeKey]
      }
    };
    await EventService.saveParticipant(updated);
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
    <div className="max-w-5xl mx-auto px-4 py-6 pb-28">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-micclub-border">
        <div>
          <button onClick={onBack} className="text-xs text-micclub-text-muted hover:text-micclub-gold flex items-center gap-1 mb-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Salir del panel
          </button>
          <h1 className="font-display text-2xl tracking-wider text-micclub-gold">CONSOLA ADMIN & CONTROL DE SHOW</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleExportCSV} className="flex items-center gap-1.5">
            <FileSpreadsheet className="w-4 h-4" /> Exportar CSV
          </Button>
          <Button variant="primary" size="sm" onClick={handleDownloadPlaylist} className="flex items-center gap-1.5">
            <Download className="w-4 h-4" /> Playlist HTML
          </Button>
          <Button variant="danger" size="sm" onClick={handleEndShow} className="flex items-center gap-1.5">
            Cerrar Show & Archivar
          </Button>
        </div>
      </div>

      {/* Selector de Evento */}
      <Card className="mb-6 bg-micclub-card2">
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
      </Card>

      {/* Pestañas de Admin */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-6 border-b border-micclub-border/40">
        {[
          { id: 'director', label: '📺 Emisión Pantalla Bar' },
          { id: 'participants', label: `🎤 Participantes (${partList.length})` },
          { id: 'program', label: '📜 Módulos del Programa' },
          { id: 'special_votes', label: '✨ Votaciones Especiales' },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setAdminTab(t.id as any)}
            className={`px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
              adminTab === t.id
                ? 'bg-micclub-gold text-black shadow-glow-gold'
                : 'bg-micclub-card text-micclub-text-muted hover:text-white border border-micclub-border'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: DIRECTOR DE PANTALLA BAR */}
      {adminTab === 'director' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="border-micclub-gold/40">
            <h2 className="font-display text-lg text-micclub-gold mb-2 flex items-center gap-2">
              <Tv className="w-5 h-5" /> CONTROLES DE EMISIÓN (TV / BAR)
            </h2>
            <p className="text-xs text-micclub-text-muted mb-4">
              Dispará los contenidos que se proyectan en la pantalla grande en tiempo real.
            </p>

            <div className="grid grid-cols-2 gap-2 mb-6">
              <Button variant="secondary" size="sm" onClick={() => EventService.setBarDisplay(activeEventId, { currentMode: 'ranking' })}>
                📊 Ranking General
              </Button>
              <Button variant="secondary" size="sm" onClick={() => EventService.setBarDisplay(activeEventId, { currentMode: 'qr_voting' })}>
                📱 QR de Votación
              </Button>
              <Button variant="secondary" size="sm" onClick={() => EventService.setBarDisplay(activeEventId, { currentMode: 'screensaver' })}>
                🔄 Salvapantallas Dual
              </Button>
              <Button variant="secondary" size="sm" onClick={() => EventService.setBarDisplay(activeEventId, { currentMode: 'standby' })}>
                ⏸️ Standby / Logo
              </Button>
            </div>

            <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-purple-light mb-3">
              🎉 REVELADO PASO A PASO (Suspenso de Ganadores)
            </h3>
            <div className="flex flex-col gap-2">
              <Button 
                variant="purple" 
                size="sm"
                onClick={() => {
                  const sortedSong = [...partList].sort((a,b) => (b.votes?.song || 0) - (a.votes?.song || 0));
                  EventService.setBarDisplay(activeEventId, {
                    currentMode: 'reveal_category',
                    revealedCategory: {
                      type: 'public_song',
                      title: 'VOTO PÚBLICO · MEJOR CANCIÓN',
                      podium: {
                        first: { name: sortedSong[0]?.name || 'Vacante', song: sortedSong[0]?.songTitle, score: `${sortedSong[0]?.votes?.song || 0} votos` },
                        second: { name: sortedSong[1]?.name || '—', score: `${sortedSong[1]?.votes?.song || 0} v` },
                        third: { name: sortedSong[2]?.name || '—', score: `${sortedSong[2]?.votes?.song || 0} v` },
                      }
                    }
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
                  EventService.setBarDisplay(activeEventId, {
                    currentMode: 'reveal_category',
                    revealedCategory: {
                      type: 'public_perf',
                      title: 'VOTO PÚBLICO · MEJOR PERFORMANCE',
                      podium: {
                        first: { name: sortedPerf[0]?.name || 'Vacante', song: sortedPerf[0]?.songTitle, score: `${sortedPerf[0]?.votes?.perf || 0} votos` },
                        second: { name: sortedPerf[1]?.name || '—', score: `${sortedPerf[1]?.votes?.perf || 0} v` },
                        third: { name: sortedPerf[2]?.name || '—', score: `${sortedPerf[2]?.votes?.perf || 0} v` },
                      }
                    }
                  });
                }}
              >
                ✨ Revelar: Mejor Performance (Público)
              </Button>

              <Button 
                variant="primary" 
                size="sm"
                onClick={() => {
                  EventService.setBarDisplay(activeEventId, {
                    currentMode: 'reveal_category',
                    revealedCategory: {
                      type: 'final_podium',
                      title: 'GRAN PODIO DE LA FECHA',
                      podium: {
                        first: { name: ranked[0]?.name || 'Campeón', song: ranked[0]?.songTitle, score: `${scoresMap[ranked[0]?.id]?.totalScore || 0} pts` },
                        second: { name: ranked[1]?.name || '—', score: `${scoresMap[ranked[1]?.id]?.totalScore || 0} pts` },
                        third: { name: ranked[2]?.name || '—', score: `${scoresMap[ranked[2]?.id]?.totalScore || 0} pts` },
                      }
                    }
                  });
                }}
              >
                👑 Revelar: Gran Podio Final (Confeti y Música)
              </Button>
            </div>
          </Card>

          <Card>
            <h3 className="font-display text-lg text-white mb-2">Cupo de Karaoke Libre</h3>
            <p className="text-xs text-micclub-text-muted mb-3">
              Límite de solicitudes permitidas para cantar fuera de competencia.
            </p>
            <div className="flex gap-2 items-center">
              <Input
                type="number"
                min="5"
                max="50"
                value={events[activeEventId]?.freeKaraokeCap || 20}
                onChange={async (e) => {
                  const val = parseInt(e.target.value) || 20;
                  const cur = events[activeEventId];
                  if (cur) await EventService.saveEvent({ ...cur, freeKaraokeCap: val });
                }}
                className="w-24 text-center font-bold text-base"
              />
              <span className="text-xs text-micclub-text-muted">canciones máximas permitidas</span>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: PARTICIPANTES & PREMIOS */}
      {adminTab === 'participants' && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-micclub-text-muted">
              Mostrando {partList.length} participantes. Asigná premios directos o editá datos.
            </span>
          </div>

          <div className="divide-y divide-micclub-border/40 bg-micclub-card rounded-xl border border-micclub-border p-4">
            {partList.map(p => {
              const score = scoresMap[p.id]?.totalScore || 0;
              return (
                <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold text-base text-white">{p.name}</div>
                    <div className="text-micclub-text-muted">
                      {p.songTitle ? `"${p.songTitle}" (${p.songArtist || ''})` : 'Sin canción elegida'} · Mesa: +{p.people} · {p.email}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-display text-base text-micclub-gold font-bold mr-2">
                      {score} pts
                    </span>

                    {/* Botones de premios directos */}
                    <button
                      onClick={() => handleAssignPrize(p, 'bestSong')}
                      className={`px-2 py-1 rounded border text-[11px] font-bold transition-all ${
                        p.prizes?.bestSong ? 'bg-micclub-gold text-black border-micclub-gold' : 'border-micclub-border text-micclub-text-muted hover:text-white'
                      }`}
                      title="+10 pts Mejor Canción"
                    >
                      🏆 Canción (+10)
                    </button>

                    <button
                      onClick={() => handleAssignPrize(p, 'bestPerf')}
                      className={`px-2 py-1 rounded border text-[11px] font-bold transition-all ${
                        p.prizes?.bestPerf ? 'bg-micclub-purple text-white border-micclub-purple' : 'border-micclub-border text-micclub-text-muted hover:text-white'
                      }`}
                      title="+10 pts Mejor Performance"
                    >
                      ✨ Perf (+10)
                    </button>

                    <button
                      onClick={() => handleAssignPrize(p, 'bestHinchada')}
                      className={`px-2 py-1 rounded border text-[11px] font-bold transition-all ${
                        p.prizes?.bestHinchada ? 'bg-micclub-emerald text-white border-micclub-emerald' : 'border-micclub-border text-micclub-text-muted hover:text-white'
                      }`}
                      title="+8 pts Hinchada"
                    >
                      📣 Hinchada (+8)
                    </button>

                    <button
                      onClick={() => setEditingPart(p)}
                      className="p-1.5 bg-micclub-card2 rounded text-micclub-text-muted hover:text-micclub-gold"
                      title="Editar"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={async () => {
                        if (confirm(`¿Eliminar participante ${p.name}?`)) {
                          await EventService.deleteParticipant(p.id);
                        }
                      }}
                      className="p-1.5 bg-micclub-card2 rounded text-micclub-text-muted hover:text-micclub-red"
                      title="Eliminar"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: MÓDULOS DE PROGRAMA & AUSPICIANTES */}
      {adminTab === 'program' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Los 12 switches de programa */}
          <Card>
            <h2 className="font-display text-lg text-micclub-gold mb-3 flex items-center gap-2">
              <FileText className="w-5 h-5" /> VISIBILIDAD DE LOS 12 BLOQUES
            </h2>
            <p className="text-xs text-micclub-text-muted mb-4">
              Activá o desactivá bloques del programa oficial para los visitantes.
            </p>

            <div className="flex flex-col gap-2">
              {PROGRAM_MODULES_LIST.map(mod => {
                const isChecked = !!programModules[mod.key];
                return (
                  <label key={mod.key} className="flex items-center justify-between p-2 rounded-lg bg-micclub-card2 cursor-pointer hover:bg-micclub-card/80 transition-colors">
                    <span className="text-xs text-white font-medium">{mod.label}</span>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleToggleModule(mod.key)}
                      className="w-4 h-4 accent-micclub-gold rounded"
                    />
                  </label>
                );
              })}
            </div>
          </Card>

          {/* Gestión de Auspiciantes y Artistas */}
          <div className="flex flex-col gap-6">
            <Card>
              <h2 className="font-display text-lg text-micclub-gold mb-2">Auspiciantes (Sponsors)</h2>
              <div className="flex gap-2 mb-3">
                <Input
                  placeholder="Nombre Sponsor"
                  value={newSponsorName}
                  onChange={e => setNewSponsorName(e.target.value)}
                  className="text-xs"
                />
                <Input
                  placeholder="URL Instagram / Web"
                  value={newSponsorLink}
                  onChange={e => setNewSponsorLink(e.target.value)}
                  className="text-xs"
                />
                <Button variant="secondary" size="sm" onClick={handleAddSponsor}>
                  + Agregar
                </Button>
              </div>

              <div className="divide-y divide-micclub-border/30 max-h-48 overflow-y-auto">
                {sponsors.map(sp => (
                  <div key={sp.id} className="py-2 flex items-center justify-between text-xs">
                    <span className="text-white font-semibold">{sp.name}</span>
                    <button onClick={() => handleDeleteSponsor(sp.id)} className="text-micclub-text-dim hover:text-micclub-red">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <h2 className="font-display text-lg text-micclub-gold mb-2">Artistas Invitados</h2>
              <div className="flex gap-2 mb-3">
                <Input
                  placeholder="Nombre Artista"
                  value={newGuestName}
                  onChange={e => setNewGuestName(e.target.value)}
                  className="text-xs"
                />
                <Input
                  placeholder="Canción"
                  value={newGuestSong}
                  onChange={e => setNewGuestSong(e.target.value)}
                  className="text-xs"
                />
                <Button variant="secondary" size="sm" onClick={handleAddGuest}>
                  + Agregar
                </Button>
              </div>

              <div className="divide-y divide-micclub-border/30 max-h-48 overflow-y-auto">
                {Object.values(guests).map(g => (
                  <div key={g.id} className="py-2 flex items-center justify-between text-xs">
                    <span className="text-white font-semibold">{g.name} ({g.songTitle})</span>
                    <button onClick={() => handleDeleteGuest(g.id)} className="text-micclub-text-dim hover:text-micclub-red">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 4: VOTACIONES ESPECIALES */}
      {adminTab === 'special_votes' && (
        <Card className="border-micclub-purple/40 max-w-xl mx-auto">
          <h2 className="font-display text-xl text-micclub-purple-light mb-3 flex items-center gap-2">
            <Sparkles className="w-5 h-5" /> + CREAR VOTACIÓN ESPECIAL
          </h2>
          <div className="flex flex-col gap-3 mb-4">
            <Input
              label="Título de la Votación"
              placeholder="Ej: Rey & Reina de la Primavera, Premios Halloween"
              value={newVoteTitle}
              onChange={e => setNewVoteTitle(e.target.value)}
            />
            <div className="flex gap-2 items-end">
              <Input
                label="Agregar Categoría"
                placeholder="Ej: Mejor Disfraz, Rey, Reina"
                value={newCatLabel}
                onChange={e => setNewCatLabel(e.target.value)}
              />
              <Button variant="secondary" size="sm" onClick={() => {
                if (!newCatLabel) return;
                setCategoriesList([...categoriesList, { id: `cat_${Date.now()}`, label: newCatLabel }]);
                setNewCatLabel('');
              }} className="mb-0.5">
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
              onClick={async () => {
                if (!newVoteTitle || categoriesList.length === 0) return;
                await EventService.saveSpecialVote({
                  id: `vote_${Date.now()}`,
                  eventId: activeEventId,
                  title: newVoteTitle,
                  isOpen: true,
                  categories: categoriesList.map(c => ({ id: c.id, label: c.label, allowContestants: true, allowFreeKaraoke: true })),
                  createdAt: Date.now()
                });
                setNewVoteTitle('');
                setCategoriesList([]);
                alert('¡Votación publicada!');
              }}
              disabled={!newVoteTitle || categoriesList.length === 0}
              className="mt-2"
            >
              Publicar Votación Especial
            </Button>
          </div>
        </Card>
      )}

      {/* MODAL EDITAR PARTICIPANTE */}
      {editingPart && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <Card className="max-w-md w-full bg-micclub-card p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-xl text-white">Editar Participante</h3>
              <button onClick={() => setEditingPart(null)} className="text-micclub-text-muted hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={async (e) => {
              e.preventDefault();
              await EventService.saveParticipant(editingPart);
              setEditingPart(null);
            }} className="flex flex-col gap-3">
              <Input
                label="Nombre"
                value={editingPart.name}
                onChange={e => setEditingPart({ ...editingPart, name: e.target.value })}
              />
              <Input
                label="Email"
                value={editingPart.email}
                onChange={e => setEditingPart({ ...editingPart, email: e.target.value })}
              />
              <Input
                label="Canción"
                value={editingPart.songTitle}
                onChange={e => setEditingPart({ ...editingPart, songTitle: e.target.value })}
              />
              <Input
                label="Artista"
                value={editingPart.songArtist}
                onChange={e => setEditingPart({ ...editingPart, songArtist: e.target.value })}
              />
              <Input
                label="Mesa / Acompañantes"
                type="number"
                value={editingPart.people}
                onChange={e => setEditingPart({ ...editingPart, people: parseInt(e.target.value) || 0 })}
              />
              <Input
                label="Puntos Extras Manuales"
                type="number"
                value={editingPart.extraPts}
                onChange={e => setEditingPart({ ...editingPart, extraPts: parseInt(e.target.value) || 0 })}
              />
              <Button type="submit" variant="primary" className="mt-2">
                Guardar Cambios
              </Button>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
