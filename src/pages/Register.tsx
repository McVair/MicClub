import React, { useState, useEffect } from 'react';
import { EventService } from '@/services/firebase/firebase';
import { Participant, EventEntity } from '@/types';
import { STITCH_BACKGROUNDS } from '@/utils/stitchAssets';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';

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
  const [people, setPeople] = useState('2');
  const [songTitle, setSongTitle] = useState('');
  const [songArtist, setSongArtist] = useState('');
  const [karaokeLink, setKaraokeLink] = useState('');
  const [referrerEmail, setReferrerEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!eventId) return;

    const unsubEvents = EventService.onEventsChange((all) => {
      if (all[eventId]) {
        setEvent(all[eventId]);
      } else if (Object.keys(all).length > 0) {
        setEvent(Object.values(all)[0]);
      }
    });

    const unsubParts = EventService.onParticipantsChange(eventId, setParticipants);

    return () => {
      unsubEvents();
      unsubParts();
    };
  }, [eventId]);

  const partList = Object.values(participants);
  const capacity = event?.capacity || 80;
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
      <div className="max-w-md mx-auto px-4 py-16 text-center text-on-surface">
        <div className="rounded-3xl bg-surface-1 border border-border-gold p-8 shadow-[0_0_40px_rgba(223,172,74,0.3)]">
          <CheckCircle2 className="w-16 h-16 text-tertiary mx-auto mb-4" />
          <h2 className="font-headline-xl text-3xl text-primary tracking-wide mb-2 uppercase">
            ¡RESERVA CONFIRMADA!
          </h2>
          <p className="font-body-sm text-sm text-text-medium mb-6">
            Te registraste exitosamente con tu tema <strong className="text-gold-light">"{songTitle || 'A definir'}"</strong>.
            Tu hinchada sumará +{people} puntos directos a tu clasificación.
          </p>
          <button
            onClick={onBack}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-primary to-gold-dark text-on-primary font-headline-sm text-base uppercase tracking-wider shadow-lg hover:brightness-110 transition-all"
          >
            Volver al Escenario
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full max-w-xl mx-auto px-4 py-6 pb-36 text-on-surface">
      {/* Background ambient lights */}
      <div className="absolute -top-12 -left-10 w-44 h-44 rounded-full bg-primary/15 blur-3xl pointer-events-none"></div>
      <div className="absolute top-80 -right-12 w-52 h-52 rounded-full bg-secondary-container/25 blur-3xl pointer-events-none"></div>

      {/* Header Navigation & Title */}
      <div className="flex flex-col gap-2 mb-6">
        <div className="flex items-center justify-between">
          <button 
            type="button"
            onClick={onBack}
            className="h-10 px-4 rounded-full bg-surface-container flex items-center gap-1.5 text-text-medium hover:text-text-high transition-colors shadow-md border border-outline-variant/30 text-xs"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al escenario</span>
          </button>
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-high text-primary border border-primary/30">
            <span className="material-symbols-outlined text-[16px]" style={{ fontVariationSettings: "'FILL' 1" }}>stars</span>
            <span className="font-label-numeric-sm text-xs font-bold">LIVE REGISTRATION</span>
          </div>
        </div>

        <div className="mt-2">
          <h1 className="font-headline-lg-mobile text-3xl text-gold-light uppercase tracking-wider">
            Reserva tu Canción
          </h1>
          <p className="font-body-sm text-xs text-text-medium">
            Completá tus datos, asegurá tu turno y sumá puntos para la tabla general.
          </p>
        </div>
      </div>

      {/* Progress Bar (Gamified Delight) */}
      <div className="flex flex-col gap-1.5 p-3 rounded-2xl bg-surface-1 shadow-md border border-outline-variant/30 mb-6">
        <div className="flex justify-between items-center text-xs font-label-numeric-sm">
          <span className="text-text-medium uppercase tracking-wider flex items-center gap-1.5 font-bold">
            <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse"></span>
            Bonificación activa
          </span>
          <span className="text-primary font-bold">+17 PTS EN JUEGO</span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
          <div className="h-full bg-gradient-to-r from-primary to-purple-light rounded-full w-[65%]"></div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {/* STEP 1: IDENTITY */}
        <div className="flex flex-col gap-3 p-4 rounded-2xl bg-surface-1 shadow-xl border border-outline-variant/30">
          <div className="flex items-center justify-between border-b border-outline-variant/20 pb-2">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-surface-2 flex items-center justify-center font-label-numeric-sm text-xs text-primary font-bold">
                1
              </div>
              <span className="font-headline-sm text-base text-text-high tracking-wide uppercase">
                Identidad del Cantante
              </span>
            </div>
            <span className="font-label-numeric-sm text-[11px] px-2 py-0.5 rounded-full bg-surface-container text-text-medium">
              Paso 1 de 3
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="font-label-sm text-xs text-on-surface-variant flex items-between justify-between">
              <span>Nombre y Apellido / Alias Artístico</span>
              <span className="text-text-low text-[10px]">Requerido</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Ej: Lucía Moreno"
              className="w-full h-11 px-3.5 rounded-xl bg-surface-2 text-text-high font-body-md text-sm border border-outline-variant/30 focus:outline-none focus:border-primary placeholder:text-text-low"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="font-label-sm text-xs text-on-surface-variant flex items-between justify-between">
              <span>Correo electrónico</span>
              <span className="text-text-low text-[10px]">Para tu ranking</span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="tu.email@ejemplo.com"
              className="w-full h-11 px-3.5 rounded-xl bg-surface-2 text-text-high font-body-md text-sm border border-outline-variant/30 focus:outline-none focus:border-primary placeholder:text-text-low"
            />
          </div>
        </div>

        {/* STEP 2: EVENT & SEATS */}
        <div className="flex flex-col gap-3 p-4 rounded-2xl bg-surface-1 shadow-xl border border-outline-variant/30">
          <div className="flex items-center justify-between border-b border-outline-variant/20 pb-2">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-surface-2 flex items-center justify-center font-label-numeric-sm text-xs text-primary font-bold">
                2
              </div>
              <span className="font-headline-sm text-base text-text-high tracking-wide uppercase">
                Mesa & Acompañantes
              </span>
            </div>
            <span className="font-label-numeric-sm text-[11px] px-2 py-0.5 rounded-full bg-surface-container text-tertiary font-bold">
              Lugares limitados
            </span>
          </div>

          {/* Real-time Seats Badge */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-surface-2 border border-outline-variant/20">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-status-danger opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-status-danger"></span>
              </span>
              <span className="font-body-sm text-xs text-text-high">
                Quedan <strong className="text-status-danger">{remainingSeats} lugares</strong> disponibles
              </span>
            </div>
            <span className="font-label-numeric-sm text-[11px] text-text-medium font-bold">
              {event?.venue || 'Stanley Bar'}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="font-label-sm text-xs text-on-surface-variant flex items-center justify-between">
              <span>Personas en tu mesa / Hinchada</span>
              <span className="text-primary font-bold text-[11px]">+{people} pts extras</span>
            </label>
            <input
              type="number"
              min="0"
              max="20"
              value={people}
              onChange={e => setPeople(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-surface-2 text-text-high font-body-md text-sm border border-outline-variant/30 focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* STEP 3: SONG & DETAILS */}
        <div className="flex flex-col gap-3 p-4 rounded-2xl bg-surface-1 shadow-xl border border-outline-variant/30">
          <div className="flex items-center justify-between border-b border-outline-variant/20 pb-2">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-surface-2 flex items-center justify-center font-label-numeric-sm text-xs text-primary font-bold">
                3
              </div>
              <span className="font-headline-sm text-base text-text-high tracking-wide uppercase">
                Canción & Pista de Karaoke
              </span>
            </div>
            <span className="font-label-numeric-sm text-[11px] px-2 py-0.5 rounded-full bg-surface-container text-text-medium">
              Paso 3 de 3
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="font-label-sm text-xs text-on-surface-variant">Nombre de la Canción</label>
            <input
              type="text"
              value={songTitle}
              onChange={e => setSongTitle(e.target.value)}
              placeholder="Ej: Bohemian Rhapsody"
              className="w-full h-11 px-3.5 rounded-xl bg-surface-2 text-text-high font-body-md text-sm border border-outline-variant/30 focus:outline-none focus:border-primary placeholder:text-text-low"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="font-label-sm text-xs text-on-surface-variant">Artista Original</label>
            <input
              type="text"
              value={songArtist}
              onChange={e => setSongArtist(e.target.value)}
              placeholder="Ej: Queen"
              className="w-full h-11 px-3.5 rounded-xl bg-surface-2 text-text-high font-body-md text-sm border border-outline-variant/30 focus:outline-none focus:border-primary placeholder:text-text-low"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="font-label-sm text-xs text-on-surface-variant">Link Karaoke (YouTube o pista online)</label>
            <input
              type="url"
              value={karaokeLink}
              onChange={e => setKaraokeLink(e.target.value)}
              placeholder="https://youtube.com/watch?v=..."
              className="w-full h-11 px-3.5 rounded-xl bg-surface-2 text-text-high font-body-md text-sm border border-outline-variant/30 focus:outline-none focus:border-primary placeholder:text-text-low"
            />
          </div>

          {/* Stitch Concert Stage Live Preview Card */}
          <div className="flex flex-col p-2.5 rounded-xl bg-surface-2 border border-outline-variant/30">
            <div className="relative w-full h-32 rounded-lg overflow-hidden bg-surface-container-highest">
              <img 
                className="w-full h-full object-cover" 
                src={STITCH_BACKGROUNDS.stageConcert} 
                alt="Concert stage microphone and laser lights" 
              />
              <div className="absolute inset-0 bg-gradient-to-t from-bg-root via-transparent to-black/30"></div>
              <div className="absolute top-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-full bg-status-danger/90 text-text-high">
                <span className="material-symbols-outlined text-[14px]">smart_display</span>
                <span className="font-label-numeric-sm text-[10px] tracking-wider uppercase font-bold">KARAOKE HQ</span>
              </div>
              <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-bg-root/80 backdrop-blur-md text-gold-light font-label-numeric-sm text-[11px] font-bold">
                EN VIVO
              </div>
            </div>
            <div className="mt-2 flex flex-col">
              <span className="font-body-sm-bold text-xs text-text-high leading-tight">
                {songTitle || 'Queen - Bohemian Rhapsody'} {songArtist ? `• ${songArtist}` : ''}
              </span>
              <span className="font-label-numeric-sm text-[10px] text-text-medium mt-0.5">
                Pista validada para la consola del DJ de Mic Club (+3 pts confirmación)
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 pt-2 border-t border-outline-variant/20">
            <label className="font-label-sm text-xs text-on-surface-variant flex items-center justify-between">
              <span>Email de quien te invitó (Opcional)</span>
              <span className="text-secondary font-bold text-[10px]">+10 pts bonus para tu amigo</span>
            </label>
            <input
              type="email"
              value={referrerEmail}
              onChange={e => setReferrerEmail(e.target.value)}
              placeholder="amigo@ejemplo.com"
              className="w-full h-11 px-3.5 rounded-xl bg-surface-2 text-text-high font-body-md text-sm border border-outline-variant/30 focus:outline-none focus:border-primary placeholder:text-text-low"
            />
          </div>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={loading || isFull}
          className="w-full h-14 rounded-2xl bg-gradient-to-r from-gold-light via-primary to-gold-dark text-on-primary font-headline-sm text-lg uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(223,172,74,0.45)] active:scale-[0.98] transition-transform disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[22px] font-bold">how_to_reg</span>
          <span>{loading ? 'CONFIRMANDO RESERVA...' : 'CONFIRMAR RESERVA Y SUMAR PUNTOS'}</span>
        </button>
      </form>
    </div>
  );
}
export default RegisterPage;
