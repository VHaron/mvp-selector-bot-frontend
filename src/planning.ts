import type { Tournament as T } from "./types";
import {
  getLocalTimeDate,
  getRoomCurrency,
  getTournamentFormats,
  parseNum,
  getUniqueId,
} from "./utils";

export const fields = {
  cost: "Загрузка с резервом, $",
  abi: "ABI, $",
  tables: "Столов одновременно",
  count: "Число турниров",
  afs: "AFS турнира",
  turbo: "Доля Turbo, %",
  ev: "Минимум EV, $",
  reserve: "Резерв на реэнтри, %",
  from: "Начало сессии",
  until: "Последний старт",
  finish: "Финиш до",
  rate: "USD за 1 EUR",
};
export type Limits = Partial<Record<keyof typeof fields, string>>;
export const usd = (n: number) => "$" + n.toFixed(2);
export const clock = (v: number) =>
  v
    ? new Date(v).toLocaleTimeString("ru-RU", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
export const start = (t: T) =>
  getLocalTimeDate(t.time_start, t.day_week, t.room).getTime();
export const price = (t: T, l: Limits) =>
  parseNum(t.buyin) *
  (getRoomCurrency(t.room) === "€" ? Number(l.rate) || 1 : 1);
export const end = (t: T) =>
  start(t) + Math.max(0, parseNum(t.duration)) * 3600000;
export const same = (a: T, b: T) => getUniqueId(a) === getUniqueId(b);
export function measure(g: T[], l: Limits) {
  const cost = g.reduce((s, t) => s + price(t, l), 0),
    ev = g.reduce((s, t) => s + parseNum(t.ev_mtt), 0);
  const abi = cost / (g.length || 1),
    budget = cost * (1 + Number(l.reserve || 0) / 100);
  const times = g.map(start),
    ends = g.map(end);
  const first = g.length ? Math.min(...times) : 0,
    last = g.length ? Math.max(...ends) : 0;
  const events = g
    .flatMap((_, i) =>
      ends[i] > times[i]
        ? [
            [times[i], 1],
            [ends[i], -1],
          ]
        : [],
    )
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let peak = 0,
    at = 0,
    current = 0;
  for (const [time, delta] of events) {
    current += delta;
    if (current > peak) {
      peak = current;
      at = time;
    }
  }
  const errors: string[] = [];
  const max = (k: keyof Limits, n: number, label: string) => {
    if (l[k] && n > Number(l[k]) + 1e-7) errors.push(label + " > " + l[k]);
  };
  max("cost", budget, "Загрузка");
  max("abi", abi, "ABI");
  max("tables", peak, "Столы");
  max("count", g.length, "Турниры");
  max("afs", Math.max(0, ...g.map((t) => parseNum(t.afs))), "AFS");
  max(
    "turbo",
    (100 * g.filter((t) => getTournamentFormats(t.name).isTurbo).length) /
      (g.length || 1),
    "Turbo %",
  );
  if (l.ev && g.some((t) => parseNum(t.ev_mtt) < Number(l.ev)))
    errors.push("EV ниже " + l.ev);
  if (l.from && first && first < new Date(l.from).getTime())
    errors.push("Ранний старт");
  if (l.until && times.some((t) => t > new Date(l.until!).getTime()))
    errors.push("Поздний старт");
  if (l.finish && last > new Date(l.finish).getTime())
    errors.push("Финиш после " + clock(new Date(l.finish).getTime()));
  const missing = g.filter(
    (t) => !t.time_start || parseNum(t.duration) <= 0,
  ).length;
  if (missing && (l.tables || l.finish)) errors.push("Неизвестна длительность");
  return {
    peak,
    at,
    first,
    last,
    ev,
    cost,
    budget,
    abi,
    errors,
    missing,
    count: g.length,
    hours: (last - first) / 3600000,
  };
}
export type Summary = ReturnType<typeof measure>;
export function replacements(g: T[], pool: T[], l: Limits) {
  const seen = new Set(g.map(getUniqueId));
  const candidates = pool
    .filter((t) => !seen.has(getUniqueId(t)))
    .sort((a, b) => parseNum(b.ev_mtt) - parseNum(a.ev_mtt));
  const base = measure(g, l);
  return g
    .flatMap((out, index) => {
      const rest = g.filter((_, i) => index !== i);
      for (const add of candidates) {
        const next = [...rest, add],
          stats = measure(next, l);
        if (
          !stats.errors.length &&
          (base.errors.length ||
            stats.ev > base.ev + 0.001 ||
            stats.peak < base.peak)
        )
          return [{ out, add, next, stats }];
      }
      return [];
    })
    .sort((a, b) => b.stats.ev - a.stats.ev)
    .slice(0, 4);
}
