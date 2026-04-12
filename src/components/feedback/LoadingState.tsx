import {GlassPanel} from '@/components/aurora/GlassPanel';

interface LoadingStateProps {
  title?: string;
  lines?: number;
}

export function LoadingState({title = 'Loading live data', lines = 4}: LoadingStateProps) {
  return (
    <GlassPanel className="space-y-5 p-6 md:p-8">
      <div className="space-y-3">
        <div className="aurora-skeleton h-4 w-32 rounded-full" />
        <h2 className="text-xl font-bold text-slate-900">{title}</h2>
      </div>
      <div className="space-y-3">
        {Array.from({length: lines}).map((_, index) => (
          <div key={index} className="aurora-skeleton h-12 rounded-2xl" />
        ))}
      </div>
    </GlassPanel>
  );
}
