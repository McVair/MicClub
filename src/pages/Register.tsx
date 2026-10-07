import React, { useState, useEffect } from 'react';
import { Card, Button, Input, Badge } from '@/design-system';
import { EventService } from '@/services/firebase/firebase';
import { Participant, EventEntity } from '@/types';
import { ArrowLeft, CheckCircle2, Music, Users, Sparkles, AlertCircle } from 'lucide-react';

export function RegisterPage({
  eventId,
  onBack
}: {
  eventId: string;
  onBack: () => void;
}) {
  const [event, setEvent] = useState<EventEntity | null>(null);
  const [participants, setParticipants] = useState<Record<string, Participant>>({});

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [people, setPeople] = useState('0');
  const [songTitle, setSongTitle] = useState('');
  const [songArtist, setSongArtist] = useState('');
  const [karaokeLink, setKaraokeLink] = useState('');
  const [referrerEmail, setReferrerEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!eventId) return;

    const unsubEvents = EventService.onEventsChange((all) => {
      if (all[eventId]) setEvent(all[eventId]);
    });

    const unsubParts = EventService.onParticipantsChange(eventId, setParticipants);

    return () => {
      unsubEvents();
      unsubParts();
    };
  }, [eventId]);

  const partList = Object.values(participants);
  const capacity = event?.capacity || 80;
  // Cada participante ocupa 1 lugar + sus acompañantes de mesa
  const totalReservedSeats = partList.reduce((sum, p) => sum + 1 + (p.people || 0), 0);
  const remainingSeats = Math.max(0, capacity - totalReservedSeats);
  const isFull = remainingSeats <= 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || isFull) return;

    setLoading(true);
    const newParticipant: Participant = {
      id: `p_${Date.now()}`,
      eventId: eventId || 'event1',
      name: name.trim(),
      email: email.trim().toLowerCase(),
      people: parseInt(people) || 0,
      songTitle: songTitle.trim(),
      songArtist: songArtist.trim(),
      karaokeLink: karaokeLink.trim(),
      songConfirmed: !!(songTitle.trim() && karaokeLink.trim()),
      attended: true,
      extraPts: 0,
      referrerEmail: referrerEmail.trim().toLowerCase(),
      createdAt: Date.now()
    };

    try {
      await EventService.saveParticipant(newParticipant);
      if (referrerEmail.trim()) {
        await EventService.awardReferralBonus(referrerEmail.trim().toLowerCase());
      }
      // Guardar email en sesión local para autorrellenar perfil
      localStorage.setItem('micclub_user_email', email.trim().toLowerCase());
      setSubmitted(true);
    } catch (err) {
      console.error(err);
      alert('Error guardando la reserva.');
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 text-center">
        <Card className="border-micclub-emerald/50 p-8 shadow-glow-emerald">
          <CheckCircle2 className="w-16 h-16 text-micclub-emerald mx-auto mb-4" />
          <h2 className="font-display text-2xl gold-gradient-text tracking-wide mb-2">
            ¡RESERVA CONFIRMADA!
          </h2>
          <p className="text-sm text-micclub-text-muted mb-6">
            Te registraste exitosamente con tu tema <strong>"{songTitle}"</strong>.
            Tu hinchada sumará +{people} puntos a tu cuenta.
          </p>
          <Button variant="primary" onClick={onBack} className="w-full">
            Volver al Ranking
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-6 pb-28">
      <button 
        onClick={onBack}
        className="flex items-center gap-1.5 text-xs text-micclub-text-muted hover:text-micclub-gold mb-4 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Volver al Inicio
      </button>

      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="font-display text-2xl tracking-wider text-micclub-gold">RESERVA TU CANCIÓN</h1>
          <p className="text-xs text-micclub-text-muted">Asegurá tu lugar y sumá puntos para la fecha</p>
        </div>
        <Badge variant={isFull ? 'gray' : 'emerald'}>
          {isFull ? 'CUPOS LLENOS' : `Quedan ${remainingSeats} lugares`}
        </Badge>
      </div>

      {isFull ? (
        <Card className="border-micclub-red/50 bg-micclub-red/10 text-center py-8">
          <AlertCircle className="w-12 h-12 text-micclub-red mx-auto mb-3" />
          <h2 className="font-display text-xl text-white mb-1">¡SALÓN COMPLETO!</h2>
          <p className="text-xs text-micclub-text-muted max-w-sm mx-auto">
            Se completó la capacidad máxima de {capacity} personas para esta fecha. Podés consultar tu reserva en <strong>Mi Perfil</strong> o asistir para disfrutar el show y cantar en el <strong>Karaoke Libre</strong> al final.
          </p>
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Card>
            <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-gold mb-3 flex items-center gap-2">
              <Sparkles className="w-4 h-4" /> Tus Datos
            </h3>
            <div className="flex flex-col gap-3">
              <Input 
                label="Nombre y Apellido / Nombre Artístico" 
                placeholder="Ej: Lucía Méndez"
                value={name}
                onChange={e => setName(e.target.value)}
                required
              />
              <Input 
                label="Email (Identificador Único)" 
                type="email"
                placeholder="lucia@ejemplo.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>
          </Card>

          <Card>
            <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-gold mb-3 flex items-center gap-2">
              <Users className="w-4 h-4" /> Hinchada & Mesa
            </h3>
            <Input 
              label="Acompañantes / Asistentes en tu mesa (+1 pt cada uno)" 
              type="number"
              min="0"
              max={Math.min(15, remainingSeats - 1)}
              value={people}
              onChange={e => setPeople(e.target.value)}
            />
          </Card>

          <Card>
            <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-gold mb-3 flex items-center gap-2">
              <Music className="w-4 h-4" /> Tu Canción (+3 pts al confirmar)
            </h3>
            <div className="flex flex-col gap-3">
              <Input 
                label="Título de la Canción" 
                placeholder="Ej: Bohemian Rhapsody"
                value={songTitle}
                onChange={e => setSongTitle(e.target.value)}
              />
              <Input 
                label="Artista / Banda" 
                placeholder="Ej: Queen"
                value={songArtist}
                onChange={e => setSongArtist(e.target.value)}
              />
              <Input 
                label="Link de YouTube (Pista de Karaoke)" 
                placeholder="https://youtube.com/watch?v=..."
                value={karaokeLink}
                onChange={e => setKaraokeLink(e.target.value)}
              />
            </div>
          </Card>

          <Card>
            <Input 
              label="Email de quien te invitó / refirió (+10 pts para él)" 
              type="email"
              placeholder="amigo@ejemplo.com"
              value={referrerEmail}
              onChange={e => setReferrerEmail(e.target.value)}
            />
          </Card>

          <Button 
            type="submit" 
            variant="primary" 
            size="lg" 
            disabled={loading || !name || !email}
            className="w-full mt-2"
          >
            {loading ? 'Guardando...' : 'CONFIRMAR RESERVA Y CANCIÓN'}
          </Button>
        </form>
      )}
    </div>
  );
}
