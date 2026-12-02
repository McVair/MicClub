import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Card, Button, Input, Badge } from '@/design-system';
import { EventService } from '@/services/firebase/firebase';
import { Participant } from '@/types';
import { User, Shield, Lock, X, Check, Mic, Sparkles, Key } from 'lucide-react';

export function LoginModal() {
  const { isLoginModalOpen, loginModalDefaultTab, closeLoginModal, loginAsParticipant, loginAsAdmin } = useAuth();
  const [tab, setTab] = useState<'participant' | 'admin'>('participant');
  
  // Participante form
  const [nameOrEmail, setNameOrEmail] = useState('');
  const [selectedParticipantId, setSelectedParticipantId] = useState('');
  const [availableParticipants, setAvailableParticipants] = useState<Participant[]>([]);
  
  // Admin form
  const [adminPin, setAdminPin] = useState('');
  const [adminError, setAdminError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isLoginModalOpen) {
      setTab(loginModalDefaultTab || 'participant');
      setAdminError('');
      setLoading(false);
      // Cargar lista de participantes registrados para sugerencias
      const unsub = EventService.onParticipantsChange('event1', (parts) => {
        const sorted = Object.values(parts).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        setAvailableParticipants(sorted);
      });
      return () => unsub();
    } else {
      setLoading(false);
    }
  }, [isLoginModalOpen, loginModalDefaultTab]);

  if (!isLoginModalOpen) return null;

  const handleParticipantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameOrEmail.trim() && !selectedParticipantId) return;

    setLoading(true);
    try {
      let target = nameOrEmail.trim();
      if (selectedParticipantId) {
        const found = availableParticipants.find(p => p.id === selectedParticipantId);
        if (found) target = found.email || found.name;
      }

      await loginAsParticipant(target);
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError('');
    setLoading(true);

    try {
      const success = await loginAsAdmin(adminPin);
      if (!success) {
        setAdminError('Contraseña o PIN incorrecto. Intentá nuevamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div 
        className="relative w-full max-w-md bg-micclub-card border border-micclub-border rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header con botón de cerrar */}
        <div className="relative p-6 pb-4 border-b border-micclub-border flex items-center justify-between bg-gradient-to-r from-micclub-card to-micclub-card2">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-micclub-gold block mb-1">
              ACCESO A LA COMUNIDAD
            </span>
            <h2 className="font-display text-2xl text-white tracking-wide flex items-center gap-2">
              INICIAR SESIÓN
            </h2>
          </div>
          <button 
            onClick={closeLoginModal}
            className="p-1.5 rounded-lg text-micclub-text-muted hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selector de Rol (Tabs) */}
        <div className="grid grid-cols-2 p-3 gap-2 bg-black/40 border-b border-micclub-border">
          <button
            type="button"
            onClick={() => { setTab('participant'); setAdminError(''); }}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
              tab === 'participant'
                ? 'bg-gradient-to-r from-micclub-gold/20 to-amber-600/20 text-micclub-gold border border-micclub-gold/40 shadow-glow-gold'
                : 'text-micclub-text-muted hover:text-white hover:bg-white/5'
            }`}
          >
            <Mic className="w-4 h-4" />
            Participante
          </button>

          <button
            type="button"
            onClick={() => { setTab('admin'); setAdminError(''); }}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
              tab === 'admin'
                ? 'bg-gradient-to-r from-micclub-purple/30 to-purple-800/30 text-micclub-purple-light border border-micclub-purple/40 shadow-glow-purple'
                : 'text-micclub-text-muted hover:text-white hover:bg-white/5'
            }`}
          >
            <Shield className="w-4 h-4" />
            Administrador
          </button>
        </div>

        {/* Contenido según Tab */}
        <div className="p-6">
          {tab === 'participant' ? (
            <form onSubmit={handleParticipantSubmit} className="space-y-4">
              <div className="p-3 rounded-xl bg-micclub-gold/5 border border-micclub-gold/20 text-xs text-micclub-text-muted flex items-center gap-2">
                <Mic className="w-4 h-4 text-micclub-gold shrink-0" />
                <span>Al ingresar como participante podés anotarte al próximo Mic Club, acumular puntos y personalizar tu perfil.</span>
              </div>

              {/* Selector de cantantes registrados frecuentes */}
              {availableParticipants.length > 0 && (
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-micclub-gold block mb-1.5">
                    ¿Ya cantaste antes? Elegí tu nombre:
                  </label>
                  <select
                    value={selectedParticipantId}
                    onChange={(e) => {
                      setSelectedParticipantId(e.target.value);
                      if (e.target.value) {
                        const found = availableParticipants.find(p => p.id === e.target.value);
                        if (found) setNameOrEmail(found.name || found.email);
                      }
                    }}
                    className="w-full bg-micclub-card2 border border-micclub-border rounded-lg px-3.5 py-2.5 text-sm text-micclub-text focus:outline-none focus:border-micclub-gold"
                  >
                    <option value="">-- Seleccionar de la lista de cantantes --</option>
                    {availableParticipants.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} {p.micclubPts ? `(${p.micclubPts} pts)` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-micclub-text-muted block mb-1.5">
                  O escribí tu Nombre / Email:
                </label>
                <input
                  type="text"
                  placeholder="Ej: Meli Arce o tu email"
                  value={nameOrEmail}
                  onChange={(e) => {
                    setNameOrEmail(e.target.value);
                    setSelectedParticipantId('');
                  }}
                  className="w-full bg-micclub-card2 border border-micclub-border rounded-lg px-3.5 py-2.5 text-sm text-micclub-text placeholder:text-micclub-text-dim focus:outline-none focus:border-micclub-gold"
                  required
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                className="w-full py-3"
                disabled={loading || (!nameOrEmail.trim() && !selectedParticipantId)}
              >
                {loading ? 'Ingresando...' : 'Ingresar como Participante'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleAdminSubmit} className="space-y-4">
              <div className="p-3 rounded-xl bg-micclub-purple/10 border border-micclub-purple/20 text-xs text-micclub-purple-light flex items-center gap-2">
                <Lock className="w-4 h-4 text-micclub-gold shrink-0" />
                <span>Acceso exclusivo a la cabina de control, gestión de fechas, DJ y jurados.</span>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-micclub-gold block mb-1.5">
                  PIN o Clave de Administrador
                </label>
                <div className="relative">
                  <input
                    type="password"
                    placeholder="Ingresá la clave de acceso"
                    value={adminPin}
                    onChange={(e) => {
                      setAdminPin(e.target.value);
                      setAdminError('');
                    }}
                    className="w-full bg-micclub-card2 border border-micclub-border rounded-lg px-3.5 py-2.5 pl-10 text-sm text-micclub-text placeholder:text-micclub-text-dim focus:outline-none focus:border-micclub-gold"
                    required
                  />
                  <Key className="w-4 h-4 text-micclub-text-dim absolute left-3.5 top-3" />
                </div>
                {adminError && (
                  <p className="text-xs text-micclub-red mt-1.5 font-medium">{adminError}</p>
                )}
              </div>

              <Button
                type="submit"
                variant="purple"
                className="w-full py-3"
                disabled={loading || !adminPin.trim()}
              >
                {loading ? 'Verificando...' : 'Acceder al Panel Admin'}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
