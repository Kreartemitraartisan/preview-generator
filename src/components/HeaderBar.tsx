import React from 'react';
import { Upload } from 'lucide-react';
import krearteLogo from '../assets/images/krearte-logo.webp';
import type { PlannerView } from '../utils/muralMath';

interface HeaderBarProps {
  activeView: PlannerView;
  onViewChange: (view: PlannerView) => void;
  onUploadClick: () => void;
}

const VIEW_TABS: Array<{ id: PlannerView; label: string }> = [
  { id: 'composition', label: 'Wall Layout' },
  { id: 'extensions', label: 'Extensions' },
  { id: 'seam', label: 'Seam Check' },
];

export const HeaderBar: React.FC<HeaderBarProps> = ({
  activeView,
  onViewChange,
  onUploadClick,
}) => {
  return (
    <header className="no-print sticky top-0 z-30 h-[52px] sm:h-14 bg-white/95 backdrop-blur-sm border-b border-[#E4E4E0] px-4 sm:px-6 flex items-center justify-between gap-2 sm:gap-5">
      {/* Zone 1: Single-element Brand Wordmark */}
      <a
        href="#top"
        onClick={(e) => {
          e.preventDefault();
          onViewChange('composition');
        }}
        className="flex items-center gap-2 font-display text-sm sm:text-lg font-bold tracking-tight text-[#18181B] whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded"
      >
        <img src={krearteLogo} alt="" width={54} height={34} className="h-auto w-10 sm:w-[54px]" />
        <span>Krearte Mural Grid</span>
      </a>

      {/* Zone 2: Primary View Switcher (Desktop) */}
      <nav
        aria-label="Planner views"
        className="hidden md:flex items-center gap-1 p-1 bg-[#F4F4F2] rounded-lg border border-[#E4E4E0]"
      >
        {VIEW_TABS.map((tab) => {
          const isActive = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onViewChange(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                isActive
                  ? 'bg-white text-[#18181B] shadow-xs'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single Primary Action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onUploadClick}
          aria-label="Upload Mural"
          className="inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 min-h-[38px] sm:min-h-[40px] rounded-lg bg-[#2563EB] text-white text-xs sm:text-sm font-medium hover:bg-[#1D4ED8] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2563EB]"
        >
          <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Upload Mural</span>
          <span className="sm:hidden">Upload</span>
        </button>
      </div>
    </header>
  );
};
