import {readTerminal, writeTerminal} from "../services/terminalStore";
import { Sheet } from "./Sheet";
import { useState } from "react";
import type { Tournament as T } from "../types";
import type { useAppController } from "../hooks/useAppController";
import {
  clock,
  fields,
  measure,
  replacements,
  same,
  start,
  usd,
  type Limits,
  type Summary,
} from "../planning";
import { cleanTournamentName } from "../utils";
type C = ReturnType<typeof useAppController>;
export function useLocal<A>(key: string, initial: A): [A, (v: A) => void] {
  const [value, set] = useState<A>(
    () => JSON.parse(readTerminal(key) || "null") ?? initial,
  );
  return [
    value,
    (v) => {
      writeTerminal(key, JSON.stringify(v));
      set(v);
    },
  ];
}
export function Metrics({
  a,
  b,
  title = "После",
}: {
  a: Summary;
  b: Summary;
  title?: string;
}) {
  const rows = (s: Summary) => [
    s.count,
    usd(s.cost),
    usd(s.budget),
    usd(s.abi),
    usd(s.ev),
    s.peak,
    clock(s.last),
    s.hours.toFixed(1),
    s.hours ? usd(s.ev / s.hours) : "—",
  ];
  return (
    <table className="metrics">
      <thead>
        <tr>
          <th>Показатель</th>
          <th>Сейчас</th>
          <th>{title}</th>
        </tr>
      </thead>
      <tbody>
        {[
          "Турниры",
          "Бай-ины",
          "С резервом",
          "ABI",
          "EV",
          "Пик столов",
          "Финиш ≈",
          "Часы",
          "EV/ч",
        ].map((name, i) => (
          <tr key={name}>
            <td>{name}</td>
            <td>{rows(a)[i]}</td>
            <td>{rows(b)[i]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
export function usePlanner(c: C) {
  const [quote, setQuote] = useState({label:"Получить курс ЕЦБ",rate:""});
  async function getRate(){
    setQuote({label:"Загрузка…",rate:""});
    try {
      const res=await fetch("/rates/eur-usd");
      if(!res.ok) throw Error();
      const xml=new DOMParser().parseFromString(await res.text(),"application/xml");
      const usd=xml.querySelector('Cube[currency="USD"]');
      const rate=usd?.getAttribute("rate");
      const date=usd?.parentElement?.getAttribute("time");
      if(!date || !rate || !(Number(rate)>0) || !Number.isFinite(Number(rate))) throw Error();
      setQuote({label:"Применить курс ЕЦБ за "+date+" · "+rate+" $",rate});
    }catch{setQuote({label:"Курс недоступен · Повторить",rate:""})}
  }
  const [limits, save] = useLocal<Limits>("mvp.limits", {});
  const [profiles, store] = useLocal<Record<string, Limits>>(
    "mvp.profiles",
    {},
  );
  const [name, rename] = useState("");
  const [panel, open] = useState("");
  const [hover, peek] = useState<T | null>(null);
  const [msg, tell] = useState("");
  const [chosen, choose] = useState("");
  const base = measure(c.grid, limits);
  const preview = hover ? measure([...c.grid, hover], limits) : null;
  function replace(next: T[]) {
    const problems = measure(next, limits).errors;
    if (problems.length) {
      tell(problems.join(" · "));
      return;
    }
    c.setGrid(next);
    peek(null);
    tell("");
    open("");
  }
  function toggle(t: T) {
    peek(null);
    tell("");
    if (c.grid.some((x) => same(x, t))) c.toggleGrid(t);
    else replace([...c.grid, t]);
  }
  function bulk(kind: string) {
    const next = [...c.grid];
    let skipped = 0;
    for (const t of c.filteredTournaments) {
      if (
        (kind === "top" ? t.priority !== "1" : !c.isOverlay(t)) ||
        next.some((x) => same(x, t)) ||
        c.notes[c.getNoteKey(t)]?.tag === "skip"
      )
        continue;
      if (measure([...next, t], limits).errors.length) skipped++;
      else next.push(t);
    }
    c.setGrid(next);
    tell(
      "Добавлено " +
        (next.length - c.grid.length) +
        " · исключено по лимитам " +
        skipped,
    );
  }
  const other = Object.hasOwn(c.savedGrids, chosen)
    ? c.savedGrids[chosen]
    : undefined;
  const changes =
    panel === "compare"
      ? replacements(
          c.grid,
          c.filteredTournaments.filter(
            (t) => c.notes[c.getNoteKey(t)]?.tag !== "skip",
          ),
          limits,
        )
      : [];
  const controls = (
    <div className="plan-controls">
      <button
        className="limits-trigger"
        onClick={() => {
          peek(null);
          open("limits");
        }}
      >
        Лимиты · {Object.values(limits).filter(Boolean).length}
      </button>
      <button
        onClick={() => {
          open("compare");
          void c.loadNamedGrids().then(() => c.setIsSavedGridsOpen(false));
        }}
      >
        Сравнить
      </button>
    </div>
  );
  const head = (
    <>
      <small>
        1 € = {limits.rate || "1"} $ {!limits.rate && "· условно"}
        {limits.reserve ? " · С резервом " + usd(base.budget) : ""}
      </small>
      {base.missing > 0 && <p>Нет прогноза для {base.missing} турниров</p>}
      {base.errors.length > 0 && (
        <p className="warn">{base.errors.join(" · ")}</p>
      )}
      {msg && (
        <button className="warn" onClick={() => tell("")}>
          {msg} ×
        </button>
      )}
      {preview && hover && (
        <div className="forecast">
          <small>+ {cleanTournamentName(hover.name)}</small>
          <Metrics a={base} b={preview} />
          <p className="warn">{preview.errors.join(" · ")}</p>
        </div>
      )}
    </>
  );
  const dialog = panel && (
    <Sheet
      wide
      close={() => open("")}
      title={panel === "limits" ? "Ограничения сетки" : "Сравнение и замены"}
    >
      {panel === "limits" ? (
        <>
          <small>
            Пусто — без ограничения. Время местное. Стоимость включает резерв
            при проверке бюджета. Введите курс вручную или загрузите его из ЕЦБ.
          </small>
          <button type="button" disabled={quote.label==="Загрузка…"} onClick={()=>{
            if(!quote.rate) return void getRate();
            save({...limits,rate:quote.rate});
            setQuote({label:"Получить курс ЕЦБ",rate:""});
          }}>{quote.label}</button>
          <div className="fieldgrid">
            {(Object.keys(fields) as (keyof Limits)[]).map((k) => {
              const date = ["from", "until", "finish"].includes(k);
              return (
                <label key={k}>
                  {fields[k]}
                  <input
                    type={date ? "datetime-local" : "number"}
                    placeholder="—"
                    min={k === "ev" ? undefined : 0}
                    step="any"
                    value={limits[k] || ""}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (
                        v &&
                        !date &&
                        ((k !== "ev" && +v < 0) ||
                          (k === "rate" && +v <= 0) ||
                          (k === "turbo" && +v > 100))
                      )
                        return;
                      save({ ...limits, [k]: v });
                      tell("");
                    }}
                  />
                </label>
              );
            })}
          </div>
          <p className="warn">{base.errors.join(" · ")}</p>
          <div className="actions">
            <input
              placeholder="Название профиля"
              value={name}
              onChange={(e) => rename(e.target.value)}
            />
            <button
              disabled={!name.trim()}
              onClick={() => store({ ...profiles, [name.trim()]: limits })}
            >
              Сохранить профиль
            </button>
            <button
              onClick={() => {
                save({ rate: limits.rate });
                tell("");
              }}
            >
              Снять лимиты
            </button>
          </div>
          <div className="actions">
            {Object.keys(profiles).map((k) => (
              <button
                key={k}
                onClick={() => {
                  save(profiles[k]);
                  rename(k);
                }}
              >
                {k}
              </button>
            ))}
          </div>
          <small>
            Изменения действуют сразу. Уже выбранные турниры сохраняются.
          </small>
        </>
      ) : (
        <>
          <select
            aria-label="Вторая сетка"
            value={chosen}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">Выберите сохранённую сетку</option>
            {Object.keys(c.savedGrids).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          {other ? (
            <>
              <Metrics a={base} b={measure(other, limits)} title={chosen} />
              <p className="warn">
                {measure(other, limits).errors.join(" · ")}
              </p>
            </>
          ) : (
            <p>
              Сохраните одну сетку, измените текущую и выберите сохранённый
              вариант.
            </p>
          )}
          <h3>Замены из текущей выборки</h3>
          {!changes.length && (
            <small>
              Нет одиночной замены, которая соблюдает лимиты и улучшает EV или
              пик. Попробуйте расширить выборку.
            </small>
          )}
          {changes.map((x) => (
            <div className="swap" key={x.out.id + x.out.name}>
              <div>
                {clock(start(x.out))} {x.out.name} → {clock(start(x.add))}{" "}
                {x.add.name}
              </div>
              <small>
                EV {usd(base.ev)} → {usd(x.stats.ev)} · пик {base.peak} →{" "}
                {x.stats.peak} · финиш {clock(x.stats.last)}
              </small>
              <button onClick={() => replace(x.next)}>Заменить</button>
            </div>
          ))}
        </>
      )}
    </Sheet>
  );
  return { base, controls, head, dialog, limits, toggle, bulk, peek, tell };
}
