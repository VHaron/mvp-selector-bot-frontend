import { start as slotStart } from "../planning";
import { ROOMS } from "../constants";
import type { Tournament } from "../types";
export const demo = !import.meta.env.VITE_TERMINAL_API;
const names = [
  "Evening Classic",
  "Daily Big PKO",
  "Deep Stack",
  "Mystery Drop",
  "Sunset Knockout",
  "Mini Main",
  "Prime Time",
  "Lucky Sevens Turbo",
  "Night Sprint Hyper",
  "Daily Special",
  "High Five Freezeout",
  "Late Edition",
  "Midnight Rush",
  "Bounty Hunters",
  "Night Owl",
  "Last Call",
];
const key = "terminal-v1";
const previous = Number(localStorage.getItem(key + "-start"));
const start =
  previous && previous > Date.now() - 3600000
    ? previous
    : Math.ceil(Date.now() / 900000) * 900000;
if (demo) localStorage.setItem(key + "-start", String(start));
export const sample: Tournament[] = names.map((name, i) => {
  const d = new Date(start + 10800000 + (i * 20 + 10) * 60000);
  const price = [11, 5.5, 16.5, 8.8, 22, 15, 11, 7.7][i % 8];
  return {
    id: String(i + 1),
    name,
    room: ROOMS[["247", "246", "252", "244"][i % 4]],
    time_start: d.toISOString().slice(11, 16),
    day_week: ["вс", "пн", "вт", "ср", "чт", "пт", "сб"][d.getUTCDay()],
    duration: String([3, 2, 3.5, 2.5][i % 4]),
    buyin: String(price),
    ev_mtt: (price * [0.16, 0.22, 0.12, 0.28, 0.19][i % 5]).toFixed(2),
    priority: String((i % 3) + 1),
    roi_str: "",
    afs: "580",
    gtd: String([5000, 2000, 10000, 3000][i % 4]),
  };
});
export function previewCall(endpoint: string, body: unknown) {
  const b = body as Record<string, unknown>;
  const db = JSON.parse(localStorage.getItem(key) || "{}");
  const ok = { status: "success" };
  if (endpoint === "tournaments") {
    const priorities = b.priorities as Record<string, string>;
    const structs = b.structs as Record<string, string>;
    const from = b.date_from
      ? new Date(String(b.date_from).replace(" ", "T")).getTime()
      : 0;
    const to = b.date_to
      ? new Date(String(b.date_to).replace(" ", "T")).getTime()
      : Infinity;
    return {
      ...ok,
      data: sample.filter((t) => {
        const type = /hyper/i.test(t.name)
          ? "isHyperTurbo"
          : /turbo/i.test(t.name)
            ? "isTurbo"
            : /pko|bounty|knockout/i.test(t.name)
              ? "isPko"
              : "isFreezeout";
        return (
          priorities["priority" + t.priority] !== "0" &&
          structs[type] !== "0" &&
          slotStart(t) >= from &&
          slotStart(t) <= to
        );
      }),
    };
  }
  if (endpoint.startsWith("get_"))
    return {
      ...ok,
      ...db,
      grid: db.grid ?? sample.filter((_, i) => [0, 2, 5, 6, 9].includes(i)),
    };
  if (endpoint === "save_named_grid")
    db.saved_grids = { ...db.saved_grids, [String(b.name)]: b.grid };
  else if (endpoint === "save_session_history")
    db.history = [
      ...(db.history || []).filter(
        (s: { id: string }) => s.id !== (b.session_data as { id: string }).id,
      ),
      b.session_data,
    ];
  else if (endpoint === "clear_sessions_history") db.history = [];
  else if (endpoint.startsWith("save_"))
    for (const [field, v] of Object.entries(b))
      if (field !== "session_token") db[field] = v;
  localStorage.setItem(key, JSON.stringify(db));
  return ok;
}
