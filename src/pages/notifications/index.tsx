import {Link} from 'react-router-dom';
import {GlassPanel} from '@/components/aurora/GlassPanel';
import {PageHeader} from '@/components/aurora/PageHeader';

const FEED = [
  {id: 'n-1', title: 'Strategy route completed', time: '2 min ago', detail: 'USDC rebalance executed successfully.'},
  {id: 'n-2', title: 'Governance proposal updated', time: '12 min ago', detail: 'OVP-13 reached 22% quorum.'},
  {id: 'n-3', title: 'Security health check passed', time: '35 min ago', detail: 'Oracle and multisig monitors are nominal.'},
];

export function NotificationsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Notifications"
        title="Notification Center"
        description="Prototype placeholder for alerts and message feeds. You can replace this with your real notification logic."
        actions={
          <Link to="/dashboard" className="aurora-button-secondary px-4 py-2 text-sm">
            Back to Dashboard
          </Link>
        }
      />

      <GlassPanel className="space-y-4 p-6 md:p-8">
        {FEED.map((item) => (
          <div key={item.id} className="rounded-2xl bg-white/45 p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-extrabold text-slate-900">{item.title}</p>
              <span className="text-xs font-semibold text-on-surface-variant">{item.time}</span>
            </div>
            <p className="mt-2 text-sm font-medium text-on-surface-variant">{item.detail}</p>
          </div>
        ))}
      </GlassPanel>
    </div>
  );
}
