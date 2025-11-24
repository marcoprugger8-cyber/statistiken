import React, { useState, useEffect, useContext, useMemo } from 'react';
import { DataContext } from '../types';
import { useDebounce } from '../hooks/useDebounce';
import { SearchIcon, ShieldIcon, UsersIcon, CommandIcon, HomeIcon, LineChartIcon, AlertTriangleIcon, UploadIcon, DownloadIcon, DatabaseIcon, CalendarIcon, TableIcon } from './icons';
import { calculateTeamPowerRankings } from '../services/dataProcessor';

interface CommandPaletteProps {
    isOpen: boolean;
    onClose: () => void;
    openUploadModal: (mode: 'matches' | 'table' | 'fixtures') => void;
    importData: () => void;
    exportData: () => void;
}

const ALL_COMMANDS = [
    { id: 'nav_dashboard', name: 'Go to Dashboard', icon: HomeIcon, action: (navigate: (p: string) => void) => navigate('#/dashboard') },
    { id: 'nav_teams', name: 'Go to Teams', icon: ShieldIcon, action: (navigate: (p: string) => void) => navigate('#/teams') },
    { id: 'nav_players', name: 'Go to Players', icon: UsersIcon, action: (navigate: (p: string) => void) => navigate('#/players') },
    { id: 'nav_stats', name: 'Go to Stats', icon: LineChartIcon, action: (navigate: (p: string) => void) => navigate('#/stats') },
    { id: 'nav_review', name: 'Go to Review', icon: AlertTriangleIcon, action: (navigate: (p: string) => void) => navigate('#/review') },
    { id: 'upload_matches', name: 'Upload Match Results', icon: UploadIcon, action: (_: any, props: CommandPaletteProps) => props.openUploadModal('matches') },
    { id: 'upload_fixtures', name: 'Upload Fixtures', icon: CalendarIcon, action: (_: any, props: CommandPaletteProps) => props.openUploadModal('fixtures') },
    { id: 'upload_table', name: 'Upload League Table', icon: TableIcon, action: (_: any, props: CommandPaletteProps) => props.openUploadModal('table') },
    { id: 'import_data', name: 'Import from File', icon: DatabaseIcon, action: (_: any, props: CommandPaletteProps) => props.importData() },
    { id: 'export_data', name: 'Export to File', icon: DownloadIcon, action: (_: any, props: CommandPaletteProps) => props.exportData() },
];

