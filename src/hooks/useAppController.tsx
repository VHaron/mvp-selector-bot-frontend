import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { TournamentGridCard } from '../components/TournamentGridCard';
import { GridPanel } from '../components/GridPanel';
import { apiCall } from '../services/api';
import { useStore } from '../store/filterStore';
import { useCalendar } from './useCalendar';
import { useTournamentGridModel } from './useTournamentGridModel';
import { useTournamentSearchModel } from './useTournamentSearchModel';
import { ROOMS } from '../constants';
import type { Tournament, NoteTag, NoteData, SessionData } from '../types';
import { getRoomIdByName, parseNum, getUniqueId } from '../utils';
import { getGridConstraintViolation, type GridConstraints } from '../utils/gridConstraints';

const DIRECT_ROOM_IDS = ['246', '247', '252', '264', '265'];
const DEFAULT_GRID_CONSTRAINTS: GridConstraints = {
  maxConcurrentTournaments: 0,
  maxBuyinPerRoom: 0,
  assumedDurationHours: 4,
};

function readGridConstraints(): GridConstraints {
  try {
    const saved = JSON.parse(localStorage.getItem('selector_grid_constraints') || 'null');
    if (!saved || typeof saved !== 'object') return DEFAULT_GRID_CONSTRAINTS;
    const nonNegative = (value: unknown, fallback: number) =>
      typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
    return {
      maxConcurrentTournaments: Math.floor(nonNegative(saved.maxConcurrentTournaments, 0)),
      maxBuyinPerRoom: nonNegative(saved.maxBuyinPerRoom, 0),
      assumedDurationHours: Math.min(24, Math.max(0.25, nonNegative(saved.assumedDurationHours, 4))),
    };
  } catch {
    return DEFAULT_GRID_CONSTRAINTS;
  }
}

