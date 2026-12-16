import { Item } from '@/types';

const STOP_WORDS = new Set([
  'le', 'la', 'les', 'de', 'du', 'des', 'un', 'une', 'et', 'ou', 'en', 'au', 'aux',
  'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'son', 'sa', 'ses', 'ce', 'cet', 'cette',
  'avec', 'sans', 'dans', 'pour', 'par', 'sur', 'sous', 'vers', 'chez', 'pres',
  'objet', 'perdu', 'trouve', 'trouvee', 'perdue', 'description', 'declaration',
]);

const normalizeTokens = (text: string): Set<string> => {
  const cleaned = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ');

  const tokens = cleaned
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

  return new Set(tokens);
};

const haversineKm = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export interface ItemMatchResult {
  item: Item;
  score: number; // Real calculated percentage (40..99)
  distanceKm: number | null;
}

/**
 * Finds the best real database match in the opposite status (perdu <-> trouve)
 * using category, keyword overlap, and GPS/location proximity.
 */
export function findBestItemMatch(target: Item, allItems: Item[]): ItemMatchResult | null {
  if (target.type === 'resolu') return null;

  const oppositeType = target.type === 'perdu' ? 'trouve' : 'perdu';
  const targetTokens = normalizeTokens(`${target.title} ${target.description}`);
  const targetLocTokens = normalizeTokens(target.location);

  let best: ItemMatchResult | null = null;

  for (const candidate of allItems) {
    if (candidate.id === target.id || candidate.type !== oppositeType) {
      continue;
    }

    let score = 0;

    // 1. Category match (+40)
    if (candidate.category === target.category) {
      score += 40;
    }

    // 2. Keyword overlap in title + description (up to +35)
    const candTokens = normalizeTokens(`${candidate.title} ${candidate.description}`);
    if (targetTokens.size > 0 && candTokens.size > 0) {
      let shared = 0;
      targetTokens.forEach((t) => {
        if (candTokens.has(t)) shared++;
      });
      const ratio = shared / Math.max(1, Math.min(targetTokens.size, candTokens.size));
      score += Math.round(ratio * 35);
    }

    // 3. Real GPS distance or location text overlap (up to +25)
    let distanceKm: number | null = null;
    if (
      target.latitude != null &&
      target.longitude != null &&
      candidate.latitude != null &&
      candidate.longitude != null
    ) {
      distanceKm = haversineKm(
        target.latitude,
        target.longitude,
        candidate.latitude,
        candidate.longitude
      );
      if (distanceKm <= 1) score += 25;
      else if (distanceKm <= 5) score += 18;
      else if (distanceKm <= 15) score += 10;
      else if (distanceKm <= 30) score += 5;
    } else if (targetLocTokens.size > 0) {
      const candLocTokens = normalizeTokens(candidate.location);
      let sharedLoc = 0;
      targetLocTokens.forEach((t) => {
        if (candLocTokens.has(t)) sharedLoc++;
      });
      if (sharedLoc > 0) {
        score += Math.min(20, sharedLoc * 10);
      }
    }

    const clampedScore = Math.min(99, score);
    if (clampedScore >= 40 && (!best || clampedScore > best.score)) {
      best = {
        item: candidate,
        score: clampedScore,
        distanceKm: distanceKm !== null ? Math.round(distanceKm * 10) / 10 : null,
      };
    }
  }

  return best;
}
