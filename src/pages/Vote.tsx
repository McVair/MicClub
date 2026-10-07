import React, { useState, useEffect } from 'react';
import { Card, Button, Badge } from '@/design-system';
import { EventService } from '@/services/firebase/firebase';
import { Participant, SpecialVoteDefinition, EventEntity } from '@/types';
import { ArrowLeft, Check, Sparkles, Trophy, Lock } from 'lucide-react';

export function VotePage({
  eventId,
  onBack
}: {
  eventId: string;
  onBack: () => void;
}) {
  const [event, setEvent] = useState<EventEntity | null>(null);
  const [participants, setParticipants] = useState<Record<string, Participant>>({});
  const [specialVotes, setSpecialVotes] = useState<Record<string, SpecialVoteDefinition>>({});
  const [activeTab, setActiveTab] = useState<'official' | 'special'>('official');

  // Votos seleccionados localmente
  const [selectedSongPartId, setSelectedSongPartId] = useState<string | null>(null);
  const [selectedPerfPartId, setSelectedPerfPartId] = useState<string | null>(null);
  const [specialSelections, setSpecialSelections] = useState<Record<string, string>>({});
  
  const [hasVotedOfficial, setHasVotedOfficial] = useState(false);
  const [hasVotedSpecial, setHasVotedSpecial] = useState(false);
  const [submitting, setSubmitting] = useState(false);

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
    if (!eventId) return;

    if (localStorage.getItem(`voted_official_${eventId}`)) {
      setHasVotedOfficial(true);
    }
    if (localStorage.getItem(`voted_special_${eventId}`)) {
      setHasVotedSpecial(true);
    }

    const unsubEvents = EventService.onEventsChange((all) => {
      if (all[eventId]) setEvent(all[eventId]);
    });

    const unsubParts = EventService.onParticipantsChange(eventId, setParticipants);
    const unsubSpecials = EventService.onSpecialVotesChange(eventId, setSpecialVotes);

    return () => {
      unsubEvents();
      unsubParts();
      unsubSpecials();
    };
  }, [eventId]);

  const partList = Object.values(participants).filter(p => p.songConfirmed || p.songTitle);
  const specialList = Object.values(specialVotes);

  const isVotingOpen = event ? (event.votingOpen !== false) : true;

  const handleSubmitOfficialVote = async () => {
    if (!isVotingOpen) {
      alert('La votación está cerrada en este momento.');
      return;
    }
    if (!selectedSongPartId && !selectedPerfPartId) return;
    setSubmitting(true);

    try {
      if (selectedSongPartId && participants[selectedSongPartId]) {
        const p = participants[selectedSongPartId];
        await EventService.saveParticipant({
          ...p,
          votes: {
            song: (p.votes?.song || 0) + 1,
            perf: p.votes?.perf || 0
          }
        });
      }

      if (selectedPerfPartId && participants[selectedPerfPartId]) {
        const p = participants[selectedPerfPartId];
        await EventService.saveParticipant({
          ...p,
          votes: {
            song: p.votes?.song || 0,
            perf: (p.votes?.perf || 0) + 1
          }
        });
      }

      localStorage.setItem(`voted_official_${eventId}`, 'true');
      setHasVotedOfficial(true);
      alert('¡Voto oficial registrado con éxito!');
    } catch (e) {
      console.error(e);
      alert('Error enviando voto.');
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

    try {
      const vid = getVoterId();
      await EventService.castSpecialVote(eventId, vid, specialSelections);
      localStorage.setItem(`voted_special_${eventId}`, 'true');
      setHasVotedSpecial(true);
      alert('¡Votos especiales registrados con éxito!');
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
          <h1 className="font-display text-2xl tracking-wider text-micclub-gold">VOTACIÓN PÚBLICA</h1>
          <p className="text-xs text-micclub-text-muted">1 voto por dispositivo · Tiempo real</p>
        </div>
        <Badge variant={isVotingOpen ? 'purple' : 'gray'}>
          {isVotingOpen ? '🔴 VOTACIÓN ABIERTA' : '🔒 CERRADA'}
        </Badge>
      </div>

      {!isVotingOpen && (
        <Card className="border-micclub-red/50 bg-micclub-red/10 text-center py-4 mb-4">
          <div className="flex items-center justify-center gap-2 text-micclub-red font-bold text-sm mb-1">
            <Lock className="w-4 h-4" /> LA VOTACIÓN ESTÁ CERRADA
          </div>
          <p className="text-xs text-micclub-text-muted">
            Esperá a que el conductor del evento abra la votación oficial.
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
          🎤 Votación Oficial
        </button>
        <button
          onClick={() => setActiveTab('special')}
          className={`py-2 text-xs font-bold rounded-lg transition-all ${
            activeTab === 'special' 
              ? 'bg-micclub-purple text-white shadow-glow-purple' 
              : 'text-micclub-text-muted hover:text-white'
          }`}
        >
          ✨ Votaciones Especiales ({specialList.length})
        </button>
      </div>

      {/* TAB 1: OFICIAL */}
      {activeTab === 'official' && (
        <div className="flex flex-col gap-6">
          {hasVotedOfficial ? (
            <Card className="text-center py-8 border-micclub-emerald/40">
              <Check className="w-12 h-12 text-micclub-emerald mx-auto mb-2" />
              <h3 className="font-display text-xl text-white">¡YA EMITISTE TU VOTO!</h3>
              <p className="text-xs text-micclub-text-muted mt-1">
                Gracias por participar. Los resultados se revelarán en la pantalla del bar.
              </p>
            </Card>
          ) : (
            <>
              {/* Categoría A: Mejor Canción */}
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-micclub-gold mb-2 flex items-center gap-1.5">
                  <Trophy className="w-4 h-4" /> 1. Mejor Canción / Calidad Vocal
                </h3>
                <div className="flex flex-col gap-2">
                  {partList.map(p => (
                    <div 
                      key={`song_${p.id}`}
                      onClick={() => setSelectedSongPartId(p.id)}
                      className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                        selectedSongPartId === p.id 
                          ? 'bg-micclub-gold/15 border-micclub-gold shadow-glow-gold' 
                          : 'bg-micclub-card border-micclub-border hover:border-micclub-gold/40'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-sm text-white">{p.name}</div>
                        <div className="text-xs text-micclub-text-muted">{p.songTitle}</div>
                      </div>
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        selectedSongPartId === p.id ? 'bg-micclub-gold border-micclub-gold text-black' : 'border-micclub-border'
                      }`}>
                        {selectedSongPartId === p.id && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Categoría B: Mejor Performance */}
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-micclub-purple-light mb-2 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" /> 2. Mejor Performance & Actitud
                </h3>
                <div className="flex flex-col gap-2">
                  {partList.map(p => (
                    <div 
                      key={`perf_${p.id}`}
                      onClick={() => setSelectedPerfPartId(p.id)}
                      className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                        selectedPerfPartId === p.id 
                          ? 'bg-micclub-purple/15 border-micclub-purple shadow-glow-purple' 
                          : 'bg-micclub-card border-micclub-border hover:border-micclub-purple/40'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-sm text-white">{p.name}</div>
                        <div className="text-xs text-micclub-text-muted">{p.songTitle}</div>
                      </div>
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        selectedPerfPartId === p.id ? 'bg-micclub-purple border-micclub-purple text-white' : 'border-micclub-border'
                      }`}>
                        {selectedPerfPartId === p.id && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <Button
                variant="primary"
                size="lg"
                onClick={handleSubmitOfficialVote}
                disabled={submitting || !isVotingOpen || (!selectedSongPartId && !selectedPerfPartId)}
                className="w-full mt-2"
              >
                {submitting ? 'Enviando...' : 'CONFIRMAR Y EMITIR VOTOS'}
              </Button>
            </>
          )}
        </div>
      )}

      {/* TAB 2: VOTACIONES ESPECIALES */}
      {activeTab === 'special' && (
        <div className="flex flex-col gap-6">
          {hasVotedSpecial ? (
            <Card className="text-center py-8 border-micclub-purple/40">
              <Check className="w-12 h-12 text-micclub-purple-light mx-auto mb-2" />
              <h3 className="font-display text-xl text-white">¡VOTOS ESPECIALES REGISTRADOS!</h3>
              <p className="text-xs text-micclub-text-muted mt-1">
                Tus elecciones fueron enviadas con éxito para la votación temática de la noche.
              </p>
            </Card>
          ) : specialList.length === 0 ? (
            <Card className="text-center py-8">
              <p className="text-xs text-micclub-text-muted">
                No hay votaciones especiales activas creadas para este evento aún.
              </p>
            </Card>
          ) : (
            <>
              {specialList.map(vDef => (
                <Card key={vDef.id} className="border-micclub-purple/40">
                  <h3 className="font-display text-lg text-micclub-purple-light mb-3">
                    ✨ {vDef.title}
                  </h3>
                  {vDef.categories.map(cat => (
                    <div key={cat.id} className="mb-4">
                      <label className="text-xs font-bold uppercase tracking-wider text-micclub-gold block mb-2">
                        {cat.label}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {partList.map(p => (
                          <div
                            key={`${cat.id}_${p.id}`}
                            onClick={() => setSpecialSelections(prev => ({ ...prev, [cat.id]: p.name }))}
                            className={`p-2.5 rounded-lg border text-xs cursor-pointer truncate ${
                              specialSelections[cat.id] === p.name
                                ? 'bg-micclub-purple/20 border-micclub-purple text-white font-bold shadow-glow-purple'
                                : 'bg-micclub-card2 border-micclub-border text-micclub-text-muted hover:border-micclub-purple/40'
                            }`}
                          >
                            {p.name}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </Card>
              ))}

              <Button
                variant="purple"
                size="lg"
                onClick={handleSubmitSpecialVote}
                disabled={submitting || !isVotingOpen || Object.keys(specialSelections).length === 0}
                className="w-full mt-2"
              >
                {submitting ? 'Enviando...' : 'CONFIRMAR VOTOS ESPECIALES'}
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
