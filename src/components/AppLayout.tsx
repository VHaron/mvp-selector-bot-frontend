import {readTerminal} from "../services/terminalStore";
import { Sheet } from "./Sheet";
import { Metrics } from "./Planner";
import { useConfirmation } from "./Sheet";
import { measure, same, usd } from "../planning";
import { Terminal } from "./Terminal";
import type { useAppController } from "../hooks/useAppController";
import { LoginPanel } from "./LoginPanel";
import { FineFiltersModal } from "./FineFiltersModal";
import { DiaryPanel } from "./DiaryPanel";
import { ROOMS } from "../constants";
import {
  getRoomCurrency,
  cleanTournamentName,
  formatLocalTime,
  getLocalDayWeek,
  parseNum,
} from "../utils";
import { SavedGridModals } from "./SavedGridModals";

type AppController = ReturnType<typeof useAppController>;

export function AppLayout(props: AppController) {
  const {
    setAuthStep,
    setSiteSelectionId,
    setSiteCandidates,
    setAuthError,
    minBuyin,
    maxBuyin,
    minEv,
    setMinBuyin,
    setMaxBuyin,
    setMinEv,
    authStep,
    activeTab,
    username,
    setUsername,
    password,
    setPassword,
    otp,
    setOtp,
    siteCandidates,
    authLoading,
    authError,
    grid,
    structFilters,
    setStructFilters,
    priorityFilters,
    setPriorityFilters,
    pageSize,
    setPageSize,
    setCurrentPage,
    selectedRooms,
    calendarYear,
    calendarMonth,
    monthsNames,
    handlePrevMonth,
    handleNextMonth,
    getDaysInMonth,
    balances,
    modalBalances,
    setModalBalances,
    totalBankroll,
    updateBalance,
    activeStats,
    setActiveStats,
    showFineFiltersModal,
    setShowFineFiltersModal,
    notes,
    sessionsHistory,
    showSessionModal,
    setShowSessionModal,
    handleLogin,
    handleSiteSelect,
    handleMfa,
    getRoomStyle,
    getNoteKey,
    saveNote,
    finishSession,
    clearHistory,
    chartData,
    isSaveGridModalOpen,
    setIsSaveGridModalOpen,
    newGridName,
    setNewGridName,
    submitNamedGrid,
    gridDialogError,
    setGridDialogError,
    gridDialogSuccess,
    setGridDialogSuccess,
    isGridErrorOpen,
    setIsGridErrorOpen,
    isReplaceGridConfirmOpen,
    setIsReplaceGridConfirmOpen,
    pendingGridName,
    setPendingGridName,
    confirmReplaceSavedGrid,
  } = props;

  const { ask, prompt } = useConfirmation();
  const limits = JSON.parse(readTerminal("mvp.limits") || "{}");
  const base = measure(grid, limits);
  const after = Object.entries(modalBalances).reduce(
    (total, [room, val]) =>
      total +
      (Number(val) || 0) *
        (getRoomCurrency(room) === "€" ? Number(limits.rate) || 1 : 1),
    0,
  );
  if (
    authStep === "login" ||
    authStep === "mfa" ||
    authStep === "site_select"
  ) {
    return (
      <LoginPanel
        authStep={authStep}
        authError={authError}
        authLoading={authLoading}
        username={username}
        setUsername={setUsername}
        password={password}
        setPassword={setPassword}
        otp={otp}
        setOtp={setOtp}
        siteCandidates={siteCandidates}
        onLogin={handleLogin}
        onMfa={handleMfa}
        onSiteSelect={handleSiteSelect}
        onBack={() => {
          setSiteSelectionId(null);
          setSiteCandidates([]);
          setAuthStep("login");
          setAuthError("");
        }}
      />
    );
  }

  if (!props.isSettingsLoaded) return <div role="status">Загружаем профиль…</div>;
  return (
    <div className="terminal-root">
      <Terminal c={props} />
      <div className="journal">
        {activeTab === "diary" && (
          <DiaryPanel
            totalBankroll={totalBankroll}
            selectedRooms={selectedRooms}
            rooms={ROOMS}
            getRoomStyle={getRoomStyle}
            getRoomCurrency={getRoomCurrency}
            balances={balances}
            updateBalance={updateBalance}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            monthsNames={monthsNames}
            calendarMonth={calendarMonth}
            calendarYear={calendarYear}
            getDaysInMonth={getDaysInMonth}
            sessionsHistory={sessionsHistory}
            chartData={chartData}
            clearHistory={() =>
              ask(
                "Очистить историю?",
                "Будут удалены все сессии и личная статистика. Остатки в румах сохранятся.",
                "Удалить историю",
                clearHistory,
              )
            }
          />
        )}
      </div>

      {prompt}
      {activeStats &&
        (() => {
          const t = activeStats;
          const note = notes[getNoteKey(t)] || { tag: "none", text: "" };
          const picked = grid.some((item) => same(item, t));
          const next = measure(
            picked ? grid.filter((item) => !same(item, t)) : [...grid, t],
            limits,
          );
          const close = () => setActiveStats(null);
          return (
            <Sheet
              title={cleanTournamentName(t.name)}
              caption={[
                t.room,
                getLocalDayWeek(t.time_start, t.day_week, t.room) +
                  formatLocalTime(t.time_start, t.day_week, t.room),
                "Приоритет " + t.priority,
              ].join(" · ")}
              close={close}
            >
              <dl className="figures">
                {[
                  ["Бай-ин", getRoomCurrency(t.room) + t.buyin],
                  [
                    "GTD",
                    parseNum(t.gtd)
                      ? "$" + parseNum(t.gtd).toLocaleString("en-US")
                      : "—",
                  ],
                  ["AFS", t.afs || "—"],
                  ["ROI", t.roi_str || "—"],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              <h3>Метка</h3>
              <div className="choices">
                {[
                  ["none", "Без метки"],
                  ["must", "Топ"],
                  ["skip", "Пропустить"],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    aria-pressed={note.tag === key}
                    onClick={() => saveNote(t, key, note.text)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label>
                Заметка
                <input
                  placeholder="Заметка о турнире"
                  value={note.text}
                  onChange={(e) => saveNote(t, note.tag, e.target.value)}
                />
              </label>
              <small>Метка и заметка сохраняются автоматически.</small>
              <details
                className="change-summary"
                open={
                  typeof matchMedia !== "undefined" &&
                  matchMedia("(max-width: 720px)").matches
                }
              >
                <summary>
                  {picked
                    ? "Изменения при удалении"
                    : "Изменения при добавлении"}
                </summary>
                <Metrics a={base} b={next} />
              </details>
              {!picked && next.errors.length > 0 && (
                <p className="warn">{next.errors.join(" · ")}</p>
              )}
              <footer>
                <button onClick={close}>Готово</button>
                <button
                  className="primary"
                  disabled={
                    !picked && (!!next.errors.length || note.tag === "skip")
                  }
                  onClick={() => {
                    props.toggleGrid(t);
                    close();
                  }}
                >
                  {picked ? "Убрать из сетки" : "Добавить в сетку"}
                </button>
              </footer>
            </Sheet>
          );
        })()}
      {showSessionModal && (
        <Sheet
          title="Завершение сессии"
          caption={"Турниров · " + grid.length}
          wide
          close={() => setShowSessionModal(false)}
        >
          <dl className="figures">
            <div>
              <dt>Бай-ины</dt>
              <dd>{usd(base.cost)}</dd>
            </div>
            <div>
              <dt>До сессии</dt>
              <dd>{usd(totalBankroll)}</dd>
            </div>
            <div>
              <dt>После</dt>
              <dd>{usd(after)}</dd>
            </div>
            <div>
              <dt>Профит</dt>
              <dd className={after < totalBankroll ? "warn" : "gain"}>
                {usd(after - totalBankroll)}
              </dd>
            </div>
          </dl>
          <p>
            Обновите остатки в валюте каждого рума. Курс для расчёта · 1 € ={" "}
            {limits.rate || "1"} USD {!limits.rate && " (условно)"}
          </p>
          <div className="room-funds">
            {Object.values(ROOMS).map((room) => (
              <label key={room}>
                <span>
                  {room} <small>{getRoomCurrency(room)}</small>
                </span>
                <input
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  value={modalBalances[room] ?? ""}
                  onChange={(e) =>
                    setModalBalances((previous) => ({
                      ...previous,
                      [room]: e.target.value,
                    }))
                  }
                  placeholder="0.00"
                />
              </label>
            ))}
          </div>
          <footer>
            <button onClick={() => setShowSessionModal(false)}>Отмена</button>
            <button className="primary" onClick={finishSession}>
              Записать в дневник
            </button>
          </footer>
        </Sheet>
      )}

      <SavedGridModals
        saveOpen={isSaveGridModalOpen}
        onCloseSave={() => {
          setIsSaveGridModalOpen(false);
          setGridDialogError("");
          setGridDialogSuccess("");
        }}
        name={newGridName}
        onNameChange={setNewGridName}
        onSave={submitNamedGrid}
        error={gridDialogError}
        success={gridDialogSuccess}
        gridCount={grid.length}
        errorOpen={isGridErrorOpen}
        onCloseError={() => {
          setIsGridErrorOpen(false);
          setGridDialogError("");
        }}
        confirmOpen={isReplaceGridConfirmOpen}
        pendingName={pendingGridName}
        onConfirmReplace={confirmReplaceSavedGrid}
        onCancelReplace={() => {
          setIsReplaceGridConfirmOpen(false);
          setPendingGridName(null);
        }}
      />

      <FineFiltersModal
        open={showFineFiltersModal}
        onClose={() => setShowFineFiltersModal(false)}
        onApply={() => {
          setShowFineFiltersModal(false);
          void props.fetchTournaments();
        }}
        minBuyin={minBuyin}
        maxBuyin={maxBuyin}
        minEv={minEv}
        setMinBuyin={setMinBuyin}
        setMaxBuyin={setMaxBuyin}
        setMinEv={setMinEv}
        structFilters={structFilters}
        setStructFilters={setStructFilters}
        priorityFilters={priorityFilters}
        setPriorityFilters={setPriorityFilters}
        pageSize={pageSize}
        setPageSize={setPageSize}
        setCurrentPage={setCurrentPage}
      />
    </div>
  );
}
