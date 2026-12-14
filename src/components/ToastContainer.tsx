import React from 'react';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'warning' || toast.tone === 'error'
              ? AlertTriangle
              : Info;
        const iconColor =
          toast.tone === 'success'
            ? 'text-[#15803D]'
            : toast.tone === 'error'
              ? 'text-[#B91C1C]'
              : toast.tone === 'warning'
                ? 'text-[#B45309]'
                : 'text-[#0F3D2E]';
        return (
          <div
            key={toast.id}
            className="pointer-events-auto bg-white border border-[#E4E4DD] rounded-lg shadow-lg px-4 py-3 flex items-start gap-3"
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#141917] leading-snug">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-[#48544E] mt-0.5 leading-snug">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-[#6C7872] hover:text-[#141917] p-0.5 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
