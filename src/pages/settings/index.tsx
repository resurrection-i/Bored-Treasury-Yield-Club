import {Link} from 'react-router-dom';
import {GlassPanel} from '@/components/aurora/GlassPanel';
import {PageHeader} from '@/components/aurora/PageHeader';

const SETTINGS = [
  {id: 's-1', label: 'Default Chain', value: 'Arbitrum'},
  {id: 's-2', label: 'Slippage Preset', value: '0.5%'},
  {id: 's-3', label: 'Auto Refresh', value: 'Enabled'},
];

export function SettingsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Settings"
        title="Workspace Settings"
        description="Prototype placeholder for user and treasury preferences. You can continue editing this page with your real settings model."
        actions={
          <Link to="/dashboard" className="aurora-button-secondary px-4 py-2 text-sm">
            Back to Dashboard
          </Link>
        }
      />

      <GlassPanel className="space-y-4 p-6 md:p-8">
        {SETTINGS.map((setting) => (
          <div key={setting.id} className="flex items-center justify-between rounded-2xl bg-white/45 px-4 py-3">
            <span className="text-sm font-bold text-slate-900">{setting.label}</span>
            <span className="aurora-chip">{setting.value}</span>
          </div>
        ))}
      </GlassPanel>
    </div>
  );
}
