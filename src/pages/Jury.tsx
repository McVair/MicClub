import React, { useState, useEffect } from 'react';
import { EventService } from '@/services/firebase/firebase';
import { Participant } from '@/types';
import { getPerformerPhoto, getMockPerformersIfEmpty } from '@/utils/stitchAssets';
import { ArrowLeft, Check, CheckCircle2 } from 'lucide-react';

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

  const rawPartList = Object.values(participants)
    .filter(p => p.songConfirmed || p.songTitle)
    .sort((a, b) => (a.turnOrder || 99) - (b.turnOrder || 99));

  const partList = getMockPerformersIfEmpty(rawPartList);

  const currentPart = selectedPartId ? participants[selectedPartId] : null;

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
    if (!currentPart) return;
    setSubmitting(true);
    setSuccessMsg(null);

    try {
      await EventService.submitJurorScores(eventId, jurorId, currentPart.id, {
        song: songScores,
        perf: perfScores,
        hinchada: hinchadaScores
      });
      setSuccessMsg(`¡Calificación transmitida para ${currentPart.name}! (${totalGeneral} pts)`);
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

  const adjustScore = (
    category: 'song' | 'perf' | 'hinchada',
    criterion: string,
    delta: number
  ) => {
    if (category === 'song') {
      setSongScores(prev => ({
        ...prev,
        [criterion]: Math.max(1, Math.min(10, ((prev as any)[criterion] || 7) + delta))
      }));
    } else if (category === 'perf') {
      setPerfScores(prev => ({
        ...prev,
        [criterion]: Math.max(1, Math.min(10, ((prev as any)[criterion] || 7) + delta))
      }));
    } else {
      setHinchadaScores(prev => ({
        ...prev,
        [criterion]: Math.max(1, Math.min(10, ((prev as any)[criterion] || 7) + delta))
      }));
    }
  };

  return (
    <div className="relative w-full max-w-4xl mx-auto px-4 py-6 pb-40 text-on-surface">
      {/* Ambient background glow */}
      <div className="absolute -top-12 left-1/4 w-96 h-96 bg-primary/15 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute top-1/3 -right-20 w-80 h-80 bg-purple-light/15 rounded-full blur-[140px] pointer-events-none"></div>

      {/* Back button */}
      <button 
        onClick={onBack}
        className="flex items-center gap-1.5 text-xs text-text-medium hover:text-primary mb-4 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Volver al Escenario
      </button>

      {/* Operational Status Bar */}
      <section className="w-full flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-2xl bg-surface-1 border border-border-gold shadow-xl mb-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3 pr-4 border-r border-outline-variant/30">
            <div className="w-10 h-10 rounded-full bg-surface-2 flex items-center justify-center text-primary shadow-[0_0_12px_rgba(223,172,74,0.25)]">
              <span className="material-symbols-outlined text-[22px]">gavel</span>
            </div>
            <div>
              <span className="font-label-sm text-[10px] uppercase tracking-wider text-text-medium block">Puesto Asignado</span>
              <span className="font-headline-sm text-base text-text-high tracking-wide">
                JURADO CALIFICADOR • TOKEN #{jurorId.slice(-4).toUpperCase()}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-2 border border-outline-variant/30">
            <span className="material-symbols-outlined text-primary text-[18px]">verified</span>
            <span className="font-body-sm-bold text-xs text-on-surface">Certamen Oficial en Escenario</span>
          </div>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-2 border border-outline-variant/30">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-tertiary opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-tertiary"></span>
          </span>
          <span className="font-label-numeric-sm text-xs uppercase text-tertiary tracking-wider font-bold">
            Sincronización RTDB • En Línea
          </span>
        </div>
      </section>

      {/* Turn Order Slider / Participant Chips */}
      <section className="w-full flex flex-col gap-2 mb-6">
        <div className="flex items-center justify-between">
          <span className="font-label-sm text-xs uppercase tracking-wider text-text-medium">
            Orden de Salida • Seleccionar Participante
          </span>
          <span className="font-label-numeric-sm text-xs text-primary font-bold">
            {partList.filter(isAlreadyScored).length} / {partList.length} EVALUADOS
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {partList.map((p, idx) => {
            const isSelected = selectedPartId === p.id;
            const scored = isAlreadyScored(p);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPartId(p.id)}
                className={`flex items-center gap-2.5 p-2.5 rounded-xl transition-all text-left border ${
                  isSelected
                    ? 'bg-surface-2 border-primary shadow-[0_0_20px_rgba(223,172,74,0.35)] ring-1 ring-primary'
                    : scored
                    ? 'bg-surface-1/90 border-tertiary/40'
                    : 'bg-surface-1/60 border-outline-variant/20 hover:bg-surface-2'
                }`}
              >
                <span className="font-label-numeric-md text-sm text-text-medium font-bold">
                  #{idx + 1}
                </span>
                <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 bg-surface-2 flex items-center justify-center border border-outline-variant/30">
                  <img 
                    className="w-full h-full object-cover" 
                    src={getPerformerPhoto(p, idx)} 
                    alt={p.name} 
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span className="font-body-sm-bold text-xs text-text-high truncate">{p.name}</span>
                    {scored && <CheckCircle2 className="w-3.5 h-3.5 text-tertiary shrink-0" />}
                  </div>
                  <span className="font-label-sm text-[10px] text-text-medium truncate block">
                    {p.songTitle || 'A confirmar'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Participant Hero Spotlight Card */}
      {currentPart && (
        <section className="w-full rounded-2xl bg-surface-1 border border-border-gold shadow-2xl p-5 mb-6 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-transparent to-purple-light/10 pointer-events-none"></div>
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <div className="relative w-20 h-20 rounded-2xl overflow-hidden shrink-0 shadow-[0_0_24px_rgba(223,172,74,0.35)] border-2 border-primary bg-surface-2 flex items-center justify-center">
                <img 
                  className="w-full h-full object-cover" 
                  src={getPerformerPhoto(currentPart, 1)} 
                  alt={currentPart.name} 
                />
                <div className="absolute bottom-1 right-1 bg-surface-container-lowest/80 px-1 py-0.2 rounded text-[9px] font-label-numeric-sm text-primary font-bold">
                  LIVE
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-primary/20 text-primary font-label-sm text-[10px] uppercase tracking-wider font-bold">
                    Participante en Calificación
                  </span>
                  <span className="px-2 py-0.5 rounded bg-surface-2 text-text-medium font-label-numeric-sm text-[11px]">
                    Mesa {currentPart.tableNumber || 'S/N'}
                  </span>
                </div>
                <h1 className="font-headline-lg text-3xl text-text-high tracking-wide m-0">
                  {currentPart.name}
                </h1>
                <div className="flex items-center gap-2 text-primary font-body-sm text-xs">
                  <span className="material-symbols-outlined text-[18px] text-podium-gold">music_note</span>
                  <span className="font-body-md-bold text-gold-light italic">
                    "{currentPart.songTitle || 'Canción a confirmar'}"
                  </span>
                </div>
              </div>
            </div>

            {/* Total Points Badge */}
            <div className="flex flex-col items-center justify-center p-3.5 rounded-2xl bg-surface-2 border border-border-gold shrink-0 text-center">
              <span className="font-label-sm text-[10px] text-text-medium uppercase tracking-wider">
                TOTAL RÚBRICA
              </span>
              <span className="font-label-numeric-lg text-3xl text-primary font-bold drop-shadow-[0_0_12px_rgba(223,172,74,0.5)]">
                {totalGeneral}
              </span>
              <span className="font-label-sm text-[10px] text-text-low">DE 80 PTS MAX</span>
            </div>
          </div>
        </section>
      )}

      {successMsg && (
        <div className="mb-6 p-4 bg-emerald-500/20 border border-emerald-500/50 rounded-xl text-xs text-emerald-300 font-bold text-center shadow-lg">
          {successMsg}
        </div>
      )}

      {/* Main Scoring Rubrics (3 Cards) */}
      <div className="flex flex-col gap-6">
        {/* Rubric 1: Calidad Vocal & Canción (4 criterios = max 40 pts) */}
        <div className="rounded-2xl bg-surface-1 p-5 shadow-xl border border-outline-variant/30 flex flex-col gap-4">
          <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-surface-2 flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-[22px]">graphic_eq</span>
              </div>
              <div>
                <h2 className="font-headline-md text-lg text-text-high tracking-wide m-0 uppercase">
                  1. Calidad Vocal & Canción
                </h2>
                <span className="font-body-sm text-xs text-text-medium">Afinación, expresividad acústica y técnica</span>
              </div>
            </div>
            <span className="font-label-numeric-lg text-lg text-podium-gold font-bold">
              {totalSong} / 40 PTS
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { id: 'afinacion', label: 'Afinación y Timbre', desc: 'Precisión tonal y estabilidad' },
              { id: 'emocional', label: 'Interpretación Emocional', desc: 'Transmisión y sentimiento' },
              { id: 'conexion', label: 'Conexión con la Canción', desc: 'Apropiación del tema' },
              { id: 'tematica', label: 'Dificultad Técnica', desc: 'Rango y exigencia vocal' },
            ].map(crit => (
              <div key={crit.id} className="p-3 rounded-xl bg-surface-2 flex items-center justify-between border border-outline-variant/20">
                <div className="min-w-0 pr-2">
                  <div className="font-body-sm-bold text-xs text-text-high truncate">{crit.label}</div>
                  <div className="font-body-sm text-[10px] text-text-medium truncate">{crit.desc}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => adjustScore('song', crit.id, -1)}
                    className="w-8 h-8 rounded-lg bg-surface-container-high hover:bg-surface-bright flex items-center justify-center font-bold text-text-high active:scale-95"
                  >
                    -
                  </button>
                  <span className="font-label-numeric-md text-base text-primary w-6 text-center font-bold">
                    {(songScores as any)[crit.id]}
                  </span>
                  <button
                    type="button"
                    onClick={() => adjustScore('song', crit.id, 1)}
                    className="w-8 h-8 rounded-lg bg-surface-container-high hover:bg-surface-bright flex items-center justify-center font-bold text-text-high active:scale-95"
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Rubric 2: Actitud Escénica & Performance (2 criterios = max 20 pts) */}
        <div className="rounded-2xl bg-surface-1 p-5 shadow-xl border border-outline-variant/30 flex flex-col gap-4">
          <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-secondary-container/30 flex items-center justify-center text-purple-light">
                <span className="material-symbols-outlined text-[22px]">star</span>
              </div>
              <div>
                <h2 className="font-headline-md text-lg text-text-high tracking-wide m-0 uppercase">
                  2. Actitud Escénica & Performance
                </h2>
                <span className="font-body-sm text-xs text-text-medium">Presencia, vestuario, soltura y desplante</span>
              </div>
            </div>
            <span className="font-label-numeric-lg text-lg text-purple-light font-bold">
              {totalPerf} / 20 PTS
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { id: 'actitud', label: 'Presencia & Dominio Escénico', desc: 'Uso del escenario y carisma' },
              { id: 'vestuario', label: 'Vestuario & Look de Concierto', desc: 'Producción estética y estilo' },
            ].map(crit => (
              <div key={crit.id} className="p-3 rounded-xl bg-surface-2 flex items-center justify-between border border-outline-variant/20">
                <div className="min-w-0 pr-2">
                  <div className="font-body-sm-bold text-xs text-text-high truncate">{crit.label}</div>
                  <div className="font-body-sm text-[10px] text-text-medium truncate">{crit.desc}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => adjustScore('perf', crit.id, -1)}
                    className="w-8 h-8 rounded-lg bg-surface-container-high hover:bg-surface-bright flex items-center justify-center font-bold text-text-high active:scale-95"
                  >
                    -
                  </button>
                  <span className="font-label-numeric-md text-base text-purple-light w-6 text-center font-bold">
                    {(perfScores as any)[crit.id]}
                  </span>
                  <button
                    type="button"
                    onClick={() => adjustScore('perf', crit.id, 1)}
                    className="w-8 h-8 rounded-lg bg-surface-container-high hover:bg-surface-bright flex items-center justify-center font-bold text-text-high active:scale-95"
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Rubric 3: Hinchada & Mesa (2 criterios = max 20 pts) */}
        <div className="rounded-2xl bg-surface-1 p-5 shadow-xl border border-outline-variant/30 flex flex-col gap-4">
          <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-surface-2 flex items-center justify-center text-tertiary">
                <span className="material-symbols-outlined text-[22px]">groups</span>
              </div>
              <div>
                <h2 className="font-headline-md text-lg text-text-high tracking-wide m-0 uppercase">
                  3. Hinchada & Mesa del Participante
                </h2>
                <span className="font-body-sm text-xs text-text-medium">Pancartas, cánticos, ovación y apoyo de mesa</span>
              </div>
            </div>
            <span className="font-label-numeric-lg text-lg text-tertiary font-bold">
              {totalHinchada} / 20 PTS
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { id: 'pancartas', label: 'Pancartas, Cotillón & Apoyo', desc: 'Decoración y banderas de mesa' },
              { id: 'energia', label: 'Energía Grupal & Cánticos', desc: 'Ovación y aplausos durante el tema' },
            ].map(crit => (
              <div key={crit.id} className="p-3 rounded-xl bg-surface-2 flex items-center justify-between border border-outline-variant/20">
                <div className="min-w-0 pr-2">
                  <div className="font-body-sm-bold text-xs text-text-high truncate">{crit.label}</div>
                  <div className="font-body-sm text-[10px] text-text-medium truncate">{crit.desc}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => adjustScore('hinchada', crit.id, -1)}
                    className="w-8 h-8 rounded-lg bg-surface-container-high hover:bg-surface-bright flex items-center justify-center font-bold text-text-high active:scale-95"
                  >
                    -
                  </button>
                  <span className="font-label-numeric-md text-base text-tertiary w-6 text-center font-bold">
                    {(hinchadaScores as any)[crit.id]}
                  </span>
                  <button
                    type="button"
                    onClick={() => adjustScore('hinchada', crit.id, 1)}
                    className="w-8 h-8 rounded-lg bg-surface-container-high hover:bg-surface-bright flex items-center justify-center font-bold text-text-high active:scale-95"
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Floating Bottom Submit Drawer */}
      <aside className="fixed bottom-20 left-0 right-0 z-40 max-w-xl mx-auto px-4">
        <div className="w-full rounded-2xl bg-surface-1/95 backdrop-blur-xl p-4 shadow-[0_20px_40px_-8px_rgba(0,0,0,0.95)] border border-border-gold flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="font-body-sm-bold text-xs text-text-high">
              Participante: <strong className="text-primary">{currentPart?.name || 'Seleccionar'}</strong>
            </span>
            <span className="font-label-numeric-md text-sm text-gold-light font-bold">
              Total: {totalGeneral} pts
            </span>
          </div>

          <button
            disabled={submitting || !currentPart}
            onClick={handleSubmitScores}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-gold-light via-primary to-gold-dark text-on-primary font-headline-sm text-base uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(223,172,74,0.5)] active:scale-[0.98] transition-transform disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[20px] font-bold">gavel</span>
            <span>{submitting ? 'GUARDANDO CALIFICACIÓN...' : 'GUARDAR CALIFICACIÓN OFICIAL'}</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
export default JuryPage;
