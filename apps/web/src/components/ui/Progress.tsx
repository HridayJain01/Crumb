import { useId, type ReactNode } from 'react';

/**
 * Calorie ring: one quiet arc on a soft track, no glow. Overshoot wraps in a darker tone of
 * the same hue instead of turning red (no guilt UX).
 */
export function ProgressRing({
  value,
  target,
  size = 132,
  stroke = 10,
  color = 'var(--color-kcal)',
  children,
  label,
  className = '',
}: {
  className?: string;
  value: number;
  target: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: ReactNode;
  label: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ratio = target > 0 ? value / target : 0;
  const main = Math.min(ratio, 1);
  const over = Math.min(Math.max(ratio - 1, 0), 1);
  const gid = `ring${useId().replace(/[^\w-]/g, '')}`;
  return (
    <div
      className={`relative shrink-0 ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90 overflow-visible"
      >
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop
              offset="0%"
              stopColor={`color-mix(in oklab, ${color} 55%, var(--color-surface))`}
            />
            <stop
              offset="100%"
              stopColor={`color-mix(in oklab, ${color} 85%, var(--color-surface))`}
            />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`color-mix(in oklab, ${color} 9%, var(--color-surface-2))`}
          strokeWidth={stroke}
        />
        {main > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={`url(#${gid})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${c * main} ${c}`}
            style={{
              transition: 'stroke-dasharray 900ms var(--ease-out-expo)',
              animation: 'ring-draw 1.4s var(--ease-out-expo) both',
            }}
          />
        )}
        {over > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={`color-mix(in oklab, ${color} 75%, black)`}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${c * over} ${c}`}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {children}
      </div>
    </div>
  );
}
