"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { cn } from "@/components/ui";

type Notice = { kind: "success" | "error"; text: string; id: number };
type NoticeApi = {
  success: (text: string) => void;
  error: (text: string) => void;
  clear: () => void;
};

const NoticeContext = createContext<NoticeApi | null>(null);
const SUCCESS_MS = 5000;

/** Result messages of admin actions, one at a time, at the bottom of the screen. */
export function NoticeProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null);

  const api = useMemo<NoticeApi>(() => {
    const show = (kind: Notice["kind"]) => (text: string) =>
      setNotice((prev) => ({ kind, text, id: (prev?.id ?? 0) + 1 }));
    return { success: show("success"), error: show("error"), clear: () => setNotice(null) };
  }, []);

  useEffect(() => {
    if (notice?.kind !== "success") return;
    const timer = window.setTimeout(() => setNotice(null), SUCCESS_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Next.js keeps left pages mounted but hidden; a stale message must not reappear.
  useLayoutEffect(() => () => setNotice(null), []);

  return (
    <NoticeContext value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center p-4">
        {notice && (
          <div
            key={notice.id}
            role={notice.kind === "error" ? "alert" : "status"}
            className={cn(
              "flex max-w-xl items-start gap-3 rounded-sm border-l-4 bg-white py-2 pr-2 pl-4 text-[15px] shadow-lg",
              notice.kind === "error" ? "border-sale text-sale" : "border-navy text-navy",
            )}
          >
            <span className="py-2 leading-relaxed">{notice.text}</span>
            <button
              type="button"
              aria-label="Zatvori poruku"
              onClick={() => setNotice(null)}
              // Only this button takes clicks: the message must not block a form behind it.
              className="pointer-events-auto flex size-11 shrink-0 items-center justify-center text-xl hover:bg-cream"
            >
              ×
            </button>
          </div>
        )}
      </div>
    </NoticeContext>
  );
}

export function useNotice(): NoticeApi {
  const api = useContext(NoticeContext);
  if (!api) throw new Error("useNotice must be used inside <PageShell>");
  return api;
}

/** Shared handling of an unreachable server for action calls. */
export function useNetworkError(): () => void {
  const notice = useNotice();
  return useCallback(
    () => notice.error("Server trenutno nije dostupan. Provjerite internet i pokušajte ponovo."),
    [notice],
  );
}
