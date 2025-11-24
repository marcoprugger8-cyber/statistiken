
import React, { useContext, useState, useMemo } from 'react';
import { DataContext } from '../types';
import { Player } from '../types';
import { TrophyIcon, FlameIcon, SnowflakeIcon, UsersIcon, TableIcon, Users2Icon } from '../components/icons';
import { calculatePlayerStreaks } from '../services/dataProcessor';

type SortableKeys = keyof Player | 'teamName';
type ViewMode = 'list' | 'grid';

const Avatar: React.FC<{ player: Player, size?: string, className?: string }> = ({ player, size = 'h-8 w-8 sm:h-10 sm:w-10', className = '' }) => {
    const baseClasses = `rounded-full object-cover bg-slate-800 flex items-center justify-center text-slate-500 ring-2 ring-slate-700 flex-shrink-0`;
    const name_initials = player?.name.split(' ').map(n => n[0]).join('').substring(0,2).toUpperCase() || '?';
    
    if (player?.avatar) {
        return <img src={`data:image/png;base64,${player.avatar}`} alt={`${player.name} avatar`} className={`${size} ${baseClasses} ${className}`} />;
    }
    
    return (
        <div className={`${size} ${baseClasses} ${className}`}>
            <span className="text-[10px] sm:text-xs font-bold">{name_initials}</span>
        </div>
    );
};

const StreakIndicator: React.FC<{ playerId: string }> = ({ playerId }) => {
    const { matches } = useContext(DataContext);
    const streak = useMemo(() => calculatePlayerStreaks(playerId, matches), [playerId, matches]);

    if (!streak || streak.count < 3) return null;
    
    if (streak.type === 'win') {
        return (
            <div className="ml-2 flex items-center text-rose-500" title={`${streak.count} wins in a row`}>
                <FlameIcon className="w-3 h-3 sm:w-4 sm:h-4 animate-pulse" />
                <span className="ml-0.5 sm:ml-1 text-[10px] sm:text-xs font-black">{streak.count}</span>
            </div>
        );
    }
    if (streak.type === 'loss') {
         return (
             <div className="ml-2 flex items-center text-cyan-500" title={`${streak.count} losses in a row`}>
                <SnowflakeIcon className="w-3 h-3 sm:w-4 sm:h-4" />
                <span className="ml-0.5 sm:ml-1 text-[10px] sm:text-xs font-black">{streak.count}</span>
            </div>
        );
    }
    return null;
}

