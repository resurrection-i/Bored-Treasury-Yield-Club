import {Outlet} from 'react-router-dom';
import {AuroraBackdrop} from '@/components/aurora/AuroraBackdrop';
import {MobileBottomNav} from './MobileBottomNav';
import {TopNav} from './TopNav';

export function AppShell() {
  return (
    <div className="relative min-h-screen pb-28">
      <AuroraBackdrop />
      <TopNav />
      <main className="px-4 pb-24 pt-32 md:px-6 md:pt-36">
        <div className="mx-auto max-w-7xl">
          <Outlet />
        </div>
      </main>
      <MobileBottomNav />
    </div>
  );
}
