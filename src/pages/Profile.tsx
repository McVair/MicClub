import React, { useState, useEffect, useRef } from 'react';
import { Card, Button, Input, Badge } from '@/design-system';
import { EventService, V2_READ_ONLY_MODE } from '@/services/firebase/firebase';
import { Participant, EventEntity } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { ReadOnlyBanner } from '@/components/ReadOnlyBanner';
import { 
  User, Trophy, Music, Users, Share2, Check, ArrowRight, 
  ArrowLeft, Camera, Trash2, Calendar, LogOut 
} from 'lucide-react';

function resizeImageFile(file: File, maxDim = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width;
        let h = img.height;
        if (w > h) {
          if (w > maxDim) { h = Math.round((h * maxDim) / w); w = maxDim; }
        } else {
          if (h > maxDim) { w = Math.round((w * maxDim) / h); h = maxDim; }
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.78));
        } else {
          reject(new Error('Canvas context unavailable'));
        }
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function ProfilePage({
  activeEventId,
  onSelectEvent,
  onBack
}: {
  activeEventId: string;
  onSelectEvent?: (id: string) => void;
  onBack?: () => void;
}) {
  const { user, isLoggedIn, updateUserProfile, logout, openLoginModal } = useAuth();
  const [allEvents, setAllEvents] = useState<Record<string, EventEntity>>({});
  const [currentEventId, setCurrentEventId] = useState(activeEventId || 'event1');
  const [emailInput, setEmailInput] = useState('');
  const [currentUserEmail, setCurrentUserEmail] = useState('');
  const [participants, setParticipants] = useState<Record<string, Participant>>({});
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Campos editables
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [people, setPeople] = useState('0');
  const [songTitle, setSongTitle] = useState('');
  const [songArtist, setSongArtist] = useState('');
  const [karaokeLink, setKaraokeLink] = useState('');

  useEffect(() => {
    const unsubEvents = EventService.onEventsChange((evs) => {
      setAllEvents(evs);
    });
    return () => unsubEvents();
  }, []);

  useEffect(() => {
    if (activeEventId) {
      setCurrentEventId(activeEventId);
    }
  }, [activeEventId]);

  useEffect(() => {
    if (user?.email) {
      setCurrentUserEmail(user.email);
      setEmailInput(user.email);
    } else {
      const cachedEmail = localStorage.getItem('micclub_user_email');
      if (cachedEmail) {
        setCurrentUserEmail(cachedEmail);
        setEmailInput(cachedEmail);
      }
    }
  }, [user?.email]);

  useEffect(() => {
    if (currentEventId) {
      const unsub = EventService.onParticipantsChange(currentEventId, setParticipants);
      return () => unsub();
    }
  }, [currentEventId]);

  // Buscar participante actual por ID, email o nombre
  const currentParticipant = Object.values(participants).find(p => 
    (user?.participantId && p.id === user.participantId) ||
    (currentUserEmail && p.email && p.email.toLowerCase() === currentUserEmail.toLowerCase()) ||
    (user?.name && p.name && p.name.toLowerCase() === user.name.toLowerCase())
  );

  useEffect(() => {
    if (currentParticipant) {
      setName(currentParticipant.name || '');
      setWhatsapp(currentParticipant.whatsapp || '');
      setPhotoUrl(currentParticipant.photoUrl || user?.photoUrl || '');
      setPeople(String(currentParticipant.people || 0));
      setSongTitle(currentParticipant.songTitle || '');
      setSongArtist(currentParticipant.songArtist || '');
      setKaraokeLink(currentParticipant.karaokeLink || '');
    } else if (user && user.role === 'participant') {
      setName(user.name || '');
      setWhatsapp(user.whatsapp || '');
      setPhotoUrl(user.photoUrl || '');
    }
  }, [currentParticipant, user, currentEventId]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) return;
    const cleanEmail = emailInput.trim().toLowerCase();
    setCurrentUserEmail(cleanEmail);
    localStorage.setItem('micclub_user_email', cleanEmail);
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (V2_READ_ONLY_MODE) return;
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageFile(file, 256);
      setPhotoUrl(dataUrl);
    } catch (err) {
      console.error('Error procesando imagen:', err);
      alert('No se pudo procesar la imagen seleccionada.');
    }
  };

  const handleSaveChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (V2_READ_ONLY_MODE || !name.trim()) return;

    setLoading(true);
    try {
      const targetId = currentParticipant?.id || user?.participantId || `p_${Date.now()}`;
      const targetEmail = (currentParticipant?.email || currentUserEmail || user?.email || `${name.trim().toLowerCase().replace(/\s+/g, '.')}@micclub.live`).toLowerCase();

      const updatedParticipant: Participant = {
        ...(currentParticipant || {
          id: targetId,
          eventId: currentEventId || 'event1',
          email: targetEmail,
          attended: true,
          extraPts: 0,
          micclubPts: user?.micclubPts || 0,
          createdAt: Date.now()
        }),
        eventId: currentEventId || 'event1',
        name: name.trim(),
        email: targetEmail,
        whatsapp: whatsapp.trim(),
        photoUrl: photoUrl || '',
        people: parseInt(people) || 0,
        songTitle: songTitle.trim(),
        songArtist: songArtist.trim(),
        karaokeLink: karaokeLink.trim(),
        songConfirmed: !!(songTitle.trim() && karaokeLink.trim())
      };

      await EventService.saveParticipant(updatedParticipant);

      updateUserProfile({
        name: updatedParticipant.name,
        email: updatedParticipant.email,
        whatsapp: updatedParticipant.whatsapp,
        photoUrl: updatedParticipant.photoUrl,
        participantId: updatedParticipant.id
      });

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (e) {
      console.error(e);
      alert('Error guardando los cambios.');
    } finally {
      setLoading(false);
    }
  };

  const handleShareReferral = () => {
    const refEmail = currentParticipant?.email || currentUserEmail || user?.email || '';
    const text = `¡Vení a Mic Club conmigo! Cuando te registres, poné mi email (${refEmail}) como quien te invitó.`;
    if (navigator.share) {
      navigator.share({ title: 'Sumate a Mic Club', text });
    } else {
      navigator.clipboard.writeText(text);
      alert('¡Enlace de referido copiado al portapapeles!');
    }
  };

  const openEventsList = Object.values(allEvents).filter(
    ev => ev.status !== 'archived' && ev.status !== 'finished'
  );

  const hasProfileActive = !!(currentParticipant || (isLoggedIn && user?.role === 'participant'));

  return (
    <div className="max-w-md mx-auto px-4 py-6 pb-28 flex flex-col gap-5 animate-fadeIn">
      {onBack && (
        <button 
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs text-micclub-text-muted hover:text-micclub-gold transition-colors self-start"
        >
          <ArrowLeft className="w-4 h-4" /> Volver al Inicio
        </button>
      )}

      <div className="text-center">
        <Badge variant="gold" className="mb-2">MI CUENTA</Badge>
        <h1 className="font-display text-4xl gold-gradient-text tracking-wide mb-1">
          PERFIL DEL CANTANTE
        </h1>
        <p className="text-xs text-micclub-text-muted">
          Personalizá tu foto de perfil, consultá tus puntos y actualizá tu reserva.
        </p>
      </div>

      {/* Identificación por Email o Login */}
      {!hasProfileActive ? (
        <Card>
          <h2 className="text-xs font-bold uppercase tracking-wider text-micclub-gold mb-3 flex items-center gap-2">
            <User className="w-4 h-4" /> Ingresá tu Email o Nombre
          </h2>
          <form onSubmit={handleLookup} className="flex flex-col gap-3">
            <Input
              type="text"
              placeholder="lucia@ejemplo.com o tu nombre"
              value={emailInput}
              onChange={e => setEmailInput(e.target.value)}
              required
            />
            <Button type="submit" variant="primary" size="md">
              Consultar Mi Perfil <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </form>
          <div className="mt-4 pt-3 border-t border-micclub-border/40 text-center">
            <button
              type="button"
              onClick={() => openLoginModal({ defaultTab: 'participant' })}
              className="text-xs font-bold text-micclub-gold hover:underline"
            >
              O iniciá sesión desde la lista de cantantes →
            </button>
          </div>
        </Card>
      ) : (
        <div className="flex flex-col gap-5">
          <ReadOnlyBanner />

          {/* Tarjeta de Resumen, Foto de Perfil & Puntos */}
          <Card className="border-micclub-gold shadow-glow-gold bg-gradient-to-r from-micclub-card to-micclub-card2">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3.5 min-w-0">
                {/* Avatar con botón de cámara */}
                <div className="relative group shrink-0">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt={name || 'Avatar'}
                      className="w-16 h-16 rounded-full object-cover border-2 border-micclub-gold shadow-md"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-purple-900 via-neutral-900 to-amber-700/80 border-2 border-micclub-gold/60 flex items-center justify-center font-display text-xl text-micclub-gold shadow-md">
                      {(name || 'MC').slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={V2_READ_ONLY_MODE}
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-micclub-gold text-black flex items-center justify-center shadow-md hover:brightness-110 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                    title="Subir foto de perfil"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoSelect}
                    className="hidden"
                  />
                </div>

                <div className="min-w-0">
                  <span className="text-[10px] text-micclub-text-muted uppercase tracking-wider block">Cantante</span>
                  <h2 className="font-display text-2xl text-white font-bold truncate">
                    {name || currentParticipant?.name || user?.name}
                  </h2>
                  <span className="text-xs text-micclub-gold-light truncate block">
                    {currentParticipant?.email || currentUserEmail || user?.email}
                  </span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="text-[10px] text-micclub-text-muted uppercase tracking-wider block">Puntos MicClub</span>
                <span className="font-display text-3xl gold-gradient-text font-bold">
                  {currentParticipant?.micclubPts ?? user?.micclubPts ?? 0} pts
                </span>
              </div>
            </div>

            {/* Botones rápidos de foto */}
            <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-micclub-border/40 text-xs">
              <button
                type="button"
                disabled={V2_READ_ONLY_MODE}
                onClick={() => fileInputRef.current?.click()}
                className="text-micclub-gold hover:underline font-semibold flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed disabled:no-underline"
              >
                <Camera className="w-3.5 h-3.5" />
                {photoUrl ? 'Cambiar foto de perfil' : 'Subir mi foto de perfil'}
              </button>

              {photoUrl && (
                <button
                  type="button"
                  disabled={V2_READ_ONLY_MODE}
                  onClick={() => setPhotoUrl('')}
                  className="text-micclub-text-dim hover:text-micclub-red flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Usar avatar genérico
                </button>
              )}
            </div>

            {/* Referidos */}
            <div className="flex items-center justify-between">
              <span className="text-xs text-micclub-text-muted">Invitá amigos (+10 pts c/u)</span>
              <button
                type="button"
                onClick={handleShareReferral}
                className="text-xs font-bold text-micclub-gold hover:underline flex items-center gap-1"
              >
                <Share2 className="w-3.5 h-3.5" /> Compartir Enlace
              </button>
            </div>
          </Card>

          {/* Selector de fecha si hay más de una abierta */}
          {openEventsList.length > 1 && (
            <div className="p-3 bg-micclub-card2 border border-micclub-border rounded-xl">
              <label className="text-[11px] font-bold uppercase tracking-wider text-micclub-gold flex items-center gap-1.5 mb-2">
                <Calendar className="w-3.5 h-3.5" /> Fecha del show a gestionar:
              </label>
              <select
                value={currentEventId}
                onChange={(e) => {
                  setCurrentEventId(e.target.value);
                  if (onSelectEvent) onSelectEvent(e.target.value);
                }}
                className="w-full bg-micclub-card border border-micclub-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-micclub-gold font-semibold"
              >
                {openEventsList.map(ev => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name} — {ev.date} ({ev.venue || 'Stanley Bar'})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Formulario de Modificación de Perfil, Canción y Mesa */}
          <Card>
            <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-gold mb-3 flex items-center gap-2">
              <Music className="w-4 h-4" /> Datos de Perfil, Canción y Reserva
            </h3>
            <form onSubmit={handleSaveChanges} className="flex flex-col gap-3">
              <Input
                label="Nombre Artístico"
                value={name}
                onChange={e => setName(e.target.value)}
                required
              />
              <Input
                label="Teléfono / WhatsApp"
                value={whatsapp}
                onChange={e => setWhatsapp(e.target.value)}
                placeholder="Ej: 3425360014"
              />
              <Input
                label="Personas en mi mesa (+1 pt cada una)"
                type="number"
                min="0"
                max="25"
                value={people}
                onChange={e => setPeople(e.target.value)}
              />
              <Input
                label="Título de la Canción"
                value={songTitle}
                onChange={e => setSongTitle(e.target.value)}
                placeholder="Ej: Con Te Partiro"
              />
              <Input
                label="Artista / Banda"
                value={songArtist}
                onChange={e => setSongArtist(e.target.value)}
                placeholder="Ej: Andrea Bocelli"
              />
              <Input
                label="Enlace de YouTube (Pista de Karaoke)"
                value={karaokeLink}
                onChange={e => setKaraokeLink(e.target.value)}
                placeholder="https://youtube.com/..."
              />

              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={V2_READ_ONLY_MODE || loading}
                className="mt-2"
              >
                {V2_READ_ONLY_MODE ? 'MODO SOLO LECTURA · EDICIÓN DESHABILITADA' : loading ? 'Guardando...' : 'GUARDAR CAMBIOS EN MI PERFIL Y RESERVA'}
              </Button>

              {savedSuccess && (
                <div className="text-xs text-micclub-emerald text-center font-bold flex items-center justify-center gap-1 mt-1">
                  <Check className="w-4 h-4" /> ¡Cambios guardados con éxito!
                </div>
              )}
            </form>
          </Card>

          <button
            type="button"
            onClick={() => {
              logout();
              setCurrentUserEmail('');
              localStorage.removeItem('micclub_user_email');
            }}
            className="text-xs text-micclub-text-dim hover:text-micclub-red flex items-center justify-center gap-1.5 py-2"
          >
            <LogOut className="w-3.5 h-3.5" /> Cerrar sesión / Cambiar de cuenta
          </button>
        </div>
      )}
    </div>
  );
}