export const CommandPalette: React.FC<CommandPaletteProps> = (props) => {
    const { isOpen, onClose } = props;
    const { teams, players, matches, navigate } = useContext(DataContext);
    const [query, setQuery] = useState('');
    const debouncedQuery = useDebounce(query, 150);
    const [activeIndex, setActiveIndex] = useState(0);

    const powerRankings = useMemo(() => calculateTeamPowerRankings(matches, teams, players), [matches, teams, players]);
    const powerRankMap = useMemo(() => new Map(powerRankings.map(pr => [pr.team.id, pr.rank])), [powerRankings]);

    const searchResults = useMemo(() => {
        const lowerCaseQuery = debouncedQuery.toLowerCase();
        const filteredCommands = ALL_COMMANDS.filter(cmd => cmd.name.toLowerCase().includes(lowerCaseQuery));
        const filteredTeams = teams.filter(team => team.name.toLowerCase().includes(lowerCaseQuery));
        const filteredPlayers = players.filter(player => player.name.toLowerCase().includes(lowerCaseQuery));
        return { commands: filteredCommands, teams: filteredTeams, players: filteredPlayers };
    }, [debouncedQuery, teams, players]);

    const allResults = useMemo(() => [
        ...searchResults.commands.map(item => ({ type: 'command' as const, item })),
        ...searchResults.teams.map(item => ({ type: 'team' as const, item })),
        ...searchResults.players.map(item => ({ type: 'player' as const, item })),
    ], [searchResults]);
    
    useEffect(() => {
        setActiveIndex(0);
    }, [query]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose();
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex(prev => (prev > 0 ? prev - 1 : allResults.length - 1));
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex(prev => (prev < allResults.length - 1 ? prev + 1 : 0));
            } else if (e.key === 'Enter' && allResults[activeIndex]) {
                e.preventDefault();
                handleSelect(allResults[activeIndex]);
            }
        };

        if (isOpen) {
            window.addEventListener('keydown', handleKeyDown);
            setQuery(''); // Reset query on open
        }
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, onClose, allResults, activeIndex]);
    
    useEffect(() => {
        const item = document.getElementById(`command-item-${activeIndex}`);
        item?.scrollIntoView({ block: 'nearest' });
    }, [activeIndex]);

    if (!isOpen) {
        return null;
    }

    const handleSelect = (result: (typeof allResults)[0]) => {
        switch (result.type) {
            case 'command':
                result.item.action(navigate, props);
                break;
            case 'team':
                navigate(`#/teams/${result.item.id}`);
                break;
            case 'player':
                navigate(`#/players/${result.item.id}`);
                break;
        }
        onClose();
    };

    return (
        <div 
            className="fixed inset-0 z-50 flex items-start justify-center bg-black bg-opacity-70 backdrop-blur-sm animate-fade-in"
            onClick={onClose}
            aria-modal="true"
            role="dialog"
        >
            <div 
                className="relative bg-slate-800 rounded-lg shadow-xl w-full max-w-2xl mx-4 mt-20 animate-fade-in-down"
                onClick={e => e.stopPropagation()}
            >
                <div className="relative">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                        <SearchIcon className="h-5 w-5 text-slate-400" />
                    </div>
                    <input
                        type="text"
                        placeholder="Type a command or search..."
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                        autoFocus
                        className="block w-full bg-slate-800 text-white placeholder-slate-400 border-0 border-b border-slate-700 py-4 pl-12 pr-4 focus:ring-0 focus:border-primary-500 text-lg"
                        aria-label="Search"
                    />
                </div>
                
                <div className="max-h-[60vh] overflow-y-auto">
                    {allResults.length > 0 ? (
                        <ul role="listbox">
                             {searchResults.commands.length > 0 && query && (
                                <li className="px-4 pt-4 pb-2 text-xs font-semibold uppercase text-slate-500" role="presentation">Commands</li>
                            )}
                            {searchResults.commands.map((command) => {
                                const currentIndex = allResults.findIndex(r => r.type === 'command' && r.item.id === command.id);
                                return (
                                    <li key={command.id} id={`command-item-${currentIndex}`} role="option" aria-selected={activeIndex === currentIndex}>
                                        <button onClick={() => handleSelect({type: 'command', item: command})} className={`w-full text-left flex items-center px-4 py-3 transition-colors ${activeIndex === currentIndex ? 'bg-primary-600/50' : 'hover:bg-slate-700/50'}`}>
                                            <command.icon className="h-5 w-5 mr-3 text-slate-400 flex-shrink-0" />
                                            <span>{command.name}</span>
                                        </button>
                                    </li>
                                );
                            })}
                            
                            {searchResults.teams.length > 0 && (
                                <li className="px-4 pt-4 pb-2 text-xs font-semibold uppercase text-slate-500" role="presentation">Teams</li>
                            )}
                            {searchResults.teams.map(team => {
                                const currentIndex = allResults.findIndex(r => r.type === 'team' && r.item.id === team.id);
                                return (
                                <li key={team.id} id={`command-item-${currentIndex}`} role="option" aria-selected={activeIndex === currentIndex}>
                                    <button onClick={() => handleSelect({type: 'team', item: team})} className={`w-full text-left flex items-center justify-between px-4 py-3 transition-colors ${activeIndex === currentIndex ? 'bg-primary-600/50' : 'hover:bg-slate-700/50'}`}>
                                        <div className="flex items-center truncate">
                                            <ShieldIcon className="h-5 w-5 mr-3 text-primary-400 flex-shrink-0" />
                                            <span className="truncate">{team.name}</span>
                                        </div>
                                        <span className="text-xs text-slate-400 font-medium">Rank #{powerRankMap.get(team.id) || 'N/A'}</span>
                                    </button>
                                </li>
                            )})}
                            {searchResults.players.length > 0 && (
                                <li className="px-4 pt-4 pb-2 text-xs font-semibold uppercase text-slate-500" role="presentation">Players</li>
                            )}
                            {searchResults.players.map(player => {
                                 const currentIndex = allResults.findIndex(r => r.type === 'player' && r.item.id === player.id);
                                 return (
                                <li key={player.id} id={`command-item-${currentIndex}`} role="option" aria-selected={activeIndex === currentIndex}>
                                    <button onClick={() => handleSelect({type: 'player', item: player})} className={`w-full text-left flex items-center justify-between px-4 py-3 transition-colors ${activeIndex === currentIndex ? 'bg-primary-600/50' : 'hover:bg-slate-700/50'}`}>
                                        <div className="flex items-center truncate">
                                            <UsersIcon className="h-5 w-5 mr-3 text-slate-400 flex-shrink-0" />
                                            <span className="truncate">{player.name}</span>
                                        </div>
                                        <span className="text-xs text-slate-400 font-mono">{player.elo} ELO</span>
                                    </button>
                                </li>
                            )})}
                        </ul>
                    ) : (
                        <div className="p-16 text-center text-slate-500">
                           {debouncedQuery ? 'No results found.' : 'Start typing to search.'}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};