import type {ReactNode} from 'react';
import {cn} from '@/lib/utils';

interface GlassPanelProps {
  children?: ReactNode;
  className?: string;
  strong?: boolean;
}

export function GlassPanel({children, className, strong = false}: GlassPanelProps) {
  return (
    <section className={cn(strong ? 'glass-panel-strong' : 'glass-panel', 'rounded-[2rem]', className)}>
      {children}
    </section>
  );
}
