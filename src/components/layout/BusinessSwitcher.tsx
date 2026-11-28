import { motion } from 'framer-motion';
import { BookOpen, Cpu, Layers } from 'lucide-react';
import { useBusinessStore } from '@/store/useBusinessStore';
import type { ActiveBusinessContext } from '@/types/erp';
import { cn } from '@/lib/utils';

const SWITCH_OPTIONS: Array<{
  id: ActiveBusinessContext;
  label: string;
  shortLabel: string;
  icon: typeof Layers;
  activeColor: string;
}> = [
  {
    id: 'COMBINED',
    label: 'COMBINED',
    shortLabel: 'Master',
    icon: Layers,
    activeColor: '#6366F1',
  },
  {
    id: 'EDUFLEX',
    label: 'EDUFLEX',
    shortLabel: 'Bookshop',
    icon: BookOpen,
    activeColor: '#10B981',
  },
  {
    id: 'CYBERCORE',
    label: 'CYBERCORE',
    shortLabel: 'Tech & Mobile',
    icon: Cpu,
    activeColor: '#06B6D4',
  },
];

export function BusinessSwitcher() {
  const activeUnit = useBusinessStore((s) => s.activeUnit);
  const setActiveUnit = useBusinessStore((s) => s.setActiveUnit);

  return (
    <div
      className="relative inline-flex items-center rounded-xl border border-border bg-elevated/70 p-1"
      role="tablist"
      aria-label="Business Unit Switcher"
    >
      {SWITCH_OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const isActive = activeUnit === opt.id;
        return (
          <motion.button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            whileTap={{ scale: 0.97 }}
            onClick={() => setActiveUnit(opt.id)}
            className={cn(
              'relative z-10 flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
              isActive ? 'text-white' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {isActive && (
              <motion.span
                layoutId="business-switcher-pill"
                transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                className="absolute inset-0 -z-10 rounded-lg shadow-sm"
                style={{
                  backgroundColor: opt.activeColor,
                  boxShadow: `0 0 18px ${opt.activeColor}55`,
                }}
              />
            )}
            <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{opt.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
