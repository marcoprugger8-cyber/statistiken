
import React, { useContext, useMemo, useState, useRef } from 'react';
import { DataContext, Player, EloHistoryPoint } from '../types';
import { Game, H2HStat } from '../types';
import { StatCard } from '../components/StatCard';
import { BarChartIcon, CheckCircleIcon, XCircleIcon, TrendingUpIcon, TrendingDownIcon, SwordsIcon, AwardIcon, PenSquareIcon, FlameIcon, SnowflakeIcon, LineChartIcon, CameraIcon, SparklesIcon, ShareIcon, UploadIcon, TrashIcon } from '../components/icons';
import { getAchievementsForPlayer } from '../services/achievements';
import { calculatePlayerStreaks, calculatePlayerEloHistory } from '../services/dataProcessor';
import { generatePlayerAvatar, generatePlayerAnalysis } from '../services/geminiService';
import { CustomChartTooltip } from '../components/CustomChartTooltip';
import { ShareCardModal } from '../components/ShareCardModal';

const { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } = (window as any).Recharts || {};

type FilterType = 'all' | 'singles' | 'doubles';
type GameHistorySortKey = 'date' | 'opponent' | 'result';

const Avatar: React.FC<{ player?: Player, size?: string, className?: string }> = ({ player, size = 'h-32 w-32', className }) => {
    const baseClasses = `rounded-full object-cover bg-slate-700 flex items-center justify-center text-slate-400 border-4 border-slate-600`;
    const name_initials = player?.name.split(' ').map(n => n[0]).join('').substring(0,2).toUpperCase() || '?';
    
    if (player?.avatar) {
        return <img src={`data:image/png;base64,${player.avatar}`} alt={`${player.name} avatar`} className={`${size} ${baseClasses} ${className}`} />;
    }
    
    return (
        <div className={`${size} ${baseClasses} ${className}`}>
            <span className="text-4xl font-bold">{name_initials}</span>
        </div>
    );
};

const GenerateAvatarModal: React.FC<{ player: Player, isOpen: boolean, onClose: () => void, onSave: (base64: string) => void }> = ({ player, isOpen, onClose, onSave }) => {
    const [prompt, setPrompt] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState<string|null>(null);
    const [generatedAvatar, setGeneratedAvatar] = useState<string|null>(null);
    
    const handleGenerate = async () => {
        setIsGenerating(true);
        setError(null);
        setGeneratedAvatar(null);
        
        const fullPrompt = `A close-up portrait of a ${player.gender === 'female' ? 'female' : 'male'} darts player, ${prompt}, dramatic lighting, hyperrealistic digital art, focused expression.`;
        try {
            const avatar = await generatePlayerAvatar(fullPrompt);
            setGeneratedAvatar(avatar);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Unbekannter Fehler");
        } finally {
            setIsGenerating(false);
        }
    };

    const handleSave = () => {
        if (generatedAvatar) {
            onSave(generatedAvatar);
            handleClose();
        }
    };

    const handleClose = () => {
        setPrompt('');
        setGeneratedAvatar(null);
        setError(null);
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-70 backdrop-blur-sm animate-fade-in" onClick={handleClose}>
            <div className="relative bg-slate-900/70 backdrop-blur-xl border border-slate-700 rounded-xl shadow-2xl w-full max-w-lg mx-4 animate-fade-in-down" onClick={e => e.stopPropagation()}>
                <div className="p-6 border-b border-slate-700/80">
                    <h2 className="text-2xl font-bold text-white">KI Avatar generieren</h2>
                    <p className="mt-1 text-sm text-slate-400">Beschreiben Sie den Avatar. Z.B. "mit Bart und rotem Shirt".</p>
                </div>
                <div className="p-6">
                    <div className="flex items-center gap-4">
                        <input 
                            type="text" 
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            placeholder="z.B. fokussiert, mit Brille..."
                            className="block w-full bg-slate-700 border-slate-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                        />
                        <button onClick={handleGenerate} disabled={isGenerating || !prompt} className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700 disabled:bg-slate-500 disabled:cursor-not-allowed flex-shrink-0">
                            {isGenerating ? 'Generiere...' : 'Generieren'}
                        </button>
                    </div>
                    <div className="mt-6 flex items-center justify-center h-48 bg-slate-800/50 rounded-lg">
                        {isGenerating && <div className="text-slate-400">Avatar wird erstellt...</div>}
                        {error && <div className="text-rose-400 p-4 text-center">{error}</div>}
                        {generatedAvatar && <img src={`data:image/png;base64,${generatedAvatar}`} alt="Generated avatar" className="h-48 w-48 object-cover rounded-lg" />}
                    </div>
                </div>
                 <div className="p-6 flex justify-end items-center space-x-4 border-t border-slate-700/80 bg-slate-900/50 rounded-b-xl">
                    <button onClick={handleClose} className="px-4 py-2 text-sm font-medium text-slate-200 bg-slate-700 border border-slate-600 rounded-md hover:bg-slate-600 transition-colors">Abbrechen</button>
                    <button onClick={handleSave} disabled={!generatedAvatar} className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-md hover:bg-emerald-700 disabled:bg-slate-500">Avatar speichern</button>
                </div>
            </div>
        </div>
    );
};

