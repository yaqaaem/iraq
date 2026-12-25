import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';

interface ToastContextValue {
  showToast: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [message, setMessage] = useState<string>('');
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setMessage(msg);
    setVisible(true);
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setVisible(false);
    }, 2800);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className={`no-print fixed bottom-20 md:bottom-7 left-1/2 -translate-x-1/2 z-[120] transition-all duration-200 pointer-events-none ${
          visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
        }`}
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-[#e5c158]/60 bg-[#051813]/95 px-4 py-2.5 text-[13px] font-bold text-[#f6e3a1] shadow-[0_12px_32px_rgba(0,0,0,0.45)] backdrop-blur-md">
          <CheckCircle2 className="size-4 text-[#2fd4ba] shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">{message}</span>
        </div>
      </div>
    </ToastContext.Provider>
  );
};
