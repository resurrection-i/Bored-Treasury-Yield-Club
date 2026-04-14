import {NavLink} from 'react-router-dom';
import {cn} from '@/lib/utils';
import {primaryNavItems} from './navigation';

export function MobileBottomNav() {
  return (
    <nav aria-label="Mobile navigation" className="glass-panel fixed inset-x-3 bottom-3 z-50 rounded-[1.75rem] p-2 md:hidden">
      <ul className="grid gap-1" style={{gridTemplateColumns: `repeat(${primaryNavItems.length}, minmax(0, 1fr))`}}>
        {primaryNavItems.map(({icon: Icon, label, to}) => (
          <li key={to}>
            <NavLink
              to={to}
              className={({isActive}) =>
                cn(
                  'flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[0.65rem] font-bold text-on-surface-variant transition-colors',
                  isActive && 'bg-white/65 text-primary',
                )
              }
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
