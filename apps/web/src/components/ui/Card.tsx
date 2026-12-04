import type { HTMLAttributes, ReactNode } from 'react';

export function Card({
  className = '',
  children,
  tone = 'default',
  ...rest
}: HTMLAttributes<HTMLDivElement> & { tone?: 'default' | 'warm' | 'teal' | 'primary' }) {
  const tones = {
    default: 'glass border border-edge/70',
    warm: 'bg-gradient-to-br from-surface-2 to-surface/70 border border-edge/60',
    teal: 'bg-gradient-to-br from-protein-soft to-surface/70 border border-edge/60',
    primary: 'bg-gradient-to-br from-primary-soft to-surface/70 border border-edge/60',
  } as const;
  return (
    <div
      className={`rounded-card ${tones[tone]} p-5 shadow-card transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-lift ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  icon,
  action,
  subtitle,
}: {
  title: string;
  icon?: ReactNode;
  action?: ReactNode;
  subtitle?: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-start justify-between gap-3">
      <div className="flex items-center gap-2">
        {icon && <span className="text-muted">{icon}</span>}
        <div>
          <h2 className="text-[18px] font-semibold leading-tight tracking-[-0.01em]">{title}</h2>
          {subtitle && <p className="mt-0.5 text-[14px] text-muted">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 mt-8 flex items-center justify-between px-1">
      <h2 className="text-[20px] font-semibold tracking-[-0.01em]">{children}</h2>
      {action}
    </div>
  );
}
