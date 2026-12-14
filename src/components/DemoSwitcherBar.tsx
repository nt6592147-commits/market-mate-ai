import React from 'react';
import { RotateCcw, ShieldCheck, Store, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PortalRole } from '../types';

export const DemoSwitcherBar: React.FC = () => {
  const { nav, switchRole, resetDemoData } = useApp();

  const roles: Array<{ id: PortalRole; label: string; icon: React.ReactNode }> = [
    { id: 'customer', label: 'Customer', icon: <User className="w-3.5 h-3.5" /> },
    { id: 'seller', label: 'Business Owner', icon: <Store className="w-3.5 h-3.5" /> },
    { id: 'admin', label: 'Admin', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="bg-[#08231A] text-white border-b border-white/10">
      <div className="max-w-[1360px] mx-auto px-3 sm:px-6 h-10 flex items-center justify-between gap-2 sm:gap-3 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-[10px] sm:text-[11px] tracking-wide text-[#A3E635] font-semibold whitespace-nowrap shrink-0">
            CALABAR PILOT
          </span>
          <span className="hidden md:inline text-white/75 truncate">
            Find it. Compare it. Get it. · Local Retail Discovery Across Marian, Watt, 8 Miles, Ikot Ansa & More
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div
            className="inline-flex items-center bg-white/10 rounded-md p-0.5"
            role="group"
            aria-label="Demo Portal Switcher"
          >
            {roles.map((r) => {
              const active = nav.role === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => switchRole(r.id)}
                  className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-[#08231A]'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  <span className="hidden sm:inline-flex">{r.icon}</span>
                  <span>{r.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={resetDemoData}
            aria-label="Reset Demo Data"
            className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded text-[11px] text-white/80 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
            title="Restore initial Calabar demo dataset"
          >
            <RotateCcw className="w-3 h-3" />
            <span className="hidden sm:inline">Reset Demo</span>
          </button>
        </div>
      </div>
    </div>
  );
};
