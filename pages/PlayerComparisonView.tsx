import React, { useContext, useMemo } from 'react';
import { DataContext } from '../types';
import { Player } from '../types';
import { StatCard } from '../components/StatCard';
import { BarChartIcon, CheckCircleIcon, XCircleIcon, TrendingUpIcon, TrendingDownIcon, SwordsIcon } from '../components/icons';
import { calculatePlayerEloHistory } from '../services/dataProcessor';
const { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } = (window as any).Recharts || {};


interface PlayerComparisonViewProps {
    player1Id: string;
    player2Id: string;
}

const Avatar: React.FC<{ player: Player, size?: string }> = ({ player, size = 'h-24 w-24' }) => {
    const baseClasses = `rounded-full object-cover bg-slate-700 flex items-center justify-center text-slate-400 ring-4 ring-slate-600`;
    const name_initials = player?.name.split(' ').map(n => n[0]).join('').substring(0,2).toUpperCase() || '?';
    
    if (player?.avatar) {
        return <img src={`data:image/png;base64,${player.avatar}`} alt={`${player.name} avatar`} className={`${size} ${baseClasses}`} />;
    }
    
    return (
        <div className={`${size} ${baseClasses}`}>
            <span className="text-3xl font-bold">{name_initials}</span>
        </div>
    );
};

const PlayerStatsPanel: React.FC<{ player: Player, stats: any, teamName: string, navigate: (path: string) => void }> = ({ player, stats, teamName, navigate }) => (
    <div className="flex flex-col items-center text-center">
        <Avatar player={player} />
        <h2 className="text-3xl font-bold text-white mt-4">{player.name}</h2>
        <button onClick={() => navigate(`#/teams/${player.teamId}`)} className="text-lg text-slate-400 hover:underline">{teamName}</button>
        <p className="text-4xl font-mono text-primary-400 mt-2">{player.elo} <span className="text-xl">ELO</span></p>

        <div className="mt-6 w-full space-y-4">
            <div className="bg-slate-800 rounded-lg p-4">
                <div className="text-sm text-slate-400">Win Rate</div>
                <div className="text-2xl font-bold text-white">{stats.winRate}%</div>
            </div>
            <div className="bg-slate-800 rounded-lg p-4">
                <div className="text-sm text-slate-400">Record (Singles)</div>
                <div className="text-2xl font-bold text-white">{stats.wins}W - {stats.losses}L</div>
            </div>
             <div className="bg-slate-800 rounded-lg p-4">
                <div className="text-sm text-slate-400">Leg Difference</div>
                <div className={`text-2xl font-bold ${stats.legDiff > 0 ? 'text-emerald-400' : stats.legDiff < 0 ? 'text-rose-400' : 'text-white'}`}>
                    {stats.legDiff > 0 ? '+' : ''}{stats.legDiff}
                </div>
            </div>
        </div>
    </div>
);

