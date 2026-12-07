import { RefreshCw, X } from 'lucide-react';
import { applyUpdate, dismissUpdate, useUpdateReady } from '../../lib/appUpdate';

/** "A new version is ready" — stays until the user refreshes or closes it. */
export function UpdateBar() {
  const ready = useUpdateReady();
  if (!ready) return null;
  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-[max(12px,env(safe-area-inset-top))] z-[70] mx-auto flex max-w-lg px-4"
      role="status"
      aria-live="polite"
    >
      <div className="pointer-events-auto flex w-full items-center gap-3 rounded-control bg-toast py-2.5 pl-4 pr-2 text-[15px] text-white shadow-lg animate-pop">
        <RefreshCw className="size-5 shrink-0 text-[#9FE3D8]" aria-hidden />
        <span className="flex-1">A new version of Crumb is ready</span>
        <button
          type="button"
          onClick={applyUpdate}
          className="rounded-full bg-white px-3.5 py-1.5 text-[14px] font-semibold text-[#1b1d1f] transition active:scale-[0.97]"
        >
          Refresh
        </button>
        <button
          type="button"
          onClick={dismissUpdate}
          aria-label="Later"
          className="flex size-8 items-center justify-center rounded-full text-white/70 hover:bg-white/10"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
