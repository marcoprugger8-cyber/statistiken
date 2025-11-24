
import React, { useContext, useMemo, useState } from 'react';
import { DataContext } from '../types';
import { Match, Game } from '../types';
import { CalendarIcon, ShieldIcon, UsersIcon, TrendingUpIcon, AwardIcon, ShareIcon, SwordsIcon } from '../components/icons';
import { getEloChangesForMatch } from '../services/dataProcessor';
import { ShareCardModal } from '../components/ShareCardModal';

// --- Components ---

const GameCard: React.FC<{ game: Game; index: number }> = ({ game, index }) => {
    const { players, navigate } = useContext(DataContext);
    const playersMap = useMemo(() => new Map(players.map(p => [p.id, p])), [players]);

    const getPlayerName = (id: string) => playersMap.get(id)?.name || 'Unknown';
    const getPlayerElo = (id: string) => playersMap.get(id)?.elo;

    const renderPlayer = (ids: string[], align: 'left' | 'right', isWinner: boolean) => (
        <div className={`flex flex-col ${align === 'left' ? 'items-start' : 'items-end'} z-10 relative flex-1 min-w-0`}>
             {ids.map(id => (
                <button
                    key={id}
                    onClick={(e) => { e.stopPropagation(); navigate(`#/players/${id}`)}}
                    className={`group relative text-sm sm:text-lg md:text-xl font-black uppercase tracking-tight truncate w-full ${align === 'left' ? 'text-left' : 'text-right'} transition-all duration-300 ${isWinner ? 'text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.3)]' : 'text-slate-500 hover:text-slate-300'}`}
                >
                    <span className="relative z-10 truncate block w-full">{getPlayerName(id)}</span>
                    <span className={`block text-[10px] sm:text-xs font-mono font-medium tracking-widest opacity-80 ${isWinner ? 'text-red-400' : 'text-slate-600'}`}>
                        {getPlayerElo(id) ? `${getPlayerElo(id)} ELO` : ''}
                    </span>
                </button>
             ))}
        </div>
    );

    const homeIds = game.type === 'singles' ? [game.homePlayerId!] : game.homePair!;
    const awayIds = game.type === 'singles' ? [game.awayPlayerId!] : game.awayPair!;
    
    const homeWon = game.legs_home > game.legs_away;
    const awayWon = game.legs_away > game.legs_home;

    return (
        <div className="group relative overflow-hidden rounded-xl bg-slate-900 border border-slate-800 hover:border-red-500/30 transition-all duration-500 mb-3 shadow-lg">
            {/* Ambient Background Gradient based on winner */}
            <div className={`absolute inset-0 opacity-0 group-hover:opacity-10 transition-opacity duration-500 bg-gradient-to-r ${homeWon ? 'from-red-600 via-transparent to-transparent' : 'from-transparent via-transparent to-red-600'}`}></div>
            
            {/* Big Background Number */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[60px] sm:text-[120px] font-black text-slate-800/30 pointer-events-none select-none italic">
                {index + 1}
            </div>

            <div className="relative p-3 sm:p-6 flex items-center justify-between gap-2 sm:gap-4">
                
                {/* Home Side */}
                <div className="flex-1 flex items-center gap-2 sm:gap-6 min-w-0">
                     {/* Score Box Home */}
                     <div className={`relative flex-shrink-0 w-8 h-8 sm:w-16 sm:h-16 flex items-center justify-center rounded-lg border-2 ${homeWon ? 'bg-red-600 border-red-500 text-white shadow-[0_0_25px_rgba(220,38,38,0.4)] scale-110' : 'bg-slate-800 border-slate-700 text-slate-600'} transition-all duration-300`}>
                        <span className="text-sm sm:text-3xl font-black">{game.legs_home}</span>
                     </div>
                     {renderPlayer(homeIds, 'left', homeWon)}
                </div>

                {/* VS - Mobile hidden, Desktop visible */}
                <div className="hidden md:flex flex-col items-center justify-center px-4 opacity-30">
                   <SwordsIcon className="w-6 h-6 text-slate-500" />
                </div>

                {/* Away Side */}
                <div className="flex-1 flex items-center justify-end gap-2 sm:gap-6 min-w-0">
                     {renderPlayer(awayIds, 'right', awayWon)}
                     {/* Score Box Away */}
                     <div className={`relative flex-shrink-0 w-8 h-8 sm:w-16 sm:h-16 flex items-center justify-center rounded-lg border-2 ${awayWon ? 'bg-red-600 border-red-500 text-white shadow-[0_0_25px_rgba(220,38,38,0.4)] scale-110' : 'bg-slate-800 border-slate-700 text-slate-600'} transition-all duration-300`}>
                        <span className="text-sm sm:text-3xl font-black">{game.legs_away}</span>
                     </div>
                </div>
            </div>
        </div>
    );
};

const KeyPerformances: React.FC<{ match: Match }> = ({ match }) => {
    const { matches, players } = useContext(DataContext);
    const eloChanges = useMemo(() => getEloChangesForMatch(match, matches, players), [match, matches, players]);

    const playerOfTheMatch = eloChanges.length > 0 ? eloChanges[0] : null;

    if (!playerOfTheMatch) return null;

    return (
        <div className="h-full">
            <h2 className="text-lg sm:text-xl font-bold mb-4 text-white flex items-center uppercase tracking-wider">
                <TrendingUpIcon className="w-5 h-5 mr-2 text-red-500" />
                Impact Analysis
            </h2>
             <div className="bg-slate-900/80 border border-slate-800 rounded-xl overflow-hidden shadow-2xl h-full flex flex-col">
                <div className="p-4 sm:p-6 bg-gradient-to-br from-red-900/20 to-slate-900 border-b border-white/5 relative overflow-hidden">
                    <div className="absolute top-0 right-0 -mt-4 -mr-4 w-24 h-24 bg-red-500/20 rounded-full blur-2xl"></div>
                    <div className="relative z-10 flex items-center gap-4">
                        <div className="p-3 bg-slate-950 rounded-lg border border-red-500/30 shadow-[0_0_15px_rgba(220,38,38,0.2)]">
                            <AwardIcon className="w-6 h-6 sm:w-8 sm:h-8 text-amber-400"/>
                        </div>
                        <div>
                            <p className="text-[10px] uppercase text-red-400 font-bold tracking-[0.2em]">MVP of the Match</p>
                            <p className="text-xl sm:text-2xl font-black text-white uppercase italic tracking-tight">{playerOfTheMatch.playerName}</p>
                            <p className="text-sm font-mono text-emerald-400 font-bold">+{playerOfTheMatch.change} ELO</p>
                        </div>
                    </div>
                </div>
                
                <div className="flex-1 overflow-y-auto p-2">
                    <table className="w-full text-sm">
                        <thead className="text-xs text-slate-500 font-bold uppercase tracking-wider border-b border-slate-800">
                            <tr>
                                <th className="px-4 py-2 text-left">Player</th>
                                <th className="px-4 py-2 text-right">Change</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/50">
                            {eloChanges.map((p, i) => (
                                <tr key={p.playerId} className="hover:bg-white/5 transition-colors">
                                    <td className="px-4 py-3 font-medium text-slate-300">
                                        <div className="flex items-center gap-2">
                                            <span className="text-slate-600 font-mono text-xs w-4">{i + 1}.</span>
                                            {p.playerName}
                                        </div>
                                    </td>
                                    <td className={`px-4 py-3 text-right font-mono font-bold ${p.change > 0 ? 'text-emerald-400' : p.change < 0 ? 'text-rose-500' : 'text-slate-500'}`}>
                                        {p.change > 0 ? '+' : ''}{p.change}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
             </div>
        </div>
    );
};


export const MatchDetailView: React.FC<{ matchId: string }> = ({ matchId }) => {
    const { matches, teams, navigate } = useContext(DataContext);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);

    const teamsMap = useMemo(() => new Map(teams.map(t => [t.id, t.name])), [teams]);
    
    const match = useMemo(() => matches.find(m => m.id === matchId), [matches, matchId]);

    if (!match) return <div className="text-center py-20 text-slate-500 font-bold text-xl">Match not found.</div>;

    const homeTeamName = teamsMap.get(match.homeTeamId) || 'Unknown Team';
    const awayTeamName = teamsMap.get(match.awayTeamId) || 'Unknown Team';
    
    const homeWon = (match.legs_home || 0) > (match.legs_away || 0);
    const awayWon = (match.legs_away || 0) > (match.legs_home || 0);

    const shareData = {
        ...match,
        homeTeamName,
        awayTeamName,
    };

    return (
        <div className="animate-fade-in min-h-screen pb-20">
            {/* Navigation & Actions */}
             <div className="flex justify-between items-center mb-4 sm:mb-6">
                <button onClick={() => window.history.back()} className="text-sm font-medium text-slate-400 hover:text-white transition-colors flex items-center group">
                    <span className="mr-1 group-hover:-translate-x-1 transition-transform">&larr;</span> Back
                </button>
                 <button 
                    onClick={() => setIsShareModalOpen(true)}
                    className="inline-flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 text-[10px] sm:text-xs font-bold uppercase tracking-widest text-white bg-red-600 hover:bg-red-700 rounded-sm shadow-[0_0_15px_rgba(220,38,38,0.4)] transition-all transform hover:scale-105"
                >
                    <ShareIcon className="w-4 h-4" />
                    Share Result
                </button>
            </div>
            
            {/* Massive Header Card */}
            <div className="relative overflow-hidden rounded-2xl bg-slate-950 border border-slate-800 shadow-2xl mb-8 sm:mb-12">
                {/* Background Art */}
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-red-900/20 via-slate-950 to-slate-950"></div>
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-red-600 to-transparent opacity-50"></div>
                
                <div className="relative z-10 p-4 sm:p-12 md:p-16 flex flex-col md:flex-row items-center justify-between gap-6 sm:gap-8 text-center md:text-left">
                    
                    {/* Home Team */}
                    <button 
                        onClick={() => navigate(`#/teams/${match.homeTeamId}`)} 
                        className={`group flex flex-col items-center md:items-start flex-1 w-full md:w-auto transition-opacity ${awayWon ? 'opacity-60 hover:opacity-100' : 'opacity-100'}`}
                    >
                         <div className="mb-2 sm:mb-4 p-3 sm:p-4 bg-slate-900/50 rounded-2xl border border-white/5 group-hover:border-red-500/30 transition-colors">
                            <ShieldIcon className={`h-12 w-12 sm:h-20 sm:w-20 ${homeWon ? 'text-red-500 drop-shadow-[0_0_15px_rgba(239,68,68,0.6)]' : 'text-slate-600'}`} />
                         </div>
                        <h2 className={`text-2xl sm:text-4xl md:text-5xl font-black uppercase tracking-tighter leading-none ${homeWon ? 'text-white' : 'text-slate-400'} break-words max-w-full px-2`}>
                            {homeTeamName}
                        </h2>
                    </button>

                    {/* Scoreboard */}
                    <div className="flex flex-col items-center justify-center mx-2 sm:mx-8 order-first md:order-none mb-4 md:mb-0">
                        <div className="flex items-center gap-4 sm:gap-12 font-black text-6xl sm:text-[160px] leading-none text-white drop-shadow-2xl">
                            <span className={homeWon ? 'text-white scale-110 transform transition-transform' : 'text-slate-600'}>{match.legs_home}</span>
                            <span className="text-slate-700 text-4xl sm:text-[80px] skew-x-12">:</span>
                            <span className={awayWon ? 'text-white scale-110 transform transition-transform' : 'text-slate-600'}>{match.legs_away}</span>
                        </div>
                        
                        <div className="mt-4 sm:mt-6 flex items-center justify-center">
                            <div className="bg-red-600 text-white px-4 py-1 sm:px-6 sm:py-2 transform -skew-x-12 shadow-lg rounded-sm">
                                <div className="flex items-center gap-2 transform skew-x-12">
                                    <CalendarIcon className="w-3 h-3 sm:w-5 sm:h-5" />
                                    <span className="text-sm sm:text-xl font-bold uppercase tracking-widest">{match.date}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Away Team */}
                    <button 
                        onClick={() => navigate(`#/teams/${match.awayTeamId}`)} 
                        className={`group flex flex-col items-center md:items-end flex-1 w-full md:w-auto transition-opacity ${homeWon ? 'opacity-60 hover:opacity-100' : 'opacity-100'}`}
                    >
                         <div className="mb-2 sm:mb-4 p-3 sm:p-4 bg-slate-900/50 rounded-2xl border border-white/5 group-hover:border-red-500/30 transition-colors">
                            <ShieldIcon className={`h-12 w-12 sm:h-20 sm:w-20 ${awayWon ? 'text-red-500 drop-shadow-[0_0_15px_rgba(239,68,68,0.6)]' : 'text-slate-600'}`} />
                         </div>
                        <h2 className={`text-2xl sm:text-4xl md:text-5xl font-black uppercase tracking-tighter leading-none text-right ${awayWon ? 'text-white' : 'text-slate-400'} break-words max-w-full px-2`}>
                            {awayTeamName}
                        </h2>
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Games List */}
                 <div className="lg:col-span-2">
                    <h2 className="text-lg sm:text-xl font-bold mb-4 text-white flex items-center uppercase tracking-wider">
                        <UsersIcon className="w-5 h-5 mr-2 text-red-500" />
                        Match Feed
                    </h2>
                    <div className="space-y-4">
                        {match.games.map((game, index) => (
                            <GameCard key={index} game={game} index={index} />
                        ))}
                    </div>
                </div>

                {/* Sidebar Stats */}
                 <div className="lg:col-span-1">
                    <KeyPerformances match={match} />
                </div>
            </div>
            
            <ShareCardModal 
                isOpen={isShareModalOpen} 
                onClose={() => setIsShareModalOpen(false)} 
                type="match" 
                data={shareData} 
            />
        </div>
    );
};
