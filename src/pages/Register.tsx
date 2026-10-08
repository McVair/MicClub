import React, { useState, useEffect } from 'react';
import { Card, Button, Input, Badge } from '@/design-system';
import { EventService } from '@/services/firebase/firebase';
import { Participant, EventEntity } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { ArrowLeft, CheckCircle2, Music, Users, Sparkles, AlertCircle, Calendar } from 'lucide-react';

export function RegisterPage({
  eventId,
  onBack,
  onSelectEvent
}: {
  eventId: string;
  onBack: () => void;
  onSelectEvent?: (id: string) => void;
}) {
  const { user } = useAuth();
  const [allEvents, setAllEvents] = useState<Record<string, EventEntity>>({});
  const [currentEventId, setCurrentEventId] = useState(eventId || 'event1');
  const [participants, setParticipants] = useState<Record<string, Participant>>({});

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [whatsapp, setWhatsapp] = useState(user?.whatsapp || '');
  const [people, setPeople] = useState('0');
  const [songTitle, setSongTitle] = useState('');
  const [songArtist, setSongArtist] = useState('');
  const [karaokeLink, setKaraokeLink] = useState('');
  const [referrerEmail, setReferrerEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  // Escuchar todos los eventos para el selector de fechas abiertas
  useEffect(() => {
    const unsubEvents = EventService.onEventsChange((all) => {
      setAllEvents(all);
      if (!currentEventId && Object.keys(all).length > 0) {
        setCurrentEventId(Object.keys(all)[0]);
      }
    });
    return () => unsubEvents();
  }, []);

  // Sincronizar si cambia el eventId por prop
  useEffect(() => {
    if (eventId) {
      setCurrentEventId(eventId);
    }
  }, [eventId]);

  // Actualizar participantes del evento seleccionado
  useEffect(() => {
    if (!currentEventId) return;
    const unsubParts = EventService.onParticipantsChange(currentEventId, setParticipants);
    return () => unsubParts();
  }, [currentEventId]);

  // Si el usuario se loguea o cambia, rellenar sus datos automáticamente
  useEffect(() => {
    if (user?.name && !name) setName(user.name);
    if (user?.email && !email) setEmail(user.email);
    if (user?.whatsapp && !whatsapp) setWhatsapp(user.whatsapp);
  }, [user]);

  const event = allEvents[currentEventId] || null;
  const partList = Object.values(participants);
  const capacity = event?.capacity || 80;
  const totalReservedSeats = partList.reduce((sum, p) => sum + 1 + (p.people || 0), 0);
  const remainingSeats = Math.max(0, capacity - totalReservedSeats);
  const isFull = remainingSeats <= 0;

  const openEventsList = Object.values(allEvents).filter(
    ev => ev.status !== 'archived' && ev.status !== 'finished'
  );

  const handleEventChange = (newId: string) => {
    setCurrentEventId(newId);
    if (onSelectEvent) onSelectEvent(newId);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || isFull) return;

    setLoading(true);
    const newParticipant: Participant = {
      id: user?.participantId || `p_${Date.now()}`,
      eventId: currentEventId || 'event1',
      name: name.trim(),
      email: email.trim().toLowerCase(),
      whatsapp: whatsapp.trim(),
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
      <div className="max-w-md mx-auto px-4 py-12 text-center animate-fadeIn">
        <Card className="border-micclub-emerald/50 p-8 shadow-glow-emerald">
          <CheckCircle2 className="w-16 h-16 text-micclub-emerald mx-auto mb-4" />
          <h2 className="font-display text-2xl gold-gradient-text tracking-wide mb-2">
            ¡RESERVA CONFIRMADA!
          </h2>
          <p className="text-sm text-micclub-text-muted mb-4">
            Te registraste exitosamente para la fecha <strong>"{event?.name || 'Mic Club'}"</strong>.
          </p>
          <div className="p-3 bg-micclub-card2 rounded-xl text-xs text-white mb-6 border border-micclub-border">
            <div>🎵 <strong>Tema:</strong> {songTitle || 'A confirmar'} {songArtist ? `(${songArtist})` : ''}</div>
            <div className="mt-1 text-micclub-gold">👥 Tu hinchada (+{people} personas) sumará puntos a tu cuenta.</div>
          </div>
          <Button variant="primary" onClick={onBack} className="w-full">
            Volver al Inicio
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-6 pb-28 animate-fadeIn">
      <button 
        onClick={onBack}
        className="flex items-center gap-1.5 text-xs text-micclub-text-muted hover:text-micclub-gold mb-4 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Volver al Inicio
      </button>

      {/* Selector de Fecha abierta si hay más de una */}
      {openEventsList.length > 1 && (
        <div className="mb-4 p-3 bg-micclub-card2 border border-micclub-border rounded-xl">
          <label className="text-[11px] font-bold uppercase tracking-wider text-micclub-gold flex items-center gap-1.5 mb-2">
            <Calendar className="w-3.5 h-3.5" /> Cambiar fecha del show:
          </label>
          <select
            value={currentEventId}
            onChange={(e) => handleEventChange(e.target.value)}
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

      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="font-display text-2xl tracking-wider text-micclub-gold">
            ANOTARSE AL SHOW
          </h1>
          <p className="text-xs text-micclub-text-muted">
            {event?.name || 'Mic Club'} · {event?.date || 'Próxima fecha'}
          </p>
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
            Se completó la capacidad de {capacity} personas para esta fecha. Podés asistir para disfrutar el show y cantar en el <strong>Karaoke Libre</strong> al final.
          </p>
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Card>
            <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-gold mb-3 flex items-center gap-2">
              <Sparkles className="w-4 h-4" /> Tus Datos de Cantante
            </h3>
            <div className="flex flex-col gap-3">
              <Input 
                label="Nombre y Apellido"
                placeholder="Ej: Meli Arce"
                value={name}
                onChange={e => setName(e.target.value)}
                required
              />
              <Input 
                label="Email (para acumular Puntos MicClub)"
                type="email"
                placeholder="tu@email.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
              <Input 
                label="WhatsApp (opcional)"
                type="tel"
                placeholder="Ej: 342..."
                value={whatsapp}
                onChange={e => setWhatsapp(e.target.value)}
              />
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-micclub-gold block mb-1">
                  Cantidad de Acompañantes / Hinchada en Mesa
                </label>
                <div className="flex items-center gap-2">
                  <input 
                    type="number"
                    min="0"
                    max="15"
                    value={people}
                    onChange={e => setPeople(e.target.value)}
                    className="w-24 bg-micclub-card2 border border-micclub-border rounded-lg px-3 py-2 text-sm text-center text-micclub-text focus:outline-none focus:border-micclub-gold"
                  />
                  <span className="text-xs text-micclub-text-muted">
                    (+1 punto extra por cada acompañante que asista)
                  </span>
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-purple-light mb-3 flex items-center gap-2">
              <Music className="w-4 h-4 text-micclub-gold" /> Tu Canción
            </h3>
            <div className="flex flex-col gap-3">
              <Input 
                label="Título de la Canción"
                placeholder="Ej: Con Te Partiro"
                value={songTitle}
                onChange={e => setSongTitle(e.target.value)}
              />
              <Input 
                label="Artista / Intérprete"
                placeholder="Ej: Andrea Bocelli"
                value={songArtist}
                onChange={e => setSongArtist(e.target.value)}
              />
              <Input 
                label="Link de Pista Karaoke en YouTube (Opcional)"
                placeholder="https://youtu.be/..."
                value={karaokeLink}
                onChange={e => setKaraokeLink(e.target.value)}
              />
            </div>
          </Card>

          <Card>
            <h3 className="text-xs font-bold uppercase tracking-wider text-micclub-text-muted mb-2 flex items-center gap-2">
              <Users className="w-4 h-4 text-micclub-gold" /> ¿Te recomendó alguien?
            </h3>
            <Input 
              label="Email o Nombre de quien te invitó"
              placeholder="ejemplo@amigo.com (le sumará +2 pts a su cuenta)"
              value={referrerEmail}
              onChange={e => setReferrerEmail(e.target.value)}
            />
          </Card>

          <Button 
            type="submit" 
            variant="primary" 
            size="lg" 
            disabled={loading || !name.trim() || !email.trim()}
            className="w-full mt-2"
          >
            {loading ? 'Confirmando...' : 'Confirmar Inscripción'}
          </Button>
        </form>
      )}
    </div>
  );
}
