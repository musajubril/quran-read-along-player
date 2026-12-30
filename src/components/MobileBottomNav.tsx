import React from 'react';
import { BookOpen, Clapperboard, Film, LayoutDashboard } from 'lucide-react';
import type { AppMode } from '../types/quran';

interface MobileBottomNavProps {
  mode: AppMode;
  onModeChange: (mode: AppMode) => void;
  hasActiveSunnahBadge?: boolean;
}

const TABS: Array<{
  id: AppMode;
  label: string;
  Icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
}> = [
  { id: 'dashboard', label: 'Home', Icon: LayoutDashboard },
  { id: 'quran', label: 'Quran', Icon: BookOpen },
  { id: 'reels', label: 'Reels', Icon: Clapperboard },
  { id: 'local', label: 'Videos', Icon: Film },
];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  mode,
  onModeChange,
  hasActiveSunnahBadge = false,
}) => {
  return (
    <nav className="mobile-bottom-nav" aria-label="Primary Mobile Navigation">
      {TABS.map(({ id, label, Icon }) => {
        const active = mode === id;
        return (
          <button
            key={id}
            type="button"
            className={`mobile-nav-tab ${active ? 'mobile-nav-tab-active' : ''}`}
            onClick={() => onModeChange(id)}
            aria-current={active ? 'page' : undefined}
          >
            <span className="mobile-nav-icon-pill">
              <Icon size={20} strokeWidth={active ? 2.3 : 1.9} />
              {id === 'dashboard' && hasActiveSunnahBadge && !active && (
                <span className="mobile-nav-dot" aria-hidden="true" />
              )}
            </span>
            <span className="mobile-nav-label">{label}</span>
          </button>
        );
      })}
    </nav>
  );
};
