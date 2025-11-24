
import React, { useContext, useMemo, useState } from 'react';
import { DataContext, Team } from '../types';
import { StatCard } from '../components/StatCard';
import { Match, Game, DoublesPairStat } from '../types';
import { CheckCircleIcon, XCircleIcon, MinusCircleIcon, TrendingUpIcon, TrendingDownIcon, UsersIcon, CalendarIcon, PenSquareIcon, LineChartIcon, StarIcon, BrainCircuitIcon, GitCompareArrowsIcon, ShareIcon } from '../components/icons';
import { analyzeDoublesPairs, calculateTeamEloHistory } from '../services/dataProcessor';
import { CustomChartTooltip } from '../components/CustomChartTooltip';
import { LineupAssistantModal } from '../components/LineupAssistantModal';
import { ShareCardModal } from '../components/ShareCardModal';
const { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area, Defs, linearGradient } = (window as any).Recharts || {};

type DoublesSortKey = keyof DoublesPairStat;

const RivalryTracker: React.FC<{teamId: string}> = ({ teamId }) => {
    const { matches, teams, navigate } = useContext(DataContext);
    const teamsMap = useMemo(() => new Map(teams.map(t => [t.id, t.name])), [teams]);

    const rivalries = useMemo(() => {
        const opponentCounts = new Map<string, number>();
        matches.forEach(m => {
            if (m.homeTeamId === teamId || m.awayTeamId === teamId) {
                const oppId = m.homeTeamId === teamId ? m.awayTeamId : m.homeTeamId;
                opponentCounts.set(oppId, (opponentCounts.get(oppId) || 0) + 1);
            }
        });

        const sortedRivals = Array.from(opponentCounts.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3);
        
        return sortedRivals.map(([rivalId, count]) => {
            const rivalMatches = matches.filter(m => (m.homeTeamId === teamId && m.awayTeamId === rivalId) || (m.homeTeamId === rivalId && m.awayTeamId === teamId));
            let wins = 0, losses = 0, draws = 0;
            rivalMatches.forEach(m => {
                if ((m.homeTeamId === teamId && m.legs_home! > m.legs_away!) || (m.awayTeamId === teamId && m.legs_away! > m.legs_home!)) wins++;
                else if ((m.homeTeamId === teamId && m.legs_home! < m.legs_away!) || (m.awayTeamId === teamId && m.legs_away! < m.legs_home!)) losses++;
                else draws++;
            });
            const lastEncounter = rivalMatches.sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
            return { rivalId, rivalName: teamsMap.get(rivalId) || '?', wins, losses, draws, lastEncounter };
        });

    }, [teamId, matches, teamsMap]);
    
    if(rivalries.length === 0) return null;

    return (
         <div>
            <h2 className="text-xl sm:text-2xl font-bold mb-4 text-white flex items-center">
                <GitCompareArrowsIcon className="w-6 h-6 mr-3 text-primary-400" />
                Rivalen-Tracker
            </h2>
            <div className="bg-slate-800 rounded-lg shadow-lg">
                <ul className="divide-y divide-slate-700">
                    {rivalries.map(r => (
                        <li key={r.rivalId} className="p-4">
                            <div className="flex justify-between items-center">
                                <button onClick={() => navigate(`#/teams/${r.rivalId}`)} className="font-bold text-base sm:text-lg text-white hover:underline truncate mr-2">{r.rivalName}</button>
                                <div className="font-mono text-base sm:text-lg whitespace-nowrap"><span className="text-emerald-400">{r.wins}</span>-<span className="text-rose-400">{r.losses}</span>-{r.draws}</div>
                            </div>
                            <div className="flex justify-between items-center mt-2 text-xs text-slate-400">
                                <span>Letzte Begegnung: {r.lastEncounter.date}</span>
                                <span>{r.lastEncounter.homeTeamId === teamId ? `${r.lastEncounter.legs_home}-${r.lastEncounter.legs_away}` : `${r.lastEncounter.legs_away}-${r.lastEncounter.legs_home}`}</span>
                            </div>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
};


export const TeamDetailView: React.FC<{ teamId: string }> = ({ teamId }) => {
    const { teams, players, matches, upcomingMatches, navigate, updateTeam, favoritedTeamId, setFavoritedTeamId } = useContext(DataContext);
    const [isEditing, setIsEditing] = useState(false);
    const [doublesSortConfig, setDoublesSortConfig] = useState<{ key: DoublesSortKey; direction: 'ascending' | 'descending' }>({ key: 'winRate', direction: 'descending' });
    const [isLineupModalOpen, setIsLineupModalOpen] = useState(false);
    const [shareModalState, setShareModalState] = useState<{isOpen: boolean, data: any | null}>({isOpen: false, data: null});
    
    const team = useMemo(() => teams.find(t => t.id === teamId), [teams, teamId]);
    const [editableName, setEditableName] = useState(team?.name || '');
    
    const teamMatches = useMemo(() => matches.filter(m => m.homeTeamId === teamId || m.awayTeamId === teamId).sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime()), [matches, teamId]);
    const teamUpcomingMatches = useMemo(() => upcomingMatches.filter(m => m.homeTeamId === teamId || m.awayTeamId === teamId).sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime()), [upcomingMatches, teamId]);
    const teamPlayers = useMemo(() => players.filter(p => p.teamId === teamId).sort((a,b) => b.elo - a.elo), [players, teamId]);
    const teamsMap = useMemo(() => new Map(teams.map(t => [t.id, t.name])), [teams]);
    const doublesStats = useMemo(() => analyzeDoublesPairs(teamId, matches, players), [teamId, matches, players]);
    const teamEloHistory = useMemo(() => calculateTeamEloHistory(teamId, matches, players), [teamId, matches, players]);

    const isFavorited = favoritedTeamId === teamId;

    const handleFavoriteToggle = () => {
        setFavoritedTeamId(isFavorited ? null : teamId);
    };

    const sortedDoublesStats = useMemo(() => {
        return [...doublesStats].sort((a, b) => {
            const { key, direction } = doublesSortConfig;
            if (a[key] < b[key]) return direction === 'ascending' ? -1 : 1;
            if (a[key] > b[key]) return direction === 'ascending' ? 1 : -1;
            return 0;
        });
    }, [doublesStats, doublesSortConfig]);
    
    const stats = useMemo(() => {
        let wins = 0, losses = 0, draws = 0, legsFor = 0, legsAgainst = 0;
        teamMatches.forEach(m => {
            if (m.homeTeamId === teamId) {
                legsFor += m.legs_home!;
                legsAgainst += m.legs_away!;
                if (m.legs_home! > m.legs_away!) wins++;
                else if (m.legs_away! > m.legs_home!) losses++;
                else draws++;
            } else {
                legsFor += m.legs_away!;
                legsAgainst += m.legs_home!;
                if (m.legs_away! > m.legs_home!) wins++;
                else if (m.legs_home! > m.legs_away!) losses++;
                else draws++;
            }
        });
        return { wins, losses, draws, legsFor, legsAgainst };
    }, [teamMatches, teamId]);


    const handleSaveName = () => {
        if (team && editableName.trim()) {
            updateTeam({ ...team, name: editableName.trim() });
            setIsEditing(false);
        }
    };

    const requestDoublesSort = (key: DoublesSortKey) => {
        let direction: 'ascending' | 'descending' = 'ascending';
        if (doublesSortConfig.key === key && doublesSortConfig.direction === 'ascending') {
            direction = 'descending';
        }
        setDoublesSortConfig({ key, direction });
    };

    const getDoublesSortIndicator = (key: DoublesSortKey) => {
        if (doublesSortConfig.key !== key) return null;
        return doublesSortConfig.direction === 'ascending' ? ' ▲' : ' ▼';
    };

    const handleShareFixture = (match: Match) => {
        const homeTeamName = teamsMap.get(match.homeTeamId) || match.homeTeamId;
        const awayTeamName = teamsMap.get(match.awayTeamId) || match.awayTeamId;
        setShareModalState({
            isOpen: true,
            data: {
                homeTeamName,
                awayTeamName,
                date: match.date
            }
        });
    }

    if (!team) return <div className="text-center py-10">Team not found.</div>;

    return (
        <div className="animate-fade-in pb-20">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <button onClick={() => navigate('#/teams')} className="text-sm text-primary-400 hover:underline inline-block">&larr; Back to Teams</button>
                 <button onClick={() => setIsLineupModalOpen(true)} className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-gradient-to-br from-primary-600 to-emerald-600 rounded-lg shadow-lg transition-transform hover:scale-105 w-full sm:w-auto justify-center">
                    <BrainCircuitIcon className="w-5 h-5" />
                    Aufstellungs-Assistent
                </button>
            </div>
            
            <div className="flex items-center gap-4 flex-wrap">
                {isEditing ? (
                    <input
                        type="text"
                        value={editableName}
                        onChange={(e) => setEditableName(e.target.value)}
                        className="bg-slate-700 text-3xl sm:text-4xl font-bold tracking-tight text-white rounded-md p-2 -m-2 w-full sm:w-auto"
                        autoFocus
                    />
                ) : (
                    <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white break-words">{team.name}</h1>
                )}
                 <button 
                    onClick={handleFavoriteToggle}
                    className="text-slate-500 hover:text-amber-400 transition-colors"
                    title={isFavorited ? "Remove from favorites" : "Add to favorites"}
                >
                    <StarIcon className={`w-6 h-6 ${isFavorited ? 'text-amber-400 fill-current' : ''}`} />
                </button>
                {isEditing ? (
                    <div className="flex gap-2 w-full sm:w-auto mt-2 sm:mt-0">
                        <button onClick={handleSaveName} className="px-3 py-1 text-sm rounded-md bg-emerald-600 text-white hover:bg-emerald-700">Save</button>
                        <button onClick={() => { setIsEditing(false); setEditableName(team.name); }} className="px-3 py-1 text-sm rounded-md bg-slate-600 text-white hover:bg-slate-700">Cancel</button>
                    </div>
                ) : (
                    <button onClick={() => setIsEditing(true)} className="text-slate-400 hover:text-white p-2 rounded-md"><PenSquareIcon className="w-5 h-5"/></button>
                )}
            </div>
            <p className="text-xl text-slate-400 mt-2">Points: {team.points}</p>
            
            <div className="mt-8 grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-5">
                <StatCard title="Wins" value={stats.wins} icon={<CheckCircleIcon className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400" />} />
                <StatCard title="Losses" value={stats.losses} icon={<XCircleIcon className="w-5 h-5 sm:w-6 sm:h-6 text-rose-400" />} />
                <StatCard title="Draws" value={stats.draws} icon={<MinusCircleIcon className="w-5 h-5 sm:w-6 sm:h-6 text-slate-400" />} />
                <StatCard title="Legs For" value={stats.legsFor} icon={<TrendingUpIcon className="w-5 h-5 sm:w-6 sm:h-6 text-primary-400" />} />
                <StatCard title="Legs Against" value={stats.legsAgainst} icon={<TrendingDownIcon className="w-5 h-5 sm:w-6 sm:h-6 text-slate-400" />} />
            </div>

            <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-8">
                    <div>
                        <h2 className="text-xl sm:text-2xl font-bold mb-4 text-white">Team ELO Trend</h2>
                        <div className="bg-slate-800 rounded-lg shadow-lg p-2 sm:p-4 h-64 sm:h-80">
                            {ResponsiveContainer && AreaChart && teamEloHistory && teamEloHistory.length > 1 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={teamEloHistory} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                                        <defs>
                                            <linearGradient id="colorElo" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                                                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                                        <XAxis dataKey="date" fontSize={10} tick={{ fill: '#94a3b8' }} />
                                        <YAxis domain={['dataMin - 20', 'dataMax + 20']} fontSize={10} tick={{ fill: '#94a3b8' }} />
                                        <Tooltip content={<CustomChartTooltip />} />
                                        <Area type="monotone" dataKey="elo" name="Avg. ELO" stroke="#3b82f6" fillOpacity={1} fill="url(#colorElo)" strokeWidth={2} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            ) : (
                                <div className="flex items-center justify-center h-full text-slate-500">No match data available for chart.</div>
                            )}
                        </div>
                    </div>
                    <div>
                        <h2 className="text-xl sm:text-2xl font-bold mb-4 text-white">Matches</h2>
                        <div className="bg-slate-800 rounded-lg shadow-lg overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-slate-700">
                                    <thead className="bg-slate-800">
                                        <tr>
                                            <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-400">Date</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-400">Home</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-400">Away</th>
                                            <th className="px-4 py-3 text-center text-xs font-medium uppercase text-slate-400">Score</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-700">
                                        {teamMatches.map(m => (
                                            <tr key={m.id} onClick={() => navigate(`#/matches/${m.id}`)} className="hover:bg-slate-700/50 cursor-pointer">
                                                <td className="px-4 py-4 whitespace-nowrap text-xs sm:text-sm">{m.date}</td>
                                                <td className={`px-4 py-4 whitespace-nowrap text-xs sm:text-sm ${m.homeTeamId === teamId ? 'font-bold text-white' : ''}`}>{teamsMap.get(m.homeTeamId)}</td>
                                                <td className={`px-4 py-4 whitespace-nowrap text-xs sm:text-sm ${m.awayTeamId === teamId ? 'font-bold text-white' : ''}`}>{teamsMap.get(m.awayTeamId)}</td>
                                                <td className="px-4 py-4 whitespace-nowrap text-xs sm:text-sm font-mono text-center">{m.legs_home} : {m.legs_away}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                     
                </div>
                <div className="space-y-8">
                     <div>
                        <h2 className="text-xl sm:text-2xl font-bold mb-4 text-white flex items-center">
                            <UsersIcon className="w-6 h-6 mr-3 text-primary-400" />
                            Team Roster
                        </h2>
                        <div className="bg-slate-800 rounded-lg shadow-lg p-4 space-y-3">
                            {teamPlayers.map(player => (
                                <div key={player.id} className="flex justify-between items-center text-sm p-2 rounded-md hover:bg-slate-700/50">
                                     <button onClick={() => navigate(`#/players/${player.id}`)} className="font-medium text-white hover:underline truncate">
                                        {player.name}
                                    </button>
                                    <div className="font-mono text-primary-300 flex-shrink-0 ml-4">{player.elo} ELO</div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <RivalryTracker teamId={teamId} />
                    <div>
                        <h2 className="text-xl sm:text-2xl font-bold mb-4 text-white">Doubles Pairs</h2>
                        <div className="bg-slate-800 rounded-lg shadow-lg overflow-hidden">
                           <div className="overflow-x-auto max-h-96">
                                <table className="min-w-full divide-y divide-slate-700">
                                    <thead className="bg-slate-800 sticky top-0">
                                        <tr>
                                            <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-400 cursor-pointer" onClick={() => requestDoublesSort('pairNames')}>Pair</th>
                                            <th className="px-4 py-3 text-center text-xs font-medium uppercase text-slate-400 cursor-pointer" onClick={() => requestDoublesSort('played')}>P</th>
                                            <th className="px-4 py-3 text-center text-xs font-medium uppercase text-slate-400 cursor-pointer" onClick={() => requestDoublesSort('wins')}>W</th>
                                            <th className="px-4 py-3 text-center text-xs font-medium uppercase text-slate-400 cursor-pointer" onClick={() => requestDoublesSort('winRate')}>%</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-700">
                                        {sortedDoublesStats.map(stat => (
                                            <tr key={stat.pair.join('-')} className="hover:bg-slate-700/50">
                                                <td className="px-4 py-3 whitespace-nowrap text-sm">
                                                    <div className="flex flex-col">
                                                        <span className="font-medium text-white text-xs sm:text-sm">{stat.pairNames[0]}</span>
                                                        <span className="text-slate-400 text-xs sm:text-sm">& {stat.pairNames[1]}</span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-center whitespace-nowrap text-xs sm:text-sm">{stat.played}</td>
                                                <td className="px-4 py-3 text-center whitespace-nowrap text-xs sm:text-sm text-emerald-400">{stat.wins}</td>
                                                <td className="px-4 py-3 text-center whitespace-nowrap text-xs sm:text-sm font-mono">{stat.winRate.toFixed(0)}%</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                    {teamUpcomingMatches.length > 0 && (
                        <div>
                            <h2 className="text-xl sm:text-2xl font-bold mb-4 text-white">Upcoming Fixtures</h2>
                            <div className="bg-slate-800 rounded-lg shadow-lg overflow-hidden">
                                <ul className="divide-y divide-slate-700">
                                    {teamUpcomingMatches.map(m => {
                                        const opponentId = m.homeTeamId === teamId ? m.awayTeamId : m.homeTeamId;
                                        const opponentName = teamsMap.get(opponentId) || 'Unknown';
                                        const isHome = m.homeTeamId === teamId;
                                        return (
                                            <li key={m.id} className="px-4 py-4 flex justify-between items-center group hover:bg-slate-700/30 transition-colors">
                                                <div className="min-w-0 mr-2">
                                                    <span className="text-xs sm:text-sm text-slate-400 block sm:inline mb-1 sm:mb-0">{isHome ? 'vs.' : '@'}</span>
                                                    <button onClick={() => navigate(`#/teams/${opponentId}`)} className="sm:ml-2 font-medium text-white hover:underline truncate block">
                                                        {opponentName}
                                                    </button>
                                                </div>
                                                <div className="flex items-center space-x-3 flex-shrink-0">
                                                    <div className="text-xs sm:text-sm text-slate-400 flex items-center">
                                                        <CalendarIcon className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                                                        {m.date}
                                                    </div>
                                                    <button 
                                                        onClick={() => handleShareFixture(m)}
                                                        className="text-slate-500 hover:text-white p-1.5 hover:bg-slate-600 rounded-full transition-colors opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                                                        title="Matchday Card erstellen"
                                                    >
                                                        <ShareIcon className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        </div>
                    )}
                </div>
            </div>
            {isLineupModalOpen && (
                <LineupAssistantModal
                    teamId={teamId}
                    isOpen={isLineupModalOpen}
                    onClose={() => setIsLineupModalOpen(false)}
                />
            )}
             <ShareCardModal 
                isOpen={shareModalState.isOpen}
                onClose={() => setShareModalState({isOpen: false, data: null})}
                type="fixture"
                data={shareModalState.data}
            />
        </div>
    );
};
