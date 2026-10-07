import { GuestArtist, Participant, FreeKaraokeItem } from '@/types';

// ============================================================================
// HTML PLAYLIST EXPORTER (3 Sections)
// ============================================================================

export interface PlaylistData {
  eventName: string;
  eventDate: string;
  guests: GuestArtist[];
  contestants: Participant[];
  freeKaraoke: FreeKaraokeItem[];
}

export function generatePlaylistHTML(data: PlaylistData): string {
  const { eventName, eventDate, guests, contestants, freeKaraoke } = data;

  const guestRows = guests.length === 0 
    ? `<p class="empty-msg">No hay artistas invitados registrados.</p>`
    : guests.map((g, idx) => `
      <div class="song-card">
        <span class="index">${idx + 1}</span>
        <div class="info">
          <div class="singer">${escapeHtml(g.name)}</div>
          <div class="song-title">${escapeHtml(g.songTitle)}</div>
        </div>
        ${g.youtubeLink ? `<a href="${escapeHtml(g.youtubeLink)}" target="_blank" class="play-link">Abrir Pista 🎵</a>` : '<span class="no-link">Sin enlace</span>'}
      </div>
    `).join('\n');

  const contestantRows = contestants.length === 0
    ? `<p class="empty-msg">No hay participantes registrados.</p>`
    : contestants.map((c, idx) => `
      <div class="song-card">
        <span class="index">${idx + 1}</span>
        <div class="info">
          <div class="singer">${escapeHtml(c.name)} <span class="badge">Mesa: +${c.people}</span></div>
          <div class="song-title">${escapeHtml(c.songTitle)} ${c.songArtist ? `— ${escapeHtml(c.songArtist)}` : ''}</div>
        </div>
        ${c.karaokeLink ? `<a href="${escapeHtml(c.karaokeLink)}" target="_blank" class="play-link">Abrir Pista 🎤</a>` : '<span class="no-link">Sin enlace</span>'}
      </div>
    `).join('\n');

  const freeRows = freeKaraoke.length === 0
    ? `<p class="empty-msg">No hay canciones de karaoke libre registradas.</p>`
    : freeKaraoke.map((f, idx) => `
      <div class="song-card">
        <span class="index">${idx + 1}</span>
        <div class="info">
          <div class="singer">${escapeHtml(f.name)}</div>
          <div class="song-title">${escapeHtml(f.songTitle)} ${f.songArtist ? `— ${escapeHtml(f.songArtist)}` : ''}</div>
        </div>
        ${f.youtubeLink ? `<a href="${escapeHtml(f.youtubeLink)}" target="_blank" class="play-link">Abrir Pista 🎶</a>` : '<span class="no-link">Sin enlace</span>'}
      </div>
    `).join('\n');

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Playlist Mic Club · ${escapeHtml(eventName)}</title>
  <style>
    body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; background: #0D0C10; color: #F4F4F6; margin: 0; padding: 24px; }
    .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #DFAC4A; padding-bottom: 16px; }
    h1 { color: #DFAC4A; margin: 0 0 8px 0; text-transform: uppercase; letter-spacing: 2px; }
    .date { color: #92909C; font-size: 14px; }
    .section-title { color: #DFAC4A; background: #16151A; padding: 12px 18px; border-radius: 8px; border-left: 5px solid #DFAC4A; margin-top: 36px; margin-bottom: 16px; font-size: 20px; text-transform: uppercase; letter-spacing: 1px; }
    .song-card { display: flex; align-items: center; background: #16151A; border: 1px solid rgba(223, 172, 74, 0.2); padding: 12px 16px; border-radius: 8px; margin-bottom: 10px; transition: background 0.2s; }
    .song-card:hover { background: #212026; }
    .index { font-weight: bold; color: #DFAC4A; width: 32px; font-size: 16px; }
    .info { flex: 1; }
    .singer { font-weight: 700; font-size: 16px; color: #FFFFFF; }
    .song-title { font-size: 14px; color: #92909C; margin-top: 2px; }
    .badge { font-size: 11px; background: rgba(223, 172, 74, 0.2); color: #DFAC4A; padding: 2px 6px; border-radius: 4px; margin-left: 8px; }
    .play-link { background: #DFAC4A; color: #000; text-decoration: none; font-weight: 700; padding: 8px 14px; border-radius: 6px; font-size: 13px; transition: filter 0.2s; }
    .play-link:hover { filter: brightness(1.2); }
    .no-link { color: #5A5863; font-size: 13px; font-style: italic; }
    .empty-msg { color: #5A5863; font-style: italic; padding: 10px 0; }
  </style>
</head>
<body>
  <div class="header">
    <h1>MIC CLUB · LISTA DE REPRODUCCIÓN</h1>
    <div class="date">${escapeHtml(eventName)} — ${escapeHtml(eventDate)}</div>
  </div>

  <h2 class="section-title">🌟 1. Artistas Invitados</h2>
  ${guestRows}

  <h2 class="section-title">🎤 2. Participantes Mic Club</h2>
  ${contestantRows}

  <h2 class="section-title">🎵 3. Karaoke Libre</h2>
  ${freeRows}
</body>
</html>`;
}

export function downloadPlaylistFile(data: PlaylistData): void {
  const htmlContent = generatePlaylistHTML(data);
  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `playlist-${data.eventName.replace(/\\s+/g, '-').toLowerCase()}-${Date.now()}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeHtml(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ============================================================================
// ARCHITECTURAL PLACEHOLDER FOR FUTURE YOUTUBE / SPOTIFY INTEGRATIONS
// ============================================================================
export interface IExternalPlaylistProvider {
  name: 'YouTube' | 'Spotify';
  createPlaylist(title: string, trackUrls: string[]): Promise<string>;
}
