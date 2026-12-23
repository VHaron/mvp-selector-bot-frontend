import {readTerminal} from "../services/terminalStore";
import { useState } from "react";
import { records, numbers } from "./Live";
import { usd } from "../planning";
import type { SessionData } from "../types";

type ChartData = {
  points: string;
  min: number;
  max: number;
  current: number;
  zeroY: number;
};
type Props = {
  totalBankroll: number;
  selectedRooms: string[];
  rooms: Record<string, string>;
  getRoomStyle: (roomName: string) => string;
  getRoomCurrency: (roomName: string) => string;
  balances: Record<string, number>;
  updateBalance: (roomName: string, value: string) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  monthsNames: string[];
  calendarMonth: number;
  calendarYear: number;
  getDaysInMonth: (year: number, month: number) => number;
  sessionsHistory: SessionData[];
  chartData: ChartData;
  clearHistory: () => void;
};

export function DiaryPanel(props: Props) {
  const {
    rooms,
    balances,
    updateBalance,
    getRoomCurrency,
    onPrevMonth,
    onNextMonth,
    monthsNames,
    calendarYear: y,
    calendarMonth: m,
    getDaysInMonth,
    sessionsHistory: history,
    chartData: chart,
    clearHistory,
  } = props;
  const groups = records(history);
  const [date, set] = useState("");
  const [query, search] = useState("");
  const rate =
    Number(JSON.parse(readTerminal("mvp.limits") || "{}").rate) || 1;
  const balance = Object.entries(balances).reduce(
    (s, [room, v]) => s + v * (getRoomCurrency(room) === "€" ? rate : 1),
    0,
  );
  const count = history.reduce((s, r) => s + r.tournaments_count, 0);
  const cost = history.reduce((s, r) => s + r.total_buyin, 0);
  return (
    <div className="ledger">
      <div className="summary">
        {[
          ["Банкролл ≈", usd(balance)],
          ["Турниры", count],
          ["Профит", usd(chart.current)],
          ["ROI", cost ? ((100 * chart.current) / cost).toFixed(1) + "%" : "—"],
        ].map(([label, value]) => (
          <div key={label}>
            <small>{label}</small>
            <b>{value}</b>
          </div>
        ))}
      </div>
      <details>
        <summary>Остатки по румам · 1 € = {rate} $ · ручной курс</summary>
        <div className="fieldgrid">
          {Object.values(rooms).map((room) => (
            <label key={room}>
              {room} · {getRoomCurrency(room)}
              <input
                type="number"
                step="0.01"
                placeholder="0"
                value={balances[room] ?? ""}
                onChange={(e) => updateBalance(room, e.target.value)}
              />
            </label>
          ))}
        </div>
      </details>
      <div className="book">
        <div>
          <h2>Календарь активности</h2>
          <div className="month">
            <button
              onClick={() => {
                set("");
                onPrevMonth();
              }}
            >
              ‹
            </button>
            {monthsNames[m]} {y}
            <button
              onClick={() => {
                set("");
                onNextMonth();
              }}
            >
              ›
            </button>
          </div>
          <div className="days">
            {"Пн Вт Ср Чт Пт Сб Вс".split(" ").map((d) => (
              <small key={d}>{d}</small>
            ))}
            {Array.from({ length: getDaysInMonth(y, m) }, (_, i) => {
              const day = new Date(y, m, i + 1),
                key = day.toLocaleDateString("ru-RU");
              const items = history.filter((s) => s.date === key),
                net = items.reduce((s, r) => s + r.profit, 0);
              return (
                <button
                  key={key}
                  style={{
                    gridColumnStart: i
                      ? undefined
                      : ((day.getDay() + 6) % 7) + 1,
                  }}
                  className={!items.length ? "" : net >= 0 ? "gain" : "loss"}
                  title={key + " · " + items.length + " · " + usd(net)}
                  aria-pressed={date === key}
                  onClick={() => set(date === key ? "" : key)}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <h2>График профита · {usd(chart.current)}</h2>
          {history.length ? (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              width="100%"
              height="180"
            >
              <path
                d={"M0 " + chart.zeroY + "h100"}
                stroke="#63726b"
                strokeDasharray="2"
                vectorEffect="non-scaling-stroke"
              />
              <polyline
                points={chart.points}
                stroke="#b5ed80"
                fill="none"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          ) : (
            <p>После первой сессии здесь появится график.</p>
          )}
          <h2>
            {date || "История сессий"}
            {date && <button onClick={() => set("")}>Все дни</button>}
          </h2>
          {history
            .filter((s) => !date || s.date === date)
            .map((s) => (
              <details key={s.id}>
                <summary>
                  {s.date} · {s.tournaments_count} турн. · {usd(s.profit)}
                </summary>
                <p>
                  Бай-ины {usd(s.total_buyin)} · Призовые {usd(s.total_cashes)}
                </p>
                {s.results?.map((r, i) => (
                  <p key={i}>
                    {r.room} · {r.name} · {usd(r.cash - r.cost)}
                  </p>
                ))}
              </details>
            ))}
        </div>
      </div>
      <h2>
        Личная статистика
        <input
          type="search"
          placeholder="Рум или турнир"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </h2>
      <p>По завершённым сессиям Live. На малой выборке ROI нестабилен.</p>
      <div style={{ overflowX: "auto" }}>
        <table className="metrics">
          <thead>
            <tr>
              {[
                "Рум / турнир",
                "Игр",
                "Реэнтри",
                "Ср. минут",
                "Бай-ины",
                "Профит",
                "ROI",
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...groups.entries()]
              .filter(([k]) => k.toLowerCase().includes(query.toLowerCase()))
              .map(([k, rows]) => {
                const r = numbers(rows);
                return (
                  <tr key={k}>
                    <td>{k}</td>
                    <td>{rows.length}</td>
                    <td>{r.re}</td>
                    <td>{r.minutes}</td>
                    <td>{usd(r.cost)}</td>
                    <td>{usd(r.profit)}</td>
                    <td>{r.roi}</td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
      {history.length > 0 && (
        <button onClick={clearHistory}>Очистить историю и статистику</button>
      )}
    </div>
  );
}
