import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useReelStore, type ToastKind } from '../store/useReelStore';

const KIND_STYLES: Record<
  ToastKind,
  { border: string; iconColor: string; bg: string }
> = {
  success: {
    border: 'border-emerald-500/40',
    iconColor: 'text-emerald-400',
    bg: 'bg-slate-900/90',
  },
  error: {
    border: 'border-rose-500/45',
    iconColor: 'text-rose-400',
    bg: 'bg-slate-900/95',
  },
  warning: {
    border: 'border-amber-400/45',
    iconColor: 'text-amber-400',
    bg: 'bg-slate-900/90',
  },
  info: {
    border: 'border-sky-400/40',
    iconColor: 'text-sky-400',
    bg: 'bg-slate-900/90',
  },
};

function ToastIcon({ kind }: { kind: ToastKind }) {
  const cls = `h-4 w-4 shrink-0 ${KIND_STYLES[kind].iconColor}`;
  if (kind === 'success') return <CheckCircle2 className={cls} />;
  if (kind === 'error') return <XCircle className={cls} />;
  if (kind === 'warning') return <AlertTriangle className={cls} />;
  return <Info className={cls} />;
}

export function ToastContainer() {
  const toasts = useReelStore((s) => s.toasts);
  const removeToast = useReelStore((s) => s.removeToast);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-[90] flex w-full max-w-sm flex-col gap-2.5 sm:right-6 sm:bottom-6"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const style = KIND_STYLES[toast.kind];
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border ${style.border} ${style.bg} px-4 py-3 text-slate-100 shadow-2xl backdrop-blur-md`}
            >
              <div className="mt-0.5">
                <ToastIcon kind={toast.kind} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white">{toast.title}</p>
                {toast.message && (
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
                    {toast.message}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                aria-label="Dismiss notification"
                className="cursor-pointer rounded-md p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
