import { useState } from "react";
import type { Tournament } from "../types";
import { clock, start, end, measure } from "../planning";
export function LoadCurve({
  grid,
  limit,
}: {
  grid: Tournament[];
  limit: number;
}) {
  const [selected, pick] = useState<number | null>(null);
  const spans = grid
    .map((t) => ({ t, a: start(t), b: end(t) }))
    .filter((x) => x.b > x.a);
  if (!spans.length) return null;
  const { first, last, peak, at } = measure(
    spans.map((x) => x.t),
    {},
  );
  const step = 1800000,
    origin = Math.floor(first / step) * step;
  const slots = Array.from(
    { length: Math.min(336, Math.ceil((last - origin) / step)) },
    (_, i) => {
      const a = origin + i * step;
      const overlap = spans.filter((x) => x.a < a + step && x.b > a);
      const times = [a, ...overlap.filter((x) => x.a >= a).map((x) => x.a)];
      const active = times
        .map((time) => ({
          time,
          rows: overlap.filter((x) => x.a <= time && x.b > time),
        }))
        .sort((x, y) => y.rows.length - x.rows.length)[0];
      return { a, ...active };
    },
  );
  const chosen =
    slots.find((x) => x.a === selected) ||
    slots.find((x) => x.a <= at && at < x.a + step) ||
    slots[0];
  return (
    <details className="curve" open>
      <summary>
        Нагрузка · пик {peak} в {clock(at)}{" "}
        {limit > 0 ? " · лимит " + limit : ""}
      </summary>
      <div className="bars">
        {slots.map((s) => (
          <button
            key={s.a}
            aria-pressed={chosen.a === s.a}
            onMouseEnter={() => pick(s.a)}
            onFocus={() => pick(s.a)}
            onClick={() => pick(s.a)}
          >
            <small>{s.rows.length}</small>
            <i
              style={{
                height: Math.max(1, (s.rows.length / peak) * 48),
                background:
                  limit && s.rows.length > limit ? "#ff9676" : undefined,
              }}
            />
            <small>{clock(s.a)}</small>
          </button>
        ))}
      </div>
      <p>
        {new Date(chosen.time).toLocaleString("ru-RU", {
          weekday: "short",
          hour: "2-digit",
          minute: "2-digit",
        })}{" "}
        ·{" "}
        {chosen.rows.map((x) => x.t.name + " (" + x.t.room + ")").join(" · ") ||
          "Нет столов"}
      </p>
    </details>
  );
}
