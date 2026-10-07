import React, { useState, useEffect } from 'react';
import { Card, Button, Badge } from '@/design-system';
import { EventService } from '@/services/firebase/firebase';
import { HistoryItem } from '@/types';
import { History, Calendar, MapPin, Trophy, ChevronRight, ArrowLeft } from 'lucide-react';

export function HistoryPage({
  onBack
}: {
  onBack: () => void;
}) {
  const [historyRecords, setHistoryRecords] = useState<Record<string, HistoryItem>>({});
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  useEffect(() => {
    const unsub = EventService.onHistoryChange(setHistoryRecords);
    return () => unsub();
  }, []);

  const historyList = Object.entries(historyRecords)
    .map(([key, item]) => ({ key, ...item }))
    .sort((a, b) => (Number(b.closedAt) || 0) - (Number(a.closedAt) || 0));

  const selectedItem = selectedKey ? historyRecords[selectedKey] : null;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 pb-28 flex flex-col gap-6">
      <button 
        onClick={onBack}
        className="flex items-center gap-1.5 text-xs text-micclub-text-muted hover:text-micclub-gold transition-colors w-fit"
      >
        <ArrowLeft className="w-4 h-4" /> Volver al Inicio
      </button>

      <div className="text-center">
        <Badge variant="gold" className="mb-2">ARCHIVO OFICIAL</Badge>
        <h1 className="font-display text-4xl gold-gradient-text tracking-wide mb-1">
          HISTORIAL DE FECHAS
        </h1>
        <p className="text-xs text-micclub-text-muted">
          Instantáneas inmutables de todas las ediciones anteriores de Mic Club.
        </p>
      </div>

      {selectedItem ? (
        <Card className="border-micclub-gold/40">
          <button 
            onClick={() => setSelectedKey(null)}
            className="text-xs text-micclub-gold hover:underline mb-4 block"
          >
            ← Ver todas las fechas pasadas
          </button>

          <h2 className="font-display text-2xl text-white mb-1">
            {selectedItem.eventInfo?.name || 'Fecha de Mic Club'}
          </h2>
          <div className="flex flex-wrap gap-3 text-xs text-micclub-text-muted mb-6">
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-micclub-gold" /> {selectedItem.eventInfo?.date}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-micclub-gold" /> {selectedItem.eventInfo?.venue}
            </span>
          </div>

          <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-gold mb-3 flex items-center gap-1.5">
            <Trophy className="w-4 h-4" /> Participantes y Puntajes Finales
          </h3>

          {selectedItem.participants && Object.keys(selectedItem.participants).length > 0 ? (
            <div className="divide-y divide-micclub-border/40">
              {Object.entries(selectedItem.participants).map(([id, p]: [string, any], idx) => (
                <div key={id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-white mr-2">#{idx + 1} {p.name}</span>
                    <span className="text-micclub-text-muted italic">{p.songTitle || p.song || ''}</span>
                  </div>
                  <span className="font-display text-sm text-micclub-gold font-bold">
                    {p.eventMicclubPts || p.totalScore || p.micclubPts || 0} pts
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-micclub-text-dim py-4">No se registraron detalles de puntaje en este snapshot.</p>
          )}
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {historyList.length === 0 ? (
            <Card className="text-center py-10">
              <p className="text-xs text-micclub-text-dim">No hay eventos archivados en el historial aún.</p>
            </Card>
          ) : (
            historyList.map(h => (
              <Card 
                key={h.key} 
                className="hover:border-micclub-gold/60 cursor-pointer transition-all flex items-center justify-between"
              >
                <div onClick={() => setSelectedKey(h.key)} className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-display text-xl text-white">
                      {h.eventInfo?.name || 'Fecha de Mic Club'}
                    </h3>
                    <Badge variant="gray">{h.eventInfo?.date || h.closedDate || 'Cerrado'}</Badge>
                  </div>
                  <div className="text-xs text-micclub-text-muted flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-micclub-gold" /> {h.eventInfo?.venue || 'Stanley Bar'}
                    {h.participants && (
                      <span>· {Object.keys(h.participants).length} cantantes registrados</span>
                    )}
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setSelectedKey(h.key)}>
                  <ChevronRight className="w-5 h-5 text-micclub-gold" />
                </Button>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
