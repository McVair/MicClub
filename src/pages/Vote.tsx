import React, { useState, useEffect } from 'react';
import { EventService } from '@/services/firebase/firebase';
import { Participant, SpecialVoteDefinition, EventEntity, FreeKaraokeItem } from '@/types';
import { getPerformerPhoto, getMockPerformersIfEmpty } from '@/utils/stitchAssets';
import { ArrowLeft, Check, Lock } from 'lucide-react';

export function VotePage({
  eventId,
  onBack
}: {
  eventId: string;
  onBack: () => void;
}) {
  const [event, setEvent] = useState<EventEntity | null>(null);
  const [participants, setParticipants] = useState<Record<string, Participant>>({});
  const [freeKaraoke, setFreeKaraoke] = useState<Record<string, FreeKaraokeItem>>({});
  const [specialVotes, setSpecialVotes] = useState<Record<string, SpecialVoteDefinition>>({});
  const [activeTab, setActiveTab] = useState<'official' | 'special'>('official');

  // Votos seleccionados localmente
  const [selectedSongPartId, setSelectedSongPartId] = useState<string | null>(null);
  const [selectedPerfPartId, setSelectedPerfPartId] = useState<string | null>(null);
  const [specialSelections, setSpecialSelections] = useState<Record<string, string>>({});
  
  const [hasVotedOfficial, setHasVotedOfficial] = useState(false);
  const [hasVotedSpecial, setHasVotedSpecial] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [voterId, setVoterId] = useState<string>('');

  // Obtener o crear voterId único por dispositivo
  const getVoterId = () => {
    let vid = localStorage.getItem('voter_id_v3');
    if (!vid) {
      vid = 'voter_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9);
      localStorage.setItem('voter_id_v3', vid);
    }
    return vid;
  };

  useEffect(() => {
    const vid = getVoterId();
    setVoterId(vid);

    if (!eventId) return;

    const unsubEvents = EventService.onEventsChange((all) => {
      if (all[eventId]) {
        setEvent(all[eventId]);
      } else if (Object.keys(all).length > 0) {
        setEvent(Object.values(all)[0]);
      }
    });

    const unsubParts = EventService.onParticipantsChange(eventId, (parts) => {
      setParticipants(parts);
      let songFound: string | null = null;
      let perfFound: string | null = null;

      Object.entries(parts).forEach(([pid, p]) => {
        if (p.publicVotes?.[vid]?.song) songFound = pid;
        if (p.publicVotes?.[vid]?.perf) perfFound = pid;
      });

      if (songFound || perfFound) {
        setHasVotedOfficial(true);
        if (!selectedSongPartId && songFound) setSelectedSongPartId(songFound);
        if (!selectedPerfPartId && perfFound) setSelectedPerfPartId(perfFound);
      }
    });

    const unsubFree = EventService.onFreeKaraokeChange(eventId, setFreeKaraoke);
    const unsubSpecials = EventService.onSpecialVotesChange(eventId, setSpecialVotes);

    const unsubSpecialCast = EventService.onSpecialVotesCastChange(eventId, (castVotes) => {
      const mySpecialVote = castVotes[vid];
      if (mySpecialVote && typeof mySpecialVote === 'object') {
        setHasVotedSpecial(true);
        setSpecialSelections(prev => ({ ...mySpecialVote, ...prev }));
      }
    });

    return () => {
      unsubEvents();
      unsubParts();
      unsubFree();
      unsubSpecials();
      unsubSpecialCast();
    };
  }, [eventId]);

  const rawPartList = Object.values(participants)
    .filter(p => p.songConfirmed || p.songTitle)
    .sort((a, b) => (a.turnOrder || 99) - (b.turnOrder || 99));

  const partList = getMockPerformersIfEmpty(rawPartList);

  const specialList = Object.values(specialVotes);

  // Construir lista combinada para votaciones especiales
  const candidateMap = new Map<string, { id: string; name: string; sources: string[] }>();
  partList.forEach(p => {
    const rawName = (p.name || '').trim();
    if (!rawName) return;
    const key = rawName.toLowerCase();
    if (!candidateMap.has(key)) {
      candidateMap.set(key, { id: 'mc_' + p.id, name: rawName, sources: ['Mic Club'] });
    }
  });

  Object.values(freeKaraoke).forEach(f => {
    const rawName = (f.name || '').trim();
    if (!rawName) return;
    const key = rawName.toLowerCase();
    if (!candidateMap.has(key)) {
      candidateMap.set(key, { id: 'free_' + f.id, name: rawName, sources: ['Karaoke Libre'] });
    } else {
      const existing = candidateMap.get(key)!;
      if (!existing.sources.includes('Karaoke Libre')) existing.sources.push('Karaoke Libre');
    }
  });

  const specialCandidates = Array.from(candidateMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  const isVotingOpen = event ? (event.votingOpen !== false) : true;

  const handleSubmitOfficialVote = async () => {
    if (!isVotingOpen) {
      alert('La votación está cerrada en este momento.');
      return;
    }
    if (!selectedSongPartId && !selectedPerfPartId) {
      alert('Seleccioná al menos un participante para Mejor Voz o Actitud & Performance.');
      return;
    }
    setSubmitting(true);
    setMessage(null);

    try {
      await EventService.castPublicVote(eventId, voterId, selectedSongPartId, selectedPerfPartId);
      setHasVotedOfficial(true);
      setMessage('¡Votos oficiales transmitidos con éxito a la cabina DJ!');
      setTimeout(() => setMessage(null), 4000);
    } catch (e) {
      console.error(e);
      alert('Error enviando voto. Por favor reintentá.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitSpecialVote = async () => {
    if (!isVotingOpen) {
      alert('La votación está cerrada en este momento.');
      return;
    }
    if (Object.keys(specialSelections).length === 0) {
      alert('Seleccioná al menos un candidato.');
      return;
    }
    setSubmitting(true);
    setMessage(null);

    try {
      await EventService.castSpecialVote(eventId, voterId, specialSelections);
      setHasVotedSpecial(true);
      setMessage('¡Tus votos especiales fueron registrados con éxito!');
      setTimeout(() => setMessage(null), 4000);
    } catch (e) {
      console.error(e);
      alert('Error enviando votos especiales.');
    } finally {
      setSubmitting(false);
    }
  };

  const completedCategoriesCount = (selectedSongPartId ? 1 : 0) + (selectedPerfPartId ? 1 : 0);
  const selectedSongParticipant = selectedSongPartId ? participants[selectedSongPartId] : null;
  const selectedPerfParticipant = selectedPerfPartId ? participants[selectedPerfPartId] : null;

  return (
    <div className="relative w-full max-w-xl mx-auto px-4 py-6 pb-44 text-on-surface">
      {/* Ambient Decorative Spotlight Background */}
      <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-80 h-80 bg-primary/15 rounded-full blur-[100px] pointer-events-none"></div>
      <div className="absolute top-96 right-0 w-64 h-64 bg-secondary-container/25 rounded-full blur-[90px] pointer-events-none"></div>

      {/* Back button */}
      <button 
        onClick={onBack}
        className="flex items-center gap-1.5 text-xs text-text-medium hover:text-primary mb-4 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Volver al Escenario
      </button>

      {/* Header Context Badge & Event Info */}
      <div className="flex flex-col gap-2 mb-6">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-2 shadow-sm border border-outline-variant/30">
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-ping"></span>
            <span className="font-label-numeric-sm text-xs text-primary tracking-wider uppercase font-bold">
              MIC CLUB LIVE
            </span>
          </div>
          <div className="flex items-center gap-1 px-3 py-1 rounded-full bg-surface-container-high border border-outline-variant/20">
            <span className="material-symbols-outlined text-[14px] text-text-medium">qr_code_scanner</span>
            <span className="font-label-numeric-sm text-xs text-text-high">
              TOKEN #{voterId.slice(-4).toUpperCase() || 'LIVE'}
            </span>
          </div>
        </div>

        <div className="flex items-baseline justify-between mt-1">
          <h1 className="font-headline-lg-mobile text-3xl text-text-high uppercase tracking-wide">
            Votación en Vivo
          </h1>
          <span className="font-label-sm text-xs text-gold-light uppercase tracking-widest font-bold">
            {isVotingOpen ? 'URNA ABIERTA' : 'CERRADA'}
          </span>
        </div>

        {/* Countdown Timer / Status Pill */}
        <div className="w-full mt-1 p-0.5 rounded-xl bg-gradient-to-r from-gold-dark via-primary to-status-warning shadow-[0_0_20px_rgba(223,172,74,0.35)]">
          <div className="flex items-center justify-between px-4 py-2 rounded-[10px] bg-surface-1/90 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px] animate-pulse" style={{ fontVariationSettings: "'FILL' 1" }}>timer</span>
              <span className="font-label-sm text-xs text-gold-light uppercase tracking-wider font-bold">
                ESTADO DE URNAS
              </span>
            </div>
            <div className="flex items-center gap-1.5 bg-surface-2 px-3 py-1 rounded-full border border-outline-variant/20">
              <span className={`w-2 h-2 rounded-full ${isVotingOpen ? 'bg-status-danger animate-ping' : 'bg-text-low'}`}></span>
              <span className="font-label-numeric-md text-xs text-text-high tracking-widest font-bold">
                {isVotingOpen ? 'VOTACIÓN ACTIVA' : 'URNA CERRADA'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {message && (
        <div className="mb-6 p-3.5 bg-emerald-500/20 border border-emerald-500/50 rounded-xl text-xs text-emerald-300 font-bold text-center shadow-lg">
          {message}
        </div>
      )}

      {!isVotingOpen && (
        <div className="p-4 rounded-xl border border-status-danger/40 bg-status-danger/10 text-center mb-6">
          <div className="flex items-center justify-center gap-2 text-status-danger font-bold text-sm mb-1">
            <Lock className="w-4 h-4" /> LA VOTACIÓN ESTÁ CERRADA POR LA CONDUCCIÓN
          </div>
          <p className="text-xs text-text-medium">
            Esperá a que el presentador habilite la apertura de votos para tu mesa.
          </p>
        </div>
      )}

      {/* Segmented Control (Pill Tabs) */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-surface-2 mb-6 border border-border-gold/30 shadow-inner">
        <button
          onClick={() => setActiveTab('official')}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg font-body-sm-bold text-xs transition-all ${
            activeTab === 'official'
              ? 'bg-gradient-to-r from-gold-dark/90 to-primary-container text-on-primary font-bold shadow-[0_0_15px_rgba(223,172,74,0.4)]'
              : 'text-text-medium hover:text-text-high'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">verified</span>
          <span className="truncate">Votación Oficial</span>
        </button>
        <button
          onClick={() => setActiveTab('special')}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg font-body-sm text-xs transition-all ${
            activeTab === 'special'
              ? 'bg-secondary-container text-secondary font-bold shadow-[0_0_15px_rgba(180,77,255,0.4)]'
              : 'text-text-medium hover:text-text-high'
          }`}
        >
          <span className="material-symbols-outlined text-[18px] text-purple-light">local_florist</span>
          <span className="truncate">Especial Primavera</span>
          <span className="px-1.5 py-0.2 rounded-full bg-surface-1 text-purple-light font-label-numeric-sm text-[10px]">
            {specialList.length}
          </span>
        </button>
      </div>

      {/* TAB 1: VOTACIÓN OFICIAL */}
      {activeTab === 'official' && (
        <div className="flex flex-col gap-8">
          {/* CATEGORY 1: Mejor Calidad Vocal */}
          <section className="flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center text-primary shadow-[0_0_12px_rgba(223,172,74,0.3)]">
                  <span className="material-symbols-outlined text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>mic</span>
                </div>
                <div>
                  <h2 className="font-headline-md text-xl text-text-high tracking-wider uppercase">Mejor Calidad Vocal</h2>
                  <p className="font-body-sm text-xs text-text-medium">Afinación, potencia y dificultad técnica</p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-surface-container font-label-numeric-sm text-xs text-primary font-bold">
                {selectedSongPartId ? '✓ ELEGIDO' : '1 SELECCIÓN'}
              </span>
            </div>

            {/* Candidate List (Cards with Concert Photography) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {partList.map((p, idx) => {
                const isSelected = selectedSongPartId === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => setSelectedSongPartId(p.id)}
                    className={`relative rounded-2xl bg-surface-1 overflow-hidden flex flex-col transition-all cursor-pointer border ${
                      isSelected 
                        ? 'border-primary shadow-[0_0_24px_rgba(223,172,74,0.4)]' 
                        : 'border-outline-variant/30 hover:border-outline-variant/60'
                    }`}
                  >
                    {/* Top Glow Overlay Bar */}
                    <div className={`h-1.5 w-full ${isSelected ? 'bg-gradient-to-r from-primary via-gold-light to-gold-dark shadow-[0_0_12px_rgba(223,172,74,0.8)]' : 'bg-surface-container-high'}`}></div>

                    {/* Corner badge if selected */}
                    {isSelected && (
                      <div className="absolute top-3 right-3 z-10 w-7 h-7 rounded-full bg-primary flex items-center justify-center text-on-primary shadow-[0_0_14px_rgba(223,172,74,0.8)]">
                        <Check className="w-4 h-4 text-black stroke-[3]" />
                      </div>
                    )}

                    {/* Full Stage Concert Photo Banner from Stitch */}
                    <div className="relative w-full h-36 overflow-hidden bg-surface-container-high">
                      <img 
                        className="w-full h-full object-cover brightness-95 hover:scale-105 transition-transform duration-500" 
                        src={getPerformerPhoto(p, idx)} 
                        alt={p.name} 
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-surface-1 via-transparent to-transparent"></div>
                      <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded bg-surface-container-lowest/80 backdrop-blur-md font-label-numeric-sm text-[10px] text-gold-light font-bold">
                          TURNO #{p.turnOrder || idx + 1}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-surface-container-lowest/80 backdrop-blur-md font-label-numeric-sm text-[10px] text-tertiary font-bold">
                          {p.juryVocal ? `${p.juryVocal} ★` : '4.8 ★ JURADO'}
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 flex flex-col flex-1 justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-body-md-bold text-sm text-text-high truncate">{p.name}</h3>
                        <p className="font-body-sm text-xs text-primary truncate italic font-medium">"{p.songTitle || 'A definir'}"</p>
                        <div className="flex gap-1.5 mt-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-surface-2 font-label-sm text-[10px] text-text-medium">
                            {p.genre || 'Música en Vivo'}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-surface-2 font-label-sm text-[10px] text-text-medium">
                            Mesa {p.tableNumber || (idx % 12) + 1}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        className={`w-full h-9 rounded-xl font-body-sm-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
                          isSelected
                            ? 'bg-gradient-to-r from-primary to-gold-dark text-on-primary shadow-[0_0_16px_rgba(223,172,74,0.45)]'
                            : 'bg-surface-2 hover:bg-surface-container-highest text-text-high'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          {isSelected ? 'check_circle' : 'how_to_vote'}
                        </span>
                        <span>{isSelected ? 'SELECCIONADO' : 'ELEGIR PARA VOZ'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* CATEGORY 2: Mejor Actitud & Performance */}
          <section className="flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-secondary-container/40 flex items-center justify-center text-purple-light shadow-[0_0_14px_rgba(139,47,201,0.5)]">
                  <span className="material-symbols-outlined text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>local_fire_department</span>
                </div>
                <div>
                  <h2 className="font-headline-md text-xl text-text-high tracking-wider uppercase">Actitud & Performance</h2>
                  <p className="font-body-sm text-xs text-text-medium">Energía en escenario, carisma y conexión</p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-surface-container font-label-numeric-sm text-xs text-purple-light font-bold">
                {selectedPerfPartId ? '✓ ELEGIDO' : '1 SELECCIÓN'}
              </span>
            </div>

            {/* Candidate List (Cards with Concert Photography) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {partList.map((p, idx) => {
                const isSelected = selectedPerfPartId === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => setSelectedPerfPartId(p.id)}
                    className={`relative rounded-2xl bg-surface-1 overflow-hidden flex flex-col transition-all cursor-pointer border ${
                      isSelected 
                        ? 'border-purple-light shadow-[0_0_22px_rgba(139,47,201,0.45)]' 
                        : 'border-outline-variant/30 hover:border-outline-variant/60'
                    }`}
                  >
                    {/* Top Glow Overlay Bar */}
                    <div className={`h-1.5 w-full ${isSelected ? 'bg-gradient-to-r from-purple-light via-secondary to-secondary-container shadow-[0_0_12px_rgba(180,77,255,0.8)]' : 'bg-surface-container-high'}`}></div>

                    {/* Corner badge if selected */}
                    {isSelected && (
                      <div className="absolute top-3 right-3 z-10 w-7 h-7 rounded-full bg-purple-light flex items-center justify-center text-white shadow-[0_0_14px_rgba(180,77,255,0.8)]">
                        <Check className="w-4 h-4 text-white stroke-[3]" />
                      </div>
                    )}

                    {/* Full Stage Concert Photo Banner from Stitch */}
                    <div className="relative w-full h-36 overflow-hidden bg-surface-container-high">
                      <img 
                        className="w-full h-full object-cover brightness-95 hover:scale-105 transition-transform duration-500" 
                        src={getPerformerPhoto(p, idx + 4)} 
                        alt={p.name} 
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-surface-1 via-transparent to-transparent"></div>
                      <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded bg-surface-container-lowest/80 backdrop-blur-md font-label-numeric-sm text-[10px] text-purple-light font-bold">
                          98% VIBRA
                        </span>
                        <span className="px-2 py-0.5 rounded bg-surface-container-lowest/80 backdrop-blur-md font-label-numeric-sm text-[10px] text-tertiary font-bold">
                          {p.juryPerformance ? `${p.juryPerformance} ★` : '4.9 ★ SHOW'}
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 flex flex-col flex-1 justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-body-md-bold text-sm text-text-high truncate">{p.name}</h3>
                        <p className="font-body-sm text-xs text-purple-light truncate italic font-medium">"{p.songTitle || 'A definir'}"</p>
                        <div className="flex gap-1.5 mt-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-surface-2 font-label-sm text-[10px] text-text-medium">
                            {p.genre || 'Show en Vivo'}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-surface-2 font-label-sm text-[10px] text-text-medium">
                            Mesa {p.tableNumber || (idx % 12) + 1}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        className={`w-full h-9 rounded-xl font-body-sm-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
                          isSelected
                            ? 'bg-secondary-container text-secondary shadow-[0_0_14px_rgba(139,47,201,0.5)] font-bold'
                            : 'bg-surface-2 hover:bg-surface-container-highest text-text-high'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          {isSelected ? 'check_circle' : 'how_to_reg'}
                        </span>
                        <span>{isSelected ? 'SELECCIONADO' : 'ELEGIR PARA SHOW'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Sticky Bottom Voting Confirmation Drawer */}
          <aside className="fixed bottom-20 left-0 right-0 z-40 max-w-xl mx-auto px-4">
            <div className="w-full rounded-2xl bg-surface-1/95 backdrop-blur-xl p-4 shadow-[0_20px_40px_-8px_rgba(0,0,0,0.95)] border border-border-gold flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`w-2.5 h-2.5 rounded-full ${completedCategoriesCount > 0 ? 'bg-tertiary animate-pulse' : 'bg-text-low'}`}></div>
                  <span className="font-body-sm-bold text-xs text-text-high">
                    {completedCategoriesCount} de 2 Categorías Seleccionadas
                  </span>
                </div>
                <div className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-2 text-tertiary font-label-numeric-sm text-xs font-bold">
                  {completedCategoriesCount === 2 ? '✓ LISTO PARA ENVIAR' : 'PENDIENTE'}
                </div>
              </div>

              {/* Selected Badges Preview */}
              <div className="flex items-center gap-2 overflow-x-auto py-0.5">
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-2 text-text-high shrink-0 border border-outline-variant/30">
                  <span className="material-symbols-outlined text-primary text-[16px]">mic</span>
                  <span className="font-body-sm text-xs">Voz:</span>
                  <span className="font-body-sm-bold text-xs text-primary truncate max-w-[120px]">
                    {selectedSongParticipant?.name || 'Sin elegir'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-2 text-text-high shrink-0 border border-outline-variant/30">
                  <span className="material-symbols-outlined text-purple-light text-[16px]">local_fire_department</span>
                  <span className="font-body-sm text-xs">Show:</span>
                  <span className="font-body-sm-bold text-xs text-purple-light truncate max-w-[120px]">
                    {selectedPerfParticipant?.name || 'Sin elegir'}
                  </span>
                </div>
              </div>

              {/* Main Submit Action Button */}
              <button
                disabled={submitting || !isVotingOpen}
                onClick={handleSubmitOfficialVote}
                className="w-full h-12 rounded-xl bg-gradient-to-r from-gold-light via-primary to-gold-dark text-on-primary font-headline-sm text-base uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(223,172,74,0.5)] active:scale-[0.98] transition-transform disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[20px] font-bold">how_to_reg</span>
                <span>{submitting ? 'TRANSMITIENDO VOTOS...' : 'ENVIAR MIS VOTOS OFICIALES'}</span>
              </button>

              <div className="flex items-center justify-center gap-1.5 text-center">
                <span className="material-symbols-outlined text-text-low text-[14px]">verified_user</span>
                <p className="font-label-numeric-sm text-[10px] text-text-low">
                  Voto inmutable firmado por Session Token. Modificable mientras dure la votación.
                </p>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* TAB 2: ESPECIAL PRIMAVERA */}
      {activeTab === 'special' && (
        <div className="flex flex-col gap-6">
          <div className="p-4 rounded-2xl bg-surface-1 border border-secondary/40 shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-secondary-container/20 rounded-full blur-2xl pointer-events-none"></div>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-surface-2 flex items-center justify-center text-purple-light shrink-0">
                <span className="material-symbols-outlined text-[24px]">local_florist</span>
              </div>
              <div>
                <span className="font-label-sm text-[10px] text-purple-light uppercase tracking-wider font-bold">
                  CATEGORÍAS DE LA NOCHE
                </span>
                <h4 className="font-headline-sm text-lg text-text-high tracking-wide mt-0.5">Especial Primavera 2026</h4>
                <p className="font-body-sm text-xs text-text-medium mt-1">
                  Vota por el Rey & Reina de la noche, Mejor Outfit, o menciones especiales de la fecha.
                </p>
              </div>
            </div>
          </div>

          {specialList.length === 0 ? (
            <div className="p-8 text-center text-text-medium text-xs bg-surface-1 rounded-2xl border border-outline-variant/30">
              No hay categorías especiales configuradas para esta fecha aún.
            </div>
          ) : (
            specialList.flatMap(vDef => (vDef.categories && vDef.categories.length > 0) ? vDef.categories : [{ id: vDef.id, label: vDef.title || vDef.name || 'Categoría Especial' }]).map(cat => (
              <div key={cat.id} className="p-4 rounded-xl bg-surface-1 border border-outline-variant/30 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-body-md-bold text-sm text-text-high">{(cat as any).label || (cat as any).name || (cat as any).title}</h3>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-secondary-container text-secondary text-[10px] font-bold">
                    ESPECIAL
                  </span>
                </div>

                <select
                  value={specialSelections[cat.id] || ''}
                  onChange={(e) => setSpecialSelections(prev => ({ ...prev, [cat.id]: e.target.value }))}
                  className="w-full h-11 bg-surface-2 border border-outline-variant/40 rounded-xl px-3 text-xs text-text-high focus:outline-none focus:border-purple-light cursor-pointer"
                >
                  <option value="">-- Seleccionar Candidato --</option>
                  {specialCandidates.map(cand => (
                    <option key={cand.id} value={cand.name}>
                      {cand.name} ({cand.sources.join(', ')})
                    </option>
                  ))}
                </select>
              </div>
            ))
          )}

          {specialList.length > 0 && (
            <button
              disabled={submitting || !isVotingOpen}
              onClick={handleSubmitSpecialVote}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-secondary-container via-purple-light to-secondary text-white font-headline-sm text-base uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(180,77,255,0.4)] active:scale-[0.98] transition-transform disabled:opacity-50 mt-2"
            >
              <span className="material-symbols-outlined text-[20px]">stars</span>
              <span>{submitting ? 'ENVIANDO...' : 'ENVIAR VOTOS ESPECIALES'}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
