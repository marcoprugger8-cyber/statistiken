import React, { useContext, useMemo, useState } from 'react';
import { DataContext, Player } from '../types';
import { PlayerConstellation } from '../components/PlayerConstellation';
import { PlayerFocusPanel } from '../components/PlayerFocusPanel';
import { H2HMatrix } from '../components/H2HMatrix';

type ActiveTab = 'constellation' | 'h2h';

export const StatsView: React.FC = () => {
    const { players, matches, teams, navigate } = useContext(DataContext);
    const [focusedPlayerId, setFocusedPlayerId] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<ActiveTab>('constellation');

    const teamsMap = useMemo(() => new Map(teams.map(t => [t.id, t.name])), [teams]);

    const focusedPlayer = useMemo(() => {
        if (!focusedPlayerId) return null;
        return players.find(p => p.id === focusedPlayerId);
    }, [focusedPlayerId, players]);

    const playerStats = useMemo(() => {
        if (!focusedPlayer) return null;
        let wins = 0, losses = 0;
        matches.flatMap(m => m.games || []).forEach(g => {
            const isParticipant = (g.type === 'singles' && (g.homePlayerId === focusedPlayer.id || g.awayPlayerId === focusedPlayer.id)) ||
                                  (g.type === 'doubles' && (g.homePair?.includes(focusedPlayer.id) || g.awayPair?.includes(focusedPlayer.id)));
            if (isParticipant) {
                const isHome = (g.type === 'singles' && g.homePlayerId === focusedPlayer.id) || (g.type === 'doubles' && g.homePair?.includes(focusedPlayer.id));
                const won = isHome ? g.legs_home > g.legs_away : g.legs_away > g.legs_home;
                if (won) wins++; else losses++;
            }
        });
        const played = wins + losses;
        const winRate = played > 0 ? ((wins / played) * 100).toFixed(1) : '0.0';
        return { wins, losses, played, winRate };
    }, [focusedPlayer, matches]);


    const handlePlayerClick = (playerId: string) => {
        setFocusedPlayerId(playerId);
    };

    const handleClosePanel = () => {
        setFocusedPlayerId(null);
    };

    const handleNavigate = (path: string) => {
        navigate(path);
        setFocusedPlayerId(null);
    }
    
    const tabButtonClass = (tabName: ActiveTab) => 
        `whitespace-nowrap py-3 px-4 font-medium text-sm rounded-md transition-colors ${
            activeTab === tabName 
            ? 'bg-primary-600 text-white' 
            : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
        }`;


    return (
        <div className="animate-fade-in h-[calc(100vh-10rem)] flex flex-col">
            <div className="flex justify-between items-center mb-6">
                <div>
                     <h1 className="text-3xl font-bold tracking-tight text-white mb-1">League Statistics</h1>
                     <p className="text-slate-400">Explore advanced player and league analytics.</p>
                </div>
                <div className="bg-slate-800 p-1 rounded-lg flex items-center space-x-1">
                    <button onClick={() => setActiveTab('constellation')} className={tabButtonClass('constellation')}>Constellation</button>
                    <button onClick={() => setActiveTab('h2h')} className={tabButtonClass('h2h')}>H2H Matrix</button>
                </div>
            </div>
            
            <div className="relative flex-1 bg-slate-900/50 rounded-lg overflow-hidden border border-slate-800">
                {activeTab === 'constellation' && (
                    <>
                        <PlayerConstellation 
                            players={players} 
                            matches={matches} 
                            onPlayerClick={handlePlayerClick}
                        />

                        {focusedPlayer && (
                            <PlayerFocusPanel
                                player={focusedPlayer}
                                teamName={teamsMap.get(focusedPlayer.teamId) || 'N/A'}
                                stats={playerStats!}
                                onClose={handleClosePanel}
                                onNavigate={handleNavigate}
                            />
                        )}
                    </>
                )}
                {activeTab === 'h2h' && (
                    <H2HMatrix players={players} matches={matches} navigate={navigate} />
                )}
            </div>
        </div>
    );
};