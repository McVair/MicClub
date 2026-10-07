import React, { useState, useEffect } from 'react';
import { Card, Button, Badge } from '@/design-system';
import { EventService } from '@/services/firebase/firebase';
import { Participant } from '@/types';
import { ArrowLeft, Lock, Star, Check } from 'lucide-react';

export function JuryPage({
  eventId,
  onBack
}: {
  eventId: string;
  onBack: () => void;
}) {
  const [participants, setParticipants] = useState<Record<string, Participant>>({});
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);

  // Scores state
  const [songScores, setSongScores] = useState({ afinacion: 3, emocional: 3, conexion: 3, tematica: 3 });
  const [perfScores, setPerfScores] = useState({ vestuario: 3, actitud: 3 });
  const [hinchadaScores, setHinchadaScores] = useState({ pancartas: 3, energia: 3 });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!eventId) return;
    const unsub = EventService.onParticipantsChange(eventId, (parts) => {
      setParticipants(parts);
      if (!selectedPartId && Object.keys(parts).length > 0) {
        setSelectedPartId(Object.keys(parts)[0]);
      }
    });
    return () => unsub();
  }, [eventId]);

  const partList = Object.values(participants).filter(p => p.songConfirmed || p.songTitle);
  const currentPart = selectedPartId ? participants[selectedPartId] : null;

  const totalScore = 
    Object.values(songScores).reduce((a, b) => a + b, 0) +
    Object.values(perfScores).reduce((a, b) => a + b, 0) +
    Object.values(hinchadaScores).reduce((a, b) => a + b, 0);

  const handleSubmitScores = async () => {
    if (!currentPart) return;
    setSubmitting(true);

    try {
      await EventService.saveParticipant({
        ...currentPart,
        juryScores: {
          song: songScores,
          perf: perfScores,
          hinchada: hinchadaScores
        }
      });
      alert(`Calificación enviada para ${currentPart.name}!`);
    } catch (e) {
      console.error(e);
      alert('Error guardando calificación.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-6 pb-24">
      <button 
        onClick={onBack}
        className="flex items-center gap-1.5 text-xs text-micclub-text-muted hover:text-micclub-gold mb-4 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Volver al Inicio
      </button>

      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="font-display text-2xl tracking-wider text-micclub-gold">PANEL DE JURADO</h1>
          <p className="text-xs text-micclub-text-muted">Rúbrica oficial de evaluación</p>
        </div>
        <Badge variant="emerald">JURADO EN VIVO</Badge>
      </div>

      {/* Selector Horizontal de Cantantes */}
      <div className="flex gap-2 overflow-x-auto pb-3 mb-6 scrollbar-none">
        {partList.map(p => (
          <button
            key={p.id}
            onClick={() => setSelectedPartId(p.id)}
            className={`flex-shrink-0 px-3 py-2 rounded-xl border text-left transition-all ${
              selectedPartId === p.id
                ? 'bg-micclub-gold/20 border-micclub-gold text-white shadow-glow-gold'
                : 'bg-micclub-card border-micclub-border text-micclub-text-muted hover:border-micclub-gold/40'
            }`}
          >
            <div className="font-bold text-xs truncate max-w-[120px]">{p.name}</div>
            <div className="text-[10px] text-micclub-text-dim truncate max-w-[120px]">{p.songTitle}</div>
          </button>
        ))}
      </div>

      {currentPart ? (
        <div className="flex flex-col gap-4">
          <Card className="border-micclub-gold/40 bg-gradient-to-r from-micclub-card to-micclub-card2">
            <div className="text-xs text-micclub-gold font-bold uppercase tracking-wider">Evaluando a:</div>
            <div className="text-lg font-bold text-white mt-0.5">{currentPart.name}</div>
            <div className="text-xs text-micclub-text-muted">Canción: {currentPart.songTitle}</div>
          </Card>

          {/* Rúbrica 1: Calidad Vocal */}
          <Card>
            <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-gold mb-3 flex items-center justify-between">
              <span>🎵 Calidad Vocal & Canción</span>
              <span className="font-display text-base">{Object.values(songScores).reduce((a, b) => a + b, 0)} pts</span>
            </h3>
            <div className="flex flex-col gap-3">
              {[
                { key: 'afinacion', label: 'Afinación & Tono' },
                { key: 'emocional', label: 'Interpretación Emocional' },
                { key: 'conexion', label: 'Conexión con el Público' },
                { key: 'tematica', label: 'Coherencia Temática' },
              ].map(c => (
                <div key={c.key} className="flex items-center justify-between">
                  <span className="text-xs text-micclub-text">{c.label}</span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map(val => (
                      <button
                        key={val}
                        onClick={() => setSongScores(prev => ({ ...prev, [c.key]: val }))}
                        className={`w-7 h-7 rounded-lg text-xs font-bold border transition-all ${
                          songScores[c.key as keyof typeof songScores] === val
                            ? 'bg-micclub-gold text-black border-micclub-gold shadow-glow-gold'
                            : 'bg-micclub-card2 text-micclub-text-muted border-micclub-border'
                        }`}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Rúbrica 2: Performance */}
          <Card>
            <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-purple-light mb-3 flex items-center justify-between">
              <span>✨ Actitud Escénica & Look</span>
              <span className="font-display text-base">{Object.values(perfScores).reduce((a, b) => a + b, 0)} pts</span>
            </h3>
            <div className="flex flex-col gap-3">
              {[
                { key: 'vestuario', label: 'Vestuario & Originalidad' },
                { key: 'actitud', label: 'Seguridad en Escenario' },
              ].map(c => (
                <div key={c.key} className="flex items-center justify-between">
                  <span className="text-xs text-micclub-text">{c.label}</span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map(val => (
                      <button
                        key={val}
                        onClick={() => setPerfScores(prev => ({ ...prev, [c.key]: val }))}
                        className={`w-7 h-7 rounded-lg text-xs font-bold border transition-all ${
                          perfScores[c.key as keyof typeof perfScores] === val
                            ? 'bg-micclub-purple text-white border-micclub-purple shadow-glow-purple'
                            : 'bg-micclub-card2 text-micclub-text-muted border-micclub-border'
                        }`}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Rúbrica 3: Hinchada */}
          <Card>
            <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-emerald mb-3 flex items-center justify-between">
              <span>📣 Hinchada & Mesa</span>
              <span className="font-display text-base">{Object.values(hinchadaScores).reduce((a, b) => a + b, 0)} pts</span>
            </h3>
            <div className="flex flex-col gap-3">
              {[
                { key: 'pancartas', label: 'Pancartas & Presencia Visual' },
                { key: 'energia', label: 'Energía Grupal & Entusiasmo' },
              ].map(c => (
                <div key={c.key} className="flex items-center justify-between">
                  <span className="text-xs text-micclub-text">{c.label}</span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map(val => (
                      <button
                        key={val}
                        onClick={() => setHinchadaScores(prev => ({ ...prev, [c.key]: val }))}
                        className={`w-7 h-7 rounded-lg text-xs font-bold border transition-all ${
                          hinchadaScores[c.key as keyof typeof hinchadaScores] === val
                            ? 'bg-micclub-emerald text-white border-micclub-emerald shadow-glow-emerald'
                            : 'bg-micclub-card2 text-micclub-text-muted border-micclub-border'
                        }`}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Button
            variant="primary"
            size="lg"
            onClick={handleSubmitScores}
            disabled={submitting}
            className="w-full mt-2 flex items-center justify-center gap-2"
          >
            <Lock className="w-4 h-4" />
            {submitting ? 'Guardando...' : `BLOQUEAR Y ENVIAR NOTAS (${totalScore} PTS)`}
          </Button>
        </div>
      ) : (
        <Card className="text-center py-10">
          <p className="text-xs text-micclub-text-muted">No hay participantes disponibles para calificar.</p>
        </Card>
      )}
    </div>
  );
}
