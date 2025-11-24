import React from 'react';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
}

export const StatCard: React.FC<StatCardProps> = ({ title, value, icon }) => {
  return (
    <div className="relative bg-slate-900/50 backdrop-blur-sm rounded-xl border border-white/5 p-5 flex items-center space-x-4 transition-all duration-300 hover:bg-slate-800/80 hover:border-red-500/30 group overflow-hidden hover:shadow-[0_0_20px_rgba(220,38,38,0.1)]">
      <div className="relative flex-shrink-0 h-14 w-14 flex items-center justify-center rounded-lg bg-slate-950 border border-slate-800 group-hover:border-red-500/50 transition-colors duration-300">
        <div className="text-slate-400 group-hover:text-red-500 transition-colors duration-300">
            {icon}
        </div>
      </div>
      <div>
        <dt className="text-xs font-bold text-slate-500 uppercase tracking-widest truncate group-hover:text-slate-400 transition-colors">{title}</dt>
        <dd className="mt-1 text-3xl font-black tracking-tight text-white group-hover:scale-105 transition-transform origin-left">{value}</dd>
      </div>
    </div>
  );
};