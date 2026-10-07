import React, { useState, useEffect } from 'react';
import { Card, Button, Input, Badge } from '@/design-system';
import { EventService } from '@/services/firebase/firebase';
import { Participant } from '@/types';
import { User, Trophy, Music, Users, Share2, Check, ArrowRight } from 'lucide-react';

export function ProfilePage({
  activeEventId
}: {
  activeEventId: string;
}) {
  const [emailInput, setEmailInput] = useState('');
  const [currentUserEmail, setCurrentUserEmail] = useState('');
  const [participants, setParticipants] = useState<Record<string, Participant>>({});
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  // Campos editables
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [people, setPeople] = useState('0');
  const [songTitle, setSongTitle] = useState('');
  const [songArtist, setSongArtist] = useState('');
  const [karaokeLink, setKaraokeLink] = useState('');

  useEffect(() => {
    // Si hay un email guardado en sesión local
    const cachedEmail = localStorage.getItem('micclub_user_email');
    if (cachedEmail) {
      setCurrentUserEmail(cachedEmail);
      setEmailInput(cachedEmail);
    }

    if (activeEventId) {
      const unsub = EventService.onParticipantsChange(activeEventId, setParticipants);
      return () => unsub();
    }
  }, [activeEventId]);

  // Buscar participante actual por email
  const currentParticipant = Object.values(participants).find(p => 
    p.email && p.email.toLowerCase() === currentUserEmail.toLowerCase()
  );

  useEffect(() => {
    if (currentParticipant) {
      setName(currentParticipant.name || '');
      setWhatsapp(currentParticipant.whatsapp || '');
      setPeople(String(currentParticipant.people || 0));
      setSongTitle(currentParticipant.songTitle || '');
      setSongArtist(currentParticipant.songArtist || '');
      setKaraokeLink(currentParticipant.karaokeLink || '');
    }
  }, [currentParticipant]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) return;
    const cleanEmail = emailInput.trim().toLowerCase();
    setCurrentUserEmail(cleanEmail);
    localStorage.setItem('micclub_user_email', cleanEmail);
  };

  const handleSaveChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentParticipant) return;

    setLoading(true);
    try {
      await EventService.saveParticipant({
        ...currentParticipant,
        name: name.trim(),
        whatsapp: whatsapp.trim(),
        people: parseInt(people) || 0,
        songTitle: songTitle.trim(),
        songArtist: songArtist.trim(),
        karaokeLink: karaokeLink.trim(),
        songConfirmed: !!(songTitle.trim() && karaokeLink.trim())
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
    const text = `¡Vení a Mic Club conmigo! Cuando te registres, poné mi email (${currentUserEmail}) como quien te invitó.`;
    if (navigator.share) {
      navigator.share({ title: 'Sumate a Mic Club', text });
    } else {
      navigator.clipboard.writeText(text);
      alert('¡Enlace de referido copiado al portapapeles!');
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-8 pb-28 flex flex-col gap-6">
      <div className="text-center">
        <Badge variant="gold" className="mb-2">MI CUENTA</Badge>
        <h1 className="font-display text-4xl gold-gradient-text tracking-wide mb-1">
          PERFIL DEL CANTANTE
        </h1>
        <p className="text-xs text-micclub-text-muted">
          Consultá tus puntos históricos y actualizá tu canción para la fecha.
        </p>
      </div>

      {/* Identificación por Email */}
      {!currentUserEmail || !currentParticipant ? (
        <Card>
          <h2 className="text-xs font-bold uppercase tracking-wider text-micclub-gold mb-3 flex items-center gap-2">
            <User className="w-4 h-4" /> Ingresá tu Email
          </h2>
          <form onSubmit={handleLookup} className="flex flex-col gap-3">
            <Input
              type="email"
              placeholder="lucia@ejemplo.com"
              value={emailInput}
              onChange={e => setEmailInput(e.target.value)}
              required
            />
            <Button type="submit" variant="primary" size="md">
              Consultar Mi Perfil <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </form>
          {currentUserEmail && !currentParticipant && (
            <p className="text-xs text-micclub-red mt-3 text-center">
              No encontramos una inscripción con ese email en este evento. Verificá la casilla o registrate como nuevo participante.
            </p>
          )}
        </Card>
      ) : (
        <div className="flex flex-col gap-5">
          {/* Tarjeta de Resumen & Puntos */}
          <Card className="border-micclub-gold shadow-glow-gold bg-gradient-to-r from-micclub-card to-micclub-card2">
            <div className="flex items-center justify-between mb-3">
              <div>
                <span className="text-[10px] text-micclub-text-muted uppercase tracking-wider block">Cantante</span>
                <h2 className="font-display text-2xl text-white font-bold">{currentParticipant.name}</h2>
                <span className="text-xs text-micclub-gold-light">{currentParticipant.email}</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-micclub-text-muted uppercase tracking-wider block">Puntos Temporada</span>
                <span className="font-display text-3xl gold-gradient-text font-bold">
                  {currentParticipant.micclubPts || 0} pts
                </span>
              </div>
            </div>

            {/* Referidos */}
            <div className="pt-3 border-t border-micclub-border/40 flex items-center justify-between">
              <span className="text-xs text-micclub-text-muted">Invitá amigos (+10 pts c/u)</span>
              <button
                onClick={handleShareReferral}
                className="text-xs font-bold text-micclub-gold hover:underline flex items-center gap-1"
              >
                <Share2 className="w-3.5 h-3.5" /> Compartir Enlace
              </button>
            </div>
          </Card>

          {/* Formulario de Modificación de Canción y Mesa */}
          <Card>
            <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-gold mb-3 flex items-center gap-2">
              <Music className="w-4 h-4" /> Modificar mi Canción y Reserva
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
                required
              />
              <Input
                label="Artista / Banda"
                value={songArtist}
                onChange={e => setSongArtist(e.target.value)}
              />
              <Input
                label="Enlace de YouTube (Pista de Karaoke)"
                value={karaokeLink}
                onChange={e => setKaraokeLink(e.target.value)}
              />

              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={loading}
                className="mt-2"
              >
                {loading ? 'Guardando...' : 'GUARDAR CAMBIOS EN MI RESERVA'}
              </Button>

              {savedSuccess && (
                <div className="text-xs text-micclub-emerald text-center font-bold flex items-center justify-center gap-1 mt-1">
                  <Check className="w-4 h-4" /> ¡Cambios guardados con éxito!
                </div>
              )}
            </form>
          </Card>

          <button
            onClick={() => {
              setCurrentUserEmail('');
              localStorage.removeItem('micclub_user_email');
            }}
            className="text-xs text-micclub-text-dim hover:text-white text-center"
          >
            Consultar con otro email
          </button>
        </div>
      )}
    </div>
  );
}
