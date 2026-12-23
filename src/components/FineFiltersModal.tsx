import type { Dispatch, SetStateAction } from "react";

type StructFilters = {
  freezeout: boolean;
  pko: boolean;
  turbo: boolean;
  hyperTurbo: boolean;
  turboPko6max: boolean;
  series: boolean;
};
type PriorityFilters = { p1: boolean; p2: boolean; p3: boolean };

type Props = {
  open: boolean;
  onApply: () => void;
  onClose: () => void;
  minBuyin: number;
  maxBuyin: number;
  minEv: number;
  setMinBuyin: (value: number) => void;
  setMaxBuyin: (value: number) => void;
  setMinEv: (value: number) => void;
  structFilters: StructFilters;
  setStructFilters: Dispatch<SetStateAction<StructFilters>>;
  priorityFilters: PriorityFilters;
  setPriorityFilters: Dispatch<SetStateAction<PriorityFilters>>;
  pageSize: number;
  setPageSize: (value: number) => void;
  setCurrentPage: (value: number) => void;
};

export function FineFiltersModal(props: Props) {
  if (!props.open) return null;
  const {
    onClose,
    minBuyin,
    maxBuyin,
    minEv,
    setMinBuyin,
    setMaxBuyin,
    setMinEv,
    structFilters,
    setStructFilters,
    priorityFilters,
    setPriorityFilters,
    pageSize,
    setPageSize,
    setCurrentPage,
  } = props;

  const structures: { key: keyof StructFilters; label: string }[] = [
    { key: "freezeout", label: "Freezeout" },
    { key: "pko", label: "PKO" },
    { key: "turbo", label: "Turbo" },
    { key: "hyperTurbo", label: "Hyper-Turbo" },
    { key: "turboPko6max", label: "6 Max Turbo PKO" },
    { key: "series", label: "Series" },
  ];
  const priorities: { key: keyof PriorityFilters; label: string }[] = [
    { key: "p1", label: "1 приоритет" },
    { key: "p2", label: "2 приоритет" },
    { key: "p3", label: "3 приоритет" },
  ];

  return (
    <div
      className="veil"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div className="panel" role="dialog" aria-modal="true">
        <h2>
          Фильтры{" "}
          <button autoFocus onClick={onClose}>
            Закрыть ×
          </button>
        </h2>
        <div className="fieldgrid">
          <label>
            Бай-ин от
            <input
              type="number"
              value={minBuyin}
              onChange={(e) => setMinBuyin(+e.target.value)}
            />
          </label>
          <label>
            Бай-ин до
            <input
              type="number"
              value={maxBuyin}
              onChange={(e) => setMaxBuyin(+e.target.value)}
            />
          </label>
          <label>
            Мин. EV, $
            <input
              type="number"
              step=".1"
              value={minEv}
              onChange={(e) => setMinEv(+e.target.value)}
            />
          </label>
        </div>
        <h3>Форматы и структуры</h3>
        <div className="choices">
          {structures.map(({ key, label }) => (
            <button
              key={key}
              aria-pressed={structFilters[key]}
              onClick={() =>
                setStructFilters((prev) => ({ ...prev, [key]: !prev[key] }))
              }
            >
              {label}
            </button>
          ))}
        </div>
        <h3>Приоритеты</h3>
        <div className="choices">
          {priorities.map(({ key, label }) => (
            <button
              key={key}
              aria-pressed={priorityFilters[key]}
              onClick={() =>
                setPriorityFilters((prev) => ({ ...prev, [key]: !prev[key] }))
              }
            >
              {label}
            </button>
          ))}
        </div>
        <h3>Строк на странице</h3>
        <div className="choices">
          {[25, 50, 100, 200].map((n) => (
            <button
              key={n}
              aria-pressed={pageSize === n}
              onClick={() => setPageSize(n)}
            >
              {n}
            </button>
          ))}
        </div>
        <button
          className="apply"
          onClick={() => {
            setCurrentPage(1);
            props.onApply();
          }}
        >
          Применить
        </button>
      </div>
    </div>
  );
}
