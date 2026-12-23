import { TournamentName } from "./PriorityBadge";
import { useConfirmation } from "./Sheet";
import { useEffect, useState } from "react";
import type { Tournament, SessionData } from "../types";
import type { useAppController } from "../hooks/useAppController";
import { getRoomCurrency, cleanTournamentName, getUniqueId } from "../utils";
import { clock, price, start, usd, type Limits } from "../planning";
import { apiCall } from "../services/api";
import { useLocal } from "./Planner";
type C = ReturnType<typeof useAppController>;
type Entry = {
  t: Tournament;
  status: string;
  re: number;
  prize: string;
  entered: number;
  finished: number;
};
type Run = { entries: Entry[]; limits: Limits; id: string };
export type Result = {
  room: string;
  name: string;
  cost: number;
  cash: number;
  re: number;
  minutes: number;
};
export const resultKey = (t: { room: string; name: string }) =>
  t.room + " / " + cleanTournamentName(t.name);
export function records(history: SessionData[]) {
  const groups = new Map<string, Result[]>();
  for (const s of history)
    for (const r of s.results || [])
      groups.set(resultKey(r), [...(groups.get(resultKey(r)) || []), r]);
  return groups;
}
export function numbers(rows: Result[]) {
  const cost = rows.reduce((s, r) => s + r.cost, 0),
    cash = rows.reduce((s, r) => s + r.cash, 0);
  return {
    cost,
    cash,
    profit: cash - cost,
    roi: cost ? (((cash - cost) * 100) / cost).toFixed(1) + "%" : "—",
    re: rows.reduce((s, r) => s + r.re, 0),
    minutes: Math.round(rows.reduce((s, r) => s + r.minutes, 0) / rows.length),
  };
}
export function Live({
  c,
  limits,
  done,
}: {
  c: C;
  limits: Limits;
  done: () => void;
}) {
  const [run, set] = useLocal<Run | null>("terminal-live", null);
  const { ask, prompt } = useConfirmation();
  const [now, tick] = useState(Date.now());
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (!run)
    return (
      <div className="start-live">
        <h2>Игровая сессия</h2>
        <p>
          {c.grid.length} турниров · Ручной учёт. Действия в клиенте рума не
          выполняются.
        </p>
        <button
          className="finish"
          disabled={!c.grid.length || !c.isSettingsLoaded}
          onClick={() =>
            set({
              id: crypto.randomUUID(),
              limits,
              entries: [...c.grid]
                .sort((a, b) => start(a) - start(b))
                .map((t) => ({
                  t,
                  status: "План",
                  re: 0,
                  prize: "",
                  entered: 0,
                  finished: 0,
                })),
            })
          }
        >
          Начать сессию
        </button>
      </div>
    );
  const { entries } = run;
  const rows = entries.filter((e) => e.entered);
  const cost = rows.reduce(
    (s, e) => s + price(e.t, run.limits) * (1 + e.re),
    0,
  );
  const playing = entries.filter((e) => e.status === "В игре").length;
  const next = entries.find((e) => e.status === "План");
  const delta = next ? Math.ceil((start(next.t) - now) / 60000) : 0;
  const update = (e: Entry, values: Partial<Entry>) =>
    set({
      ...run,
      entries: entries.map((r) => (r === e ? { ...r, ...values } : r)),
    });
  async function finish(session: Run) {
    if (busy) return;
    wait(true);
    try {
      const balances = { ...c.balances };
      const results = rows.map((e) => {
        const { room, name } = e.t,
          prize = Number(e.prize) || 0;
        const amount = price(e.t, session.limits) * (1 + e.re);
        const rate =
          getRoomCurrency(room) === "€" ? Number(session.limits.rate) || 1 : 1;
        balances[room] = (balances[room] || 0) + prize - amount / rate;
        return {
          room,
          name,
          cost: amount,
          cash: prize * rate,
          re: e.re,
          minutes: Math.max(0, Math.round((e.finished - e.entered) / 60000)),
        };
      });
      const { cash, profit } = numbers(results);
      const s = {
        id: session.id,
        date: new Date().toLocaleDateString("ru-RU"),
        total_buyin: cost,
        total_cashes: cash,
        profit,
        tournaments_count: rows.length,
        results,
      };
      const response = await apiCall("save_session_history", {
        session_token: c.sessionToken,
        session_data: s,
      });
      if (response.status !== "success")
        throw Error("Не удалось записать сессию");
      c.setSessionsHistory([s, ...c.sessionsHistory]);
      set(null);
      c.setBalances(balances);
      await apiCall("save_balances", {
        session_token: c.sessionToken,
        balances,
      });
      if (
        c.grid.length === entries.length &&
        entries.every((e) =>
          c.grid.some((t) => getUniqueId(t) === getUniqueId(e.t)),
        )
      )
        c.clearGrid();
      done();
    } catch {
      report("Ошибка сохранения. Проверьте дневник и остатки.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="liveboard">
      {prompt}
      <h2>
        В игре {playing}
        {run.limits.tables ? " / " + run.limits.tables : ""} · {usd(cost)}{" "}
        <small>
          {next
            ? next.t.name +
              (delta > 0 ? " через " + delta + " мин" : " · старт прошёл")
            : "Все старты отмечены"}
        </small>
      </h2>
      {((run.limits.tables && playing > Number(run.limits.tables)) ||
        (run.limits.cost && cost > Number(run.limits.cost))) && (
        <p className="warn">Фактическая нагрузка выше лимита.</p>
      )}
      <p>
        Призовые в валюте рума. Реэнтри по цене бай-ина. 1 € ={" "}
        {run.limits.rate || "1"} $. Состав зафиксирован на момент старта.
      </p>
      {entries.map((e) => (
        <div className="play" key={e.t.id + e.t.room + e.t.time_start}>
          <time>
            {clock(start(e.t))} · {e.t.room}
          </time>
          <b><TournamentName name={e.t.name} priority={e.t.priority} /></b>
          <small>{e.status}</small>
          {e.status === "План" && (
            <>
              <button
                className="finish"
                onClick={() =>
                  update(e, { status: "В игре", entered: Date.now() })
                }
              >
                В игре
              </button>
              <button onClick={() => update(e, { status: "Пропуск" })}>
                Пропустить
              </button>
            </>
          )}
          {e.status === "Пропуск" && (
            <button onClick={() => update(e, { status: "План" })}>
              Вернуть
            </button>
          )}
          {e.entered > 0 && (
            <>
              {e.re > 0 && (
                <button onClick={() => update(e, { re: e.re - 1 })}>−1</button>
              )}
              <button
                onClick={() =>
                  update(e, { re: e.re + 1, status: "В игре", finished: 0 })
                }
              >
                Реэнтри · {e.re}
              </button>
              {e.status === "В игре" ? (
                <>
                  <button
                    onClick={() =>
                      update(e, { status: "Завершён", finished: Date.now() })
                    }
                  >
                    Вылетел
                  </button>
                  <button
                    title="Отменить регистрацию"
                    onClick={() => {
                      ask(
                        "Сбросить отметки?",
                        e.t.name +
                          " · Реэнтри и призовые этого турнира будут сброшены.",
                        "Сбросить отметки",
                        () =>
                          update(e, {
                            entered: 0,
                            re: 0,
                            status: "План",
                            prize: "",
                            finished: 0,
                          }),
                      );
                    }}
                  >
                    ×
                  </button>
                </>
              ) : (
                <>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    aria-label={"Призовые " + e.t.name}
                    placeholder={"Призовые " + getRoomCurrency(e.t.room)}
                    value={e.prize}
                    onChange={(x) => update(e, { prize: x.target.value })}
                  />
                  <button
                    onClick={() => update(e, { status: "В игре", finished: 0 })}
                  >
                    Вернуть
                  </button>
                </>
              )}
            </>
          )}
        </div>
      ))}
      <div className="actions">
        <button
          onClick={() => {
            ask(
              "Отменить сессию?",
              "Текущие результаты Live не попадут в дневник.",
              "Завершить без записи",
              () => set(null),
            );
          }}
        >
          Отменить сессию
        </button>
        <button
          className="finish"
          disabled={
            !c.isSettingsLoaded ||
            busy ||
            !!next ||
            !!playing ||
            !rows.length ||
            rows.some((e) => Number(e.prize) < 0)
          }
          onClick={() =>
            ask(
              "Записать результаты?",
              "Турниров · " +
                rows.length +
                " · Бай-ины " +
                usd(cost) +
                ". Остатки румов обновятся.",
              "Подтвердить запись",
              () => finish(run),
            )
          }
        >
          Записать в дневник
        </button>
      </div>
      <small>
        Отметьте все турниры завершёнными или пропущенными. Пустые призовые
        считаются нулём.
      </small>
      {error}
    </div>
  );
}
