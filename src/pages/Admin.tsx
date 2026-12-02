import React, { useState, useEffect } from 'react';
import { Card, Button, Input, Badge } from '@/design-system';
import { EventService, V2_READ_ONLY_MODE } from '@/services/firebase/firebase';
import { useAuth } from '@/context/AuthContext';
import { ReadOnlyBanner } from '@/components/ReadOnlyBanner';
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
import { computeEventScores, getJuryTotal } from '@/modules/scoring/engine';
import { 
  ArrowLeft, Download, Plus, Tv, Lock, Shield, 
  Check, Sparkles, FileText, Users, Award, 
  Trash2, Edit, FileSpreadsheet, X, Link as LinkIcon, 
  QrCode, Copy, Flame, Image, RefreshCw, Zap, Calendar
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
  const { isAdmin, loginAsAdmin } = useAuth();
  const [authed, setAuthed] = useState(isAdmin);
  const [passInput, setPassInput] = useState('');

  useEffect(() => {
    if (isAdmin) setAuthed(true);
  }, [isAdmin]);
  const [adminTab, setAdminTab] = useState<'director' | 'events' | 'participants' | 'program' | 'special_votes' | 'links' | 'settings'>('director');
  
  const [events, setEvents] = useState<Record<string, EventEntity>>({});
  const [participants, setParticipants] = useState<Record<string, Participant>>({});
  const [freeKaraoke, setFreeKaraoke] = useState<Record<string, FreeKaraokeItem>>({});
  const [guests, setGuests] = useState<Record<string, GuestArtist>>({});
  const [sponsors, setSponsors] = useState<SponsorItem[]>([]);
  const [specialVotes, setSpecialVotes] = useState<Record<string, SpecialVoteDefinition>>({});
  const [specialVotesCast, setSpecialVotesCast] = useState<Record<string, any>>({});
  const [programModules, setProgramModules] = useState<ProgramModulesConfig>(DEFAULT_PROGRAM_MODULES);

  // Formulario nuevo evento
  const [newEventName, setNewEventName] = useState('');
  const [newEventDate, setNewEventDate] = useState('');
  const [newEventTime, setNewEventTime] = useState('21:00');
  const [newEventVenue, setNewEventVenue] = useState('Stanley Bar');
  const [newEventAddress, setNewEventAddress] = useState('25 de Mayo 3301');
  const [newEventCity, setNewEventCity] = useState('Santa Fe');
  const [newEventCapacity, setNewEventCapacity] = useState(80);
  const [newEventFreeCap, setNewEventFreeCap] = useState(20);

  // Edición del evento seleccionado
  const [editEventName, setEditEventName] = useState('');
  const [editEventDate, setEditEventDate] = useState('');
  const [editEventTime, setEditEventTime] = useState('21:00');
  const [editEventVenue, setEditEventVenue] = useState('Stanley Bar');
  const [editEventAddress, setEditEventAddress] = useState('25 de Mayo 3301');
  const [editEventCity, setEditEventCity] = useState('Santa Fe');
  const [editEventCapacity, setEditEventCapacity] = useState(80);
  const [editEventFreeCap, setEditEventFreeCap] = useState(20);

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

  // Flyer input
  const [flyerUrlInput, setFlyerUrlInput] = useState('');

  // Modal editar participante
  const [editingPart, setEditingPart] = useState<Participant | null>(null);
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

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
    const unsubVotesCast = EventService.onSpecialVotesCastChange(activeEventId, setSpecialVotesCast);
    const unsubMods = EventService.onProgramModulesChange(activeEventId, setProgramModules);

    return () => {
      unsubParts();
      unsubFree();
      unsubGuests();
      unsubSpecials();
      unsubVotesCast();
      unsubMods();
    };
  }, [activeEventId]);

  const currentEvent = events[activeEventId] || Object.values(events)[0];

  useEffect(() => {
    if (currentEvent) {
      setEditEventName(currentEvent.name || '');
      setEditEventDate(currentEvent.date || '');
      setEditEventTime(currentEvent.time || '21:00');
      setEditEventVenue(currentEvent.venue || 'Stanley Bar');
      setEditEventAddress(currentEvent.address || '25 de Mayo 3301');
      setEditEventCity(currentEvent.city || 'Santa Fe');
      setEditEventCapacity(currentEvent.capacity || 80);
      setEditEventFreeCap(currentEvent.freeKaraokeCap || 20);
    }
  }, [activeEventId, currentEvent]);

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (V2_READ_ONLY_MODE) return;
    if (!newEventName.trim() || !newEventDate.trim()) {
      alert('Por favor completá el Nombre y la Fecha del evento.');
      return;
    }

    const existingIds = Object.keys(events);
    let nextId = 'event2';
    if (!existingIds.includes('event2')) {
      nextId = 'event2';
    } else {
      let counter = 3;
      while (existingIds.includes(`event${counter}`)) {
        counter++;
      }
      nextId = `event${counter}`;
    }

    const createdEvent: EventEntity = {
      id: nextId,
      name: newEventName.trim(),
      date: newEventDate.trim(),
      time: newEventTime.trim() || '21:00',
      venue: newEventVenue.trim() || 'Stanley Bar',
      address: newEventAddress.trim() || '25 de Mayo 3301',
      city: newEventCity.trim() || 'Santa Fe',
      capacity: Number(newEventCapacity) || 80,
      freeKaraokeCap: Number(newEventFreeCap) || 20,
      status: 'open_registration',
      votingOpen: false,
      bonusActive: false,
      showRunning: false,
      programModules: DEFAULT_PROGRAM_MODULES,
      activeModules: {
        contestants: true,
        freeKaraoke: true,
        officialVoting: true,
        specialVotes: false,
        jury: true,
      },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    try {
      await EventService.saveEvent(createdEvent);
      onSelectEvent(nextId);
      setNewEventName('');
      setNewEventDate('');
      alert(`🎉 ¡Evento "${createdEvent.name}" creado con éxito con ID ${nextId}! Ahora está seleccionado para administrar.`);
    } catch (err) {
      console.error(err);
      alert('Error creando el evento.');
    }
  };

  const handleUpdateCurrentEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (V2_READ_ONLY_MODE || !currentEvent) return;

    const updated: EventEntity = {
      ...currentEvent,
      name: editEventName.trim(),
      date: editEventDate.trim(),
      time: editEventTime.trim() || '21:00',
      venue: editEventVenue.trim() || 'Stanley Bar',
      address: editEventAddress.trim() || '25 de Mayo 3301',
      city: editEventCity.trim() || 'Santa Fe',
      capacity: Number(editEventCapacity) || 80,
      freeKaraokeCap: Number(editEventFreeCap) || 20,
      updatedAt: Date.now()
    };

    try {
      await EventService.saveEvent(updated);
      alert('✅ ¡Datos del evento actualizados con éxito!');
    } catch (err) {
      console.error(err);
      alert('Error actualizando el evento.');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await loginAsAdmin(passInput);
    if (ok) {
      setAuthed(true);
    } else {
      alert('Contraseña incorrecta (por defecto: 3984)');
    }
  };

  const handleResetSandbox = () => {
    if (!confirm('¿Reiniciar todos los cambios locales de prueba en V2? La versión 1 en producción no se toca.')) return;
    EventService.resetLocalSandbox();
    onSelectEvent('event1');
  };

  const handleDownloadPlaylist = () => {
    downloadPlaylistFile({
      eventName: currentEvent?.name || 'Mic Club',
      eventDate: currentEvent?.date || 'Fecha 2026',
      guests: Object.values(guests),
      contestants: Object.values(participants),
      freeKaraoke: Object.values(freeKaraoke)
    });
  };

  const handleExportCSV = () => {
    const headers = ['Nombre', 'Email', 'WhatsApp', 'Cancion', 'Artista', 'Link Karaoke', 'Mesa / Hinchada', 'Puntos Fecha', 'Puntos Temporada'];
    const partList = Object.values(participants);
    const scoresMap = computeEventScores(partList, !!currentEvent?.bonusActive);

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
    a.download = `reservas-${(currentEvent?.name || 'micclub').replace(/\\s+/g, '-').toLowerCase()}-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleEndShow = async () => {
    if (V2_READ_ONLY_MODE) return;
    if (!confirm('¿Estás seguro de que deseas cerrar el show y archivar los resultados en el historial?')) return;
    const partList = Object.values(participants).filter(
      p => p.songConfirmed || p.songTitle || p.people > 0 || (p.votes?.song || 0) > 0 || (p.votes?.perf || 0) > 0
    );
    const scoresMap = computeEventScores(partList, !!currentEvent?.bonusActive);

    const snapshotData: Record<string, any> = {};
    partList.forEach(p => {
      const juryTotal = getJuryTotal(p, 'song') + getJuryTotal(p, 'perf') + getJuryTotal(p, 'hinchada');
      snapshotData[p.id] = {
        id: p.id,
        name: p.name,
        email: p.email,
        photoUrl: p.photoUrl || '',
        people: p.people || 0,
        songTitle: p.songTitle,
        songArtist: p.songArtist,
        song: p.songTitle && p.songArtist ? `${p.songTitle} — ${p.songArtist}` : p.songTitle,
        songConfirmed: p.songConfirmed,
        voteSong: p.votes?.song || 0,
        votePerf: p.votes?.perf || 0,
        juryScoresSong: p.juryScores?.song || {},
        juryScoresPerf: p.juryScores?.perf || {},
        juryScoresHinchada: p.juryScores?.hinchada || {},
        prizeSong: !!p.prizes?.bestSong,
        prizePerf: !!p.prizes?.bestPerf,
        prizeHinchada: !!p.prizes?.bestHinchada,
        prizeMesa: !!p.prizes?.bestMesa,
        extraPts: p.extraPts || 0,
        eventVotesPublico: (p.votes?.song || 0) + (p.votes?.perf || 0),
        eventJuryTotal: juryTotal,
        eventMicclubPts: scoresMap[p.id]?.totalScore || 0,
        micclubPts: p.micclubPts || 0
      };
    });

    const specialVotesSnap = Object.keys(specialVotesCast).length > 0 ? specialVotesCast : undefined;
    await EventService.archiveEventSnapshot(activeEventId, currentEvent, snapshotData, specialVotesSnap);
    alert('¡Show cerrado y archivado en el Historial con éxito!');
  };

  // Master switches toggles
  const handleToggleVotingOpen = async () => {
    if (V2_READ_ONLY_MODE || !currentEvent) return;
    const newVal = !currentEvent.votingOpen;
    await EventService.saveEvent({ ...currentEvent, votingOpen: newVal });
  };

  const handleToggleBonus = async () => {
    if (V2_READ_ONLY_MODE || !currentEvent) return;
    const newVal = !currentEvent.bonusActive;
    await EventService.saveEvent({ ...currentEvent, bonusActive: newVal });
  };

  const handleToggleShowRunning = async () => {
    if (V2_READ_ONLY_MODE || !currentEvent) return;
    const newVal = !currentEvent.showRunning;
    await EventService.saveEvent({ ...currentEvent, showRunning: newVal });
  };

  const handleSaveFlyer = async () => {
    if (V2_READ_ONLY_MODE || !currentEvent) return;
    await EventService.saveEvent({ ...currentEvent, nextEventFlyer: flyerUrlInput.trim() });
    alert('¡Flyer del próximo evento guardado!');
  };

  const handleToggleModule = async (key: keyof ProgramModulesConfig) => {
    if (V2_READ_ONLY_MODE) return;
    const updated = { ...programModules, [key]: !programModules[key] };
    setProgramModules(updated);
    await EventService.saveProgramModules(activeEventId, updated);
  };

  const handleAddSponsor = async () => {
    if (V2_READ_ONLY_MODE || !newSponsorName.trim()) return;
    const updated = [...sponsors, { id: `sp_${Date.now()}`, name: newSponsorName.trim(), link: newSponsorLink.trim() }];
    setSponsors(updated);
    await EventService.saveSponsorsList(updated);
    setNewSponsorName('');
    setNewSponsorLink('');
  };

  const handleDeleteSponsor = async (id: string) => {
    if (V2_READ_ONLY_MODE) return;
    const updated = sponsors.filter(s => s.id !== id);
    setSponsors(updated);
    await EventService.saveSponsorsList(updated);
  };

  const handleAddGuest = async () => {
    if (V2_READ_ONLY_MODE || !newGuestName.trim()) return;
    const currentGuests = Object.values(guests);
    const updated = [...currentGuests, { id: `g_${Date.now()}`, eventId: activeEventId, name: newGuestName.trim(), songTitle: newGuestSong.trim(), order: currentGuests.length }];
    await EventService.saveGuestsList(updated);
    setNewGuestName('');
    setNewGuestSong('');
  };

  const handleDeleteGuest = async (id: string) => {
    if (V2_READ_ONLY_MODE) return;
    const updated = Object.values(guests).filter(g => g.id !== id);
    await EventService.saveGuestsList(updated);
  };

  const handleAssignPrize = async (p: Participant, prizeKey: 'bestSong' | 'bestPerf' | 'bestHinchada' | 'bestMesa') => {
    if (V2_READ_ONLY_MODE) return;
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

  const copyToClipboard = (url: string, label: string) => {
    navigator.clipboard.writeText(url);
    setCopiedLink(label);
    setTimeout(() => setCopiedLink(null), 2500);
  };

  const baseUrl = window.location.origin;

  const partList = Object.values(participants);
  const scoresMap = computeEventScores(partList, !!currentEvent?.bonusActive);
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
          <Button variant="danger" size="sm" onClick={handleEndShow} disabled={V2_READ_ONLY_MODE} className="flex items-center gap-1.5">
            Cerrar Show & Archivar
          </Button>
        </div>
      </div>

      {/* Banner Solo Lectura o Sandbox V2 */}
      {V2_READ_ONLY_MODE ? (
        <ReadOnlyBanner className="mb-6" />
      ) : (
        <div className="mb-6 px-4 py-2.5 rounded-xl bg-micclub-emerald/10 border border-micclub-emerald/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-micclub-emerald font-semibold">
            <Shield className="w-4 h-4 shrink-0" />
            <span>MODO SANDBOX V2 — Producción V1 protegida (cambios solo locales)</span>
          </div>
          <button
            type="button"
            onClick={handleResetSandbox}
            className="text-xs font-bold text-micclub-text-muted hover:text-white flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reiniciar pruebas locales</span>
          </button>
        </div>
      )}

      {/* MASTER SWITCHES DEL SHOW */}
      <Card className="mb-6 bg-gradient-to-r from-micclub-card to-micclub-card2 border-micclub-gold/40">
        <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-gold mb-3 flex items-center gap-2">
          <Zap className="w-4 h-4" /> Interruptores Maestros del Show
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Switch 1: Votación */}
          <button
            onClick={handleToggleVotingOpen}
            disabled={V2_READ_ONLY_MODE}
            className={`p-3 rounded-xl border flex items-center justify-between transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
              currentEvent?.votingOpen 
                ? 'bg-micclub-purple/20 border-micclub-purple text-white shadow-glow-purple' 
                : 'bg-micclub-card border-micclub-border text-micclub-text-dim'
            }`}
          >
            <div className="text-left">
              <div className="font-bold text-xs uppercase">Votación Pública</div>
              <div className="text-[11px] text-micclub-text-muted">
                {currentEvent?.votingOpen ? 'Abierta para el público' : 'Bloqueada / Cerrada'}
              </div>
            </div>
            <Badge variant={currentEvent?.votingOpen ? 'purple' : 'gray'}>
              {currentEvent?.votingOpen ? 'ABIERTA' : 'CERRADA'}
            </Badge>
          </button>

          {/* Switch 2: Bonus Activo */}
          <button
            onClick={handleToggleBonus}
            disabled={V2_READ_ONLY_MODE}
            className={`p-3 rounded-xl border flex items-center justify-between transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
              currentEvent?.bonusActive 
                ? 'bg-micclub-gold/20 border-micclub-gold text-white shadow-glow-gold' 
                : 'bg-micclub-card border-micclub-border text-micclub-text-dim'
            }`}
          >
            <div className="text-left">
              <div className="font-bold text-xs uppercase">Bonus de la Noche (+5)</div>
              <div className="text-[11px] text-micclub-text-muted">
                {currentEvent?.bonusActive ? '+5 pts activos' : 'Sin bonus'}
              </div>
            </div>
            <Badge variant={currentEvent?.bonusActive ? 'gold' : 'gray'}>
              {currentEvent?.bonusActive ? '+5 ACTIVO' : 'OFF'}
            </Badge>
          </button>

          {/* Switch 3: Modo Show en Curso */}
          <button
            onClick={handleToggleShowRunning}
            disabled={V2_READ_ONLY_MODE}
            className={`p-3 rounded-xl border flex items-center justify-between transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
              currentEvent?.showRunning 
                ? 'bg-micclub-emerald/20 border-micclub-emerald text-white shadow-glow-emerald' 
                : 'bg-micclub-card border-micclub-border text-micclub-text-dim'
            }`}
          >
            <div className="text-left">
              <div className="font-bold text-xs uppercase">Show en Curso</div>
              <div className="text-[11px] text-micclub-text-muted">
                {currentEvent?.showRunning ? 'En vivo (bloquea edición)' : 'Modo Registro'}
              </div>
            </div>
            <Badge variant={currentEvent?.showRunning ? 'emerald' : 'gray'}>
              {currentEvent?.showRunning ? 'EN VIVO' : 'STANDBY'}
            </Badge>
          </button>
        </div>
      </Card>

      {/* Selector de Evento */}
      <Card className="mb-6 bg-micclub-card2">
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-bold text-micclub-gold uppercase tracking-wider block">
            Evento en Administración:
          </label>
          <button
            type="button"
            onClick={() => setAdminTab('events')}
            className="text-xs text-micclub-gold hover:underline font-bold flex items-center gap-1 cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" /> + Gestionar / Crear Eventos
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={activeEventId}
            onChange={e => onSelectEvent(e.target.value)}
            className="flex-1 min-w-[240px] bg-micclub-card border border-micclub-border rounded-lg px-3 py-2 text-sm text-micclub-text"
          >
            {Object.values(events).map(ev => (
              <option key={ev.id} value={ev.id}>
                {ev.name} ({ev.date}) — ID: {ev.id}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setAdminTab('events')}
            className="whitespace-nowrap flex items-center gap-1.5 shadow-glow-gold"
          >
            <Plus className="w-3.5 h-3.5" /> Crear Nuevo Evento
          </Button>
        </div>
      </Card>

      {/* Pestañas de Admin */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-6 border-b border-micclub-border/40">
        {[
          { id: 'director', label: '📺 Emisión Pantalla Bar' },
          { id: 'events', label: `📅 Eventos & Fechas (${Object.keys(events).length})` },
          { id: 'participants', label: `🎤 Participantes (${partList.length})` },
          { id: 'program', label: '📜 Módulos del Programa' },
          { id: 'special_votes', label: '✨ Votaciones Especiales' },
          { id: 'links', label: '🔗 Enlaces & QR' },
          { id: 'settings', label: '⚙️ Flyer & Simulación' },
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
              <Button variant="secondary" size="sm" disabled={V2_READ_ONLY_MODE} onClick={() => !V2_READ_ONLY_MODE && EventService.setBarDisplay(activeEventId, { currentMode: 'ranking' })}>
                📊 Ranking General
              </Button>
              <Button variant="secondary" size="sm" disabled={V2_READ_ONLY_MODE} onClick={() => !V2_READ_ONLY_MODE && EventService.setBarDisplay(activeEventId, { currentMode: 'qr_voting' })}>
                📱 QR de Votación
              </Button>
              <Button variant="secondary" size="sm" disabled={V2_READ_ONLY_MODE} onClick={() => !V2_READ_ONLY_MODE && EventService.setBarDisplay(activeEventId, { currentMode: 'guests' })}>
                🌟 Artistas Invitados
              </Button>
              <Button variant="secondary" size="sm" disabled={V2_READ_ONLY_MODE} onClick={() => !V2_READ_ONLY_MODE && EventService.setBarDisplay(activeEventId, { currentMode: 'participants' })}>
                🎤 Participantes
              </Button>
              <Button variant="secondary" size="sm" disabled={V2_READ_ONLY_MODE} onClick={() => !V2_READ_ONLY_MODE && EventService.setBarDisplay(activeEventId, { currentMode: 'screensaver' })}>
                🔄 Salvapantallas Dual
              </Button>
              <Button variant="secondary" size="sm" disabled={V2_READ_ONLY_MODE} onClick={() => !V2_READ_ONLY_MODE && EventService.setBarDisplay(activeEventId, { currentMode: 'blank' })}>
                ⬛ Apagón Escenario
              </Button>
            </div>

            <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-purple-light mb-3">
              🎉 REVELADO PASO A PASO POR CATEGORÍA (SUSPENSO EN PANTALLA)
            </h3>

            {/* A. Jurado */}
            <div className="mb-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-micclub-gold mb-1.5">
                1. Rúbrica del Jurado:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Button 
                  variant="secondary" 
                  size="sm"
                  disabled={V2_READ_ONLY_MODE}
                  onClick={() => {
                    if (V2_READ_ONLY_MODE) return;
                    const sorted = [...partList].sort((a,b) => getJuryTotal(b, 'song') - getJuryTotal(a, 'song'));
                    EventService.setBarDisplay(activeEventId, {
                      currentMode: 'reveal_category',
                      revealedCategory: {
                        type: 'jury_song',
                        title: 'JURADO · MEJOR CANCIÓN / VOCAL',
                        podium: {
                          first: { name: sorted[0]?.name || '—', song: sorted[0]?.songTitle, score: `${getJuryTotal(sorted[0], 'song')} pts` },
                          second: { name: sorted[1]?.name || '—', song: sorted[1]?.songTitle, score: `${getJuryTotal(sorted[1], 'song')} pts` },
                          third: { name: sorted[2]?.name || '—', song: sorted[2]?.songTitle, score: `${getJuryTotal(sorted[2], 'song')} pts` },
                        }
                      }
                    });
                  }}
                >
                  🎵 Canción
                </Button>

                <Button 
                  variant="secondary" 
                  size="sm"
                  disabled={V2_READ_ONLY_MODE}
                  onClick={() => {
                    if (V2_READ_ONLY_MODE) return;
                    const sorted = [...partList].sort((a,b) => getJuryTotal(b, 'perf') - getJuryTotal(a, 'perf'));
                    EventService.setBarDisplay(activeEventId, {
                      currentMode: 'reveal_category',
                      revealedCategory: {
                        type: 'jury_perf',
                        title: 'JURADO · MEJOR PERFORMANCE',
                        podium: {
                          first: { name: sorted[0]?.name || '—', song: sorted[0]?.songTitle, score: `${getJuryTotal(sorted[0], 'perf')} pts` },
                          second: { name: sorted[1]?.name || '—', song: sorted[1]?.songTitle, score: `${getJuryTotal(sorted[1], 'perf')} pts` },
                          third: { name: sorted[2]?.name || '—', song: sorted[2]?.songTitle, score: `${getJuryTotal(sorted[2], 'perf')} pts` },
                        }
                      }
                    });
                  }}
                >
                  ✨ Performance
                </Button>

                <Button 
                  variant="secondary" 
                  size="sm"
                  disabled={V2_READ_ONLY_MODE}
                  onClick={() => {
                    if (V2_READ_ONLY_MODE) return;
                    const sorted = [...partList].sort((a,b) => getJuryTotal(b, 'hinchada') - getJuryTotal(a, 'hinchada'));
                    EventService.setBarDisplay(activeEventId, {
                      currentMode: 'reveal_category',
                      revealedCategory: {
                        type: 'jury_hinchada',
                        title: 'JURADO · MEJOR HINCHADA & MESA',
                        podium: {
                          first: { name: sorted[0]?.name || '—', score: `${getJuryTotal(sorted[0], 'hinchada')} pts` },
                          second: { name: sorted[1]?.name || '—', score: `${getJuryTotal(sorted[1], 'hinchada')} pts` },
                          third: { name: sorted[2]?.name || '—', score: `${getJuryTotal(sorted[2], 'hinchada')} pts` },
                        }
                      }
                    });
                  }}
                >
                  📣 Hinchada
                </Button>
              </div>
            </div>

            {/* B. Voto Público */}
            <div className="mb-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-micclub-purple-light mb-1.5">
                2. Votación del Público & Mic Club:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Button 
                  variant="purple" 
                  size="sm"
                  disabled={V2_READ_ONLY_MODE}
                  onClick={() => {
                    if (V2_READ_ONLY_MODE) return;
                    const sortedSong = [...partList].sort((a,b) => (b.votes?.song || 0) - (a.votes?.song || 0));
                    EventService.setBarDisplay(activeEventId, {
                      currentMode: 'reveal_category',
                      revealedCategory: {
                        type: 'public_song',
                        title: 'VOTO PÚBLICO · MEJOR CANCIÓN',
                        podium: {
                          first: { name: sortedSong[0]?.name || '—', song: sortedSong[0]?.songTitle, score: `${sortedSong[0]?.votes?.song || 0} votos` },
                          second: { name: sortedSong[1]?.name || '—', score: `${sortedSong[1]?.votes?.song || 0} v` },
                          third: { name: sortedSong[2]?.name || '—', score: `${sortedSong[2]?.votes?.song || 0} v` },
                        }
                      }
                    });
                  }}
                >
                  🎵 Púb. Canción
                </Button>

                <Button 
                  variant="purple" 
                  size="sm"
                  disabled={V2_READ_ONLY_MODE}
                  onClick={() => {
                    if (V2_READ_ONLY_MODE) return;
                    const sortedPerf = [...partList].sort((a,b) => (b.votes?.perf || 0) - (a.votes?.perf || 0));
                    EventService.setBarDisplay(activeEventId, {
                      currentMode: 'reveal_category',
                      revealedCategory: {
                        type: 'public_perf',
                        title: 'VOTO PÚBLICO · MEJOR PERFORMANCE',
                        podium: {
                          first: { name: sortedPerf[0]?.name || '—', song: sortedPerf[0]?.songTitle, score: `${sortedPerf[0]?.votes?.perf || 0} votos` },
                          second: { name: sortedPerf[1]?.name || '—', score: `${sortedPerf[1]?.votes?.perf || 0} v` },
                          third: { name: sortedPerf[2]?.name || '—', score: `${sortedPerf[2]?.votes?.perf || 0} v` },
                        }
                      }
                    });
                  }}
                >
                  ✨ Púb. Perf
                </Button>

                <Button 
                  variant="purple" 
                  size="sm"
                  disabled={V2_READ_ONLY_MODE}
                  onClick={() => {
                    if (V2_READ_ONLY_MODE) return;
                    const sortedVotes = [...partList]
                      .map(p => ({ ...p, totalVotes: (p.votes?.song || 0) + (p.votes?.perf || 0) }))
                      .sort((a,b) => b.totalVotes - a.totalVotes);
                    EventService.setBarDisplay(activeEventId, {
                      currentMode: 'reveal_category',
                      revealedCategory: {
                        type: 'micclub_votes',
                        title: 'VOTOS DIRECTOS MIC CLUB',
                        podium: {
                          first: { name: sortedVotes[0]?.name || '—', song: sortedVotes[0]?.songTitle, score: `${sortedVotes[0]?.totalVotes || 0} votos totales` },
                          second: { name: sortedVotes[1]?.name || '—', song: sortedVotes[1]?.songTitle, score: `${sortedVotes[1]?.totalVotes || 0} v` },
                          third: { name: sortedVotes[2]?.name || '—', song: sortedVotes[2]?.songTitle, score: `${sortedVotes[2]?.totalVotes || 0} v` },
                        },
                        rankingList: sortedVotes.slice(0, 10).map((p, idx) => ({
                          rank: idx + 1,
                          name: p.name,
                          score: `${p.totalVotes} votos`,
                          song: p.songTitle
                        }))
                      }
                    });
                  }}
                >
                  👥 Votos Mic Club
                </Button>
              </div>
            </div>

            {/* C. Votaciones Especiales Dinámicas */}
            {Object.values(specialVotes).length > 0 && (
              <div className="mb-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 mb-1.5">
                  3. Votaciones Especiales Temáticas:
                </div>
                <div className="flex flex-col gap-1.5">
                  {Object.values(specialVotes).flatMap(vDef => vDef.categories.map(cat => {
                    const tally: Record<string, number> = {};
                    Object.values(specialVotesCast).forEach((ballot: any) => {
                      if (ballot && ballot[cat.id]) {
                        const cand = ballot[cat.id];
                        tally[cand] = (tally[cand] || 0) + 1;
                      }
                    });
                    const sortedCand = Object.entries(tally)
                      .map(([name, count]) => ({ name, count }))
                      .sort((a,b) => b.count - a.count);

                    return (
                      <Button
                        key={cat.id}
                        variant="secondary"
                        size="sm"
                        disabled={V2_READ_ONLY_MODE}
                        onClick={() => {
                          if (V2_READ_ONLY_MODE) return;
                          EventService.setBarDisplay(activeEventId, {
                            currentMode: 'reveal_category',
                            revealedCategory: {
                              type: 'special_vote',
                              title: `VOTACIÓN ESPECIAL · ${cat.label.toUpperCase()}`,
                              specialCategoryId: cat.id,
                              podium: {
                                first: { name: sortedCand[0]?.name || 'Esperando votos', score: `${sortedCand[0]?.count || 0} votos` },
                                second: { name: sortedCand[1]?.name || '—', score: `${sortedCand[1]?.count || 0} v` },
                                third: { name: sortedCand[2]?.name || '—', score: `${sortedCand[2]?.count || 0} v` },
                              },
                              rankingList: sortedCand.slice(0, 8).map((c, idx) => ({
                                rank: idx + 1,
                                name: c.name,
                                score: `${c.count} votos`
                              }))
                            }
                          });
                        }}
                        className="text-left justify-start text-xs"
                      >
                        👑 Revelar: {cat.label}
                      </Button>
                    );
                  }))}
                </div>
              </div>
            )}

            {/* D. Gran Podio Final */}
            <div className="pt-2 border-t border-micclub-border/40">
              <Button 
                variant="primary" 
                size="md"
                disabled={V2_READ_ONLY_MODE}
                onClick={() => {
                  if (V2_READ_ONLY_MODE) return;
                  EventService.setBarDisplay(activeEventId, {
                    currentMode: 'reveal_category',
                    revealedCategory: {
                      type: 'final_podium',
                      title: 'GRAN PODIO DE LA FECHA',
                      podium: {
                        first: { name: ranked[0]?.name || 'Campeón', song: ranked[0]?.songTitle, score: `${scoresMap[ranked[0]?.id]?.totalScore || 0} pts` },
                        second: { name: ranked[1]?.name || '—', song: ranked[1]?.songTitle, score: `${scoresMap[ranked[1]?.id]?.totalScore || 0} pts` },
                        third: { name: ranked[2]?.name || '—', score: `${scoresMap[ranked[2]?.id]?.totalScore || 0} pts` },
                      }
                    }
                  });
                }}
                className="w-full shadow-glow-gold"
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
                disabled={V2_READ_ONLY_MODE}
                value={currentEvent?.freeKaraokeCap || 20}
                onChange={async (e) => {
                  if (V2_READ_ONLY_MODE) return;
                  const val = parseInt(e.target.value) || 20;
                  if (currentEvent) await EventService.saveEvent({ ...currentEvent, freeKaraokeCap: val });
                }}
                className="w-24 text-center font-bold text-base"
              />
              <span className="text-xs text-micclub-text-muted">canciones máximas permitidas</span>
            </div>
          </Card>
        </div>
      )}

      {/* TAB: GESTIÓN DE EVENTOS */}
      {adminTab === 'events' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Formulario Crear Nuevo Evento */}
          <Card className="border-micclub-gold/40">
            <h2 className="font-display text-lg text-micclub-gold mb-2 flex items-center gap-2">
              <Calendar className="w-5 h-5" /> CREAR NUEVO EVENTO / FECHA
            </h2>
            <p className="text-xs text-micclub-text-muted mb-4">
              Configurá una nueva fecha de certamen. Se guardará en Firebase y convivirá en simultáneo con las demás fechas.
            </p>

            <form onSubmit={handleCreateEvent} className="flex flex-col gap-3">
              <Input
                label="Nombre de la Fecha / Temática"
                placeholder="Ej: Noche Retro · Años 80 y 90"
                value={newEventName}
                onChange={e => setNewEventName(e.target.value)}
                required
              />

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Fecha (Día/Mes/Año)"
                  placeholder="Ej: 16/10/2026"
                  value={newEventDate}
                  onChange={e => setNewEventDate(e.target.value)}
                  required
                />
                <Input
                  label="Horario"
                  placeholder="Ej: 21:00 hs"
                  value={newEventTime}
                  onChange={e => setNewEventTime(e.target.value)}
                />
              </div>

              <Input
                label="Lugar / Venue"
                placeholder="Ej: Stanley Rock Bar"
                value={newEventVenue}
                onChange={e => setNewEventVenue(e.target.value)}
              />

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Dirección"
                  placeholder="Ej: 25 de Mayo 3101"
                  value={newEventAddress}
                  onChange={e => setNewEventAddress(e.target.value)}
                />
                <Input
                  label="Ciudad / Localidad"
                  placeholder="Ej: Santa Fe"
                  value={newEventCity}
                  onChange={e => setNewEventCity(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Capacidad del Salón"
                  type="number"
                  min="10"
                  max="500"
                  value={newEventCapacity}
                  onChange={e => setNewEventCapacity(Number(e.target.value))}
                />
                <Input
                  label="Cupo Karaoke Libre"
                  type="number"
                  min="5"
                  max="50"
                  value={newEventFreeCap}
                  onChange={e => setNewEventFreeCap(Number(e.target.value))}
                />
              </div>

              <Button type="submit" variant="primary" disabled={V2_READ_ONLY_MODE} className="w-full mt-2 shadow-glow-gold">
                {V2_READ_ONLY_MODE ? 'MODO SOLO LECTURA · CREACIÓN DESHABILITADA' : '+ CREAR Y ACTIVAR EVENTO'}
              </Button>
            </form>
          </Card>

          {/* Formulario Editar Evento Seleccionado + Lista de Eventos */}
          <div className="flex flex-col gap-6">
            <Card className="border-micclub-purple/40">
              <div className="flex items-center justify-between mb-2">
                <h2 className="font-display text-lg text-micclub-purple-light flex items-center gap-2">
                  <Edit className="w-5 h-5" /> EDITAR EVENTO ACTIVO
                </h2>
                <Badge variant="purple">{activeEventId}</Badge>
              </div>
              <p className="text-xs text-micclub-text-muted mb-4">
                Modificá los parámetros en caliente del evento actualmente seleccionado.
              </p>

              <form onSubmit={handleUpdateCurrentEvent} className="flex flex-col gap-3">
                <Input
                  label="Nombre del Evento"
                  value={editEventName}
                  onChange={e => setEditEventName(e.target.value)}
                  required
                />

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Fecha"
                    value={editEventDate}
                    onChange={e => setEditEventDate(e.target.value)}
                    required
                  />
                  <Input
                    label="Horario"
                    value={editEventTime}
                    onChange={e => setEditEventTime(e.target.value)}
                  />
                </div>

                <Input
                  label="Lugar / Venue"
                  value={editEventVenue}
                  onChange={e => setEditEventVenue(e.target.value)}
                />

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Dirección"
                    value={editEventAddress}
                    onChange={e => setEditEventAddress(e.target.value)}
                  />
                  <Input
                    label="Ciudad / Localidad"
                    value={editEventCity}
                    onChange={e => setEditEventCity(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Capacidad del Salón"
                    type="number"
                    value={editEventCapacity}
                    onChange={e => setEditEventCapacity(Number(e.target.value))}
                  />
                  <Input
                    label="Cupo Karaoke Libre"
                    type="number"
                    value={editEventFreeCap}
                    onChange={e => setEditEventFreeCap(Number(e.target.value))}
                  />
                </div>

                <Button type="submit" variant="secondary" disabled={V2_READ_ONLY_MODE} className="w-full mt-2">
                  {V2_READ_ONLY_MODE ? 'MODO SOLO LECTURA · EDICIÓN DESHABILITADA' : 'GUARDAR CAMBIOS DEL EVENTO'}
                </Button>
              </form>
            </Card>

            {/* Lista de Todos los Eventos */}
            <Card>
              <h3 className="font-display text-sm text-micclub-gold mb-3 flex items-center gap-1.5">
                <Calendar className="w-4 h-4" /> TODOS LOS EVENTOS EN BASE DE DATOS ({Object.keys(events).length})
              </h3>
              <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
                {Object.values(events).map(ev => {
                  const isCurrent = ev.id === activeEventId;
                  return (
                    <div
                      key={ev.id}
                      className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                        isCurrent
                          ? 'bg-micclub-gold/15 border-micclub-gold shadow-glow-gold'
                          : 'bg-micclub-card2 border-micclub-border'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-xs text-white">{ev.name}</div>
                        <div className="text-[10px] text-micclub-text-muted">
                          {ev.date} · {ev.venue || 'Stanley Bar'} · ID: <span className="font-mono text-micclub-gold">{ev.id}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {isCurrent ? (
                          <Badge variant="gold">ACTIVO</Badge>
                        ) : (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => onSelectEvent(ev.id)}
                            className="text-[11px] py-1 px-2.5"
                          >
                            Seleccionar
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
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

                    <button
                      onClick={() => handleAssignPrize(p, 'bestSong')}
                      disabled={V2_READ_ONLY_MODE}
                      className={`px-2 py-1 rounded border text-[11px] font-bold transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
                        p.prizes?.bestSong ? 'bg-micclub-gold text-black border-micclub-gold' : 'border-micclub-border text-micclub-text-muted hover:text-white'
                      }`}
                      title="+10 pts Mejor Canción"
                    >
                      🏆 Canción (+10)
                    </button>

                    <button
                      onClick={() => handleAssignPrize(p, 'bestPerf')}
                      disabled={V2_READ_ONLY_MODE}
                      className={`px-2 py-1 rounded border text-[11px] font-bold transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
                        p.prizes?.bestPerf ? 'bg-micclub-purple text-white border-micclub-purple' : 'border-micclub-border text-micclub-text-muted hover:text-white'
                      }`}
                      title="+10 pts Mejor Performance"
                    >
                      ✨ Perf (+10)
                    </button>

                    <button
                      onClick={() => handleAssignPrize(p, 'bestHinchada')}
                      disabled={V2_READ_ONLY_MODE}
                      className={`px-2 py-1 rounded border text-[11px] font-bold transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
                        p.prizes?.bestHinchada ? 'bg-micclub-emerald text-white border-micclub-emerald' : 'border-micclub-border text-micclub-text-muted hover:text-white'
                      }`}
                      title="+8 pts Hinchada"
                    >
                      📣 Hinchada (+8)
                    </button>

                    <button
                      disabled={V2_READ_ONLY_MODE}
                      onClick={() => !V2_READ_ONLY_MODE && setEditingPart(p)}
                      className="p-1.5 bg-micclub-card2 rounded text-micclub-text-muted hover:text-micclub-gold disabled:opacity-40 disabled:cursor-not-allowed"
                      title="Editar"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>

                    <button
                      disabled={V2_READ_ONLY_MODE}
                      onClick={async () => {
                        if (V2_READ_ONLY_MODE) return;
                        if (confirm(`¿Eliminar participante ${p.name}?`)) {
                          await EventService.deleteParticipant(p.id);
                        }
                      }}
                      className="p-1.5 bg-micclub-card2 rounded text-micclub-text-muted hover:text-micclub-red disabled:opacity-40 disabled:cursor-not-allowed"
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

      {/* TAB 3: MÓDULOS DE PROGRAMA */}
      {adminTab === 'program' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
                      disabled={V2_READ_ONLY_MODE}
                      onChange={() => handleToggleModule(mod.key)}
                      className="w-4 h-4 accent-micclub-gold rounded disabled:opacity-40 disabled:cursor-not-allowed"
                    />
                  </label>
                );
              })}
            </div>
          </Card>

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
                <Button variant="secondary" size="sm" disabled={V2_READ_ONLY_MODE} onClick={handleAddSponsor}>
                  + Agregar
                </Button>
              </div>

              <div className="divide-y divide-micclub-border/30 max-h-48 overflow-y-auto">
                {sponsors.map(sp => (
                  <div key={sp.id} className="py-2 flex items-center justify-between text-xs">
                    <span className="text-white font-semibold">{sp.name}</span>
                    <button disabled={V2_READ_ONLY_MODE} onClick={() => handleDeleteSponsor(sp.id)} className="text-micclub-text-dim hover:text-micclub-red disabled:opacity-40 disabled:cursor-not-allowed">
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
                <Button variant="secondary" size="sm" disabled={V2_READ_ONLY_MODE} onClick={handleAddGuest}>
                  + Agregar
                </Button>
              </div>

              <div className="divide-y divide-micclub-border/30 max-h-48 overflow-y-auto">
                {Object.values(guests).map(g => (
                  <div key={g.id} className="py-2 flex items-center justify-between text-xs">
                    <span className="text-white font-semibold">{g.name} ({g.songTitle})</span>
                    <button disabled={V2_READ_ONLY_MODE} onClick={() => handleDeleteGuest(g.id)} className="text-micclub-text-dim hover:text-micclub-red disabled:opacity-40 disabled:cursor-not-allowed">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 4: VOTACIONES ESPECIALES CON CONTEO EN VIVO */}
      {adminTab === 'special_votes' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="border-micclub-purple/40">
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
                <Button variant="secondary" size="sm" disabled={V2_READ_ONLY_MODE} onClick={() => {
                  if (V2_READ_ONLY_MODE || !newCatLabel) return;
                  setCategoriesList([...categoriesList, { id: `cat_${Date.now()}`, label: newCatLabel }]);
                  setNewCatLabel('');
                }} className="mb-0.5">
                  + Agregar
                </Button>
              </div>

              {categoriesList.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {categoriesList.map(c => (
                    <Badge key={c.id} variant="purple">{c.label}</Badge>
                  ))}
                </div>
              )}

              <Button 
                variant="purple" 
                size="md" 
                onClick={async () => {
                  if (V2_READ_ONLY_MODE || !newVoteTitle || categoriesList.length === 0) return;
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
                disabled={V2_READ_ONLY_MODE || !newVoteTitle || categoriesList.length === 0}
                className="mt-2"
              >
                {V2_READ_ONLY_MODE ? 'Solo lectura · Publicación deshabilitada' : 'Publicar Votación Especial'}
              </Button>
            </div>
          </Card>

          {/* Conteo de votos de votaciones especiales */}
          <Card>
            <h2 className="font-display text-lg text-micclub-gold mb-3">Conteo de Votos Especiales en Vivo</h2>
            {Object.values(specialVotes).length === 0 ? (
              <p className="text-xs text-micclub-text-dim py-4">No hay votaciones especiales registradas.</p>
            ) : (
              Object.values(specialVotes).map(vDef => {
                const votesCast = Object.values(specialVotesCast);
                return (
                  <div key={vDef.id} className="mb-4">
                    <h3 className="font-bold text-sm text-white mb-2">{vDef.title}</h3>
                    {vDef.categories.map(cat => {
                      const counts: Record<string, number> = {};
                      votesCast.forEach(vc => {
                        const sel = vc[cat.id];
                        if (sel) counts[sel] = (counts[sel] || 0) + 1;
                      });

                      const sortedCandidates = Object.entries(counts).sort((a,b) => b[1] - a[1]);
                      return (
                        <div key={cat.id} className="mb-3 p-3 bg-micclub-card2 rounded-lg">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-bold text-micclub-gold">{cat.label}</span>
                            <Button 
                              variant="purple" 
                              size="sm"
                              disabled={V2_READ_ONLY_MODE}
                              className="text-[10px] py-1 px-2"
                              onClick={() => {
                                if (V2_READ_ONLY_MODE) return;
                                EventService.setBarDisplay(activeEventId, {
                                  currentMode: 'reveal_category',
                                  revealedCategory: {
                                    type: 'special_vote',
                                    title: `${vDef.title.toUpperCase()} · ${cat.label.toUpperCase()}`,
                                    podium: {
                                      first: { name: sortedCandidates[0]?.[0] || 'Sin votos', score: `${sortedCandidates[0]?.[1] || 0} votos` },
                                      second: { name: sortedCandidates[1]?.[0] || '—', score: `${sortedCandidates[1]?.[1] || 0} v` },
                                      third: { name: sortedCandidates[2]?.[0] || '—', score: `${sortedCandidates[2]?.[1] || 0} v` },
                                    }
                                  }
                                });
                              }}
                            >
                              🏆 Proyectar Ganador en Bar
                            </Button>
                          </div>
                          {sortedCandidates.length === 0 ? (
                            <span className="text-xs text-micclub-text-dim italic">Aún no se registraron votos</span>
                          ) : (
                            sortedCandidates.map(([name, count], i) => (
                              <div key={name} className="flex justify-between text-xs py-1">
                                <span className="text-white">#{i+1} {name}</span>
                                <span className="font-bold text-micclub-purple-light">{count} votos</span>
                              </div>
                            ))
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })
            )}
          </Card>
        </div>
      )}

      {/* TAB 5: ENLACES & QR */}
      {adminTab === 'links' && (
        <Card className="max-w-2xl mx-auto">
          <h2 className="font-display text-xl text-micclub-gold mb-2 flex items-center gap-2">
            <LinkIcon className="w-5 h-5" /> ENLACES Y CÓDIGOS QR DEL EVENTO
          </h2>
          <p className="text-xs text-micclub-text-muted mb-6">
            Compartí estos enlaces con el público, jurados o abrí la pantalla de la TV del bar.
          </p>

          <div className="flex flex-col gap-4">
            {[
              { label: 'Portal de Votación (QR del Público)', url: `${baseUrl}/?mode=vote`, icon: QrCode },
              { label: 'Formulario de Reserva & Canciones', url: `${baseUrl}/?mode=register`, icon: LinkIcon },
              { label: 'Programa Oficial del Evento', url: `${baseUrl}/?mode=program`, icon: FileText },
              { label: 'Karaoke Libre (Pista Abierta)', url: `${baseUrl}/?mode=free-karaoke`, icon: Users },
              { label: 'Panel de Jurado Oficial', url: `${baseUrl}/?mode=jury`, icon: Shield },
              { label: 'Pantalla Bar TV / Proyector', url: `${baseUrl}/?mode=bar`, icon: Tv },
            ].map(item => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="p-3 bg-micclub-card2 border border-micclub-border rounded-xl flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div className="p-2 bg-micclub-gold/10 rounded-lg text-micclub-gold">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="truncate">
                      <div className="font-bold text-xs text-white">{item.label}</div>
                      <div className="text-[11px] text-micclub-text-muted truncate">{item.url}</div>
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => copyToClipboard(item.url, item.label)}
                    className="flex-shrink-0 flex items-center gap-1 text-xs"
                  >
                    {copiedLink === item.label ? <Check className="w-3.5 h-3.5 text-micclub-emerald" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedLink === item.label ? '¡Copiado!' : 'Copiar'}
                  </Button>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* TAB 6: FLYER & SIMULACIÓN */}
      {adminTab === 'settings' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Flyer Próximo Evento */}
          <Card>
            <h2 className="font-display text-lg text-micclub-gold mb-2 flex items-center gap-2">
              <Image className="w-5 h-5" /> FLYER / IMAGEN PRÓXIMO EVENTO
            </h2>
            <p className="text-xs text-micclub-text-muted mb-4">
              Pegá el link de la imagen o flyer para que se muestre en el Home y en el Salvapantallas.
            </p>
            <div className="flex flex-col gap-3">
              <Input
                label="URL de la Imagen / Flyer"
                placeholder="https://i.imgur.com/... o enlace de imagen"
                value={flyerUrlInput || currentEvent?.nextEventFlyer || ''}
                onChange={e => setFlyerUrlInput(e.target.value)}
              />
              <Button variant="primary" size="sm" disabled={V2_READ_ONLY_MODE} onClick={handleSaveFlyer}>
                Guardar Flyer
              </Button>
            </div>
            {currentEvent?.nextEventFlyer && (
              <div className="mt-4">
                <span className="text-[10px] uppercase font-bold text-micclub-text-muted block mb-1">Previsualización:</span>
                <img src={currentEvent.nextEventFlyer} alt="Flyer" className="w-full max-h-48 object-cover rounded-lg border border-micclub-border" />
              </div>
            )}
          </Card>

          {/* Herramientas de Simulación & Pruebas */}
          <Card className="border-micclub-purple/40">
            <h2 className="font-display text-lg text-micclub-purple-light mb-2 flex items-center gap-2">
              <RefreshCw className="w-5 h-5" /> SIMULACIÓN & PRUEBAS (DEMO)
            </h2>
            <p className="text-xs text-micclub-text-muted mb-4">
              Cargá votos ficticios aleatorios para probar cómo se ve el ranking y el podio sin esperar al público.
            </p>
            <div className="flex flex-col gap-3">
              <Button
                variant="purple"
                size="md"
                disabled={V2_READ_ONLY_MODE}
                onClick={async () => {
                  if (V2_READ_ONLY_MODE) return;
                  await EventService.seedSimulationVotes(activeEventId);
                  alert('¡Votos simulados inyectados con éxito! Verificá el ranking.');
                }}
              >
                ⚡ Simular Votos Aleatorios del Público
              </Button>

              <Button
                variant="danger"
                size="md"
                disabled={V2_READ_ONLY_MODE}
                onClick={async () => {
                  if (V2_READ_ONLY_MODE) return;
                  if (confirm('¿Restablecer los votos del público a cero?')) {
                    await EventService.clearSimulationVotes(activeEventId);
                    alert('¡Votos reiniciados a cero!');
                  }
                }}
              >
                🧹 Limpiar Simulación (Reset Votos a 0)
              </Button>
            </div>
          </Card>
        </div>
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
              if (V2_READ_ONLY_MODE) return;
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
              <Button type="submit" variant="primary" disabled={V2_READ_ONLY_MODE} className="mt-2">
                Guardar Cambios
              </Button>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
