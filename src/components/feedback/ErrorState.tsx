import {AlertTriangle} from 'lucide-react';
import {GlassPanel} from '@/components/aurora/GlassPanel';

interface ErrorStateProps {
  title: string;
  message: string;
}

export function ErrorState({title, message}: ErrorStateProps) {
  return (
    <GlassPanel className="p-6 md:p-8">
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-error/10 text-error">
          <AlertTriangle size={20} />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-slate-900">{title}</h2>
          <p className="max-w-2xl text-sm font-medium leading-6 text-on-surface-variant">{message}</p>
        </div>
      </div>
    </GlassPanel>
  );
}
