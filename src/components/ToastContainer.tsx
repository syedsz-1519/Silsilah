import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useReelStore, type ToastKind } from '../store/useReelStore';

const KIND_STYLES: Record<
  ToastKind,
  { border: string; iconColor: string; bg: string }
> = {
  success: {
    border: 'border-[#0F766E]/35 dark:border-emerald-500/40',
    iconColor: 'text-[#0F766E] dark:text-emerald-400',
    bg: 'bg-white/95 dark:bg-[#21211F]/95',
  },
  error: {
    border: 'border-rose-500/40 dark:border-rose-500/45',
    iconColor: 'text-rose-600 dark:text-rose-400',
    bg: 'bg-white/95 dark:bg-[#21211F]/95',
  },
  warning: {
    border: 'border-amber-500/40 dark:border-amber-400/45',
    iconColor: 'text-amber-600 dark:text-amber-400',
    bg: 'bg-white/95 dark:bg-[#21211F]/95',
  },
  info: {
    border: 'border-[#E5E3DC] dark:border-[#2F2F2C]',
    iconColor: 'text-[#0F766E] dark:text-sky-400',
    bg: 'bg-white/95 dark:bg-[#21211F]/95',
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
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border ${style.border} ${style.bg} px-4 py-3 text-[#18181B] shadow-lg backdrop-blur-md dark:text-[#F4F3EE]`}
            >
              <div className="mt-0.5">
                <ToastIcon kind={toast.kind} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                  {toast.title}
                </p>
                {toast.message && (
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#6B6A65] dark:text-[#A1A09A]">
                    {toast.message}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                aria-label="Dismiss notification"
                className="cursor-pointer rounded-md p-1 text-[#8D8B84] transition hover:bg-[#F3F1EC] hover:text-[#18181B] dark:hover:bg-[#2B2B28] dark:hover:text-[#F4F3EE]"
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
