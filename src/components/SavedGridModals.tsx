import { Sheet } from "./Sheet";

type Props = {
  saveOpen: boolean;
  onCloseSave: () => void;
  name: string;
  onNameChange: (value: string) => void;
  onSave: () => void;
  error: string;
  success: string;
  gridCount: number;
  errorOpen: boolean;
  onCloseError: () => void;
  confirmOpen: boolean;
  pendingName: string | null;
  onConfirmReplace: () => void;
  onCancelReplace: () => void;
};

export function SavedGridModals(props: Props) {
  const {
    saveOpen,
    onCloseSave,
    name,
    onNameChange,
    onSave,
    error,
    success,
    gridCount,
    errorOpen,
    onCloseError,
    confirmOpen,
    pendingName,
    onConfirmReplace,
    onCancelReplace,
  } = props;

  if (confirmOpen)
    return (
      <Sheet title="Заменить текущую сетку?" close={onCancelReplace} alert>
        <p>
          Откроется сетка «{pendingName}». Несохранённые изменения текущей сетки
          будут потеряны.
        </p>
        <footer>
          <button data-focus onClick={onCancelReplace}>
            Отмена
          </button>
          <button className="primary" onClick={onConfirmReplace}>
            Заменить
          </button>
        </footer>
      </Sheet>
    );
  if (errorOpen)
    return (
      <Sheet title="Действие не выполнено" alert close={onCloseError}>
        <p role="alert">{error}</p>
        <footer>
          <button onClick={onCloseError}>Понятно</button>
        </footer>
      </Sheet>
    );
  if (!saveOpen) return null;
  return (
    <Sheet
      title={success ? "Сетка сохранена" : "Сохранить сетку"}
      caption={"Турниров в сетке · " + gridCount}
      close={onCloseSave}
    >
      {success ? (
        <>
          <p role="status">{success}</p>
          <footer>
            <button className="primary" onClick={onCloseSave}>
              Закрыть
            </button>
          </footer>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) onSave();
          }}
        >
          <label>
            Название
            <input
              data-focus
              maxLength={48}
              required
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              placeholder="Например, Вечерний ABI $11"
            />
          </label>
          {error && (
            <p className="warn" role="alert">
              {error}
            </p>
          )}
          <footer>
            <button type="button" onClick={onCloseSave}>
              Отмена
            </button>
            <button className="primary" disabled={!name.trim()}>
              Сохранить
            </button>
          </footer>
        </form>
      )}
    </Sheet>
  );
}