export function useAppController() {
  const [listRef] = useAutoAnimate<HTMLDivElement>({ duration: 250 });
  const [gridListRef] = useAutoAnimate<HTMLDivElement>({ duration: 250 });

  const { minBuyin, maxBuyin, minEv, setMinBuyin, setMaxBuyin, setMinEv } = useStore();

  const [sessionToken, setSessionToken] = useState<string | null>(localStorage.getItem('selector_standalone_token'));
  
  const [activeTab, setActiveTab] = useState<'search' | 'grid' | 'diary'>(() => {
    return (localStorage.getItem('selector_standalone_active_tab') as 'search' | 'grid' | 'diary') || 'search';
  });
  useEffect(() => {
    localStorage.setItem('selector_standalone_active_tab', activeTab);
  }, [activeTab]);

  const [authError, setAuthError] = useState('');

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [grid, setGrid] = useState<Tournament[]>([]);
  const [gridConstraints, setGridConstraints] = useState<GridConstraints>(readGridConstraints);
  const [gridConstraintNotice, setGridConstraintNotice] = useState('');
  const [savedGrids, setSavedGrids] = useState<Record<string, Tournament[]>>({});
  const [isSavedGridsOpen, setIsSavedGridsOpen] = useState(false);
  const [savedGridsLoading, setSavedGridsLoading] = useState(false);
  const [isSaveGridModalOpen, setIsSaveGridModalOpen] = useState(false);
  const [newGridName, setNewGridName] = useState('');
  const [gridDialogError, setGridDialogError] = useState('');
  const [gridDialogSuccess, setGridDialogSuccess] = useState('');
  const [isGridErrorOpen, setIsGridErrorOpen] = useState(false);
  const [pendingGridName, setPendingGridName] = useState<string | null>(null);
  const [isReplaceGridConfirmOpen, setIsReplaceGridConfirmOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  
  const [groupByRoom, setGroupByRoom] = useState(false);
  const [gridActiveRoom, setGridActiveRoom] = useState<string | null>(null);
  const [isGridRoomsOpen, setIsGridRoomsOpen] = useState(false);
  const gridDropdownRef = useRef<HTMLDivElement>(null);

  const [activeFormats, setActiveFormats] = useState({ isPko: true, isFreezeout: true, isTurbo: true });
  
  // Дополнительные состояния фильтров
  const [structFilters, setStructFilters] = useState({
    freezeout: true, pko: true, turbo: true, hyperTurbo: true, turboPko6max: true, series: true,
  });
  const [priorityFilters, setPriorityFilters] = useState({ p1: true, p2: true, p3: true });
  const [pageSize, setPageSize] = useState<number>(25);
  const [currentPage, setCurrentPage] = useState<number>(1);

  const [sortOrder, setSortOrder] = useState<'time' | 'buyin' | 'ev' | 'tier'>('time');
  const [selectedRooms, setSelectedRooms] = useState<string[]>(DIRECT_ROOM_IDS);
  const [isRoomsDropdownOpen, setIsRoomsDropdownOpen] = useState(false);
  const [searchActiveRoom, setSearchActiveRoom] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { calendarYear, calendarMonth, monthsNames, handlePrevMonth, handleNextMonth, getDaysInMonth } = useCalendar();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) setIsRoomsDropdownOpen(false);
      if (gridDropdownRef.current && !gridDropdownRef.current.contains(event.target as Node)) setIsGridRoomsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    localStorage.setItem('selector_grid_constraints', JSON.stringify(gridConstraints));
  }, [gridConstraints]);

  const updateGridConstraints = (constraints: GridConstraints) => {
    setGridConstraints(constraints);
    setGridConstraintNotice('');
    setAuthError('');
  };

  const isRoomAllowed = useCallback((roomName: string) => {
    if (!roomName) return false;
    const roomId = getRoomIdByName(roomName);
    if (!roomId) return false; 
    return selectedRooms.includes(roomId);
  }, [selectedRooms]);

  const toggleGrid = (t: Tournament) => {
    const targetId = getUniqueId(t);
    if (grid.some(item => getUniqueId(item) === targetId)) {
      setGrid(grid.filter(item => getUniqueId(item) !== targetId));
      setGridConstraintNotice('');
      setAuthError('');
      return;
    }

    const nextGrid = [...grid, t];
    const violation = getGridConstraintViolation(nextGrid, gridConstraints);
    if (violation) {
      setGridConstraintNotice(violation);
      setAuthError(violation);
      return;
    }
    setGrid(nextGrid);
    setGridConstraintNotice('');
    setAuthError('');
  };

  const bulkAdd = (type: 'top' | 'overlay') => {
    const toAdd = type === 'top' ? filteredTournaments.filter(t => t.priority === '1') : filteredTournaments.filter(t => isOverlay(t));
    const existingIds = new Set(grid.map(getUniqueId));
    let nextGrid = [...grid];
    let skipped = 0;
    let firstViolation = '';

    for (const tournament of toAdd) {
      const id = getUniqueId(tournament);
      if (existingIds.has(id)) continue;
      const candidateGrid = [...nextGrid, tournament];
      const violation = getGridConstraintViolation(candidateGrid, gridConstraints);
      if (violation) {
        skipped += 1;
        firstViolation ||= violation;
        continue;
      }
      nextGrid = candidateGrid;
      existingIds.add(id);
    }

    if (nextGrid.length !== grid.length) setGrid(nextGrid);
    const notice = skipped
      ? `Добавлено ${nextGrid.length - grid.length}, пропущено ${skipped} из-за ограничений. ${firstViolation}`
      : '';
    setGridConstraintNotice(notice);
    setAuthError(notice);
  };

  const [balances, setBalances] = useState<Record<string, number>>({});
  const [modalBalances, setModalBalances] = useState<Record<string, string>>({});
  const totalBankroll = Object.values(balances).reduce((sum, val) => sum + (val || 0), 0);

  const updateBalance = (roomName: string, value: string) => {
    const num = parseFloat(value);
    const newBalances = { ...balances, [roomName]: isNaN(num) ? 0 : num };
    setBalances(newBalances);
    if (sessionToken) apiCall('save_balances', { session_token: sessionToken, balances: newBalances });
  };

  const [dateFrom, setDateFrom] = useState(''); 
  const [dateTo, setDateTo] = useState('');
  const [isSettingsLoaded, setIsSettingsLoaded] = useState(false);
  const [activeStats, setActiveStats] = useState<Tournament | null>(null);
  const [showFineFiltersModal, setShowFineFiltersModal] = useState(false);
  const [notes, setNotes] = useState<Record<string, NoteData>>({});
  const [sessionsHistory, setSessionsHistory] = useState<SessionData[]>([]);
  const [showSessionModal, setShowSessionModal] = useState(false);

  const openFinishModal = () => {
    const initialModalState: Record<string, string> = {};
    selectedRooms.forEach(id => {
      const roomName = ROOMS[id];
      initialModalState[roomName] = balances[roomName] !== undefined ? String(balances[roomName]) : '';
    });
    setModalBalances(initialModalState);
    setShowSessionModal(true);
  };

  const setPresetDate = (type: 'today' | 'tomorrow' | 'clear') => {
    if (type === 'clear') { setDateFrom(''); setDateTo(''); return; }
    const now = new Date();
    const formatLocal = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    if (type === 'today') {
      setDateFrom(formatLocal(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0)));
      setDateTo(formatLocal(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 5, 0)));
    } else if (type === 'tomorrow') {
      setDateFrom(formatLocal(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12, 0)));
      setDateTo(formatLocal(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2, 5, 0)));
    }
  };

  const loadAllUserData = async (token: string) => {
    setIsSettingsLoaded(false);
    setNotes({}); setSessionsHistory([]); setGrid([]); setBalances({});
    setSelectedRooms(DIRECT_ROOM_IDS); setActiveFormats({ isPko: true, isFreezeout: true, isTurbo: true }); setSortOrder('time');

    const endpoints = [
      ['get_settings', 'settings'], ['get_notes', 'notes'],
      ['get_sessions_history', 'history'], ['get_grid', 'grid'], ['get_balances', 'balances']
    ] as const;

    try {
      const results = await Promise.allSettled(endpoints.map(([endpoint]) => apiCall(endpoint, { session_token: token })));
      const responses = results.map(result => result.status === 'fulfilled' ? result.value : { status: 'error' });

      if (responses.some(response => response.status_code === 401)) { setAuthError('Не удалось открыть локальный профиль. Обновите страницу.'); return; }

      const [setRes, notRes, histRes, gridRes, balRes] = responses;
      if (setRes.status === 'success') {
        if (Array.isArray(setRes.selected_rooms)) setSelectedRooms(setRes.selected_rooms);
        if (setRes.active_formats) setActiveFormats(setRes.active_formats);
        if (setRes.sort_order) setSortOrder(setRes.sort_order);
      }
      if (notRes.status === 'success' && notRes.notes) setNotes(notRes.notes);
      if (histRes.status === 'success' && Array.isArray(histRes.history)) setSessionsHistory([...histRes.history].reverse());
      if (gridRes.status === 'success' && Array.isArray(gridRes.grid)) setGrid(gridRes.grid);
      if (balRes.status === 'success' && balRes.balances) setBalances(balRes.balances);
    } catch (error) {
      console.error('Не удалось загрузить данные пользователя:', error);
      setAuthError(error instanceof Error ? error.message : 'Не удалось загрузить данные пользователя');
    } finally {
      setIsSettingsLoaded(true);
    }
  };

  useEffect(() => {
    if (isSettingsLoaded && sessionToken) void apiCall('save_settings', { session_token: sessionToken, selected_rooms: selectedRooms, active_formats: activeFormats, sort_order: sortOrder }).catch(console.error);
  }, [selectedRooms, activeFormats, sortOrder, isSettingsLoaded, sessionToken]);

  useEffect(() => {
    if (isSettingsLoaded && sessionToken) void apiCall('save_grid', { session_token: sessionToken, grid }).catch(console.error);
  }, [grid, isSettingsLoaded, sessionToken]);

  useEffect(() => {
    const stored = localStorage.getItem('selector_standalone_token');
    const token = stored && stored.startsWith('standalone:')
      ? stored
      : `standalone:${crypto.randomUUID()}`;
    localStorage.setItem('selector_standalone_token', token);
    setSessionToken(token);
    loadAllUserData(token);
  }, []);

  const toggleRoom = (roomId: string) => setSelectedRooms(prev => prev.includes(roomId) ? prev.filter(id => id !== roomId) : [...prev, roomId]);

  const fetchTournaments = async () => {
    setLoading(true); setAuthError(''); setCurrentPage(1);
    try {
      const data = await apiCall('direct-tournaments', {
        date_from: dateFrom ? new Date(dateFrom).toISOString() : '',
        date_to: dateTo ? new Date(dateTo).toISOString() : '',
        rooms: selectedRooms.filter(room => DIRECT_ROOM_IDS.includes(room)),
      });
      if (data.detail) { setAuthError(data.detail); return; }
      if (data.status === 'success') {
        setTournaments(Array.isArray(data.data) ? data.data : []);
        setSearchActiveRoom(null);
        const sourceIssues = Array.isArray(data.sources)
          ? data.sources.filter((source: { status: string }) => source.status !== 'ok')
          : [];
        setAuthError(sourceIssues.map((source: { room: string; message: string }) => `${source.room}: ${source.message}`).join(' '));
      }
    } catch (error) { setAuthError(error instanceof Error ? error.message : 'Не удалось загрузить турниры'); }
    finally { setLoading(false); }
  };

  const getRoomStyle = (roomName: string) => {
    const name = roomName.toLowerCase();
    if (name.includes('gg') || name.includes('pokerstars') || name.includes('ps')) return 'bg-red-500/10 text-red-400 border-red-500/30';
    if (name.includes('888') || name.includes('wpn') || name.includes('wpt')) return 'bg-blue-500/10 text-blue-400 border-blue-500/30';
    if (name.includes('pokerdom') || name.includes('ipoker') || name.includes('pd')) return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
    if (name.includes('chico') || name.includes('party')) return 'bg-orange-500/10 text-orange-400 border-orange-500/30';
    if (name.includes('coinpoker') || name.includes('coin')) return 'bg-slate-500/20 text-slate-300 border-slate-500/50';
    if (name.includes('winamax') || name.includes('wmx')) return 'bg-zinc-500/20 text-white border-zinc-500/50';
    return 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30';
  };

  const getPriorityStyles = (prio: string) => {
    if (prio === '1') return { border: 'border-l-emerald-500', dot: 'bg-emerald-400' };
    if (prio === '2') return { border: 'border-l-amber-500', dot: 'bg-amber-400' };
    return { border: 'border-l-rose-500', dot: 'bg-rose-400' };
  };

  const isOverlay = (t: Tournament) => {
    const buyin = parseNum(t.buyin), gtd = parseNum(t.gtd), afs = parseNum(t.afs);
    return (gtd > 0 && buyin > 0 && afs > 0 && (buyin * afs * 0.9) < gtd);
  };

  const { displayGrid, activeGridRooms, filteredGridBySelectedRoom, gridVariance, gridEndTime, gridPeakTables, totalBuyin, totalEV } = useTournamentGridModel(
    grid, selectedRooms, sortOrder, groupByRoom, gridActiveRoom, isRoomAllowed, gridConstraints.assumedDurationHours,
  );
  const gridConstraintMessage = getGridConstraintViolation(grid, gridConstraints) || gridConstraintNotice;

  const { availableTournamentsForFilter, activeRoomsForFilter, filteredTournaments, totalPages, searchResults } = useTournamentSearchModel({
    tournaments, isRoomAllowed, searchActiveRoom, minBuyin, maxBuyin, minEv, sortOrder, pageSize, currentPage,
  });

  const clearGrid = () => { setGrid([]); setGridConstraintNotice(''); setAuthError(''); };

  const saveNamedGrid = () => {
    if (!sessionToken || grid.length === 0) return;
    setNewGridName('');
    setGridDialogError('');
    setGridDialogSuccess('');
    setIsSaveGridModalOpen(true);
  };

  const submitNamedGrid = async () => {
    const name = newGridName.trim();
    if (!sessionToken || grid.length === 0 || !name) {
      setGridDialogError('Введите название сетки');
      return;
    }
    try {
      const response = await apiCall('save_named_grid', { session_token: sessionToken, name, grid });
      if (response.status !== 'success') throw new Error(response.detail || 'Не удалось сохранить сетку');
      setGridDialogError('');
      setGridDialogSuccess('Сетка «' + name + '» успешно сохранена');
    } catch (error) {
      setGridDialogError(error instanceof Error ? error.message : 'Не удалось сохранить сетку');
    }
  };

  const loadNamedGrids = async () => {
    if (!sessionToken) return;
    setSavedGridsLoading(true);
    try {
      const response = await apiCall('get_saved_grids', { session_token: sessionToken });
      if (response.status !== 'success') throw new Error(response.detail || 'Не удалось получить сохранённые сетки');
      const saved = response.saved_grids && typeof response.saved_grids === 'object' ? response.saved_grids as Record<string, Tournament[]> : {};
      setSavedGrids(saved);
      setIsSavedGridsOpen(true);
    } catch (error) {
      setGridDialogError(error instanceof Error ? error.message : 'Не удалось получить сохранённые сетки');
      setIsGridErrorOpen(true);
    } finally {
      setSavedGridsLoading(false);
    }
  };

  const applySavedGrid = (name: string) => {
    const selectedGrid = savedGrids[name];
    if (!Array.isArray(selectedGrid)) return;
    const violation = getGridConstraintViolation(selectedGrid, gridConstraints);
    if (violation) {
      setGridConstraintNotice(violation);
      setAuthError(violation);
      setGridDialogError(violation);
      setIsGridErrorOpen(true);
      setIsReplaceGridConfirmOpen(false);
      setPendingGridName(null);
      return;
    }
    setGrid(selectedGrid);
    setGridConstraintNotice('');
    setAuthError('');
    setIsSavedGridsOpen(false);
    setIsReplaceGridConfirmOpen(false);
    setPendingGridName(null);
    setGridActiveRoom(null);
  };

  const selectSavedGrid = (name: string) => {
    if (!Array.isArray(savedGrids[name])) return;
    if (grid.length > 0) {
      setPendingGridName(name);
      setIsReplaceGridConfirmOpen(true);
      return;
    }
    applySavedGrid(name);
  };

  const confirmReplaceSavedGrid = () => {
    if (pendingGridName) applySavedGrid(pendingGridName);
  };

  const getNoteKey = (t: Tournament) => `${t.room}_${t.name}`;
  const saveNote = (t: Tournament, tag: NoteTag, text: string) => {
    const key = getNoteKey(t); const newNotes = { ...notes, [key]: { tag, text } };
    setNotes(newNotes); apiCall('save_notes', { session_token: sessionToken, notes: newNotes });
  };

  const finishSession = async () => {
    const newBalances: Record<string, number> = {};
    let newTotalBankroll = 0;
    
    Object.entries(modalBalances).forEach(([roomName, valStr]) => {
      const val = parseFloat(valStr) || 0;
      newBalances[roomName] = val;
      newTotalBankroll += val;
    });

    const profit = newTotalBankroll - totalBankroll;
    const cashes = totalBuyin + profit;

    const s: SessionData = { id: uuidv4(), date: new Date().toLocaleDateString('ru-RU'), total_buyin: totalBuyin, total_cashes: cashes >= 0 ? cashes : 0, profit: profit, tournaments_count: grid.length };

    setBalances(newBalances);
    if (sessionToken) {
      apiCall('save_balances', { session_token: sessionToken, balances: newBalances });
      apiCall('save_session_history', { session_token: sessionToken, session_data: s });
    }

    setSessionsHistory(previous => [s, ...previous]);
    setGrid([]); setShowSessionModal(false); 
  };

  const clearHistory = async () => {
    if (confirm('Точно удалить всю историю?')) {
      setSessionsHistory([]);
      await apiCall('clear_sessions_history', { session_token: sessionToken });
    }
  };

  const uuidv4 = () => "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));
  
  const chartData = useMemo(() => {
    if (sessionsHistory.length === 0) return { points: '', min: 0, max: 0, zeroY: 50, current: 0 };
    let runningTotal = 0; const cumulative: number[] = [];
    for (const session of [...sessionsHistory].reverse()) {
      runningTotal += session.profit; cumulative.push(runningTotal);
    }
    const plotData = [0, ...cumulative];
    const max = Math.max(0, ...plotData); const min = Math.min(0, ...plotData); const range = max - min || 1;
    const points = plotData.map((value, index) => `${(index / (plotData.length - 1)) * 100},${100 - ((value - min) / range) * 100}`).join(' ');
    return { points, min, max, current: cumulative[cumulative.length - 1] || 0, zeroY: 100 - ((0 - min) / range) * 100 };
  }, [sessionsHistory]);
  

  const renderGridCard = (t: Tournament, overrideKey?: string) => (
    <TournamentGridCard
      key={overrideKey || getUniqueId(t)}
      tournament={t}
      isOverlay={isOverlay(t)}
      overrideKey={overrideKey}
      getRoomStyle={getRoomStyle}
      onToggle={toggleGrid}
      onOpenNote={setActiveStats}
    />
  );

  const renderGridPanel = () => (
    <GridPanel
      grid={grid} onSaveNamedGrid={saveNamedGrid} onLoadNamedGrids={loadNamedGrids} onSelectSavedGrid={selectSavedGrid}
      savedGrids={savedGrids} isSavedGridsOpen={isSavedGridsOpen} savedGridsLoading={savedGridsLoading}
      onCloseSavedGrids={() => setIsSavedGridsOpen(false)} totalEV={totalEV} gridEndTime={gridEndTime} gridVariance={gridVariance}
      gridPeakTables={gridPeakTables} gridConstraints={gridConstraints} onGridConstraintsChange={updateGridConstraints} gridConstraintMessage={gridConstraintMessage} openFinishModal={openFinishModal} sortOrder={sortOrder}
      setSortOrder={setSortOrder} groupByRoom={groupByRoom} setGroupByRoom={setGroupByRoom}
      clearGrid={clearGrid} activeGridRooms={activeGridRooms} gridActiveRoom={gridActiveRoom}
      setGridActiveRoom={setGridActiveRoom} isGridRoomsOpen={isGridRoomsOpen}
      setIsGridRoomsOpen={setIsGridRoomsOpen} gridDropdownRef={gridDropdownRef}
      displayGrid={displayGrid} filteredGridBySelectedRoom={filteredGridBySelectedRoom}
      gridListRef={gridListRef} getRoomStyle={getRoomStyle} renderGridCard={renderGridCard}
      setActiveTab={setActiveTab}
    />
  );



  return { saveNamedGrid, submitNamedGrid, loadNamedGrids, selectSavedGrid, savedGrids, isSaveGridModalOpen, setIsSaveGridModalOpen, newGridName, setNewGridName, gridDialogError, setGridDialogError, gridDialogSuccess, setGridDialogSuccess, isGridErrorOpen, setIsGridErrorOpen, isReplaceGridConfirmOpen, setIsReplaceGridConfirmOpen, pendingGridName, setPendingGridName, confirmReplaceSavedGrid, setAuthError, gridConstraints, updateGridConstraints, gridConstraintMessage, listRef, gridListRef, minBuyin, maxBuyin, minEv, setMinBuyin, setMaxBuyin, setMinEv, sessionToken, activeTab, setActiveTab, authError, tournaments, setTournaments, grid, setGrid, loading, groupByRoom, setGroupByRoom, gridActiveRoom, setGridActiveRoom, isGridRoomsOpen, setIsGridRoomsOpen, gridDropdownRef, activeFormats, setActiveFormats, structFilters, setStructFilters, priorityFilters, setPriorityFilters, pageSize, setPageSize, currentPage, setCurrentPage, sortOrder, setSortOrder, selectedRooms, setSelectedRooms, isRoomsDropdownOpen, setIsRoomsDropdownOpen, searchActiveRoom, setSearchActiveRoom, dropdownRef, calendarYear, calendarMonth, monthsNames, handlePrevMonth, handleNextMonth, getDaysInMonth, isRoomAllowed, toggleGrid, bulkAdd, balances, setBalances, modalBalances, setModalBalances, totalBankroll, updateBalance, dateFrom, setDateFrom, dateTo, setDateTo, isSettingsLoaded, setIsSettingsLoaded, activeStats, setActiveStats, showFineFiltersModal, setShowFineFiltersModal, notes, setNotes, sessionsHistory, setSessionsHistory, showSessionModal, setShowSessionModal, openFinishModal, setPresetDate, loadAllUserData, toggleRoom, fetchTournaments, getRoomStyle, getPriorityStyles, isOverlay, displayGrid, activeGridRooms, filteredGridBySelectedRoom, gridVariance, gridEndTime, gridPeakTables, totalBuyin, totalEV, availableTournamentsForFilter, activeRoomsForFilter, filteredTournaments, totalPages, searchResults, clearGrid, getNoteKey, saveNote, finishSession, clearHistory, chartData, renderGridCard, renderGridPanel };
}