export const PlayersView: React.FC = () => {
    const { players, teams, navigate } = useContext(DataContext);
    const [sortConfig, setSortConfig] = useState<{ key: SortableKeys; direction: 'ascending' | 'descending' } | null>({ key: 'elo', direction: 'descending' });
    const [viewMode, setViewMode] = useState<ViewMode>('list');

    const teamsMap = useMemo(() => new Map(teams.map(t => [t.id, t.name])), [teams]);

    const sortedPlayers = useMemo(() => {
        let sortablePlayers = [...players];
        if (sortConfig !== null) {
            sortablePlayers.sort((a, b) => {
                let aValue, bValue;
                if (sortConfig.key === 'teamName') {
                    aValue = teamsMap.get(a.teamId) || '';
                    bValue = teamsMap.get(b.teamId) || '';
                } else {
                    aValue = a[sortConfig.key as keyof Player];
                    bValue = b[sortConfig.key as keyof Player];
                }

                if (aValue < bValue) {
                    return sortConfig.direction === 'ascending' ? -1 : 1;
                }
                if (aValue > bValue) {
                    return sortConfig.direction === 'ascending' ? 1 : -1;
                }
                // Secondary sort by name
                if (a.name < b.name) return -1;
                if (a.name > b.name) return 1;
                return 0;
            });
        }
        return sortablePlayers;
    }, [players, sortConfig, teamsMap]);

    const playerRanks = useMemo(() => {
        const eloSorted = [...players].sort((a,b) => b.elo - a.elo);
        return new Map(eloSorted.map((p, index) => [p.id, index + 1]));
    }, [players]);

    const requestSort = (key: SortableKeys) => {
        let direction: 'ascending' | 'descending' = 'ascending';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'ascending') {
            direction = 'descending';
        }
        setSortConfig({ key, direction });
    };

    const getSortIndicator = (key: SortableKeys) => {
        if (!sortConfig || sortConfig.key !== key) {
            return null;
        }
        return sortConfig.direction === 'ascending' ? ' ▲' : ' ▼';
    };

    return (
        <div className="animate-fade-in pb-20">
             <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                 <div className="flex items-center gap-3">
                     <UsersIcon className="w-6 h-6 sm:w-8 sm:h-8 text-red-600" />
                     <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tighter text-white">Player Leaderboard</h1>
                 </div>
                 <div className="bg-slate-800 p-1 rounded-lg flex items-center border border-slate-700">
                     <button 
                        onClick={() => setViewMode('list')} 
                        className={`p-2 rounded-md transition-all ${viewMode === 'list' ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
                        title="List View"
                     >
                         <TableIcon className="w-5 h-5" />
                     </button>
                     <button 
                        onClick={() => setViewMode('grid')} 
                        className={`p-2 rounded-md transition-all ${viewMode === 'grid' ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
                        title="Grid View"
                     >
                         <Users2Icon className="w-5 h-5" />
                     </button>
                 </div>
            </div>

            {viewMode === 'list' ? (
                <div className="bg-slate-900 border border-white/5 rounded-xl overflow-hidden shadow-2xl">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left min-w-[300px]">
                            <thead className="bg-slate-950 border-b border-white/5">
                                <tr>
                                    <th className="px-3 py-3 sm:px-6 sm:py-4 text-center text-[10px] sm:text-xs font-black text-slate-500 uppercase tracking-widest cursor-pointer hover:text-white transition-colors w-12" onClick={() => requestSort('elo')}>
                                        #
                                    </th>
                                    <th className="px-3 py-3 sm:px-6 sm:py-4 text-left text-[10px] sm:text-xs font-black text-slate-500 uppercase tracking-widest cursor-pointer hover:text-white transition-colors" onClick={() => requestSort('name')}>
                                        Player{getSortIndicator('name')}
                                    </th>
                                    <th className="px-3 py-3 sm:px-6 sm:py-4 text-left text-[10px] sm:text-xs font-black text-slate-500 uppercase tracking-widest cursor-pointer hover:text-white transition-colors hidden sm:table-cell" onClick={() => requestSort('teamName')}>
                                        Team{getSortIndicator('teamName')}
                                    </th>
                                    <th className="px-3 py-3 sm:px-6 sm:py-4 text-right text-[10px] sm:text-xs font-black text-slate-500 uppercase tracking-widest cursor-pointer hover:text-white transition-colors" onClick={() => requestSort('elo')}>
                                        ELO{getSortIndicator('elo')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {sortedPlayers.map((player) => {
                                    const rank = playerRanks.get(player.id) || 0;
                                    return (
                                        <tr key={player.id} onClick={() => navigate(`#/players/${player.id}`)} className="hover:bg-white/5 transition-colors cursor-pointer group">
                                            <td className="px-3 py-3 sm:px-6 sm:py-4 whitespace-nowrap text-center">
                                                <span className={`font-black text-sm sm:text-lg inline-block ${rank === 1 ? 'text-amber-400' : rank <= 3 ? 'text-white' : 'text-slate-600'}`}>
                                                    {rank}
                                                </span>
                                            </td>
                                            <td className="px-3 py-3 sm:px-6 sm:py-4 whitespace-nowrap">
                                                <div className="flex items-center">
                                                    <Avatar player={player} />
                                                    <div className="ml-3 sm:ml-4 flex flex-col sm:flex-row sm:items-center">
                                                        <span className="font-bold text-white text-sm sm:text-lg group-hover:text-red-500 transition-colors truncate max-w-[120px] sm:max-w-none">{player.name}</span>
                                                        <div className="sm:hidden text-xs text-slate-500 truncate max-w-[100px]">{teamsMap.get(player.teamId) || 'N/A'}</div>
                                                        <StreakIndicator playerId={player.id} />
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-3 py-3 sm:px-6 sm:py-4 whitespace-nowrap hidden sm:table-cell">
                                                <span className="text-slate-400 font-medium group-hover:text-white transition-colors">
                                                    {teamsMap.get(player.teamId) || 'N/A'}
                                                </span>
                                            </td>
                                            <td className="px-3 py-3 sm:px-6 sm:py-4 whitespace-nowrap text-right">
                                                <span className="text-base sm:text-xl font-mono font-bold text-slate-300 group-hover:text-white transition-colors">
                                                    {player.elo}
                                                </span>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                    {sortedPlayers.map((player) => {
                        const rank = playerRanks.get(player.id) || 0;
                        return (
                             <div 
                                key={player.id} 
                                onClick={() => navigate(`#/players/${player.id}`)} 
                                className="bg-slate-900 border border-slate-800 hover:border-slate-600 rounded-xl p-4 flex flex-col items-center text-center cursor-pointer transition-all hover:-translate-y-1 shadow-lg group"
                             >
                                <div className="relative mb-3">
                                    <Avatar player={player} size="h-20 w-20" className="ring-4 ring-slate-800 group-hover:ring-slate-700 transition-all" />
                                    <div className={`absolute -top-2 -right-2 w-8 h-8 flex items-center justify-center rounded-full font-black text-xs border-2 border-slate-900 ${rank === 1 ? 'bg-amber-400 text-amber-900' : rank <= 3 ? 'bg-slate-200 text-slate-900' : 'bg-slate-800 text-slate-400'}`}>
                                        {rank}
                                    </div>
                                </div>
                                <h3 className="text-white font-bold truncate w-full px-2 group-hover:text-primary-400 transition-colors">{player.name}</h3>
                                <p className="text-xs text-slate-500 truncate w-full px-2 mb-2">{teamsMap.get(player.teamId)}</p>
                                <div className="mt-auto bg-slate-950/50 px-3 py-1 rounded-full border border-slate-800">
                                    <span className="font-mono font-bold text-primary-400 text-sm">{player.elo}</span>
                                </div>
                             </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
