import {measure} from '../planning'
import {Terminal} from './Terminal'
import {NotebookPen,Wallet,X} from 'lucide-react'
import type { useAppController } from '../hooks/useAppController';
import { LoginPanel } from './LoginPanel';
import { FineFiltersModal } from './FineFiltersModal';
import { DiaryPanel } from './DiaryPanel';
import { ROOMS } from '../constants';
import { getRoomCurrency, cleanTournamentName } from '../utils';
import { RoomBadge } from './RoomBadge';
import { SavedGridModals } from './SavedGridModals';

type AppController = ReturnType<typeof useAppController>;

export function AppLayout(props: AppController) {
  const { setAuthStep, setSiteSelectionId, setSiteCandidates, setAuthError, minBuyin, maxBuyin, minEv, setMinBuyin, setMaxBuyin, setMinEv, authStep, activeTab, username, setUsername, password, setPassword, otp, setOtp, siteCandidates, authLoading, authError, grid, structFilters, setStructFilters, priorityFilters, setPriorityFilters, pageSize, setPageSize, setCurrentPage, selectedRooms, calendarYear, calendarMonth, monthsNames, handlePrevMonth, handleNextMonth, getDaysInMonth, balances, modalBalances, setModalBalances, totalBankroll, updateBalance, activeStats, setActiveStats, showFineFiltersModal, setShowFineFiltersModal, notes, sessionsHistory, showSessionModal, setShowSessionModal, handleLogin, handleSiteSelect, handleMfa, getRoomStyle, getPriorityStyles, getNoteKey, saveNote, finishSession, clearHistory, chartData, isSaveGridModalOpen, setIsSaveGridModalOpen, newGridName, setNewGridName, submitNamedGrid, gridDialogError, setGridDialogError, gridDialogSuccess, setGridDialogSuccess, isGridErrorOpen, setIsGridErrorOpen, isReplaceGridConfirmOpen, setIsReplaceGridConfirmOpen, pendingGridName, setPendingGridName, confirmReplaceSavedGrid } = props;


  if (authStep === 'login' || authStep === 'mfa' || authStep === 'site_select') {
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
        onBack={() => { setSiteSelectionId(null); setSiteCandidates([]); setAuthStep('login'); setAuthError(''); }}
      />
    );
  }

  return (
    <div className="terminal-root">
      <Terminal c={props}/>
      <div className="journal">
          {activeTab === 'diary' && (
            <DiaryPanel
              totalBankroll={totalBankroll} selectedRooms={selectedRooms} rooms={ROOMS}
              getRoomStyle={getRoomStyle} getRoomCurrency={getRoomCurrency} balances={balances}
              updateBalance={updateBalance} onPrevMonth={handlePrevMonth} onNextMonth={handleNextMonth}
              monthsNames={monthsNames} calendarMonth={calendarMonth} calendarYear={calendarYear}
              getDaysInMonth={getDaysInMonth} sessionsHistory={sessionsHistory}
              chartData={chartData} clearHistory={clearHistory}
            />
          )}

      </div>

      {activeStats && (() => {
        const key = getNoteKey(activeStats);
        const note = notes[key] || { tag: 'none', text: '' };
        return (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-sm shadow-2xl relative">
              <button onClick={() => setActiveStats(null)} className="absolute top-4 right-4 p-2 bg-slate-800 rounded-full text-slate-400"><X size={18}/></button>
              <div className="flex items-center gap-2 mb-1 pr-8"><div className={`w-2.5 h-2.5 rounded-full ${getPriorityStyles(activeStats.priority).dot}`}></div><h3 className="font-black text-base text-white">{cleanTournamentName(activeStats.name)}</h3></div>
              <div className="inline-block mt-1"><RoomBadge roomName={activeStats.room} getRoomStyle={getRoomStyle} /></div>            
              <div className="grid grid-cols-2 gap-2 my-4 text-xs">
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800"><span className="text-[9px] text-slate-500 uppercase block">GTD</span><b className="text-white text-sm">${activeStats.gtd}</b></div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800"><span className="text-[9px] text-slate-500 uppercase block">Бай-ин</span><b className="text-emerald-400 text-sm">{getRoomCurrency(activeStats.room)}{activeStats.buyin}</b></div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800"><span className="text-[9px] text-slate-500 uppercase block">AFS</span><b className="text-purple-400 text-sm">{activeStats.afs}</b></div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800"><span className="text-[9px] text-slate-500 uppercase block">ROI</span><b className="text-blue-400 text-sm">{activeStats.roi_str}</b></div>
              </div>
              <div className="bg-slate-950 rounded-2xl p-3.5 border border-slate-800 mb-4 text-xs">
                <div className="flex items-center gap-1.5 mb-2 text-slate-400 font-bold uppercase text-[10px]"><NotebookPen size={14}/> Заметка</div>
                <div className="flex gap-2 mb-2">
                  <button onClick={() => saveNote(activeStats, 'none', note.text)} className={`flex-1 py-1.5 text-xs font-bold rounded-lg border ${note.tag==='none' ? 'bg-slate-800 text-white border-slate-600' : 'bg-slate-900 text-slate-500 border-slate-800'}`}>Сброс</button>
                  <button onClick={() => saveNote(activeStats, 'skip', note.text)} className={`flex-1 py-1.5 text-xs font-bold rounded-lg border ${note.tag==='skip' ? 'bg-rose-500/20 text-rose-400 border-rose-500/50' : 'bg-slate-900 text-slate-500 border-slate-800'}`}>Скип</button>
                  <button onClick={() => saveNote(activeStats, 'must', note.text)} className={`flex-1 py-1.5 text-xs font-bold rounded-lg border ${note.tag==='must' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50' : 'bg-slate-900 text-slate-500 border-slate-800'}`}>Топ</button>
                </div>
                <input value={note.text} onChange={e => saveNote(activeStats, note.tag, e.target.value)} placeholder="Заметка..." className="w-full bg-slate-900 border border-slate-800 rounded-xl p-2.5 text-xs text-white outline-none" />
              </div>
            </div>
          </div>
        );
      })()}

      {showSessionModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl relative space-y-4">
            <button onClick={() => setShowSessionModal(false)} className="absolute top-4 right-4 p-2 bg-slate-800 rounded-full text-slate-400"><X size={18}/></button>
            
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400"><Wallet size={20} /></div>
              <div>
                <h2 className="text-sm font-black text-white uppercase tracking-wider">Завершение сессии</h2>
                <p className="text-[11px] text-slate-400">Вгружено: <b className="text-emerald-400">${measure(grid,JSON.parse(localStorage.getItem('mvp.limits')||'{}')).cost.toFixed(1)}</b> • Турниров: <b className="text-white">{grid.length}</b></p>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 bg-slate-950 p-3 rounded-xl border border-slate-800">
              Впиши актуальные остатки по румам на текущий момент. Профит посчитается автоматически!
            </p>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {Object.keys(ROOMS).map(roomId => {
                const roomName = ROOMS[roomId];
                return (
                  <div key={roomId} className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 flex items-center justify-between gap-2">
                    <RoomBadge roomName={roomName} getRoomStyle={getRoomStyle} />
                    <div className="flex items-center gap-1">
                      <span className="text-slate-500 text-xs font-black">{getRoomCurrency(roomName)}</span>
                      <input type="number" value={modalBalances[roomName] !== undefined ? modalBalances[roomName] : ''} onChange={(e) => setModalBalances(previous => ({ ...previous, [roomName]: e.target.value }))} placeholder="0" className="w-24 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-right text-white font-bold text-xs outline-none focus:border-cyan-500 [appearance:textfield]" />
                    </div>
                  </div>
                );
              })}
            </div>

            <button onClick={finishSession} className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-xl text-xs uppercase tracking-wider transition shadow-lg active:scale-95">Сохранить и записать в дневник</button>
          </div>
        </div>
      )}

      <SavedGridModals
        saveOpen={isSaveGridModalOpen}
        onCloseSave={() => { setIsSaveGridModalOpen(false); setGridDialogError(''); setGridDialogSuccess(''); }}
        name={newGridName}
        onNameChange={setNewGridName}
        onSave={submitNamedGrid}
        error={gridDialogError}
        success={gridDialogSuccess}
        gridCount={grid.length}
        errorOpen={isGridErrorOpen}
        onCloseError={() => { setIsGridErrorOpen(false); setGridDialogError(''); }}
        confirmOpen={isReplaceGridConfirmOpen}
        pendingName={pendingGridName}
        onConfirmReplace={confirmReplaceSavedGrid}
        onCancelReplace={() => { setIsReplaceGridConfirmOpen(false); setPendingGridName(null); }}
      />

      <FineFiltersModal
        open={showFineFiltersModal}
        onClose={() => setShowFineFiltersModal(false)} onApply={()=>{setShowFineFiltersModal(false);void props.fetchTournaments()}}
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

