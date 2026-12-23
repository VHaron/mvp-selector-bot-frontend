import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { X } from "lucide-react";
import { createPortal } from "react-dom";

type Props = {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
  alert?: boolean;
  caption?: string;
};
export function Sheet({ title, close, children, wide, alert, caption }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const el = ref.current!;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (el.showModal) el.showModal();
    else el.open = true;
    el.querySelector<HTMLElement>("[data-focus]")?.focus();
    return () => {
      el.close?.();
      document.body.style.overflow = before;
    };
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      className={"terminal-sheet panel" + (wide ? " wide" : "")}
      aria-labelledby={titleId}
      aria-modal="true"
      role={alert ? "alertdialog" : "dialog"}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close();
        }
      }}
    >
      <header>
        <div>
          {caption && <small>{caption}</small>}
          <h2 id={titleId}>{title}</h2>
        </div>
        <button
          type="button"
          className="sheet-close"
          aria-label="Закрыть"
          onClick={close}
        >
          <X size={18} />
        </button>
      </header>
      <div className="sheet-body">{children}</div>
    </dialog>,
    document.body,
  );
}
export function useConfirmation() {
  const [pending, set] = useState<{
    title: string;
    detail: string;
    label: string;
    accept: () => void;
  } | null>(null);
  function ask(
    title: string,
    detail: string,
    label: string,
    accept: () => void,
  ) {
    set({ title, detail, label, accept });
  }
  const cancel = () => set(null);
  const prompt = pending && (
    <Sheet title={pending.title} close={cancel} alert>
      <p>{pending.detail}</p>
      <footer>
        <button data-focus onClick={cancel}>
          Отмена
        </button>
        <button
          className="primary"
          onClick={() => {
            cancel();
            pending.accept();
          }}
        >
          {pending.label}
        </button>
      </footer>
    </Sheet>
  );
  return { ask, prompt };
}
