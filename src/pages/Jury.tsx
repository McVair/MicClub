import React, { useState, useEffect } from 'react';
import { Card, Button, Badge } from '@/design-system';
import { EventService, V2_READ_ONLY_MODE } from '@/services/firebase/firebase';
import { Participant } from '@/types';
import { ReadOnlyBanner } from '@/components/ReadOnlyBanner';
import { ArrowLeft, Check, Sparkles, Music, Megaphone, CheckCircle2 } from 'lucide-react';

// Obtener o inicializar ID único persistente para este navegador de jurado
const getJurorId = () => {
  let id = localStorage.getItem('jury_id');
  if (!id) {
    id = 'j_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    localStorage.setItem('jury_id', id);
  }
  return id;
};

export function JuryPage({
  eventId,
  onBack
}: {
  eventId: string;
  onBack: () => void;
}) {
  const [participants, setParticipants] = useState<Record<string, Participant>>({});
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const [jurorId] = useState<string>(getJurorId());

  // Rúbrica oficial (1 a 10 cada criterio)
  const [songScores, setSongScores] = useState({ afinacion: 7, emocional: 7, conexion: 7, tematica: 7 });
  const [perfScores, setPerfScores] = useState({ vestuario: 7, actitud: 7 });
  const [hinchadaScores, setHinchadaScores] = useState({ pancartas: 7, energia: 7 });
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!eventId) return;
    const unsub = EventService.onParticipantsChange(eventId, (parts) => {
      setParticipants(parts);
      if (!selectedPartId && Object.keys(parts).length > 0) {
        const firstWithSong = Object.values(parts).find(p => p.songConfirmed || p.songTitle);
        setSelectedPartId(firstWithSong ? firstWithSong.id : Object.keys(parts)[0]);
      }
    });
    return () => unsub();
  }, [eventId]);

  const partList = Object.values(participants).filter(p => p.songConfirmed || p.songTitle);
  const currentPart = selectedPartId ? participants[selectedPartId] : null;

  // Cargar puntajes previos de este jurado cuando cambia el participante seleccionado
  useEffect(() => {
    if (!currentPart || !jurorId) return;

    const prevSong = currentPart.juryScores?.song?.[jurorId] || {};
    const prevPerf = currentPart.juryScores?.perf?.[jurorId] || {};
    const prevHinchada = currentPart.juryScores?.hinchada?.[jurorId] || {};

    if (Object.keys(prevSong).length > 0) {
      setSongScores({
        afinacion: parseInt(prevSong.afinacion) || 7,
        emocional: parseInt(prevSong.emocional) || 7,
        conexion: parseInt(prevSong.conexion) || 7,
        tematica: parseInt(prevSong.tematica) || 7
      });
    }

    if (Object.keys(prevPerf).length > 0) {
      setPerfScores({
        vestuario: parseInt(prevPerf.vestuario) || 7,
        actitud: parseInt(prevPerf.actitud) || 7
      });
    }

    if (Object.keys(prevHinchada).length > 0) {
      setHinchadaScores({
        pancartas: parseInt(prevHinchada.pancartas) || 7,
        energia: parseInt(prevHinchada.energia) || 7
      });
    }
  }, [selectedPartId, currentPart]);

  const totalSong = Object.values(songScores).reduce((a, b) => a + b, 0);
  const totalPerf = Object.values(perfScores).reduce((a, b) => a + b, 0);
  const totalHinchada = Object.values(hinchadaScores).reduce((a, b) => a + b, 0);
  const totalGeneral = totalSong + totalPerf + totalHinchada;

  const handleSubmitScores = async () => {
    if (V2_READ_ONLY_MODE || !currentPart) return;
    setSubmitting(true);
    setSuccessMsg(null);

    try {
      await EventService.submitJurorScores(eventId, jurorId, currentPart.id, {
        song: songScores,
        perf: perfScores,
        hinchada: hinchadaScores
      });
      setSuccessMsg(`✅ ¡Calificación guardada para ${currentPart.name}! (${totalGeneral} pts)`);
      setTimeout(() => setSuccessMsg(null), 3500);
    } catch (e) {
      console.error(e);
      alert('Error guardando calificación.');
    } finally {
      setSubmitting(false);
    }
  };

  const isAlreadyScored = (p: Participant) => {
    return !!(
      p.juryScores?.song?.[jurorId] ||
      p.juryScores?.perf?.[jurorId] ||
      p.juryScores?.hinchada?.[jurorId]
    );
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
          <h1 className="font-display text-2xl tracking-wider text-micclub-gold">PANEL DE JURADO</h1>
          <p className="text-xs text-micclub-text-muted">Rúbrica oficial (1 a 10) · Multi-jurado concurrente</p>
        </div>
        <Badge variant="emerald">JURADO OFICIAL</Badge>
      </div>

      <ReadOnlyBanner className="mb-4" />

      {successMsg && (
        <div className="mb-4 p-3 bg-emerald-500/20 border border-emerald-500/50 rounded-xl text-xs text-emerald-300 font-bold text-center">
          {successMsg}
        </div>
      )}

      {/* Selector Horizontal de Cantantes */}
      <div className="mb-6">
        <label className="text-[11px] font-bold uppercase tracking-wider text-micclub-text-muted block mb-2">
          Seleccionar cantante a calificar:
        </label>
        <div className="flex gap-2 overflow-x-auto pb-3 scrollbar-none">
          {partList.map(p => {
            const scored = isAlreadyScored(p);
            const isSelected = selectedPartId === p.id;
            return (
              <button
                key={p.id}
                onClick={() => setSelectedPartId(p.id)}
                className={`flex-shrink-0 px-3 py-2 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'bg-micclub-gold/20 border-micclub-gold text-white shadow-glow-gold'
                    : 'bg-micclub-card border-micclub-border text-micclub-text-muted hover:border-micclub-gold/40'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-xs truncate max-w-[110px]">{p.name}</span>
                  {scored && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />}
                </div>
                <div className="text-[10px] text-micclub-text-dim truncate max-w-[120px]">
                  {p.songTitle || 'En vivo'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {currentPart ? (
        <div className="flex flex-col gap-5">
          <Card className="border-micclub-gold/40 bg-gradient-to-r from-micclub-card to-micclub-card2 flex items-center justify-between">
            <div>
              <div className="text-[10px] text-micclub-gold font-bold uppercase tracking-wider">Cantante en evaluación:</div>
              <div className="text-lg font-bold text-white mt-0.5">{currentPart.name}</div>
              <div className="text-xs text-micclub-text-muted italic">"{currentPart.songTitle || 'Pista oficial'}"</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-micclub-text-dim uppercase">Total Otorgado</div>
              <div className="font-display text-2xl text-micclub-gold font-bold">{totalGeneral} <span className="text-xs font-normal text-micclub-text-dim">pts</span></div>
            </div>
          </Card>

          {/* RÚBRICA 1: CALIDAD VOCAL Y CANCIÓN (Max 40 pts) */}
          <Card className="border-micclub-gold/30">
            <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-gold mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5"><Music className="w-4 h-4" /> 1. Canción & Vocal</span>
              <span className="font-display text-sm">{totalSong} / 40 pts</span>
            </h3>
            <div className="flex flex-col gap-4">
              {[
                { key: 'afinacion', label: 'Afinación & Tono', desc: 'Precisión tonal y entonación' },
                { key: 'emocional', label: 'Interp. Emocional', desc: 'Transmisión de sentimiento' },
                { key: 'conexion', label: 'Conexión con el Público', desc: 'Energía y respuesta' },
                { key: 'tematica', label: 'Coherencia Temática', desc: 'Adecuación al evento' },
              ].map(c => {
                const currentVal = songScores[c.key as keyof typeof songScores];
                return (
                  <div key={c.key} className="flex flex-col gap-1.5 pb-2 border-b border-micclub-border/40 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white">{c.label}</span>
                      <span className="font-display text-sm text-micclub-gold font-bold">{currentVal} / 10</span>
                    </div>
                    <div className="grid grid-cols-10 gap-1">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(val => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setSongScores(prev => ({ ...prev, [c.key]: val }))}
                          className={`h-7 rounded text-[11px] font-bold border transition-all ${
                            currentVal === val
                              ? 'bg-micclub-gold text-black border-micclub-gold shadow-glow-gold'
                              : 'bg-micclub-card2 text-micclub-text-muted border-micclub-border hover:border-micclub-gold/40'
                          }`}
                        >
                          {val}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* RÚBRICA 2: PERFORMANCE & ACTITUD (Max 20 pts) */}
          <Card className="border-micclub-purple/40">
            <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-purple-light mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5"><Sparkles className="w-4 h-4" /> 2. Performance & Look</span>
              <span className="font-display text-sm">{totalPerf} / 20 pts</span>
            </h3>
            <div className="flex flex-col gap-4">
              {[
                { key: 'vestuario', label: 'Vestuario & Look', desc: 'Originalidad y estilo' },
                { key: 'actitud', label: 'Actitud Escénica', desc: 'Seguridad y soltura' },
              ].map(c => {
                const currentVal = perfScores[c.key as keyof typeof perfScores];
                return (
                  <div key={c.key} className="flex flex-col gap-1.5 pb-2 border-b border-micclub-border/40 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white">{c.label}</span>
                      <span className="font-display text-sm text-micclub-purple-light font-bold">{currentVal} / 10</span>
                    </div>
                    <div className="grid grid-cols-10 gap-1">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(val => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setPerfScores(prev => ({ ...prev, [c.key]: val }))}
                          className={`h-7 rounded text-[11px] font-bold border transition-all ${
                            currentVal === val
                              ? 'bg-micclub-purple text-white border-micclub-purple shadow-glow-purple'
                              : 'bg-micclub-card2 text-micclub-text-muted border-micclub-border hover:border-micclub-purple/40'
                          }`}
                        >
                          {val}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* RÚBRICA 3: HINCHADA & MESA (Max 20 pts) */}
          <Card className="border-teal-500/40">
            <h3 className="text-xs font-bold uppercase tracking-wider text-teal-400 mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5"><Megaphone className="w-4 h-4" /> 3. Hinchada & Mesa</span>
              <span className="font-display text-sm">{totalHinchada} / 20 pts</span>
            </h3>
            <div className="flex flex-col gap-4">
              {[
                { key: 'pancartas', label: 'Pancartas & Presencia', desc: 'Presencia visual de la mesa' },
                { key: 'energia', label: 'Energía Grupal', desc: 'Aliento y entusiasmo' },
              ].map(c => {
                const currentVal = hinchadaScores[c.key as keyof typeof hinchadaScores];
                return (
                  <div key={c.key} className="flex flex-col gap-1.5 pb-2 border-b border-micclub-border/40 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white">{c.label}</span>
                      <span className="font-display text-sm text-teal-400 font-bold">{currentVal} / 10</span>
                    </div>
                    <div className="grid grid-cols-10 gap-1">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(val => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setHinchadaScores(prev => ({ ...prev, [c.key]: val }))}
                          className={`h-7 rounded text-[11px] font-bold border transition-all ${
                            currentVal === val
                              ? 'bg-teal-500 text-black border-teal-500 shadow-lg'
                              : 'bg-micclub-card2 text-micclub-text-muted border-micclub-border hover:border-teal-500/40'
                          }`}
                        >
                          {val}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Button
            variant="primary"
            size="lg"
            onClick={handleSubmitScores}
            disabled={V2_READ_ONLY_MODE || submitting}
            className="w-full mt-2 shadow-glow-gold"
          >
            {V2_READ_ONLY_MODE ? 'SOLO LECTURA · EDICIÓN DESHABILITADA' : submitting ? 'GUARDANDO...' : isAlreadyScored(currentPart) ? 'ACTUALIZAR CALIFICACIÓN' : 'ENVIAR CALIFICACIÓN OFICIAL'}
          </Button>
        </div>
      ) : (
        <Card className="text-center py-10">
          <p className="text-xs text-micclub-text-muted">
            No hay participantes con canción confirmada en este evento aún.
          </p>
        </Card>
      )}
    </div>
  );
}
export default JuryPage;
