import { useState, useCallback, useRef } from "react";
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
  const [width, resize] = useState(600);
  const observer = useRef<ResizeObserver | null>(null);
  const watch = useCallback((node: HTMLDivElement | null) => {
    observer.current?.disconnect();
    if (!node) return;
    observer.current = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width) resize(entry.contentRect.width);
    });
    observer.current.observe(node);
  }, []);
  const spans = grid
    .map((t) => ({ t, a: start(t), b: end(t) }))
    .filter((x) => x.t.time_start && x.b > x.a && Number.isFinite(x.b));
  if (!spans.length) return null;
  const { first, last, peak, at } = measure(
    spans.map((x) => x.t),
    {},
  );
  const capacity = Math.max(3, Math.floor(width / 52));
  const unit = 1800000;
  const origin = Math.floor(first / unit) * unit;
  const required = Math.ceil((last - origin) / (unit * capacity));
  const step = unit * ([1, 2, 4, 6, 8, 12, 24, 48].find(n => n >= required) ?? required);
  const stamp = (time: number) => new Date(time).toLocaleString("ru-RU", {
    day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"
  });
  const slots = Array.from(
    { length: Math.ceil((last - origin) / step) },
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
        Нагрузка · пик {peak} в {clock(at)} · шаг {step === unit ? "30 мин" : step / 3600000 + " ч"}
        {limit > 0 ? " · лимит " + limit : ""}
      </summary>
      <div className="bars" ref={watch}>
        {slots.map((s) => (
          <button
            key={s.a}
            title={stamp(s.a) + " — " + stamp(Math.min(last, s.a + step)) + " · максимум " + s.rows.length}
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
            <small>{step >= 86400000 ? stamp(s.a).slice(0, 5) : clock(s.a)}</small>
          </button>
        ))}
      </div>
      <p>
        {new Date(chosen.time).toLocaleString("ru-RU", {
          weekday: "short", day: "2-digit", month: "2-digit",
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