const RecentForm: React.FC<{ playerId: string }> = ({ playerId }) => {
    const { matches } = useContext(DataContext);
    const last5Singles = useMemo(() => {
        return matches.flatMap(m => m.games?.map(g => ({ ...g, date: m.date })) || [])
            .filter(g => g.type === 'singles' && (g.homePlayerId === playerId || g.awayPlayerId === playerId))
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
            .slice(0, 5)
            .reverse();
    }, [matches, playerId]);

    if (last5Singles.length === 0) return null;

    return (
        <div className="flex items-center space-x-2">
            <span className="text-xs text-slate-400 font-medium">FORM:</span>
            {last5Singles.map((g, i) => {
                const isHome = g.homePlayerId === playerId;
                const won = isHome ? g.legs_home > g.legs_away : g.legs_away > g.legs_home;
                return (
                    <div key={i} className={`h-6 w-6 flex items-center justify-center rounded-full text-xs font-bold text-white ${won ? 'bg-emerald-500' : 'bg-rose-500'}`} title={`${g.date}: ${won ? 'Win' : 'Loss'} (${isHome ? g.legs_home : g.legs_away}-${isHome ? g.legs_away : g.legs_home})`}>
                        {won ? 'W' : 'L'}
                    </div>
                );
            })}
        </div>
    );
}

