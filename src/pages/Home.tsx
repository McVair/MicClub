import React, { useState, useEffect } from 'react';
import { Card, Button, Badge } from '@/design-system';
import { EventService } from '@/services/firebase/firebase';
import { EventEntity, Participant } from '@/types';
import { computeEventScores } from '@/modules/scoring/engine';
import { Trophy, Mic, Vote, Shield, Sparkles } from 'lucide-react';

export function HomePage({
  onNavigate,
  selectedEventId,
  onSelectEvent
}: {
  onNavigate: (page: string) => void;
  selectedEventId: string;
  onSelectEvent: (id: string) => void;
}) {
  const [events, setEvents] = useState<Record<string, EventEntity>>({});
  const [participants, setParticipants] = useState<Record<string, Participant>>({});

  useEffect(() => {
    const unsub = EventService.onEventsChange((all) => {
      setEvents(all);
      if ((!selectedEventId || selectedEventId === 'default' || !all[selectedEventId]) && Object.keys(all).length > 0) {
        onSelectEvent(Object.keys(all)[0]);
      }
    });
    return () => unsub();
  }, [selectedEventId]);

  useEffect(() => {
    if (!selectedEventId) return;
    const unsub = EventService.onParticipantsChange(selectedEventId, (parts) => {
      setParticipants(parts);
    });
    return () => unsub();
  }, [selectedEventId]);

  const activeEvent = events[selectedEventId] || Object.values(events)[0] || {
    id: 'default',
    name: 'Mic Club · Noche de Gala',
    date: 'En vivo',
    capacity: 50,
    status: 'live'
  };

  const partList = Object.values(participants);
  const scoresMap = computeEventScores(partList);
  const ranked = [...partList].sort((a, b) => (scoresMap[b.id]?.totalScore || 0) - (scoresMap[a.id]?.totalScore || 0));

  const top3 = ranked.slice(0, 3);
  const restRank = ranked.slice(3, 10);

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 pb-28">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-3xl tracking-widest gold-gradient-text">MIC CLUB</h1>
          <p className="text-xs text-micclub-text-muted">Las Alas de Mi Voz · Karaoke Gamificado</p>
        </div>
        <Badge variant={activeEvent.status === 'live' ? 'emerald' : 'gold'}>
          🔴 {activeEvent.status === 'live' ? 'EN VIVO' : 'PRÓXIMO'}
        </Badge>
      </div>

      {/* Selector Público de Eventos Simultáneos */}
      <Card className="mb-6 bg-gradient-to-r from-micclub-card to-micclub-card2">
        <label className="text-xs font-bold text-micclub-gold uppercase tracking-wider block mb-2">
          📅 Evento Activo Seleccionado
        </label>
        <select
          value={selectedEventId}
          onChange={(e) => onSelectEvent(e.target.value)}
          className="w-full bg-micclub-card border border-micclub-border rounded-lg px-3 py-2 text-sm text-micclub-text focus:outline-none focus:border-micclub-gold"
        >
          {Object.values(events).map(ev => (
            <option key={ev.id} value={ev.id}>
              {ev.name} ({ev.date})
            </option>
          ))}
          {Object.keys(events).length === 0 && (
            <option value="demo">Edición Noche de Gala 2026</option>
          )}
        </select>
      </Card>

      {/* Podio Top 3 */}
      <h2 className="font-display text-xl tracking-wider text-micclub-gold mb-3 flex items-center gap-2">
        <Trophy className="w-5 h-5" /> PODIO EN VIVO
      </h2>

      <div className="grid grid-cols-3 gap-2 mb-6 text-center items-end">
        {/* 2° Lugar */}
        <Card className="order-1 pt-6 border-silver/40">
          <div className="text-2xl mb-1">🥈</div>
          <div className="font-bold text-sm truncate text-white">{top3[1]?.name || '—'}</div>
          <div className="text-xs text-micclub-text-muted truncate">{top3[1]?.songTitle || 'Vacante'}</div>
          <div className="text-sm font-display text-micclub-gold mt-2">
            {top3[1] ? `${scoresMap[top3[1].id]?.totalScore || 0} pts` : '—'}
          </div>
        </Card>

        {/* 1° Lugar */}
        <Card className="order-2 pt-8 pb-7 border-micclub-gold shadow-glow-gold bg-gradient-to-b from-micclub-card to-micclub-card2">
          <div className="text-3xl mb-1">👑</div>
          <div className="font-bold text-base truncate text-micclub-gold">{top3[0]?.name || '—'}</div>
          <div className="text-xs text-micclub-text-muted truncate">{top3[0]?.songTitle || 'Vacante'}</div>
          <div className="text-base font-display text-micclub-gold font-bold mt-2">
            {top3[0] ? `${scoresMap[top3[0].id]?.totalScore || 0} pts` : '—'}
          </div>
        </Card>

        {/* 3° Lugar */}
        <Card className="order-3 pt-4 border-amber-700/40">
          <div className="text-xl mb-1">🥉</div>
          <div className="font-bold text-sm truncate text-white">{top3[2]?.name || '—'}</div>
          <div className="text-xs text-micclub-text-muted truncate">{top3[2]?.songTitle || 'Vacante'}</div>
          <div className="text-sm font-display text-micclub-gold mt-2">
            {top3[2] ? `${scoresMap[top3[2].id]?.totalScore || 0} pts` : '—'}
          </div>
        </Card>
      </div>

      {/* Tabla del 4 al 10 */}
      <Card className="mb-8">
        <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-text-muted mb-3">
          Tabla de Clasificación
        </h3>
        {restRank.length === 0 ? (
          <p className="text-xs text-micclub-text-dim text-center py-4">Esperando más participantes...</p>
        ) : (
          <div className="divide-y divide-micclub-border/40">
            {restRank.map((p, idx) => (
              <div key={p.id} className="flex items-center justify-between py-2 text-sm">
                <div className="flex items-center gap-3">
                  <span className="font-display text-micclub-text-muted w-4">{idx + 4}</span>
                  <div>
                    <div className="font-semibold text-white">{p.name}</div>
                    <div className="text-xs text-micclub-text-muted">{p.songTitle || 'Sin canción'}</div>
                  </div>
                </div>
                <span className="font-display text-micclub-gold font-bold">
                  {scoresMap[p.id]?.totalScore || 0} pts
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Barra de Acciones Flotante Inferior */}
      <div className="fixed bottom-4 left-4 right-4 max-w-lg mx-auto bg-micclub-card/90 backdrop-blur-md border border-micclub-border p-2 rounded-2xl flex items-center justify-around shadow-2xl z-50">
        <Button variant="primary" size="sm" onClick={() => onNavigate('register')} className="flex items-center gap-1.5">
          <Mic className="w-4 h-4" /> Pedir Canción
        </Button>
        <Button variant="purple" size="sm" onClick={() => onNavigate('vote')} className="flex items-center gap-1.5">
          <Vote className="w-4 h-4" /> Votar Ahora
        </Button>
        <button 
          onClick={() => onNavigate('admin')}
          className="text-xs text-micclub-text-dim hover:text-micclub-gold p-2 transition-colors"
          title="Panel de Control"
        >
          <Shield className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
