import {readTerminal, writeTerminal, useSaving, flush} from "../services/terminalStore";
import { Sheet } from "./Sheet";
import { usePlanner } from "./Planner";
import { Live, records, resultKey, numbers } from "./Live";
import { clock, measure } from "../planning";
import { useEffect, useState } from "react";
import {
  Check,
  Plus,
  Search,
  RotateCcw,
  X,
  SlidersHorizontal,
  NotebookPen,
  LogOut,
  ChevronDown,
  Flame,
  Save,
  FolderOpen,
} from "lucide-react";
import type { useAppController } from "../hooks/useAppController";
import { ROOMS } from "../constants";
import type { Tournament } from "../types";
import {
  roomKey,
  cleanTournamentName,
  formatLocalTime,
  getLocalDayWeek,
  getRoomCurrency,
  getUniqueId,
  getLocalTimeDate,
  parseNum,
} from "../utils";
import { demo } from "../services/preview";
import { SmartTimer } from "./SmartTimer";
import { LoadCurve } from "./LoadCurve";

type Controller = ReturnType<typeof useAppController>;
const money = (n: number) => "$" + n.toFixed(2);
function RoomTabs({label, items, active, select}: {
  label: string;
  items: Tournament[];
  active: string;
  select: (room: string) => void;
}) {
  const counts = new Map<string, number>();
  const labels = new Map<string, string>();
  for (const {room} of items) {
    const key = roomKey(room);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (!labels.has(key)) labels.set(key, room.trim());
  }
  if (!counts.size && !active) return null;
  if (active && !counts.has(active)) counts.set(active, 0);
  return (
    <div className="room-tabs" role="group" aria-label={label}>
      {["", ...Array.from(counts.keys()).sort()].map(room => (
        <button key={room} aria-pressed={active === room}
          onClick={() => select(room === active ? "" : room)}>
          {labels.get(room) || room || "Все"} <span>{room ? counts.get(room) : items.length}</span>
        </button>
      ))}
    </div>
  );
}

const time = (t: Tournament) =>
  formatLocalTime(t.time_start, t.day_week, t.room);
const start = (t: Tournament) =>
  getLocalTimeDate(t.time_start, t.day_week, t.room).getTime();
const tabs = [
  ["search", "Расписание"],
  ["grid", "Сетка"],
  ["live", "Live"],
  ["diary", "Дневник"],
] as const;

