
import React, { useContext, useMemo, useState } from 'react';
import { DataContext, Player, SinglesUpset, WeeklyAwardWinners, PowerRanking, Team, Match } from '../types';
import { StatCard } from '../components/StatCard';
import { ShieldIcon, UsersIcon, DartsIcon, CalendarIcon, BombIcon, FlameIcon, ArrowUpIcon, ArrowDownIcon, MinusIcon, CrosshairIcon, AwardIcon, StarIcon, ShareIcon } from '../components/icons';
import { findBiggestSinglesUpset, getWeeklyTopPerformers, calculateTeamPowerRankings } from '../services/dataProcessor';
import { ShareCardModal } from '../components/ShareCardModal';

const MyTeamCard: React.FC<{ 
    team: Team, 
    rank: number, 
    upcomingMatch?: Match, 
    matches: Match[], 
    teamsMap: Map<string, string>, 
    navigate: (path: string) => void,
    onShareFixture?: (match: Match) => void 
}> = ({ team, rank, upcomingMatch, matches, teamsMap, navigate, onShareFixture }) => {
    
    const teamMatches = matches
        .filter(m => !m.isUpcoming && (m.homeTeamId === team.id || m.awayTeamId === team.id))
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 5)
        .reverse();

    return (
        <div className="bg-gradient-to-br from-slate-900 to-black border border-white/10 rounded-2xl shadow-2xl p-6 sm:p-8 relative overflow-hidden group">
            {/* Aggressive Accent */}
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-600 via-red-800 to-transparent"></div>
            <div className="absolute -right-10 -top-10 w-40 h-40 bg-red-600/10 rounded-full blur-3xl group-hover:bg-red-600/20 transition-colors duration-500"></div>
            
            <div className="relative z-10">
                <div className="flex justify-between items-start mb-4 sm:mb-6">
                    <h2 className="text-xs sm:text-sm font-black uppercase tracking-widest text-red-500 flex items-center gap-2">
                        <StarIcon className="w-3 h-3 sm:w-4 sm:h-4 fill-current" />
                        Favorited Team
                    </h2>
                    <div className="bg-slate-800 px-2 py-1 sm:px-3 sm:py-1 rounded text-[10px] sm:text-xs font-mono text-white border border-slate-700">
                        RANK #{rank}
                    </div>
                </div>

                <div className="flex flex-col gap-4 sm:gap-6">
                    <div onClick={() => navigate(`#/teams/${team.id}`)} className="cursor-pointer">
                        <p className="text-3xl sm:text-5xl font-black text-white uppercase tracking-tighter hover:text-red-500 transition-colors duration-300 leading-none mb-1 sm:mb-2 truncate">{team.name}</p>
                        <p className="text-slate-500 font-mono text-base sm:text-lg">{team.points} Points</p>
                    </div>
                    
                    <div className="flex items-center gap-1 self-start sm:self-auto">
                        {teamMatches.length > 0 ? teamMatches.map((match, index) => {
                            const isHome = match.homeTeamId === team.id;
                            let result = 'D';
                            let color = 'bg-slate-800 text-slate-500 border-slate-700'; // Draw
                            
                            if ((isHome && match.legs_home! > match.legs_away!) || (!isHome && match.legs_away! > match.legs_home!)) {
                                result = 'W'; color = 'bg-emerald-600 text-white border-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.3)]';
                            } else if ((isHome && match.legs_home! < match.legs_away!) || (!isHome && match.legs_away! < match.legs_home!)) {
                                result = 'L'; color = 'bg-rose-600 text-white border-rose-500';
                            }
                            
                            return (
                                <div key={`${match.id}-${index}`} className={`h-6 w-6 sm:h-8 sm:w-8 flex items-center justify-center rounded text-[10px] sm:text-xs font-black border ${color}`}>
                                    {result}
                                </div>
                            );
                        }) : <span className="text-xs text-slate-500">No Matches</span>}
                    </div>
                </div>

                {upcomingMatch && (
                    <div className="mt-6 sm:mt-8 border-t border-white/5 pt-4 sm:pt-6">
                        <div className="flex justify-between items-end">
                            <div className="flex-1 min-w-0 mr-4">
                                <p className="text-[10px] uppercase text-slate-500 font-bold tracking-widest mb-1">Next Battle</p>
                                <div className="flex items-center gap-2 text-white overflow-hidden">
                                    <span className="font-bold text-sm sm:text-lg flex-shrink-0">{upcomingMatch.homeTeamId === team.id ? 'VS' : '@'}</span>
                                    <span className="text-lg sm:text-2xl font-black uppercase truncate">{teamsMap.get(upcomingMatch.homeTeamId === team.id ? upcomingMatch.awayTeamId : upcomingMatch.homeTeamId)}</span>
                                </div>
                                <p className="text-xs sm:text-sm text-red-400 mt-1 flex items-center font-mono"><CalendarIcon className="w-3 h-3 mr-2"/>{upcomingMatch.date}</p>
                            </div>
                            
                            {onShareFixture && (
                                <button 
                                    onClick={(e) => { e.stopPropagation(); onShareFixture(upcomingMatch); }}
                                    className="bg-white/5 hover:bg-red-600 text-white p-2 sm:p-3 rounded-lg transition-all duration-300 group/share flex-shrink-0"
                                    title="Matchday Card"
                                >
                                    <ShareIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}


const PowerRankingCard: React.FC<{ rankings: PowerRanking[], navigate: (path: string) => void }> = ({ rankings, navigate }) => {
    const RankChangeIcon = ({ change }: { change: number }) => {
        if (change > 0) return <div className="flex items-center text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded text-[10px] sm:text-xs font-bold"><ArrowUpIcon className="w-3 h-3 mr-1" />{change}</div>;
        if (change < 0) return <div className="flex items-center text-rose-500 bg-rose-500/10 px-1.5 py-0.5 rounded text-[10px] sm:text-xs font-bold"><ArrowDownIcon className="w-3 h-3 mr-1" />{Math.abs(change)}</div>;
        return <div className="flex items-center text-slate-600"><MinusIcon className="w-3 h-3" /></div>;
    };

    return (
        <div>
            <h2 className="text-lg sm:text-xl font-black uppercase tracking-widest text-white mb-4 sm:mb-6 flex items-center gap-3">
                <ShieldIcon className="w-5 h-5 text-red-500" />
                Power Rankings
            </h2>
            <div className="bg-slate-900 border border-white/5 rounded-xl overflow-hidden shadow-2xl">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[300px]">
                        <thead className="bg-slate-950 text-slate-500 text-[10px] sm:text-xs uppercase font-bold tracking-wider sticky top-0 z-10">
                            <tr>
                                <th className="p-3 sm:p-4 w-12 text-center">#</th>
                                <th className="p-3 sm:p-4">Team</th>
                                <th className="p-3 sm:p-4 text-right">Pts</th>
                                <th className="p-3 sm:p-4 text-right">Trend</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {rankings.map(({ team, rank, rankChange }, index) => (
                                <tr 
                                    key={team.id} 
                                    onClick={() => navigate(`#/teams/${team.id}`)}
                                    className="group hover:bg-white/5 transition-colors cursor-pointer"
                                >
                                    <td className="p-3 sm:p-4 text-center">
                                        <span className={`font-black text-base sm:text-lg inline-block ${rank === 1 ? 'text-amber-400' : rank <= 3 ? 'text-white' : 'text-slate-600'}`}>
                                            {rank}
                                        </span>
                                    </td>
                                    <td className="p-3 sm:p-4">
                                        <span className="font-bold text-sm sm:text-base text-white group-hover:text-red-500 transition-colors truncate block max-w-[150px] sm:max-w-none">{team.name}</span>
                                    </td>
                                    <td className="p-3 sm:p-4 text-right">
                                        <span className="font-mono font-bold text-slate-300 text-sm sm:text-base">{team.points}</span>
                                    </td>
                                    <td className="p-3 sm:p-4 flex justify-end">
                                        <RankChangeIcon change={rankChange} />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}

const HallOfFameCard: React.FC<{ awards: WeeklyAwardWinners, upset: SinglesUpset | null, navigate: (path: string) => void }> = ({ awards, upset, navigate }) => {
    const AwardItem: React.FC<{ icon: React.ReactNode, label: string, player?: Player | null, stat: string, subStat: string, colorClass: string }> = ({ icon, label, player, stat, subStat, colorClass }) => (
        <div 
            className="relative bg-slate-900 border border-white/5 rounded-xl p-4 sm:p-5 overflow-hidden group cursor-pointer hover:border-white/10 transition-all"
            onClick={() => player && navigate(`/players/${player.id}`)}
        >
            <div className={`absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity ${colorClass}`}>
                {React.cloneElement(icon as React.ReactElement, { className: "w-12 h-12 sm:w-16 sm:h-16" })}
            </div>
            
            <div className="relative z-10">
                <div className="flex items-center gap-2 mb-2 sm:mb-3">
                    <div className={`p-1 sm:p-1.5 rounded bg-slate-950 ${colorClass}`}>
                         {React.cloneElement(icon as React.ReactElement, { className: "w-3 h-3 sm:w-4 sm:h-4" })}
                    </div>
                    <span className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-slate-400">{label}</span>
                </div>
                
                <div className="mb-1">
                     <p className="text-lg sm:text-xl font-black text-white truncate max-w-[90%]">{player?.name || 'N/A'}</p>
                </div>
                
                <div className="flex items-baseline gap-2">
                    <span className={`text-xl sm:text-2xl font-mono font-bold ${colorClass.replace('text-', 'text-')}`}>{stat}</span>
                    <span className="text-[10px] sm:text-xs text-slate-500 font-medium uppercase">{subStat}</span>
                </div>
            </div>
        </div>
    );

    return (
        <div>
             <h2 className="text-lg sm:text-xl font-black uppercase tracking-widest text-white mb-4 sm:mb-6 flex items-center gap-3">
                <AwardIcon className="w-5 h-5 text-red-500" />
                Weekly Honors
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-3 sm:gap-4">
                {awards.mvp && (
                    <div className="col-span-2 lg:col-span-1">
                         <AwardItem 
                            icon={<AwardIcon />}
                            label="MVP"
                            player={awards.mvp.player}
                            stat={`+${awards.mvp.eloChange}`}
                            subStat="ELO Gain"
                            colorClass="text-amber-400"
                        />
                    </div>
                )}
                {awards.sharpshooter && (
                     <AwardItem 
                        icon={<CrosshairIcon />}
                        label="Sharpshooter"
                        player={awards.sharpshooter.player}
                        stat={`+${awards.sharpshooter.legDiff}`}
                        subStat="Leg Diff"
                        colorClass="text-emerald-400"
                    />
                )}
                {awards.onFire && (
                     <AwardItem 
                        icon={<FlameIcon />}
                        label="On Fire"
                        player={awards.onFire.player}
                        stat={`${awards.onFire.streak}`}
                        subStat="Win Streak"
                        colorClass="text-rose-500"
                    />
                )}
                 {upset && (
                    <div 
                        className="col-span-2 lg:col-span-1 relative bg-gradient-to-r from-rose-900/20 to-slate-900 border border-rose-500/20 rounded-xl p-4 sm:p-5 overflow-hidden group cursor-pointer hover:border-rose-500/40 transition-all"
                        onClick={() => navigate(`/matches/${upset.match.id}`)}
                    >
                        <div className="flex justify-between items-start mb-2">
                            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-rose-400 flex items-center gap-2">
                                <BombIcon className="w-3 h-3 sm:w-4 sm:h-4" /> Upset Alert
                            </span>
                            <span className="font-mono text-rose-400 font-bold text-sm">-{Math.round(upset.eloDiff)} ELO</span>
                        </div>
                        <p className="text-base sm:text-lg font-bold text-white mt-2 truncate">
                            {upset.player.name} <span className="text-slate-500 text-xs sm:text-sm font-normal mx-1">def.</span> {upset.opponent.name}
                        </p>
                    </div>
                )}
            </div>
        </div>
    )
};

export const DashboardView: React.FC = () => {
    const { teams, players, matches, upcomingMatches, navigate, favoritedTeamId } = useContext(DataContext);
    const [shareModalState, setShareModalState] = useState<{isOpen: boolean, data: any | null}>({isOpen: false, data: null});
    
    const biggestUpset = useMemo(() => findBiggestSinglesUpset(matches, players, 7), [matches, players]);
    const weeklyAwards = useMemo(() => getWeeklyTopPerformers(matches, players, 7), [matches, players]);
    const powerRankings = useMemo(() => calculateTeamPowerRankings(matches, teams, players), [matches, teams, players]);
    const teamsMap = useMemo(() => new Map(teams.map(t => [t.id, t.name])), [teams]);

    const favoritedTeam = useMemo(() => favoritedTeamId ? teams.find(t => t.id === favoritedTeamId) : null, [favoritedTeamId, teams]);
    const favoritedTeamRank = useMemo(() => favoritedTeam ? powerRankings.find(pr => pr.team.id === favoritedTeam.id)?.rank || 0 : 0, [favoritedTeam, powerRankings]);
    const favoritedTeamUpcomingMatch = useMemo(() => favoritedTeam ? upcomingMatches.find(m => m.homeTeamId === favoritedTeam.id || m.awayTeamId === favoritedTeam.id) : undefined, [favoritedTeam, upcomingMatches]);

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

    return (
        <div className="animate-fade-in pb-24 sm:pb-20">
            {/* Header Stats Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-10">
                <StatCard title="Teams" value={teams.length} icon={<ShieldIcon className="w-4 h-4 sm:w-5 sm:h-5" />} />
                <StatCard title="Players" value={players.length} icon={<UsersIcon className="w-4 h-4 sm:w-5 sm:h-5" />} />
                <StatCard title="Matches" value={matches.length} icon={<DartsIcon className="w-4 h-4 sm:w-5 sm:h-5" />} />
                <StatCard title="Fixtures" value={upcomingMatches.length} icon={<CalendarIcon className="w-4 h-4 sm:w-5 sm:h-5" />} />
            </div>
            
            {favoritedTeam && (
                <div className="mb-8 sm:mb-12">
                    <MyTeamCard 
                        team={favoritedTeam}
                        rank={favoritedTeamRank}
                        upcomingMatch={favoritedTeamUpcomingMatch}
                        matches={matches}
                        teamsMap={teamsMap}
                        navigate={navigate}
                        onShareFixture={handleShareFixture}
                    />
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-8">
                    <PowerRankingCard rankings={powerRankings} navigate={navigate} />
                </div>
                <div className="space-y-8">
                    <HallOfFameCard awards={weeklyAwards} upset={biggestUpset} navigate={navigate} />
                </div>
            </div>

            <ShareCardModal 
                isOpen={shareModalState.isOpen}
                onClose={() => setShareModalState({isOpen: false, data: null})}
                type="fixture"
                data={shareModalState.data}
            />
        </div>
    );
};
