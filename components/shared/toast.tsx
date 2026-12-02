"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type ToastVariant = "success" | "error" | "info";

interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (message: string, variant?: ToastVariant) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

type Listener = (toast: ToastItem) => void;
const listeners = new Set<Listener>();

function emitToast(message: string, variant: ToastVariant = "info") {
  const item: ToastItem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    message,
    variant,
  };
  listeners.forEach((fn) => fn(item));
}

export const toast = {
  success: (message: string) => emitToast(message, "success"),
  error: (message: string) => emitToast(message, "error"),
  info: (message: string) => emitToast(message, "info"),
};

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: emitToast,
      success: toast.success,
      error: toast.error,
      info: toast.info,
    };
  }
  return ctx;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (item: ToastItem) => {
      setItems((prev) => [...prev.slice(-3), item]);
      setTimeout(() => removeToast(item.id), 4500);
    },
    [removeToast]
  );

  useEffect(() => {
    listeners.add(addToast);
    return () => {
      listeners.delete(addToast);
    };
  }, [addToast]);

  const showToast = useCallback(
    (message: string, variant: ToastVariant = "info") => {
      addToast({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        message,
        variant,
      });
    },
    [addToast]
  );

  return (
    <ToastContext.Provider
      value={{
        showToast,
        success: (m) => showToast(m, "success"),
        error: (m) => showToast(m, "error"),
        info: (m) => showToast(m, "info"),
      }}
    >
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-20 md:bottom-6 right-3 left-3 sm:left-auto sm:right-6 z-[200] flex flex-col gap-2 pointer-events-none sm:max-w-sm"
      >
        {items.map((item) => {
          const styles =
            item.variant === "success"
              ? "border-emerald-500/30 bg-emerald-950/90 text-emerald-100"
              : item.variant === "error"
              ? "border-red-500/30 bg-red-950/90 text-red-100"
              : "border-white/20 bg-surface-container/95 text-white";

          const icon =
            item.variant === "success"
              ? "check_circle"
              : item.variant === "error"
              ? "error"
              : "info";

          return (
            <div
              key={item.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl border backdrop-blur-xl shadow-2xl text-sm animate-in fade-in slide-in-from-bottom-2 ${styles}`}
            >
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[18px] mt-0.5 shrink-0"
              >
                {icon}
              </span>
              <span className="flex-1 break-words">{item.message}</span>
              <button
                type="button"
                onClick={() => removeToast(item.id)}
                aria-label="Dismiss notification"
                className="p-0.5 opacity-70 hover:opacity-100 transition-opacity shrink-0"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
                  close
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
