import type { Tournament } from '../types';
import { getLocalTimeDate, getRoomCurrency, parseNum } from '../utils';

export type GridConstraints = {
  maxConcurrentTournaments: number;
  maxBuyinPerRoom: number;
  assumedDurationHours: number;
};

export function getGridConstraintViolation(
  tournaments: Tournament[],
  constraints: GridConstraints,
): string | null {
  const buyinsByRoom = new Map<string, number>();
  for (const tournament of tournaments) {
    buyinsByRoom.set(
      tournament.room,
      (buyinsByRoom.get(tournament.room) || 0) + parseNum(tournament.buyin),
    );
  }

  if (constraints.maxBuyinPerRoom > 0) {
    for (const [room, total] of buyinsByRoom) {
      if (total > constraints.maxBuyinPerRoom + 0.000001) {
        const currency = getRoomCurrency(room);
        return `Лимит бай-ина превышен для ${room}: ${currency}${total.toFixed(2)} при лимите ${currency}${constraints.maxBuyinPerRoom.toFixed(2)}.`;
      }
    }
  }

  if (constraints.maxConcurrentTournaments > 0) {
    const fallbackHours = Math.max(0.25, constraints.assumedDurationHours || 4);
    const events: Array<{ time: number; type: number }> = [];

    for (const tournament of tournaments) {
      if (!tournament.time_start) continue;
      const start = getLocalTimeDate(tournament.time_start, tournament.day_week, tournament.room).getTime();
      const parsedDuration = Number.parseFloat((tournament.duration || '').replace(',', '.'));
      const durationHours = Number.isFinite(parsedDuration) && parsedDuration > 0
        ? parsedDuration
        : fallbackHours;
      const end = start + durationHours * 60 * 60 * 1000;
      events.push({ time: start, type: 1 }, { time: end, type: -1 });
    }

    events.sort((a, b) => a.time - b.time || a.type - b.type);
    let current = 0;
    let peak = 0;
    for (const event of events) {
      current += event.type;
      peak = Math.max(peak, current);
    }

    if (peak > constraints.maxConcurrentTournaments) {
      return `Лимит одновременных турниров превышен: расчётный пик ${peak}, максимум ${constraints.maxConcurrentTournaments}. Для турниров без длительности используется оценка ${fallbackHours} ч.`;
    }
  }

  return null;
}
