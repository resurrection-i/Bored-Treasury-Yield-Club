import type {LucideIcon} from 'lucide-react';
import {GlassPanel} from './GlassPanel';

interface MetricCardProps {
  label: string;
  value: string;
  helper: string;
  icon: LucideIcon;
  tone?: 'primary' | 'secondary' | 'tertiary';
}

const toneStyles = {
  primary: 'text-primary bg-primary/10',
  secondary: 'text-secondary bg-secondary-container/40',
  tertiary: 'text-tertiary bg-tertiary-container/35',
};

export function MetricCard({label, value, helper, icon: Icon, tone = 'primary'}: MetricCardProps) {
  return (
    <GlassPanel className="p-6 md:p-8">
      <div className="flex items-start justify-between gap-6">
        <div className="space-y-3">
          <p className="aurora-kicker">{label}</p>
          <div className="space-y-2">
            <p className="text-3xl font-extrabold tracking-tight text-slate-900 md:text-4xl">{value}</p>
            <p className="text-sm font-medium text-on-surface-variant">{helper}</p>
          </div>
        </div>
        <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${toneStyles[tone]}`}>
          <Icon size={20} />
        </div>
      </div>
    </GlassPanel>
  );
}
