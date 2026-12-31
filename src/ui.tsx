import { useEffect, useRef, type ReactNode } from "react";
import { X, Info } from "lucide-react";
import { t, editor } from "./model";
export function Group({
  labels,
  value,
  set,
  cls = "",
}: {
  labels: string[];
  value: number;
  set: (i: number) => void;
  cls?: string;
}) {
  return (
    <div className={"row group " + cls}>
      {labels.map((l, i) => (
        <button
          key={i}
          aria-pressed={value === i}
          className={value === i ? "selected" : "plain"}
          onClick={() => set(i)}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
export function Note({
  children,
  cls = "",
}: {
  children: ReactNode;
  cls?: string;
}) {
  return (
    <div role="status" className={"note " + cls}>
      <Info />
      <span>{children}</span>
    </div>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog aria-label={title} ref={ref} onCancel={close}>
      <div className="pile">
        <div className="row between">
          <h2>{title}</h2>
          <button
            className="ico"
            aria-label={t("Tutup", "Close")}
            onClick={close}
          >
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Range({
  label,
  value,
  min = 0,
  max = 100,
  set,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  set: (v: number) => void;
}) {
  return (
    <label className="range">
      <span className="row between">
        {label}
        <output>{value}</output>
      </span>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  );
}
export const routes = [
  "create",
  "scan",
  "recover",
  "templates",
  "library",
  "settings",
];
export function go(page: string) {
  history.pushState(null, "", "/" + page);
  dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo(0, 0);
}
export function replaceDraft() {
  if (!Object.keys(editor.getState().draft.fields).length)
    return Promise.resolve(true);
  return new Promise<boolean>((resolve) =>
    dispatchEvent(new CustomEvent("replace-draft", { detail: resolve })),
  );
}
export const worker = () =>
  new Worker(new URL("./reader.worker.ts", import.meta.url), {
    type: "module",
  });
