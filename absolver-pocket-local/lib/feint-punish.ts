import guide from './data/feint-punish-guide-2026-11-25.json' with { type: 'json' };
import type { DeckAttack, Move } from './deck';

export type FeintPunishDefense = 'kahlt' | 'windfall' | 'windfall-side' | 'forsaken';
export type FeintPunishFilter = 'all' | 'universal' | FeintPunishDefense;
export type FeintPunishMatch = 'all' | 'any';
export const FEINT_PUNISH_SOURCE = guide.source.url;
const universalWindow = {
  id: 'universal', label: 'Universal (all measured classes)',
  minDelayExclusive: Math.max(...guide.defenses.map(window => window.minDelayExclusive)),
  maxDelayExclusive: Math.min(...guide.defenses.map(window => window.maxDelayExclusive)),
};
export const FEINT_PUNISH_DEFENSES = [universalWindow, ...guide.defenses];
const timings = new Map(guide.moves.map(move => [move.id, move]));

export function feintPunishTiming(move: Move) {
  const timing = timings.get(move.id);
  return timing?.name === move.name ? timing : null;
}

export function feintPunishRange(previous: Move, defense: string) {
  const timing = feintPunishTiming(previous);
  const window = FEINT_PUNISH_DEFENSES.find(item => item.id === defense);
  if (!timing || !window) return null;
  // An interval must fit at BOTH ends. Do not round, include equality, or
  // substitute nominal startup for the guide's column-E impact measurement.
  return {
    minExclusive: timing.gapMax + window.minDelayExclusive,
    maxExclusive: timing.gapMin + window.maxDelayExclusive,
  };
}

export function matchesFeintPunish(move: Move, previous: readonly Move[], defense: string, match: FeintPunishMatch = 'all') {
  if (defense === 'all') return true;
  const timing = feintPunishTiming(move);
  if (!timing || previous.length === 0) return false;
  const fits = (bait: Move) => {
    const range = feintPunishRange(bait, defense);
    return !!range && timing.impact > range.minExclusive && timing.impact < range.maxExclusive;
  };
  return match === 'any' ? previous.some(fits) : previous.every(fits);
}

// Empty means all current incoming routes. Include the destination and move ID
// so a selection cannot silently carry over to another slot or replaced bait.
export const feintPreviousKey = (target: number, attack: DeckAttack) => `${target}:${attack.slot}:${attack.move?.id}`;
export function selectFeintPrevious(attacks: readonly DeckAttack[], target: number, keys: readonly string[]) {
  const selected = attacks.filter(attack => keys.includes(feintPreviousKey(target, attack)));
  return selected.length ? selected : [...attacks];
}
