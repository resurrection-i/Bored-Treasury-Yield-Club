import type {LucideIcon} from 'lucide-react';
import {Search} from 'lucide-react';
import {GlassPanel} from '@/components/aurora/GlassPanel';

interface EmptyStateProps {
  title: string;
  message: string;
  icon?: LucideIcon;
}

export function EmptyState({title, message, icon: Icon = Search}: EmptyStateProps) {
  return (
    <GlassPanel className="p-6 text-center md:p-8">
      <div className="mx-auto flex max-w-xl flex-col items-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-3xl bg-white/60 text-primary">
          <Icon size={24} />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-slate-900">{title}</h2>
          <p className="text-sm font-medium leading-6 text-on-surface-variant">{message}</p>
        </div>
      </div>
    </GlassPanel>
  );
}