export function Terminal({ c }: { c: Controller }) {
  const saving = useSaving();
  const [expanded, expand] = useState(false);
  const [only, show] = useState(false);
  const [dense, compact] = useState(
    readTerminal("density") === "compact",
  );
  const [group, groupBy] = useState("");
  const [confirm, ask] = useState(false);
  const { grid, activeTab, setActiveTab, totalEV, gridEndTime } = c;
  const plan = usePlanner(c);
  const totalBuyin = plan.base.cost;
  const history = records(c.sessionsHistory);
  const live = activeTab === "live";
  const running = !!JSON.parse(readTerminal("terminal-live") || "null");
  const viewing = activeTab === "grid";
  const [side, setSide] = useState("");
  useEffect(() => {
    if (side && !grid.some(t => roomKey(t.room) === side)) setSide("");
    if (group && !grid.some(t => roomKey(t.room) === group)) groupBy("");
  }, [grid, side, group]);
  const sorted = [...grid].sort((a, b) => start(a) - start(b));
  const ids = new Set(grid.map(getUniqueId));
  const candidates = only
    ? c.roomCandidates.filter(t => ids.has(getUniqueId(t)))
    : c.roomCandidates;
  const list = viewing
    ? group
      ? c.displayGrid.filter((t) => roomKey(t.room) === group)
      : c.displayGrid
    : only
      ? c.filteredTournaments.filter((t) => ids.has(getUniqueId(t)))
      : c.searchResults;
  const page = () => c.setCurrentPage(1);
  function chooseRooms(rooms: string[]) {
    c.setSelectedRooms(rooms);
    c.setSearchActiveRoom(null);
    page();
  }
  function reset() {
    c.setQuery("");
    c.setSearchActiveRoom(null);
    show(false);
    groupBy("");
    page();
    c.setMinBuyin(0);
    c.setMaxBuyin(1000);
    c.setMinEv(-10);
    c.setSelectedRooms(Object.keys(ROOMS));
    c.setPresetDate("clear");
    c.setStructFilters({
      freezeout: true,
      pko: true,
      turbo: true,
      hyperTurbo: true,
      turboPko6max: true,
      series: true,
    });
    c.setPriorityFilters({ p1: true, p2: true, p3: true });
  }
  return (
    <div
      className="studio terminal"
      data-density={dense ? "compact" : "normal"}
    >
      <nav>
        <strong>
          MVP<span> / selector</span>
        </strong>
        <div>
          {tabs.map(([id, title]) => (
            <button
              key={id}
              aria-pressed={activeTab === id}
              onClick={() => {
                groupBy("");
                setActiveTab(id);
              }}
            >
              {title}
            </button>
          ))}
        </div>
        <small className="account">
          {demo ? "Демо · локально" : "Тест · "+c.authenticatedSite}
          {saving==="saving" && <small>Сохранение…</small>}
          {saving==="failed" && <button onClick={()=>void flush()}>Не сохранено · Повторить</button>}
          {!demo && (
            <button disabled={saving==="saving"} title="Выход" onClick={c.logout}>
              <LogOut size={16} />
            </button>
          )}
        </small>
      </nav>
      <main>
        <header>
          <h1>
            {live
              ? "Live"
              : viewing
                ? "Текущая сетка"
                : activeTab === "diary"
                  ? "Дневник и банкролл"
                  : "Расписание"}
          </h1>
          {!live && activeTab !== "diary" && plan.controls}
          {activeTab === "search" && (
            <button onClick={reset} title="Сбросить фильтры">
              <RotateCcw size={15} />
              Сбросить
            </button>
          )}
        </header>
        {live && (
          <Live c={c} limits={plan.limits} done={() => setActiveTab("diary")} />
        )}
        {!live && activeTab !== "diary" && (
          <article>
            <aside>
              <h2>
                Моя сетка <em>{grid.length}</em>
              </h2>
              <section>
                {[
                  ["Бай-ины", money(totalBuyin)],
                  ["Ожидание", money(totalEV)],
                  ["ABI", grid.length ? money(totalBuyin / grid.length) : "—"],
                  ["Финиш ≈", grid.length ? gridEndTime : "—"],
                ].map(([k, v]) => (
                  <div key={k}>
                    <small>{k}</small>
                    <b>{v}</b>
                  </div>
                ))}
              </section>
              {plan.head}
              <RoomTabs label="Румы моей сетки" items={grid} active={side} select={setSide} />
              <div className="slip" key={side}>
                {sorted.filter(t => !side || roomKey(t.room) === side).map((t) => (
                  <button
                    key={getUniqueId(t)}
                    onClick={() => plan.toggle(t)}
                    title={"Убрать · " + t.room + " · " + t.name}
                  >
                    <time>{time(t)}</time>
                    <span>
                      {cleanTournamentName(t.name)}
                      <small>
                        {" "}
                        {t.room} · {getRoomCurrency(t.room)}
                        {t.buyin}
                      </small>
                    </span>
                    <X size={14} />
                  </button>
                ))}
                {!grid.length && "Выберите турнир в расписании"}
              </div>
              <div className="actions">
                <button disabled={!grid.length} onClick={c.saveNamedGrid}>
                  <Save size={15} />
                  Сохранить
                </button>
                <button
                  onClick={c.loadNamedGrids}
                  disabled={c.savedGridsLoading}
                >
                  <FolderOpen size={15} />
                  Загрузить
                </button>
              </div>
              {c.isSavedGridsOpen && !c.isReplaceGridConfirmOpen && (
                <Sheet
                  title="Сохранённые сетки"
                  close={() => c.setIsSavedGridsOpen(false)}
                >
                  <div className="saved">
                    {Object.entries(c.savedGrids).map(([name, items]) => {
                      const stats = measure(items, plan.limits);
                      return (
                        <button
                          key={name}
                          disabled={!!stats.errors.length}
                          onClick={() => c.selectSavedGrid(name)}
                        >
                          {name}
                          <small>
                            {items.length} турн. · {money(stats.cost)} · EV{" "}
                            {money(stats.ev)} · Пик {stats.peak}
                          </small>
                          {stats.errors.length > 0 && (
                            <small className="warn">
                              {stats.errors.join(" · ")}
                            </small>
                          )}
                        </button>
                      );
                    })}
                    {!Object.keys(c.savedGrids).length && (
                      <p>Сохраните первую сетку из расписания.</p>
                    )}
                  </div>
                  <footer>
                    <button onClick={() => c.setIsSavedGridsOpen(false)}>
                      Закрыть список
                    </button>
                  </footer>
                </Sheet>
              )}
              {grid.length > 0 && (
                <>
                  <small>
                    Пик {plan.base.peak} · {clock(plan.base.at)}　 Дисперсия ·{" "}
                    {c.gridVariance.label.toLowerCase()}
                  </small>
                  <div className="actions">
                    {confirm ? (
                      <>
                        <button
                          onClick={() => {
                            c.clearGrid();
                            ask(false);
                          }}
                        >
                          Да, очистить
                        </button>
                        <button onClick={() => ask(false)}>Отмена</button>
                      </>
                    ) : (
                      <>
                        <button onClick={() => ask(true)}>Очистить</button>
                        <button
                          className="finish"
                          onClick={
                            running
                              ? () => setActiveTab("live")
                              : c.openFinishModal
                          }
                        >
                          {running ? "В Live" : "Завершить"}
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </aside>
            <div className="workspace">
              {viewing ? (
                <div className="tools">
                  <select
                    aria-label="Порядок сетки"
                    value={c.sortOrder}
                    onChange={(e) =>
                      c.setSortOrder(e.target.value as typeof c.sortOrder)
                    }
                  >
                    <option value="time">По времени</option>
                    <option value="buyin">По бай-ину</option>
                    <option value="ev">По EV</option>
                    <option value="tier">По рейтингу</option>
                  </select>
                  <button onClick={() => setActiveTab("search")}>
                    К расписанию
                  </button>
                </div>
              ) : (
                <>
                  <div className="tools">
                    <label>
                      <Search size={16} />
                      <input
                        type="search"
                        placeholder="Поиск турнира"
                        value={c.query}
                        onChange={(e) => {
                          c.setQuery(e.target.value);
                          page();
                        }}
                      />
                    </label>
                    <div
                      className="room-picker"
                      ref={c.dropdownRef}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          c.setIsRoomsDropdownOpen(false);
                          c.dropdownRef.current
                            ?.querySelector("button")
                            ?.focus();
                        }
                      }}
                    >
                      <button
                        aria-expanded={c.isRoomsDropdownOpen}
                        onClick={() =>
                          c.setIsRoomsDropdownOpen(!c.isRoomsDropdownOpen)
                        }
                      >
                        {c.selectedRooms.length === Object.keys(ROOMS).length
                          ? "Все румы"
                          : !c.selectedRooms.length
                            ? "Выберите румы"
                            : c.selectedRooms.length === 1
                              ? ROOMS[c.selectedRooms[0]]
                              : "Румы · " + c.selectedRooms.length}
                        <ChevronDown size={14} />
                      </button>
                      {c.isRoomsDropdownOpen && (
                        <div
                          className="room-list"
                          role="group"
                          aria-label="Выбор румов"
                        >
                          <div className="room-actions">
                            <button
                              onClick={() => chooseRooms(Object.keys(ROOMS))}
                            >
                              Выбрать все
                            </button>
                            <button onClick={() => chooseRooms([])}>
                              Убрать все
                            </button>
                          </div>
                          {Object.entries(ROOMS).map(([id, name]) => (
                            <div key={id}>
                              <input
                                type="checkbox"
                                aria-label={name}
                                checked={c.selectedRooms.includes(id)}
                                onChange={() => {
                                  c.toggleRoom(id);
                                  c.setSearchActiveRoom(null);
                                  page();
                                }}
                              />
                              <button
                                title={"Только " + name}
                                onClick={() => {
                                  c.setSelectedRooms([id]);
                                  c.setSearchActiveRoom(null);
                                  page();
                                  c.setIsRoomsDropdownOpen(false);
                                }}
                              >
                                {name}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => c.setShowFineFiltersModal(true)}
                      title="Фильтры"
                    >
                      <SlidersHorizontal size={16} />
                    </button>
                    <button
                      aria-expanded={expanded}
                      onClick={() => expand(!expanded)}
                    >
                      Параметры
                      <ChevronDown size={13} />
                    </button>
                    <button aria-pressed={only} onClick={() => show(!only)}>
                      В сетке · {grid.length}
                    </button>
                  </div>
                  {expanded && (
                    <div className="options">
                      <div>
                        <button onClick={() => c.setPresetDate("today")}>
                          Сегодня
                        </button>
                        <button onClick={() => c.setPresetDate("tomorrow")}>
                          Завтра
                        </button>
                        <button onClick={() => c.setPresetDate("clear")}>
                          Любая дата
                        </button>
                        <input
                          aria-label="С"
                          type="datetime-local"
                          value={c.dateFrom}
                          onChange={(e) => c.setDateFrom(e.target.value)}
                        />
                        <input
                          aria-label="До"
                          type="datetime-local"
                          value={c.dateTo}
                          onChange={(e) => c.setDateTo(e.target.value)}
                        />
                      </div>

                      <div>
                        <button onClick={() => plan.bulk("top")}>
                          + Первый приоритет
                        </button>
                        <button onClick={() => plan.bulk("overlay")}>
                          + Оверлеи
                        </button>
                        <button
                          aria-pressed={dense}
                          onClick={() => {
                            compact(!dense);
                            writeTerminal(
                              "density",
                              dense ? "normal" : "compact",
                            );
                          }}
                        >
                          Компактные строки
                        </button>
                        <button
                          className="finish"
                          onClick={() => {
                            page();
                            c.fetchTournaments();
                          }}
                          disabled={c.loading}
                        >
                          Найти
                        </button>
                      </div>
                      {demo && (
                        <small>
                          Демо · Даты, структуры и приоритеты применяются по
                          кнопке «Найти».
                        </small>
                      )}
                    </div>
                  )}
                  {!demo && (
                    <button
                      className="finish"
                      onClick={c.fetchTournaments}
                      disabled={c.loading}
                    >
                      Загрузить из Глобуса
                    </button>
                  )}
                </>
              )}
              {c.authError && <p role="alert">{c.authError}</p>}
              {viewing ? (
                <RoomTabs label="Румы в сетке" items={c.displayGrid} active={group} select={groupBy} />
              ) : (
                <RoomTabs label="Румы расписания" items={candidates} active={c.searchActiveRoom || ""}
                  select={room => { c.setSearchActiveRoom(room || null); page(); }} />
              )}
              <div className="scroll" key={viewing ? group : c.searchActiveRoom}>
                <div className="sheet">
                  <div className="row labels">
                    <span>Старт</span>
                    <span>Рум</span>
                    <span>
                      Турнир ·{" "}
                      {viewing || only
                        ? list.length
                        : c.filteredTournaments.length}
                    </span>
                    <span>GTD</span>
                    <span>Бай-ин</span>
                    <span>EV</span>
                  </div>
                  {list.map((t, i) => {
                    const id = getUniqueId(t),
                      picked = ids.has(id),
                      note = c.notes[c.getNoteKey(t)],
                      skip = note?.tag === "skip",
                      ev = parseNum(t.ev_mtt);
                    const past = history.get(resultKey(t));
                    const hint = () => plan.peek(picked || skip ? null : t);
                    const day = getLocalDayWeek(
                      t.time_start,
                      t.day_week,
                      t.room,
                    );
                    return (
                      <div className="line" key={id + i}>
                        <button
                          className="row"
                          onMouseEnter={hint}
                          onFocus={hint}
                          onMouseLeave={() => plan.peek(null)}
                          onBlur={() => plan.peek(null)}
                          data-row=""
                          data-selected={picked}
                          aria-pressed={picked}
                          title={
                            day +
                            " " +
                            time(t) +
                            " · " +
                            t.name +
                            " · Приоритет " +
                            t.priority
                          }
                          onClick={() =>
                            skip && !picked
                              ? c.setActiveStats(t)
                              : plan.toggle(t)
                          }
                        >
                          <time>{time(t)}</time>
                          <small>{t.room}</small>
                          <b className={skip ? "line-through" : ""}>
                            {cleanTournamentName(t.name)}
                            {note?.tag === "must" ? " ★" : ""}
                            {c.isOverlay(t) && (
                              <Flame size={13} aria-label="Расчётный оверлей" />
                            )}
                            {SmartTimer(t.time_start, t.day_week, t.room)}
                            {past && (
                              <small>
                                {" "}
                                · {past.length} игр · ROI {numbers(past).roi}
                                {past.length < 30 ? " *" : ""}
                              </small>
                            )}
                          </b>
                          <span>
                            {parseNum(t.gtd)
                              ? "$" + parseNum(t.gtd).toLocaleString("en-US")
                              : "—"}
                          </span>
                          <span>
                            {getRoomCurrency(t.room)}
                            {parseNum(t.buyin).toFixed(2)}
                          </span>
                          <span>
                            {ev > 0 ? "+" : ""}
                            {money(ev)}
                          </span>
                          {picked ? <Check size={17} /> : <Plus size={17} />}
                        </button>
                        <button
                          className="note"
                          title="Турнир, заметка и предпросмотр"
                          aria-label={"Заметка · " + t.name}
                          onClick={() => c.setActiveStats(t)}
                        >
                          <NotebookPen
                            size={14}
                            color={note?.text ? "#b5ed80" : undefined}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
              {!list.length && (
                <p>
                  {!c.selectedRooms.length
                    ? "Выберите румы в меню над расписанием."
                    : c.loading
                      ? "Загрузка…"
                      : viewing
                        ? "Нет турниров в выбранной группе"
                        : "Нет турниров. Измените фильтры или загрузите расписание."}
                </p>
              )}
              {!viewing && !only && c.totalPages > 1 && (
                <div className="pages">
                  {[1, c.currentPage - 1].map((n, i) => (
                    <button
                      key={i}
                      disabled={c.currentPage === 1}
                      onClick={() => c.setCurrentPage(n)}
                    >
                      {i ? "Назад" : "«"}
                    </button>
                  ))}
                  {c.currentPage} / {c.totalPages}
                  {[c.currentPage + 1, c.totalPages].map((n, i) => (
                    <button
                      key={i}
                      disabled={c.currentPage >= c.totalPages}
                      onClick={() => c.setCurrentPage(n)}
                    >
                      {i ? "»" : "Далее"}
                    </button>
                  ))}
                </div>
              )}
              {history.size > 0 && (
                <small>* Менее 30 игр. Оценка ROI нестабильна.</small>
              )}
              <LoadCurve grid={grid} limit={Number(plan.limits.tables) || 0} />
            </div>
          </article>
        )}
      </main>
      {plan.dialog}
    </div>
  );
}
