import type {ReactNode} from 'react';

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}

export function PageHeader({eyebrow, title, description, actions}: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
      <div className="max-w-3xl space-y-3">
        <p className="aurora-kicker">{eyebrow}</p>
        <div className="space-y-2">
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 md:text-5xl">{title}</h1>
          <p className="max-w-2xl text-sm font-medium leading-7 text-on-surface-variant md:text-base">{description}</p>
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}
