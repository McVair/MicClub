import React, { useState, useEffect } from 'react';
import { Card, Button, Badge } from '@/design-system';
import { EventService, V2_READ_ONLY_MODE } from '@/services/firebase/firebase';
import { Participant, SpecialVoteDefinition, EventEntity, FreeKaraokeItem } from '@/types';
import { ReadOnlyBanner } from '@/components/ReadOnlyBanner';
import { ArrowLeft, Check, Sparkles, Trophy, Lock, RefreshCw } from 'lucide-react';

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

  // Obtener o crear voterId único por dispositivo (mismo que legacy v3)
  const getVoterId = () => {
    let vid = localStorage.getItem('voter_id_v3');
    if (!vid) {
      vid = 'voter_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9);
      localStorage.setItem('voter_id_v3', vid);
    }
    return vid;
  };

  useEffect(() => {
    if (!eventId) return;
    const voterId = getVoterId();

    const unsubEvents = EventService.onEventsChange((all) => {
      if (all[eventId]) setEvent(all[eventId]);
    });

    const unsubParts = EventService.onParticipantsChange(eventId, (parts) => {
      setParticipants(parts);
      // Pre-cargar votos ya emitidos por este dispositivo si existen
      let songFound: string | null = null;
      let perfFound: string | null = null;

      Object.entries(parts).forEach(([pid, p]) => {
        if (p.publicVotes?.[voterId]?.song) songFound = pid;
        if (p.publicVotes?.[voterId]?.perf) perfFound = pid;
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
      const mySpecialVote = castVotes[voterId];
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

  const partList = Object.values(participants)
    .filter(p => p.songConfirmed || p.songTitle)
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  const specialList = Object.values(specialVotes);

  // Construir candidatos para Votaciones Especiales (Mic Club + Karaoke Libre)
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
    if (V2_READ_ONLY_MODE) return;
    if (!isVotingOpen) {
      alert('La votación está cerrada en este momento.');
      return;
    }
    if (!selectedSongPartId && !selectedPerfPartId) {
      alert('Seleccioná al menos un participante para Mejor Canción o Mejor Performance.');
      return;
    }
    setSubmitting(true);
    setMessage(null);

    try {
      const vid = getVoterId();
      await EventService.castPublicVote(eventId, vid, selectedSongPartId, selectedPerfPartId);
      setHasVotedOfficial(true);
      setMessage('✅ ¡Votos oficiales registrados con éxito! Podés cambiarlos mientras la votación esté abierta.');
      setTimeout(() => setMessage(null), 4000);
    } catch (e) {
      console.error(e);
      alert('Error enviando voto. Por favor reintentá.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitSpecialVote = async () => {
    if (V2_READ_ONLY_MODE) return;
    if (!isVotingOpen) {
      alert('La votación está cerrada en este momento.');
      return;
    }
    if (Object.keys(specialSelections).length === 0) {
      alert('Seleccioná tus candidatos para votar.');
      return;
    }
    setSubmitting(true);
    setMessage(null);

    try {
      const vid = getVoterId();
      await EventService.castSpecialVote(eventId, vid, specialSelections);
      setHasVotedSpecial(true);
      setMessage('🏆 ¡Tus votos especiales fueron registrados con éxito!');
      setTimeout(() => setMessage(null), 4000);
    } catch (e) {
      console.error(e);
      alert('Error enviando votos especiales.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-6 pb-28">
      <button 
        onClick={onBack}
        className="flex items-center gap-1.5 text-xs text-micclub-text-muted hover:text-micclub-gold mb-4 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Volver al Inicio
      </button>

      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="font-display text-2xl tracking-wider text-micclub-gold">VOTACIÓN EN VIVO</h1>
          <p className="text-xs text-micclub-text-muted">1 voto por dispositivo · Actualizable en tiempo real</p>
        </div>
        <Badge variant={isVotingOpen ? 'purple' : 'gray'}>
          {isVotingOpen ? '🔴 ABIERTA' : '🔒 CERRADA'}
        </Badge>
      </div>

      <ReadOnlyBanner className="mb-4" />

      {message && (
        <div className="mb-4 p-3 bg-emerald-500/20 border border-emerald-500/50 rounded-xl text-xs text-emerald-300 font-bold text-center">
          {message}
        </div>
      )}

      {!isVotingOpen && (
        <Card className="border-micclub-red/50 bg-micclub-red/10 text-center py-4 mb-4">
          <div className="flex items-center justify-center gap-2 text-micclub-red font-bold text-sm mb-1">
            <Lock className="w-4 h-4" /> LA VOTACIÓN ESTÁ CERRADA
          </div>
          <p className="text-xs text-micclub-text-muted">
            Esperá a que la conducción del show habilite la votación oficial.
          </p>
        </Card>
      )}

      {/* Tabs */}
      <div className="grid grid-cols-2 gap-2 p-1 bg-micclub-card2 rounded-xl mb-6 border border-micclub-border">
        <button
          onClick={() => setActiveTab('official')}
          className={`py-2 text-xs font-bold rounded-lg transition-all ${
            activeTab === 'official' 
              ? 'bg-micclub-gold text-black shadow-glow-gold' 
              : 'text-micclub-text-muted hover:text-white'
          }`}
        >
          🎤 Oficial (Canción & Perf)
        </button>
        <button
          onClick={() => setActiveTab('special')}
          className={`py-2 text-xs font-bold rounded-lg transition-all ${
            activeTab === 'special' 
              ? 'bg-micclub-purple text-white shadow-glow-purple' 
              : 'text-micclub-text-muted hover:text-white'
          }`}
        >
          ✨ Especiales ({specialList.length})
        </button>
      </div>

      {/* TAB 1: OFICIAL */}
      {activeTab === 'official' && (
        <div className="flex flex-col gap-6">
          {hasVotedOfficial && (
            <div className="p-3 bg-micclub-gold/10 border border-micclub-gold/30 rounded-xl text-xs text-micclub-gold flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-bold">
                <Check className="w-4 h-4 text-emerald-400" /> Voto emitido
              </span>
              <span className="text-[11px] text-micclub-text-muted">Podés modificarlo abajo</span>
            </div>
          )}

          {/* Categoría A: Mejor Canción */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold uppercase tracking-wider text-micclub-gold flex items-center gap-1.5">
                <Trophy className="w-4 h-4" /> 1. Mejor Canción / Vocal
              </h3>
              {selectedSongPartId && (
                <button 
                  onClick={() => setSelectedSongPartId(null)}
                  className="text-[11px] text-micclub-text-dim hover:text-white"
                >
                  Deseleccionar
                </button>
              )}
            </div>
            
            <div className="flex flex-col gap-2">
              {partList.map(p => {
                const isSelected = selectedSongPartId === p.id;
                return (
                  <div 
                    key={`song_${p.id}`}
                    onClick={() => setSelectedSongPartId(isSelected ? null : p.id)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                      isSelected 
                        ? 'bg-micclub-gold/15 border-micclub-gold shadow-glow-gold' 
                        : 'bg-micclub-card border-micclub-border hover:border-micclub-gold/40'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-sm text-white">{p.name}</div>
                      <div className="text-xs text-micclub-text-muted">{p.songTitle || 'Tema a confirmar'}</div>
                    </div>
                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                      isSelected ? 'bg-micclub-gold border-micclub-gold text-black' : 'border-micclub-border'
                    }`}>
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Categoría B: Mejor Performance */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold uppercase tracking-wider text-micclub-purple-light flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" /> 2. Mejor Performance & Actitud
              </h3>
              {selectedPerfPartId && (
                <button 
                  onClick={() => setSelectedPerfPartId(null)}
                  className="text-[11px] text-micclub-text-dim hover:text-white"
                >
                  Deseleccionar
                </button>
              )}
            </div>

            <div className="flex flex-col gap-2">
              {partList.map(p => {
                const isSelected = selectedPerfPartId === p.id;
                return (
                  <div 
                    key={`perf_${p.id}`}
                    onClick={() => setSelectedPerfPartId(isSelected ? null : p.id)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                      isSelected 
                        ? 'bg-micclub-purple/15 border-micclub-purple shadow-glow-purple' 
                        : 'bg-micclub-card border-micclub-border hover:border-micclub-purple/40'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-sm text-white">{p.name}</div>
                      <div className="text-xs text-micclub-text-muted">{p.songTitle || 'Tema a confirmar'}</div>
                    </div>
                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                      isSelected ? 'bg-micclub-purple border-micclub-purple text-white' : 'border-micclub-border'
                    }`}>
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <Button
            variant="primary"
            size="lg"
            onClick={handleSubmitOfficialVote}
            disabled={V2_READ_ONLY_MODE || submitting || !isVotingOpen || (!selectedSongPartId && !selectedPerfPartId)}
            className="w-full mt-2 shadow-glow-gold"
          >
            {V2_READ_ONLY_MODE ? 'SOLO LECTURA · VOTACIÓN DESHABILITADA' : submitting ? 'ENVIANDO...' : hasVotedOfficial ? 'ACTUALIZAR VOTOS' : 'CONFIRMAR Y EMITIR VOTOS'}
          </Button>
        </div>
      )}

      {/* TAB 2: VOTACIONES ESPECIALES */}
      {activeTab === 'special' && (
        <div className="flex flex-col gap-6">
          {hasVotedSpecial && (
            <div className="p-3 bg-micclub-purple/15 border border-micclub-purple/40 rounded-xl text-xs text-micclub-purple-light flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-bold">
                <Check className="w-4 h-4 text-emerald-400" /> Votos temáticos emitidos
              </span>
              <span className="text-[11px] text-micclub-text-muted">Podés actualizarlos abajo</span>
            </div>
          )}

          {specialList.length === 0 ? (
            <Card className="text-center py-8">
              <p className="text-xs text-micclub-text-muted">
                No hay votaciones especiales habilitadas para esta fecha en este momento.
              </p>
            </Card>
          ) : (
            <>
              {specialList.map(vDef => (
                <Card key={vDef.id} className="border-micclub-purple/40">
                  <h3 className="font-display text-lg text-micclub-purple-light mb-1">
                    ✨ {vDef.title}
                  </h3>
                  <p className="text-[11px] text-micclub-text-muted mb-4">
                    Elegí un candidato por categoría entre los participantes de Mic Club y Karaoke Libre.
                  </p>

                  {vDef.categories.map(cat => (
                    <div key={cat.id} className="mb-5 last:mb-0">
                      <label className="text-xs font-bold uppercase tracking-wider text-micclub-gold block mb-2">
                        {cat.label}
                      </label>

                      <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto p-1 bg-micclub-bg/50 rounded-xl border border-micclub-border/40">
                        {specialCandidates.map(cand => {
                          const isSelected = specialSelections[cat.id] === cand.name;
                          return (
                            <div
                              key={`${cat.id}_${cand.id}`}
                              onClick={() => setSpecialSelections(prev => ({
                                ...prev,
                                [cat.id]: isSelected ? '' : cand.name
                              }))}
                              className={`p-2.5 rounded-lg border text-xs cursor-pointer flex flex-col justify-between transition-all ${
                                isSelected
                                  ? 'bg-micclub-purple/30 border-micclub-purple text-white font-bold shadow-glow-purple'
                                  : 'bg-micclub-card2 border-micclub-border text-micclub-text-muted hover:border-micclub-purple/40'
                              }`}
                            >
                              <span className="truncate">{cand.name}</span>
                              <span className="text-[9px] text-micclub-text-dim mt-0.5">
                                {cand.sources.join(' · ')}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </Card>
              ))}

              <Button
                variant="purple"
                size="lg"
                onClick={handleSubmitSpecialVote}
                disabled={V2_READ_ONLY_MODE || submitting || !isVotingOpen || Object.values(specialSelections).filter(Boolean).length === 0}
                className="w-full mt-2 shadow-glow-purple"
              >
                {V2_READ_ONLY_MODE ? 'SOLO LECTURA · VOTACIÓN DESHABILITADA' : submitting ? 'ENVIANDO...' : hasVotedSpecial ? 'ACTUALIZAR VOTOS ESPECIALES' : 'CONFIRMAR VOTOS ESPECIALES'}
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
export default VotePage;