export const PlayerDetailView: React.FC<{ playerId: string }> = ({ playerId }) => {
    const { players, teams, matches, navigate, updatePlayer } = useContext(DataContext);
    const [filter, setFilter] = useState<FilterType>('all');
    const [isEditing, setIsEditing] = useState(false);
    const [gameHistorySortConfig, setGameHistorySortConfig] = useState<{ key: GameHistorySortKey; direction: 'ascending' | 'descending' }>({ key: 'date', direction: 'descending' });

    const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
    const [isGeneratingAnalysis, setIsGeneratingAnalysis] = useState(false);
    const [analysisError, setAnalysisError] = useState<string|null>(null);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const player = useMemo(() => players.find(p => p.id === playerId), [players, playerId]);
    const [editableName, setEditableName] = useState(player?.name || '');
    
    const teamsMap = useMemo(() => new Map(teams.map(t => [t.id, t.name])), [teams]);
    const playersMap = useMemo(() => new Map(players.map(p => [p.id, p])), [players]);

    const playerGames = useMemo(() => {
        if (!player) return [];
        const games: { matchId: string; date: string; game: Game; homeTeamId: string; awayTeamId: string; }[] = [];
        matches.forEach(match => {
            (match.games || []).forEach(game => {
                const isSingles = game.type === 'singles' && (game.homePlayerId === player.id || game.awayPlayerId === player.id);
                const isDoubles = game.type === 'doubles' && (game.homePair?.includes(player.id) || game.awayPair?.includes(player.id));
                if (isSingles || isDoubles) {
                    games.push({ matchId: match.id, date: match.date, game, homeTeamId: match.homeTeamId, awayTeamId: match.awayTeamId });
                }
            });
        });
        return games.sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [matches, player]);

    const streak = useMemo(() => player ? calculatePlayerStreaks(player.id, matches) : null, [player, matches]);
    
    const eloHistory = useMemo(() => {
        if (!player) return [];
        return calculatePlayerEloHistory(player.id, matches, players);
    }, [player, matches, players]);

    const achievements = useMemo(() => {
        if (!player) return [];
        return getAchievementsForPlayer(player, matches, players);
    }, [player, matches, players]);

    const filteredGames = useMemo(() => {
        if (filter === 'all') return playerGames;
        return playerGames.filter(g => g.game.type === filter);
    }, [playerGames, filter]);

    const handleGenerateAnalysis = async () => {
        if (!player) return;
        setIsGeneratingAnalysis(true);
        setAnalysisError(null);
        try {
            const analysisText = await generatePlayerAnalysis(player, playerGames, playersMap);
            updatePlayer({ ...player, aiAnalysis: { text: analysisText, timestamp: Date.now() } });
        } catch (e) {
            setAnalysisError(e instanceof Error ? e.message : "Unbekannter Fehler");
        } finally {
            setIsGeneratingAnalysis(false);
        }
    }

    const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            console.error('Please upload an image file.');
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
             console.error('File size too large. Please upload an image smaller than 5MB.');
             return;
        }

        const reader = new FileReader();
        reader.onloadend = () => {
            const result = reader.result as string;
            // Extract base64 data
            const base64String = result.split(',')[1]; 
            updatePlayer({ ...player!, avatar: base64String });
        };
        reader.readAsDataURL(file);
    };

    const handleRemoveAvatar = () => {
        if (player) {
            updatePlayer({ ...player, avatar: undefined });
        }
    };

    const triggerFileInput = () => {
        fileInputRef.current?.click();
    };

    const sortedGameHistory = useMemo(() => {
        return [...filteredGames].sort((a, b) => {
            const { key, direction } = gameHistorySortConfig;
            let aVal, bVal;

            switch(key) {
                case 'date':
                    aVal = new Date(a.date).getTime();
                    bVal = new Date(b.date).getTime();
                    break;
                case 'opponent':
                    // Simplified opponent name sort
                    aVal = a.game.type === 'singles' ? (playersMap.get(a.game.awayPlayerId!)?.name || '') : '';
                    bVal = b.game.type === 'singles' ? (playersMap.get(b.game.awayPlayerId!)?.name || '') : '';
                    break;
                case 'result':
                     const isHomeA = (a.game.type === 'singles' && a.game.homePlayerId === playerId) || a.game.homePair?.includes(playerId);
                     const wonA = isHomeA ? a.game.legs_home > a.game.legs_away : a.game.legs_away > a.game.legs_home;
                     const isHomeB = (b.game.type === 'singles' && b.game.homePlayerId === playerId) || b.game.homePair?.includes(playerId);
                     const wonB = isHomeB ? b.game.legs_home > b.game.legs_away : b.game.legs_away > b.game.legs_home;
                     aVal = wonA ? 1 : 0;
                     bVal = wonB ? 1 : 0;
                    break;
                default:
                    return 0;
            }

            if (aVal < bVal) return direction === 'ascending' ? -1 : 1;
            if (aVal > bVal) return direction === 'ascending' ? 1 : -1;
            return 0;
        });
    }, [filteredGames, gameHistorySortConfig, playersMap, playerId]);

    const stats = useMemo(() => {
        let wins = 0, losses = 0, legsFor = 0, legsAgainst = 0;
        filteredGames.forEach(({ game }) => {
            const isHomePlayer = (game.type === 'singles' && game.homePlayerId === playerId) || (game.type === 'doubles' && game.homePair?.includes(playerId));
            
            legsFor += isHomePlayer ? game.legs_home : game.legs_away;
            legsAgainst += isHomePlayer ? game.legs_away : game.legs_home;
            if ((isHomePlayer && game.legs_home > game.legs_away) || (!isHomePlayer && game.legs_away > game.legs_home)) {
                wins++;
            } else {
                losses++;
            }
        });
        const totalGames = wins + losses;
        const winRate = totalGames > 0 ? ((wins / totalGames) * 100).toFixed(1) : '0.0';
        return { wins, losses, legsFor, legsAgainst, legDiff: legsFor - legsAgainst, winRate, played: totalGames };
    }, [filteredGames, playerId]);
    
    if (!player) return <div>Player not found.</div>;
    
    const requestSort = (setter: React.Dispatch<any>, currentConfig: any) => (key: string) => {
        let direction: 'ascending' | 'descending' = 'ascending';
        if (currentConfig.key === key && currentConfig.direction === 'ascending') {
            direction = 'descending';
        }
        setter({ key, direction });
    };
    
    const getSortIndicator = (currentConfig: any) => (key: string) => {
        if (currentConfig.key !== key) return null;
        return currentConfig.direction === 'ascending' ? ' ▲' : ' ▼';
    };

    const requestGameHistorySort = requestSort(setGameHistorySortConfig, gameHistorySortConfig);
    const getGameHistorySortIndicator = getSortIndicator(gameHistorySortConfig);

    const handleSaveName = () => {
        if (player && editableName.trim()) {
            updatePlayer({ ...player, name: editableName.trim() });
            setIsEditing(false);
        }
    };
    
    const handleAvatarSave = (base64: string) => {
        updatePlayer({ ...player, avatar: base64 });
    }

    const renderOpponent = (game: Game, isHomePlayer: boolean) => {
        if (game.type === 'singles') {
            const opponentId = isHomePlayer ? game.awayPlayerId! : game.homePlayerId!;
            return <button onClick={(e) => {e.stopPropagation(); navigate(`#/players/${opponentId}`)}} className="text-primary-400 hover:underline">{playersMap.get(opponentId)?.name || 'Unknown'}</button>;
        } else {
            const opponentPairIds = isHomePlayer ? game.awayPair : game.homePair;
            if (!opponentPairIds || opponentPairIds.length === 0) {
                return <span className="text-slate-500">Unknown Opponent(s)</span>;
            }
            const mappedButtons = opponentPairIds.map(id => <button onClick={(e) => { e.stopPropagation(); navigate(`#/players/${id}`) }} key={id} className="text-primary-400 hover:underline">{playersMap.get(id)?.name || 'Unknown'}</button>);
            return mappedButtons.length > 1 ? mappedButtons.reduce((prev, curr) => <>{prev} & {curr}</>) : mappedButtons;
        }
    };
    
    const shareData = {
        player,
        stats,
        teamName: teamsMap.get(player.teamId) || 'Unknown Team'
    };

    return (
        <div className="animate-fade-in">
             <div className="flex justify-between items-start mb-4">
                 <button onClick={() => navigate('#/players')} className="text-sm text-primary-400 hover:underline inline-block">&larr; Back to Players</button>
                 <button 
                    onClick={() => setIsShareModalOpen(true)}
                    className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-gradient-to-r from-rose-500 to-orange-500 rounded-lg shadow-md hover:from-rose-600 hover:to-orange-600 transition-all"
                >
                    <ShareIcon className="w-4 h-4" />
                    Share Profile
                </button>
             </div>
             
             <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                 <div className="lg:col-span-1 space-y-6">
                    <div className="flex flex-col items-center">
                         <Avatar player={player} className="mx-auto mb-4" />
                         
                         {/* Explicit Action Buttons */}
                         <div className="flex flex-wrap justify-center gap-2 mb-4 w-full">
                            <button 
                                onClick={triggerFileInput}
                                className="flex items-center gap-2 px-3 py-2 rounded-md bg-slate-800 border border-slate-700 text-sm text-slate-300 hover:text-white hover:border-slate-500 hover:bg-slate-700 transition-all"
                            >
                                <UploadIcon className="w-4 h-4" />
                                Upload
                            </button>
                            <button 
                                onClick={() => setIsAvatarModalOpen(true)}
                                className="flex items-center gap-2 px-3 py-2 rounded-md bg-slate-800 border border-slate-700 text-sm text-slate-300 hover:text-white hover:border-blue-500 hover:bg-blue-900/20 transition-all"
                            >
                                <CameraIcon className="w-4 h-4" />
                                KI Avatar
                            </button>
                            {player.avatar && (
                                <button 
                                    onClick={handleRemoveAvatar}
                                    className="flex items-center gap-2 px-3 py-2 rounded-md bg-slate-800 border border-slate-700 text-sm text-rose-400 hover:text-white hover:border-rose-500 hover:bg-rose-900/20 transition-all"
                                >
                                    <TrashIcon className="w-4 h-4" />
                                    Löschen
                                </button>
                            )}
                         </div>
                         <input 
                            type="file" 
                            ref={fileInputRef} 
                            className="hidden" 
                            accept="image/*" 
                            onChange={handleFileUpload}
                         />
                    </div>
                    
                    <div className="text-center">
                        <div className="flex items-center justify-center space-x-2">
                           {isEditing ? (
                               <input type="text" value={editableName} onChange={(e) => setEditableName(e.target.value)} className="bg-slate-700 text-4xl font-bold tracking-tight text-white rounded-md p-2 -m-2 text-center" autoFocus/>
                           ) : (
                               <h1 className="text-4xl font-bold tracking-tight text-white">{player.name}</h1>
                           )}
                           {isEditing ? (
                                <div className="flex gap-2">
                                   <button onClick={handleSaveName} className="p-2 text-sm rounded-md bg-emerald-600 text-white hover:bg-emerald-700"><CheckCircleIcon className="w-5 h-5" /></button>
                                   <button onClick={() => { setIsEditing(false); setEditableName(player.name); }} className="p-2 text-sm rounded-md bg-rose-600 text-white hover:bg-rose-700"><XCircleIcon className="w-5 h-5"/></button>
                                </div>
                           ) : (
                               <button onClick={() => setIsEditing(true)} className="text-slate-400 hover:text-white p-2 rounded-md"><PenSquareIcon className="w-5 h-5"/></button>
                           )}
                       </div>

                       <button onClick={() => navigate(`#/teams/${player.teamId}`)} className="text-xl text-slate-400 hover:underline">{teamsMap.get(player.teamId)}</button>
                       <p className="text-2xl text-primary-400 font-mono mt-2">{player.elo} ELO</p>
                       {streak && streak.count >= 3 && (
                           <span className={`mt-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${streak.type === 'win' ? 'bg-amber-500/20 text-amber-300' : 'bg-cyan-500/20 text-cyan-300'}`}>
                               {streak.type === 'win' ? <FlameIcon className="w-4 h-4 mr-1.5" /> : <SnowflakeIcon className="w-4 h-4 mr-1.5" />}
                               {streak.count} {streak.type === 'win' ? 'Win' : 'Loss'} Streak
                           </span>
                       )}
                       <div className="mt-4"><RecentForm playerId={playerId} /></div>
                    </div>

                    <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-4">
                        <h3 className="font-bold text-white mb-3 text-lg flex items-center"><SparklesIcon className="w-5 h-5 mr-2 text-primary-400"/>KI-Leistungsanalyse</h3>
                        {isGeneratingAnalysis ? (
                             <div className="flex items-center justify-center p-4"><svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg></div>
                        ) : analysisError ? (
                            <p className="text-sm text-rose-400">{analysisError}</p>
                        ) : player.aiAnalysis?.text ? (
                            <div className="text-sm text-slate-300 space-y-2 whitespace-pre-wrap font-sans">{player.aiAnalysis.text}</div>
                        ) : null}
                         <button onClick={handleGenerateAnalysis} disabled={isGeneratingAnalysis} className="w-full mt-4 text-sm font-semibold text-primary-400 hover:text-white disabled:text-slate-500">
                             {player.aiAnalysis ? 'Analyse aktualisieren' : 'Analyse generieren'}
                         </button>
                    </div>

                    {achievements.length > 0 && (
                        <div>
                            <h2 className="text-xl font-bold mb-4 text-white flex items-center"><AwardIcon className="w-6 h-6 mr-3 text-amber-400"/>Achievements</h2>
                            <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {achievements.map(ach => (
                                    <div key={ach.id} className="bg-slate-800 rounded-lg p-4 flex flex-col items-center text-center" title={ach.description}>
                                        <ach.icon className="w-8 h-8 text-amber-400" />
                                        <p className="mt-2 text-sm font-semibold text-white">{ach.name}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                 </div>

                 <div className="lg:col-span-2 space-y-8">
                     <div className="border-b border-slate-700">
                        <nav className="-mb-px flex space-x-8" aria-label="Tabs">
                            {(['all', 'singles', 'doubles'] as FilterType[]).map(tab => (
                                <button
                                    key={tab}
                                    onClick={() => setFilter(tab)}
                                    className={`${filter === tab ? 'border-primary-500 text-primary-400' : 'border-transparent text-slate-400 hover:text-slate-300 hover:border-slate-600'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm capitalize transition-colors`}
                                >
                                    {tab}
                                </button>
                            ))}
                        </nav>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                        <StatCard title="Win Rate" value={`${stats.winRate}%`} icon={<BarChartIcon className="w-6 h-6 text-primary-400" />} />
                        <StatCard title="Wins" value={stats.wins} icon={<CheckCircleIcon className="w-6 h-6 text-emerald-400" />} />
                        <StatCard title="Losses" value={stats.losses} icon={<XCircleIcon className="w-6 h-6 text-rose-400" />} />
                        <StatCard title="Legs For" value={stats.legsFor} icon={<TrendingUpIcon className="w-6 h-6 text-slate-300" />} />
                        <StatCard title="Legs Against" value={stats.legsAgainst} icon={<TrendingDownIcon className="w-6 h-6 text-slate-400" />} />
                        <StatCard title="Leg +/-" value={stats.legDiff > 0 ? `+${stats.legDiff}`: stats.legDiff} icon={<SwordsIcon className="w-6 h-6 text-amber-400" />} />
                    </div>

                    <div>
                        <h2 className="text-xl font-bold mb-4 text-white">ELO History</h2>
                         <div className="bg-slate-800 rounded-lg shadow-lg p-4 h-64">
                            {ResponsiveContainer && LineChart && eloHistory && eloHistory.length > 1 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={eloHistory} margin={{ top: 5, right: 20, left: -15, bottom: 5 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                                        <XAxis dataKey="date" fontSize={12} tick={{ fill: '#94a3b8' }} angle={-20} textAnchor="end" height={50} />
                                        <YAxis domain={['dataMin - 20', 'dataMax + 20']} tick={{ fill: '#94a3b8' }} />
                                        <Tooltip content={<CustomChartTooltip payloadLabels={[{key: 'elo', name: 'ELO'}]} />} />
                                        <Line type="monotone" dataKey="elo" name="ELO" stroke="#3b82f6" strokeWidth={2} dot={false} />
                                    </LineChart>
                                </ResponsiveContainer>
                            ) : (
                                <div className="flex items-center justify-center h-full text-slate-500">Not enough game data for ELO history.</div>
                            )}
                        </div>
                    </div>
                    
                    <div>
                        <h2 className="text-xl font-bold mb-4 text-white">Game History ({filteredGames.length})</h2>
                        <div className="bg-slate-800 rounded-lg shadow-lg overflow-hidden max-h-[500px] overflow-y-auto">
                            <table className="min-w-full">
                                <thead className="bg-slate-800 sticky top-0">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-400 cursor-pointer" onClick={() => requestGameHistorySort('date')}>Date{getGameHistorySortIndicator('date')}</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-400">Match</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-400 cursor-pointer" onClick={() => requestGameHistorySort('opponent')}>Opponent(s){getGameHistorySortIndicator('opponent')}</th>
                                        <th className="px-4 py-3 text-center text-xs font-medium uppercase text-slate-400 cursor-pointer" onClick={() => requestGameHistorySort('result')}>Result{getGameHistorySortIndicator('result')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-700">
                                    {sortedGameHistory.map(({ matchId, date, game }) => {
                                        const isHomePlayer = (game.type === 'singles' && game.homePlayerId === playerId) || (game.type === 'doubles' && game.homePair!.includes(playerId));
                                        const playerScore = isHomePlayer ? game.legs_home : game.legs_away;
                                        const opponentScore = isHomePlayer ? game.legs_away : game.legs_home;
                                        const won = playerScore > opponentScore;
                                        const match = matches.find(m => m.id === matchId)!;
                                        
                                        return (
                                            <tr key={`${matchId}-${game.homePlayerId || game.homePair?.join()}-${Math.random()}`} onClick={() => navigate(`#/matches/${matchId}`)} className={`hover:bg-slate-700/50 border-l-4 cursor-pointer ${won ? 'border-emerald-500' : 'border-rose-500'}`}>
                                                <td className="px-4 py-4 whitespace-nowrap text-sm">{date}</td>
                                                <td className="px-4 py-4 whitespace-nowrap text-sm">{teamsMap.get(match.homeTeamId)} vs {teamsMap.get(match.awayTeamId)}</td>
                                                <td className="px-4 py-4 whitespace-nowrap text-sm">{renderOpponent(game, isHomePlayer)}</td>
                                                <td className="px-4 py-4 whitespace-nowrap text-sm text-center">
                                                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${won ? 'bg-emerald-900/50 text-emerald-300' : 'bg-rose-900/50 text-rose-300'}`}>
                                                        {playerScore} - {opponentScore}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
             </div>
             <GenerateAvatarModal player={player} isOpen={isAvatarModalOpen} onClose={() => setIsAvatarModalOpen(false)} onSave={handleAvatarSave} />
             <ShareCardModal 
                isOpen={isShareModalOpen}
                onClose={() => setIsShareModalOpen(false)}
                type="player"
                data={shareData}
            />
        </div>
    );
};
