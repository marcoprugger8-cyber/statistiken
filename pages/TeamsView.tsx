import React, { useContext, useMemo } from 'react';
import { DataContext } from '../types';
import { Team, Match } from '../types';
import { ShieldIcon, TrophyIcon, StarIcon } from '../components/icons';

const FormIndicator: React.FC<{ teamId: string; matches: Match[] }> = ({ teamId, matches }) => {
    const teamMatches = matches
        .filter(m => !m.isUpcoming && (m.homeTeamId === teamId || m.awayTeamId === teamId))
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 5)
        .reverse();

    return (
        <div className="flex space-x-1">
            {teamMatches.length > 0 ? teamMatches.map((match, index) => {
                const isHome = match.homeTeamId === teamId;
                let result = 'D';
                let color = 'bg-slate-700 text-slate-400';
                
                if ((isHome && match.legs_home! > match.legs_away!) || (!isHome && match.legs_away! > match.legs_home!)) {
                    result = 'W';
                    color = 'bg-emerald-600 text-white shadow-[0_0_8px_rgba(5,150,105,0.4)]';
                } else if ((isHome && match.legs_home! < match.legs_away!) || (!isHome && match.legs_away! < match.legs_home!)) {
                    result = 'L';
                    color = 'bg-rose-600 text-white';
                }
                
                return (
                    <div key={`${match.id}-${index}`} className={`h-1.5 w-6 rounded-full ${color}`} title={`${match.date}: ${result}`}></div>
                );
            }) : <div className="h-1.5 w-full bg-slate-800 rounded-full"></div>}
        </div>
    );
};

const TeamCard: React.FC<{ team: Team; matches: Match[]; rank: number; isFavorited: boolean; onFavoriteToggle: (teamId: string) => void; }> = ({ team, matches, rank, isFavorited, onFavoriteToggle }) => {
    const { navigate } = useContext(DataContext);

    const handleFavoriteClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        onFavoriteToggle(team.id);
    }

    return (
        <div 
            onClick={() => navigate(`#/teams/${team.id}`)} 
            className="group relative cursor-pointer bg-slate-900 border border-white/5 hover:border-red-600/50 rounded-xl overflow-hidden transition-all duration-300 hover:shadow-[0_0_30px_rgba(220,38,38,0.15)] hover:-translate-y-1"
        >
            {/* Rank Background Number */}
            <div className="absolute -right-4 -bottom-8 text-[120px] font-black text-white/5 select-none group-hover:text-red-600/10 transition-colors duration-300">
                {rank}
            </div>

            <div className="p-6 relative z-10">
                <div className="flex justify-between items-start mb-4">
                    <div className={`w-12 h-12 rounded-lg flex items-center justify-center border ${isFavorited ? 'bg-red-600 border-red-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-500'} transition-colors`}>
                        <ShieldIcon className="w-6 h-6" />
                    </div>
                    <button 
                        onClick={handleFavoriteClick}
                        className={`p-2 rounded-full hover:bg-white/5 transition-colors ${isFavorited ? 'text-amber-400' : 'text-slate-600 hover:text-amber-400'}`}
                    >
                        <StarIcon className={`w-5 h-5 ${isFavorited ? 'fill-current' : ''}`} />
                    </button>
                </div>

                <h3 className="text-xl font-black text-white uppercase tracking-tight truncate mb-1 group-hover:text-red-500 transition-colors">
                    {team.name}
                </h3>
                
                <div className="flex items-baseline gap-2 mb-6">
                    <span className="text-3xl font-mono font-bold text-white">{team.points}</span>
                    <span className="text-xs text-slate-500 uppercase font-bold tracking-wider">Points</span>
                </div>

                <div className="space-y-2">
                    <div className="flex justify-between text-[10px] uppercase font-bold text-slate-500 tracking-widest">
                        <span>Recent Form</span>
                        <span>Rank #{rank}</span>
                    </div>
                    <FormIndicator teamId={team.id} matches={matches} />
                </div>
            </div>
        </div>
    );
};

export const TeamsView: React.FC = () => {
    const { teams, matches, favoritedTeamId, setFavoritedTeamId } = useContext(DataContext);
    
    const handleFavoriteToggle = (teamId: string) => {
        setFavoritedTeamId(favoritedTeamId === teamId ? null : teamId);
    };

    const rankedTeams = useMemo(() => {
        return [...teams].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
    }, [teams]);

    const teamRanks = useMemo(() => {
        return new Map(rankedTeams.map((team, index) => [team.id, index + 1]));
    }, [rankedTeams]);

    const displayTeams = useMemo(() => {
        if (!favoritedTeamId) return rankedTeams;
        const favorited = rankedTeams.find(t => t.id === favoritedTeamId);
        const others = rankedTeams.filter(t => t.id !== favoritedTeamId);
        return favorited ? [favorited, ...others] : rankedTeams;
    }, [rankedTeams, favoritedTeamId]);

    return (
        <div className="animate-fade-in pb-20">
            <div className="flex items-center gap-4 mb-8">
                 <ShieldIcon className="w-8 h-8 text-red-600" />
                 <h1 className="text-4xl font-black uppercase tracking-tighter text-white">Team Standings</h1>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {displayTeams.map((team) => {
                    const rank = teamRanks.get(team.id) || 0;
                    return (
                        <TeamCard 
                            key={team.id} 
                            team={team} 
                            matches={matches} 
                            rank={rank} 
                            isFavorited={team.id === favoritedTeamId}
                            onFavoriteToggle={handleFavoriteToggle}
                        />
                    )
                })}
            </div>
        </div>
    );
};