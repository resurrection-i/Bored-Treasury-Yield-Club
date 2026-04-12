import {Link} from 'react-router-dom';
import {GlassPanel} from '@/components/aurora/GlassPanel';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[55vh] items-center justify-center">
      <GlassPanel className="w-full max-w-lg space-y-4 p-8 text-center">
        <p className="aurora-kicker">Route Missing</p>
        <h1 className="text-5xl font-extrabold tracking-tight text-slate-900">404</h1>
        <p className="text-sm font-medium text-on-surface-variant">
          This page does not exist in the Aurora cockpit route map.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/dashboard" className="aurora-button-primary px-4 py-2 text-sm">
            Back to Dashboard
          </Link>
          <Link to="/explorer/api" className="aurora-button-secondary px-4 py-2 text-sm">
            Open API Explorer
          </Link>
        </div>
      </GlassPanel>
    </div>
  );
}
