import React, { useContext } from 'react';
import { DataContext } from '../types';
import { ShieldIcon, UsersIcon, AlertTriangleIcon, HomeIcon, LineChartIcon } from './icons';

export const BottomNavBar: React.FC = () => {
    const { navigate, reviewItems } = useContext(DataContext);
    const reviewCount = reviewItems.length;

    const NavLink: React.FC<{ path: string; icon: React.ReactNode; text: string; isBadge?: boolean }> = ({ path, icon, text, isBadge }) => {
        const currentHash = window.location.hash || '#/';
        let isActive = false;
        if (path === '#/') {
            isActive = currentHash === '#/' || currentHash === '' || currentHash === '#/dashboard';
        } else {
            isActive = currentHash.startsWith(path);
        }

        return (
            <button
                onClick={() => navigate(path)}
                className={`relative flex flex-col items-center justify-center w-full h-full pt-2 pb-1 text-xs font-medium transition-colors duration-200 ${isActive ? 'text-primary-400 bg-primary-500/10' : 'text-slate-400 hover:text-white'}`}
                aria-current={isActive ? 'page' : undefined}
            >
                <div className={`absolute top-0 left-1/2 -translate-x-1/2 h-0.5 bg-primary-400 rounded-b-full transition-all duration-200 ${isActive ? 'w-10' : 'w-0'}`}></div>
                <div className="relative">
                    {icon}
                    {isBadge && reviewCount > 0 && (
                         <span className="absolute -top-1 -right-2 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-xs font-semibold text-white ring-1 ring-slate-900">
                            {reviewCount}
                        </span>
                    )}
                </div>
                <span className="mt-1">{text}</span>
            </button>
        );
    }

    return (
        <footer className="fixed bottom-0 left-0 right-0 z-40 bg-slate-900/80 backdrop-blur-lg border-t border-slate-800 md:hidden">
            <div className="flex justify-around items-center h-16">
                 <NavLink path="#/" icon={<HomeIcon className="h-6 w-6" />} text="Dashboard" />
                 <NavLink path="#/teams" icon={<ShieldIcon className="h-6 w-6" />} text="Teams" />
                 <NavLink path="#/players" icon={<UsersIcon className="h-6 w-6" />} text="Players" />
                 <NavLink path="#/stats" icon={<LineChartIcon className="h-6 w-6" />} text="Stats" />
                 <NavLink path="#/review" icon={<AlertTriangleIcon className="h-6 w-6" />} text="Review" isBadge />
            </div>
        </footer>
    );
};