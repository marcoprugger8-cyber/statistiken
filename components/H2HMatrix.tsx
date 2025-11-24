import React, { useMemo } from 'react';
import { Player, Match } from '../types';

interface H2HMatrixProps {
    players: Player[];
    matches: Match[];
    navigate: (path: string) => void;
}

export const H2HMatrix: React.FC<H2HMatrixProps> = ({ players, matches, navigate }) => {
    
    const sortedPlayers = useMemo(() => {
        return [...players].sort((a, b) => b.elo - a.elo);
    }, [players]);

    const h2hData = useMemo(() => {
        const data = new Map<string, { wins: number, losses: number }>();
        const singlesGames = matches.flatMap(m => m.games || []).filter(g => g.type === 'singles');
        
        for (const game of singlesGames) {
            const p1 = game.homePlayerId!;
            const p2 = game.awayPlayerId!;
            const key1 = `${p1}-vs-${p2}`;
            const key2 = `${p2}-vs-${p1}`;

            if (!data.has(key1)) data.set(key1, { wins: 0, losses: 0 });
            if (!data.has(key2)) data.set(key2, { wins: 0, losses: 0 });

            if (game.legs_home > game.legs_away) {
                data.get(key1)!.wins++;
                data.get(key2)!.losses++;
            } else {
                data.get(key1)!.losses++;
                data.get(key2)!.wins++;
            }
        }
        return data;
    }, [matches]);

    return (
        <div className="p-4 overflow-auto h-full">
            <p className="text-slate-400 text-sm mb-4">Hover over a cell to see the head-to-head record between players. Players are sorted by ELO.</p>
            <table className="min-w-full border-separate" style={{ borderSpacing: '2px' }}>
                <thead>
                    <tr>
                        <th className="sticky top-0 left-0 z-20 bg-slate-900/70 backdrop-blur-md p-1"></th>
                        {sortedPlayers.map(player => (
                            <th key={player.id} className="sticky top-0 z-10 bg-slate-900/70 backdrop-blur-md p-1 writing-mode-vertical-rl transform -rotate-180" >
                                <button onClick={() => navigate(`#/players/${player.id}`)} className="text-xs font-semibold text-slate-300 hover:text-primary-400 whitespace-nowrap">
                                    {player.name}
                                </button>
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {sortedPlayers.map((rowPlayer, rowIndex) => (
                        <tr key={rowPlayer.id}>
                            <th className="sticky left-0 z-10 bg-slate-900/70 backdrop-blur-md p-1 text-right">
                               <button onClick={() => navigate(`#/players/${rowPlayer.id}`)} className="text-xs font-semibold text-slate-300 hover:text-primary-400 whitespace-nowrap">
                                    {rowPlayer.name}
                                </button>
                            </th>
                            {sortedPlayers.map((colPlayer, colIndex) => {
                                if (rowPlayer.id === colPlayer.id) {
                                    return <td key={colPlayer.id} className="bg-slate-800/50 w-8 h-8"></td>;
                                }
                                const record = h2hData.get(`${rowPlayer.id}-vs-${colPlayer.id}`);
                                const totalGames = record ? record.wins + record.losses : 0;
                                let bgColor = 'bg-slate-700/40 hover:bg-slate-600/60';
                                if (record) {
                                    const winRate = totalGames > 0 ? record.wins / totalGames : 0;
                                    if (winRate > 0.6) bgColor = 'bg-emerald-800/60 hover:bg-emerald-700/60';
                                    else if (winRate < 0.4) bgColor = 'bg-rose-800/60 hover:bg-rose-700/60';
                                    else if (totalGames > 0) bgColor = 'bg-slate-700/60 hover:bg-slate-600/60';
                                }
                                
                                return (
                                    <td key={colPlayer.id} className={`w-8 h-8 text-center transition-colors group relative ${bgColor}`}>
                                        {record && totalGames > 0 && (
                                            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-black/50 transition-opacity">
                                                 <span className="text-xs font-mono font-bold text-white">
                                                    {record.wins}-{record.losses}
                                                </span>
                                            </div>
                                        )}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};
