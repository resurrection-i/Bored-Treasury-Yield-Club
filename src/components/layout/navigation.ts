import {
  Code2,
  Coins,
  History,
  LayoutDashboard,
  Radar,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export const primaryNavItems = [
  {label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard},
  {label: 'Strategy', to: '/strategy', icon: Sparkles},
  {label: 'Execution', to: '/history', icon: History},
] as const;

export const secondaryNavItems = [
  {label: 'Assets', to: '/assets', icon: Coins},
  {label: 'Security', to: '/security-network', icon: ShieldCheck},
  {label: 'Explorer', to: '/explorer/api', icon: Code2},
  {label: 'Governance', to: '/governance-history', icon: ShieldCheck},
  {label: 'Oracle', to: '/oracle/uma/guardian', icon: Radar},
] as const;