export const PlayerComparisonView: React.FC<PlayerComparisonViewProps> = ({ player1Id, player2Id }) => {
    const { players, teams, matches, navigate } = useContext(DataContext);

    const player1 = useMemo(() => players.find(p => p.id === player1Id), [players, player1Id]);
    const player2 = useMemo(() => players.find(p => p.id === player2Id), [players, player2Id]);

    const teamsMap = useMemo(() => new Map(teams.map(t => [t.id, t.name])), [teams]);

    const calculateStats = (playerId: string) => {
        let wins = 0, losses = 0, legsFor = 0, legsAgainst = 0;
        const playerGames = matches.flatMap(m => m.games || []).filter(g => g.type === 'singles' && (g.homePlayerId === playerId || g.awayPlayerId === playerId));
        
        playerGames.forEach(game => {
            const isHome = game.homePlayerId === playerId;
            legsFor += isHome ? game.legs_home : game.legs_away;
            legsAgainst += isHome ? game.legs_away : game.legs_home;
            if((isHome && game.legs_home > game.legs_away) || (!isHome && game.legs_away > game.legs_home)) {
                wins++;
            } else {
                losses++;
            }
        });
        const played = wins + losses;
        const winRate = played > 0 ? ((wins / played) * 100).toFixed(1) : '0.0';
        return { wins, losses, played, winRate, legsFor, legsAgainst, legDiff: legsFor - legsAgainst };
    };

    const stats1 = useMemo(() => player1 ? calculateStats(player1.id) : {}, [player1, matches]);
    const stats2 = useMemo(() => player2 ? calculateStats(player2.id) : {}, [player2, matches]);
    
    const h2hRecord = useMemo(() => {
        let p1Wins = 0, p2Wins = 0;
        const h2hGames = matches.flatMap(m => m.games || []).filter(g => g.type === 'singles' && 
            ((g.homePlayerId === player1Id && g.awayPlayerId === player2Id) || (g.homePlayerId === player2Id && g.awayPlayerId === player1Id))
        );
        h2hGames.forEach(g => {
            if (g.homePlayerId === player1Id) {
                if (g.legs_home > g.legs_away) p1Wins++; else p2Wins++;
            } else {
                 if (g.legs_away > g.legs_home) p1Wins++; else p2Wins++;
            }
        });
        return { p1Wins, p2Wins, total: h2hGames.length };
    }, [matches, player1Id, player2Id]);

    const eloHistory = useMemo(() => {
        if (!player1 || !player2) return [];

        const history1 = calculatePlayerEloHistory(player1.id, matches, players);
        const history2 = calculatePlayerEloHistory(player2.id, matches, players);

        const mergedData: { date: string, [key: string]: number | string }[] = [];
        const datePoints = new Map<string, { [key: string]: number }>();

        const addPoint = (date: string, playerName: string, elo: number) => {
            if (!datePoints.has(date)) {
                datePoints.set(date, {});
            }
            datePoints.get(date)![playerName] = elo;
        };

        history1.forEach(p => addPoint(p.date, player1.name, p.elo));
        history2.forEach(p => addPoint(p.date, player2.name, p.elo));

        const sortedDates = Array.from(datePoints.keys()).sort((a, b) => {
            if (a === 'Start') return -1;
            if (b === 'Start') return 1;
            return new Date(a).getTime() - new Date(b).getTime();
        });

        let lastElo1 = 1500;
        let lastElo2 = 1500;

        for (const date of sortedDates) {
            const point = datePoints.get(date)!;
            lastElo1 = point[player1.name] ?? lastElo1;
            lastElo2 = point[player2.name] ?? lastElo2;
            mergedData.push({
                date,
                [player1.name]: lastElo1,
                [player2.name]: lastElo2,
            });
        }
        
        return mergedData;
    }, [player1, player2, matches, players]);

    if (!player1 || !player2) {
        return <div className="text-center py-10">One or both players not found.</div>;
    }

    return (
        <div className="animate-fade-in">
            <button onClick={() => window.history.back()} className="text-sm text-primary-400 hover:underline mb-4 inline-block">&larr; Back</button>
            <h1 className="text-3xl font-bold tracking-tight text-white text-center mb-8">Head to Head</h1>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
                <PlayerStatsPanel player={player1} stats={stats1} teamName={teamsMap.get(player1.teamId) || 'N/A'} navigate={navigate}/>
                
                <div className="flex flex-col items-center text-center mt-8 md:mt-0">
                    <SwordsIcon className="w-16 h-16 text-slate-500" />
                    <h3 className="text-xl font-bold mt-4">H2H Record</h3>
                    <p className="text-4xl font-mono text-white mt-2">{h2hRecord.p1Wins} - {h2hRecord.p2Wins}</p>
                    <p className="text-sm text-slate-400">({h2hRecord.total} games)</p>
                </div>
                
                <PlayerStatsPanel player={player2} stats={stats2} teamName={teamsMap.get(player2.teamId) || 'N/A'} navigate={navigate}/>
            </div>

            <div className="mt-12">
                <h2 className="text-2xl font-bold mb-4 text-white text-center">ELO History</h2>
                <div className="bg-slate-800 rounded-lg shadow-lg p-4 h-80">
                    {ResponsiveContainer && LineChart && eloHistory.length > 1 ? (
                        <ResponsiveContainer width="100%" height="100%">
                             <LineChart data={eloHistory} margin={{ top: 5, right: 20, left: -15, bottom: 5 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                                <XAxis dataKey="date" fontSize={12} tick={{ fill: '#94a3b8' }} angle={-20} textAnchor="end" height={50} />
                                <YAxis domain={['dataMin - 20', 'dataMax + 20']} tick={{ fill: '#94a3b8' }} />
                                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155' }} />
                                <Legend />
                                <Line type="monotone" dataKey={player1.name} stroke="#3b82f6" strokeWidth={2} dot={false} />
                                <Line type="monotone" dataKey={player2.name} stroke="#f43f5e" strokeWidth={2} dot={false} />
                            </LineChart>
                        </ResponsiveContainer>
                    ) : (
                         <div className="flex items-center justify-center h-full text-slate-500">Not enough data for comparison chart.</div>
                    )}
                </div>
            </div>
        </div>
    );
};