import { Participant } from '@/types';

export interface ScoreBreakdown {
  participantId: string;
  name: string;
  baseScore: number;
  podiumPubSongPts: number;
  podiumPubPerfPts: number;
  podiumJurySongPts: number;
  podiumJuryPerfPts: number;
  podiumJuryHinchadaPts: number;
  totalScore: number;
}

export function calcBaseScore(p: Participant, bonusActive: boolean = false): number {
  if (!p.attended && !p.songConfirmed && p.people === 0 && p.extraPts === 0 && !hasAnyPrize(p)) {
    return 0;
  }

  let pts = 5; // Inscripción / asistencia al show
  pts += (p.people || 0); // 1 pt por cada persona de mesa/hinchada
  if (p.songConfirmed) pts += 3; // Canción elegida
  pts += (p.extraPts || 0); // Extra manual admin
  if (bonusActive) pts += 5; // Bonus general de la fecha

  if (p.prizes?.bestSong) pts += 10;
  if (p.prizes?.bestPerf) pts += 10;
  if (p.prizes?.bestHinchada) pts += 8;
  if (p.prizes?.bestMesa) pts += 8;

  return pts;
}

function hasAnyPrize(p: Participant): boolean {
  return !!(p.prizes?.bestSong || p.prizes?.bestPerf || p.prizes?.bestHinchada || p.prizes?.bestMesa);
}

export function getJuryTotal(p: Participant, category: 'song' | 'perf' | 'hinchada'): number {
  const scores = p.juryScores?.[category] || {};
  const vals = Object.values(scores);
  if (!vals.length) return 0;

  // Si los puntajes están estructurados por jurorId: { j_1: { afinacion: 8, ... }, j_2: { ... } }
  if (typeof vals[0] === 'object' && vals[0] !== null) {
    return vals.reduce((total: number, js: any) => {
      if (typeof js === 'object' && js !== null) {
        return total + Object.values(js).reduce((s: number, v: any) => s + (parseInt(v) || 0), 0);
      }
      return total + (parseInt(js) || 0);
    }, 0);
  }
  return vals.reduce((s: number, v: any) => s + (parseInt(v) || 0), 0);
}

export function calculatePodiumRanks<T extends { id: string }>(
  items: T[],
  scoreExtractor: (item: T) => number
): { id: string; rank: number; podiumPts: number; score: number }[] {
  const sorted = items
    .map(item => ({ id: item.id, score: scoreExtractor(item) }))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score);

  const results: { id: string; rank: number; podiumPts: number; score: number }[] = [];
  let currentRank = 0;
  let currentScore = -1;

  sorted.forEach((entry, index) => {
    if (entry.score !== currentScore) {
      currentRank = index + 1;
      currentScore = entry.score;
    }

    let podiumPts = 0;
    if (currentRank === 1) podiumPts = 5;
    else if (currentRank === 2) podiumPts = 3;
    else if (currentRank === 3) podiumPts = 2;

    results.push({ ...entry, rank: currentRank, podiumPts });
  });

  return results;
}

export function computeEventScores(participants: Participant[], bonusActive: boolean = false): Record<string, ScoreBreakdown> {
  const pubSongPodium = calculatePodiumRanks(participants, p => p.votes?.song || 0);
  const pubPerfPodium = calculatePodiumRanks(participants, p => p.votes?.perf || 0);
  const jurySongPodium = calculatePodiumRanks(participants, p => getJuryTotal(p, 'song'));
  const juryPerfPodium = calculatePodiumRanks(participants, p => getJuryTotal(p, 'perf'));
  const juryHinchadaPodium = calculatePodiumRanks(participants, p => getJuryTotal(p, 'hinchada'));

  const result: Record<string, ScoreBreakdown> = {};

  participants.forEach(p => {
    result[p.id] = {
      participantId: p.id,
      name: p.name,
      baseScore: calcBaseScore(p, bonusActive),
      podiumPubSongPts: 0,
      podiumPubPerfPts: 0,
      podiumJurySongPts: 0,
      podiumJuryPerfPts: 0,
      podiumJuryHinchadaPts: 0,
      totalScore: 0
    };
  });

  pubSongPodium.forEach(x => { if (result[x.id]) result[x.id].podiumPubSongPts = x.podiumPts; });
  pubPerfPodium.forEach(x => { if (result[x.id]) result[x.id].podiumPubPerfPts = x.podiumPts; });
  jurySongPodium.forEach(x => { if (result[x.id]) result[x.id].podiumJurySongPts = x.podiumPts; });
  juryPerfPodium.forEach(x => { if (result[x.id]) result[x.id].podiumJuryPerfPts = x.podiumPts; });
  juryHinchadaPodium.forEach(x => { if (result[x.id]) result[x.id].podiumJuryHinchadaPts = x.podiumPts; });

  participants.forEach(p => {
    const s = result[p.id];
    s.totalScore = s.baseScore + s.podiumPubSongPts + s.podiumPubPerfPts + s.podiumJurySongPts + s.podiumJuryPerfPts + s.podiumJuryHinchadaPts;
  });

  return result;
}
