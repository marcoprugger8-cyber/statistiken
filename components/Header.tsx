import React, { useContext, useState, useRef, useEffect } from 'react';
import { DataContext } from '../types';
import { UploadIcon, UsersIcon, ShieldIcon, AlertTriangleIcon, TableIcon, DatabaseIcon, DownloadIcon, SearchIcon, CalendarIcon, MoreVerticalIcon, DartsIcon, HomeIcon, LineChartIcon } from './icons';

interface HeaderProps {
    onUploadMatchesClick: () => void;
    onUpdateTableClick: () => void;
    onUploadFixturesClick: () => void;
    reviewCount: number;
    onImport: () => void;
    onExport: () => void;
    onSearchClick: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onUploadMatchesClick, onUpdateTableClick, reviewCount, onImport, onExport, onSearchClick, onUploadFixturesClick }) => {
    const { navigate } = useContext(DataContext);
    const [isUploadMenuOpen, setIsUploadMenuOpen] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const uploadMenuRef = useRef<HTMLDivElement>(null);
    const mobileMenuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (uploadMenuRef.current && !uploadMenuRef.current.contains(event.target as Node)) {
                setIsUploadMenuOpen(false);
            }
            if (mobileMenuRef.current && !mobileMenuRef.current.contains(event.target as Node)) {
                setIsMobileMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);


    const NavLink: React.FC<{ path: string; icon: React.ReactNode; text: string; isBadge?: boolean }> = ({ path, icon, text, isBadge }) => {
        const currentHash = window.location.hash || '#/';
        let isActive = false;
        if (path === '#/') {
            isActive = currentHash === '#/' || currentHash === '' || currentHash === '#/dashboard';
        } else {
            isActive = currentHash.startsWith(path);
        }

        return (
            <button onClick={() => navigate(path)} className={`relative group flex items-center px-3 py-2 rounded-md text-sm font-bold uppercase tracking-wide transition-all duration-200 ${isActive ? 'text-white bg-white/5 border border-white/10 shadow-inner' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}>
                <span className={`${isActive ? 'text-red-500' : 'text-slate-500 group-hover:text-red-500'} transition-colors`}>{icon}</span>
                <span className="ml-3">{text}</span>
                {isBadge && reviewCount > 0 && (
                     <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-black text-white ring-2 ring-slate-950 animate-pulse">
                        {reviewCount}
                    </span>
                )}
            </button>
        );
    }

    return (
        <header className="bg-slate-950/80 backdrop-blur-xl sticky top-0 z-40 border-b border-white/5">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="flex h-20 items-center justify-between">
                    <div className="flex items-center">
                        <button onClick={() => navigate('#/')} className="flex-shrink-0 flex items-center group">
                            <div className="bg-red-600 p-2 rounded-lg transform group-hover:rotate-12 transition-transform duration-300 shadow-[0_0_15px_rgba(220,38,38,0.5)]">
                                <DartsIcon className="h-6 w-6 text-white" />
                            </div>
                            <span className="ml-3 text-2xl font-black tracking-tighter text-white italic">TDSV<span className="text-red-600">Manager</span></span>
                        </button>
                        <div className="hidden md:ml-10 md:flex md:items-center">
                            <nav className="flex items-baseline space-x-1">
                                <NavLink path="#/" icon={<HomeIcon className="h-4 w-4" />} text="Dash" />
                                <NavLink path="#/teams" icon={<ShieldIcon className="h-4 w-4" />} text="Teams" />
                                <NavLink path="#/players" icon={<UsersIcon className="h-4 w-4" />} text="Players" />
                                <NavLink path="#/stats" icon={<LineChartIcon className="h-4 w-4" />} text="Stats" />
                                <NavLink path="#/review" icon={<AlertTriangleIcon className="h-4 w-4" />} text="Review" isBadge />
                            </nav>
                        </div>
                    </div>
                    {/* Desktop Buttons */}
                    <div className="hidden md:flex items-center space-x-3">
                         <button
                            onClick={onSearchClick}
                            type="button"
                            className="flex items-center text-left text-sm font-medium text-slate-400 bg-slate-900 hover:bg-slate-800 hover:text-white rounded-lg border border-slate-800 hover:border-slate-600 px-3 py-2 transition-all group"
                            title="Search (⌘K or /)"
                        >
                            <SearchIcon className="h-4 w-4 mr-2 flex-shrink-0 group-hover:text-red-500 transition-colors" />
                            <span className="flex-auto">Suche...</span>
                            <kbd className="ml-4 text-[10px] font-black text-slate-600 group-hover:text-slate-400 border border-slate-700 rounded px-1">
                                ⌘K
                            </kbd>
                        </button>
                        <div className="relative" ref={uploadMenuRef}>
                            <button
                                onClick={() => setIsUploadMenuOpen(prev => !prev)}
                                type="button"
                                className="inline-flex items-center rounded-lg bg-gradient-to-r from-red-600 to-red-800 px-5 py-2 text-sm font-bold uppercase tracking-wide text-white shadow-lg shadow-red-900/20 hover:from-red-500 hover:to-red-700 hover:shadow-red-600/30 transition-all transform hover:scale-105"
                            >
                                <UploadIcon className="mr-2 -ml-1 h-4 w-4" />
                                <span>Upload</span>
                            </button>

                            {isUploadMenuOpen && (
                                <div className="origin-top-right absolute right-0 mt-2 w-56 rounded-xl shadow-2xl bg-slate-900 ring-1 ring-white/10 focus:outline-none z-50 animate-fade-in-down overflow-hidden">
                                    <div className="py-1" role="menu">
                                        <button
                                            onClick={() => { onUploadMatchesClick(); setIsUploadMenuOpen(false); }}
                                            className="w-full text-left flex items-center px-4 py-3 text-sm text-slate-300 hover:bg-white/5 hover:text-white transition-colors group"
                                        >
                                            <UploadIcon className="mr-3 h-4 w-4 text-red-500 group-hover:scale-110 transition-transform" />
                                            <span className="font-medium">Match Results</span>
                                        </button>
                                        <button
                                            onClick={() => { onUploadFixturesClick(); setIsUploadMenuOpen(false); }}
                                            className="w-full text-left flex items-center px-4 py-3 text-sm text-slate-300 hover:bg-white/5 hover:text-white transition-colors group"
                                        >
                                            <CalendarIcon className="mr-3 h-4 w-4 text-red-500 group-hover:scale-110 transition-transform" />
                                            <span className="font-medium">Upcoming Fixtures</span>
                                        </button>
                                        <div className="border-t border-white/10 my-1"></div>
                                        <button
                                            onClick={() => { onUpdateTableClick(); setIsUploadMenuOpen(false); }}
                                            className="w-full text-left flex items-center px-4 py-3 text-sm text-slate-300 hover:bg-white/5 hover:text-white transition-colors group"
                                        >
                                            <TableIcon className="mr-3 h-4 w-4 text-slate-500 group-hover:text-white transition-colors" />
                                            <span>League Table</span>
                                        </button>
                                        <div className="border-t border-white/10 my-1"></div>
                                        <button onClick={() => { onImport(); setIsUploadMenuOpen(false); }} className="w-full text-left flex items-center px-4 py-3 text-sm text-slate-300 hover:bg-white/5 hover:text-white transition-colors group">
                                            <DatabaseIcon className="mr-3 h-4 w-4 text-slate-500 group-hover:text-white transition-colors" /><span>Import Data</span>
                                        </button>
                                        <button onClick={() => { onExport(); setIsUploadMenuOpen(false); }} className="w-full text-left flex items-center px-4 py-3 text-sm text-slate-300 hover:bg-white/5 hover:text-white transition-colors group">
                                            <DownloadIcon className="mr-3 h-4 w-4 text-slate-500 group-hover:text-white transition-colors" /><span>Export Data</span>
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                    {/* Mobile Buttons */}
                    <div className="flex items-center space-x-2 md:hidden">
                        <button
                            onClick={onSearchClick}
                            type="button"
                            className="inline-flex items-center justify-center rounded-md p-2 text-slate-300 hover:bg-slate-800"
                        >
                            <SearchIcon className="h-5 w-5" />
                        </button>
                        <div className="relative" ref={mobileMenuRef}>
                            <button onClick={() => setIsMobileMenuOpen(prev => !prev)} className="inline-flex items-center justify-center rounded-md p-2 text-slate-300 hover:bg-slate-800">
                                <MoreVerticalIcon className="h-5 w-5" />
                            </button>
                             {isMobileMenuOpen && (
                                <div className="origin-top-right absolute right-0 mt-2 w-56 rounded-xl shadow-2xl bg-slate-900 ring-1 ring-white/10 focus:outline-none z-50 animate-fade-in-down overflow-hidden">
                                    <div className="py-1">
                                        <div className="px-4 pt-3 pb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Actions</div>
                                        <button onClick={() => { onUploadMatchesClick(); setIsMobileMenuOpen(false); }} className="w-full text-left flex items-center px-4 py-3 text-sm text-slate-200 hover:bg-white/5">
                                            <UploadIcon className="mr-3 h-4 w-4 text-red-500" /><span>Match Results</span>
                                        </button>
                                        <button onClick={() => { onUploadFixturesClick(); setIsMobileMenuOpen(false); }} className="w-full text-left flex items-center px-4 py-3 text-sm text-slate-200 hover:bg-white/5">
                                            <CalendarIcon className="mr-3 h-4 w-4 text-red-500" /><span>Upcoming Fixtures</span>
                                        </button>
                                        <div className="border-t border-white/10 my-1"></div>
                                        <button onClick={() => { onImport(); setIsMobileMenuOpen(false); }} className="w-full text-left flex items-center px-4 py-3 text-sm text-slate-200 hover:bg-white/5">
                                            <DatabaseIcon className="mr-3 h-4 w-4 text-slate-500" /><span>Import</span>
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </header>
    );
};