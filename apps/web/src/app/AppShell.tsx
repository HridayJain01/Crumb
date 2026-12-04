import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { BarChart3, Home, Plus, UserRound, WifiOff } from 'lucide-react';
import { Mascot } from '../components/ui/Mascot';

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

const TABS = [
  { to: '/', label: 'Today', icon: Home, end: true },
  { to: '/log', label: 'Log', icon: Plus, primary: true },
  { to: '/insights', label: 'Insights', icon: BarChart3 },
  { to: '/profile', label: 'Profile', icon: UserRound },
] as const;

/*
 * Phone: content column with a solid bottom tab bar. Desktop (lg): an open-plane shell —
 * a 240px sidebar on the page ground with the product's mark, the one primary action and
 * labelled destinations (grey pill for the active one), beside a fluid canvas.
 */
export function AppShell() {
  const online = useOnline();
  const { pathname } = useLocation();
  // Block body on purpose: newer browsers return a Promise from scrollTo(), and an effect
  // must return nothing or a cleanup function.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col px-4 py-7 [view-transition-name:sidebar] lg:flex">
        <Link to="/" className="flex items-center gap-2.5 px-2">
          <Mascot
            size={30}
            className="transition duration-300 ease-[var(--ease-spring)] hover:rotate-12 hover:scale-110"
          />
          <span className="text-gradient text-[20px] font-bold tracking-[-0.02em]">Crumb</span>
        </Link>
        <Link
          to="/log"
          className="mt-8 flex h-11 items-center justify-center gap-2 rounded-full bg-ink-gradient sheen text-[15px] font-semibold text-on-ink shadow-float transition duration-200 ease-[var(--ease-spring)] hover:-translate-y-px hover:brightness-125 active:scale-[0.97]"
        >
          <Plus className="size-5" aria-hidden /> Log a meal
        </Link>
        <nav aria-label="Main" className="mt-6">
          <ul className="space-y-0.5">
            {TABS.filter((t) => !('primary' in t)).map((tab) => (
              <li key={tab.to}>
                <NavLink
                  to={tab.to}
                  end={'end' in tab ? tab.end : false}
                  viewTransition
                  className={({ isActive }) =>
                    `flex h-10 items-center gap-3 rounded-control px-3 text-[15px] transition duration-200 ${
                      isActive
                        ? 'glass font-semibold text-ink shadow-card'
                        : 'text-muted hover:bg-surface-2 hover:text-ink'
                    }`
                  }
                >
                  <tab.icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
                  {tab.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <p className="mt-auto px-2 text-[12px] leading-relaxed text-muted">
          Estimates, not medical advice.
        </p>
      </aside>

      <div className="mx-auto min-h-dvh w-full max-w-lg pb-28 lg:max-w-[1120px] lg:px-10 lg:pb-12">
        {!online && (
          <div
            className="sticky top-0 z-30 flex items-center gap-2 bg-toast px-4 py-2 text-[13px] font-medium text-white lg:mt-4 lg:rounded-control"
            role="status"
          >
            <WifiOff className="size-4" aria-hidden />
            You’re offline — logging still works and syncs later.
          </div>
        )}
        <main className="stagger px-4 pt-[max(env(safe-area-inset-top),1rem)] lg:px-0 lg:pt-9">
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="Main"
        className="fixed inset-x-3 bottom-[max(env(safe-area-inset-bottom),0.75rem)] z-30 mx-auto max-w-[30rem] rounded-[1.75rem] border border-edge/70 glass shadow-lift [view-transition-name:tabbar] lg:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-4 px-2 py-2">
          {TABS.map((tab) => (
            <li key={tab.to} className="flex justify-center">
              <NavLink
                to={tab.to}
                end={'end' in tab ? tab.end : false}
                viewTransition
                className={({ isActive }) =>
                  `flex min-w-16 flex-col items-center gap-1 rounded-control px-2 py-1 text-[12px] transition duration-300 ${
                    isActive ? 'font-semibold text-ink' : 'font-medium text-muted hover:text-ink'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {'primary' in tab ? (
                      <span
                        className={`sheen -mt-8 flex size-14 items-center justify-center rounded-full bg-ink-gradient text-on-ink shadow-float ring-4 ring-edge/80 transition duration-300 ease-[var(--ease-spring)] hover:scale-105 active:scale-90 ${
                          isActive ? 'rotate-90' : ''
                        }`}
                      >
                        <tab.icon className="size-6" strokeWidth={2.2} aria-hidden />
                      </span>
                    ) : (
                      <span
                        className={`flex h-8 w-12 items-center justify-center rounded-full transition-all duration-300 ease-[var(--ease-spring)] ${
                          isActive ? 'scale-100 bg-primary-soft text-primary-ink' : 'scale-90'
                        }`}
                      >
                        <tab.icon
                          className="size-6"
                          strokeWidth={isActive ? 2.2 : 1.75}
                          aria-hidden
                        />
                      </span>
                    )}
                    <span>{tab.label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
