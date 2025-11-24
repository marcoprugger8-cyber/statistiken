
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { AppState, Team, Player, Match, Game, ReviewItem, ProcessedImport, ProcessedTableImport, DataContext } from './types';
import { Header } from './components/Header';
import { TeamsView } from './pages/TeamsView';
import { PlayersView } from './pages/PlayersView';
import { TeamDetailView } from './pages/TeamDetailView';
import { PlayerDetailView } from './pages/PlayerDetailView';
import { ReviewView } from './pages/ReviewView';
import { MatchDetailView } from './pages/MatchDetailView';
import { UploadModal } from './components/UploadModal';
import { DartsIcon, DatabaseIcon, TableIcon } from './components/icons';
import { useLocalStorage } from './hooks/useLocalStorage';
import { processImportedData, processImportedTableData, recalculatePlayerElos, normalizeId, normalizeDate } from './services/dataProcessor';
import { BottomNavBar } from './components/BottomNavBar';
import { CommandPalette } from './components/CommandPalette';
import { UpcomingView } from './pages/UpcomingView';
import { DashboardView } from './pages/DashboardView';
import { StatsView } from './pages/StatsView';
import { PlayerComparisonView } from './pages/PlayerComparisonView';


type ModalState = {
    isOpen: boolean;
    mode: 'table' | 'matches' | 'fixtures';
}

const App: React.FC = () => {
    const [teams, setTeams] = useLocalStorage<Team[]>('dart_teams', []);
    const [players, setPlayers] = useLocalStorage<Player[]>('dart_players', []);
    const [matches, setMatches] = useLocalStorage<Match[]>('dart_matches', []);
    const [reviewItems, setReviewItems] = useLocalStorage<ReviewItem[]>('dart_review_items', []);
    const [upcomingMatches, setUpcomingMatches] = useLocalStorage<Match[]>('dart_upcoming_matches', []);
    const [isTableUploaded, setTableUploaded] = useLocalStorage<boolean>('dart_table_uploaded', false);
    const [favoritedTeamId, setFavoritedTeamId] = useLocalStorage<string | null>('dart_favorited_team', null);

    const [route, setRoute] = useState(window.location.hash || '#/');
    const [modalState, setModalState] = useState<ModalState>({ isOpen: false, mode: 'matches' });
    const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

    const navigate = useCallback((path: string) => {
        window.location.hash = path;
    }, []);

    useEffect(() => {
        const handleHashChange = () => {
            setRoute(window.location.hash || '#/');
        };
        window.addEventListener('hashchange', handleHashChange);
        return () => window.removeEventListener('hashchange', handleHashChange);
    }, []);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || e.key === '/') {
                if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLElement && e.target.isContentEditable) {
                    return;
                }
                e.preventDefault();
                setIsCommandPaletteOpen(true);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);
    
    const handleImportComplete = (result: ProcessedImport | ProcessedTableImport | { matches: Match[] }) => {
        if (modalState.mode === 'table' && 'teams' in result) {
            const newTeams = processImportedTableData(result.teams, teams);
            setTeams(newTeams);
            setTableUploaded(true);
        } else if (modalState.mode === 'matches' && 'reviewItems' in result) {
            updateData(result.matches, result.reviewItems);
        } else if (modalState.mode === 'fixtures' && 'matches' in result && !('reviewItems' in result)) {
            addUpcomingMatches(result.matches);
        }
        setModalState({ isOpen: false, mode: 'matches' });
    };

    const addUpcomingMatches = useCallback((newFixtures: Match[]) => {
        const existingFixtureIds = new Set(upcomingMatches.map(m => m.id));
        const uniqueNewFixtures = newFixtures
            .map(fixture => {
                const homeId = normalizeId(fixture.homeTeamId);
                const awayId = normalizeId(fixture.awayTeamId);
                const teamIds = [homeId, awayId].sort();
                const normalizedDate = normalizeDate(fixture.date);
                const id = `m_${normalizedDate}_${teamIds[0]}_${teamIds[1]}`;
                return { ...fixture, id, date: normalizedDate, homeTeamId: homeId, awayTeamId: awayId };
            })
            .filter(fixture => !existingFixtureIds.has(fixture.id));

        if (uniqueNewFixtures.length > 0) {
            setUpcomingMatches(prev => [...prev, ...uniqueNewFixtures].sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime()));
        }
    }, [upcomingMatches, setUpcomingMatches]);

    const updateData = useCallback((newMatches: Match[], newReviewItems: ReviewItem[]) => {
        const { updatedMatches, updatedTeams: teamsWithNewMembers, updatedPlayers, newlyProcessedMatches } = processImportedData(newMatches, matches, teams, players);

        const teamsMap = new Map(teamsWithNewMembers.map(t => [t.id, {...t}]));
        
        newlyProcessedMatches.forEach(match => {
            const homeTeam = teamsMap.get(match.homeTeamId);
            const awayTeam = teamsMap.get(match.awayTeamId);

            if (!homeTeam || !awayTeam) return;

            if (match.legs_home! > match.legs_away!) {
                homeTeam.points += 2;
            } else if (match.legs_away! > match.legs_home!) {
                awayTeam.points += 2;
            } else {
                homeTeam.points += 1;
                awayTeam.points += 1;
            }
        });

        const finalTeams = Array.from(teamsMap.values()).sort((a,b) => b.points - a.points || a.name.localeCompare(b.name));
        
        const processedMatchIds = new Set(newlyProcessedMatches.map(m => m.id));
        setUpcomingMatches(prev => prev.filter(um => !processedMatchIds.has(um.id)));

        setMatches(updatedMatches);
        setTeams(finalTeams);
        setPlayers(updatedPlayers);
        setReviewItems(prev => [...prev, ...newReviewItems]);
    }, [matches, players, teams, setMatches, setPlayers, setReviewItems, setTeams, setUpcomingMatches]);
    
    const updateReviewItem = useCallback((updatedItem: ReviewItem) => {
        setReviewItems(prevItems => prevItems.map(item => item.id === updatedItem.id ? updatedItem : item));
    }, [setReviewItems]);

    const approveReviewItem = useCallback((itemId: string) => {
        const itemToApprove = reviewItems.find(item => item.id === itemId);
        if (!itemToApprove) return;
        
        const { updatedMatches, updatedTeams: teamsWithNewMembers, updatedPlayers, newlyProcessedMatches } = processImportedData([itemToApprove.matchData], matches, teams, players);
        
        const teamsMap = new Map(teamsWithNewMembers.map(t => [t.id, {...t}]));
        
        newlyProcessedMatches.forEach(match => {
            const homeTeam = teamsMap.get(match.homeTeamId);
            const awayTeam = teamsMap.get(match.awayTeamId);
            if (!homeTeam || !awayTeam) return;

            if (match.legs_home! > match.legs_away!) homeTeam.points += 2;
            else if (match.legs_away! > match.legs_home!) awayTeam.points += 2;
            else { homeTeam.points += 1; awayTeam.points += 1; }
        });

        const finalTeams = Array.from(teamsMap.values()).sort((a,b) => b.points - a.points || a.name.localeCompare(b.name));
        
        const processedMatchIds = new Set(newlyProcessedMatches.map(m => m.id));
        setUpcomingMatches(prev => prev.filter(um => !processedMatchIds.has(um.id)));

        setMatches(updatedMatches);
        setTeams(finalTeams);
        setPlayers(updatedPlayers);
        setReviewItems(prev => prev.filter(item => item.id !== itemId));

    }, [reviewItems, matches, teams, players, setMatches, setTeams, setPlayers, setReviewItems, setUpcomingMatches]);

    const handleDeleteImportSource = useCallback((source: string) => {
        const matchesToDelete = matches.filter(m => m.importSource === source);
        if (matchesToDelete.length === 0) return;

        const remainingMatches = matches.filter(m => m.importSource !== source);
        const recalculatedPlayers = recalculatePlayerElos(remainingMatches, players);
        
        const teamsMap = new Map(teams.map(t => [t.id, {...t}]));
        matchesToDelete.forEach(match => {
            const homeTeam = teamsMap.get(match.homeTeamId);
            const awayTeam = teamsMap.get(match.awayTeamId);
            if (homeTeam && awayTeam && match.legs_home != null && match.legs_away != null) {
                if (match.legs_home > match.legs_away) homeTeam.points -= 2;
                else if (match.legs_away > match.legs_home) awayTeam.points -= 2;
                else { homeTeam.points -= 1; awayTeam.points -= 1; }
            }
        });
        const updatedTeams = Array.from(teamsMap.values()).sort((a,b) => b.points - a.points || a.name.localeCompare(b.name));

        setMatches(remainingMatches);
        setPlayers(recalculatedPlayers);
        setTeams(updatedTeams);
        
        console.log(`Der Import "${source}" wurde erfolgreich gelöscht und die Daten wurden neu berechnet.`);

    }, [matches, players, teams, setMatches, setPlayers, setTeams]);

    const updateMatch = useCallback((updatedMatch: Match) => {
        const originalMatch = matches.find(m => m.id === updatedMatch.id);
        if (!originalMatch) return;

        const updatedMatches = matches.map(m => m.id === updatedMatch.id ? updatedMatch : m);
        const recalculatedPlayers = recalculatePlayerElos(updatedMatches, players);

        const teamsMap = new Map(teams.map(t => [t.id, {...t}]));
        
        // 1. Subtract points from the original match state
        const oldHomeTeam = teamsMap.get(originalMatch.homeTeamId);
        const oldAwayTeam = teamsMap.get(originalMatch.awayTeamId);
        if (oldHomeTeam && oldAwayTeam && originalMatch.legs_home != null && originalMatch.legs_away != null) {
            if (originalMatch.legs_home > originalMatch.legs_away) oldHomeTeam.points -= 2;
            else if (originalMatch.legs_away > originalMatch.legs_home) oldAwayTeam.points -= 2;
            else { oldHomeTeam.points -= 1; oldAwayTeam.points -= 1; }
        }

        // 2. Add points from the new, updated match state
        const newHomeTeam = teamsMap.get(updatedMatch.homeTeamId);
        const newAwayTeam = teamsMap.get(updatedMatch.awayTeamId);
        if (newHomeTeam && newAwayTeam && updatedMatch.legs_home != null && updatedMatch.legs_away != null) {
            if (updatedMatch.legs_home > updatedMatch.legs_away) newHomeTeam.points += 2;
            else if (updatedMatch.legs_away > updatedMatch.legs_home) newAwayTeam.points += 2;
            else { newHomeTeam.points += 1; newAwayTeam.points += 1; }
        }
        
        const updatedTeams = Array.from(teamsMap.values()).sort((a,b) => b.points - a.points || a.name.localeCompare(b.name));

        setMatches(updatedMatches);
        setPlayers(recalculatedPlayers);
        setTeams(updatedTeams);
    }, [matches, players, teams, setMatches, setPlayers, setTeams]);

    const deleteMatch = useCallback((matchId: string) => {
        const matchToDelete = matches.find(m => m.id === matchId);
        if (!matchToDelete) return;

        const remainingMatches = matches.filter(m => m.id !== matchId);
        const recalculatedPlayers = recalculatePlayerElos(remainingMatches, players);
        
        const teamsMap = new Map(teams.map(t => [t.id, {...t}]));
        const homeTeam = teamsMap.get(matchToDelete.homeTeamId);
        const awayTeam = teamsMap.get(matchToDelete.awayTeamId);

        if (homeTeam && awayTeam && matchToDelete.legs_home != null && matchToDelete.legs_away != null) {
            if (matchToDelete.legs_home > matchToDelete.legs_away) homeTeam.points -= 2;
            else if (matchToDelete.legs_away > matchToDelete.legs_home) awayTeam.points -= 2;
            else { homeTeam.points -= 1; awayTeam.points -= 1; }
        }
        const updatedTeams = Array.from(teamsMap.values()).sort((a,b) => b.points - a.points || a.name.localeCompare(b.name));

        setMatches(remainingMatches);
        setPlayers(recalculatedPlayers);
        setTeams(updatedTeams);
    }, [matches, players, teams, setMatches, setPlayers, setTeams]);

    const updatePlayer = useCallback((updatedPlayer: Player) => {
        setPlayers(prevPlayers => prevPlayers.map(p => p.id === updatedPlayer.id ? updatedPlayer : p));
    }, [setPlayers]);

    const updateTeam = useCallback((updatedTeam: Team) => {
        // We only allow name changes for now, points are calculated
        setTeams(prevTeams => prevTeams.map(t => t.id === updatedTeam.id ? { ...t, name: updatedTeam.name } : t));
    }, [setTeams]);

    const handleExportData = useCallback(() => {
        const appState: AppState = {
            teams,
            players,
            matches,
            reviewItems,
            isTableUploaded,
            upcomingMatches,
            favoritedTeamId,
        };
        const jsonString = JSON.stringify(appState, null, 2);
        const blob = new Blob([jsonString], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const date = new Date().toISOString().split('T')[0];
        a.download = `dart-league-data-${date}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }, [teams, players, matches, reviewItems, isTableUploaded, upcomingMatches, favoritedTeamId]);

    const handleFullDataImport = useCallback((data: AppState) => {
        const oldIdToNewTeamMap = new Map<string, Team>();
        const normalizedTeams = (data.teams || []).map(team => {
            const newTeam = { ...team, id: normalizeId(team.name) };
            oldIdToNewTeamMap.set(team.id, newTeam);
            return newTeam;
        });

        const normalizedPlayers = (data.players || []).map(player => ({
            ...player,
            teamId: oldIdToNewTeamMap.get(player.teamId)?.id || normalizeId(player.teamId),
        }));

        const normalizeMatchList = (matchList: Match[]): Match[] => {
             return (matchList || []).map(match => {
                const homeTeam = oldIdToNewTeamMap.get(match.homeTeamId);
                const awayTeam = oldIdToNewTeamMap.get(match.awayTeamId);
                const homeId = homeTeam ? homeTeam.id : normalizeId(match.homeTeamId);
                const awayId = awayTeam ? awayTeam.id : normalizeId(match.awayTeamId);
                const teamIds = [homeId, awayId].sort();
                const normalizedDate = normalizeDate(match.date);
                const newMatchId = `m_${normalizedDate}_${teamIds[0]}_${teamIds[1]}`;
                return { ...match, id: newMatchId, homeTeamId: homeId, awayTeamId: awayId, date: normalizedDate };
            });
        }
        
        const normalizedMatches = normalizeMatchList(data.matches);
        const normalizedUpcoming = normalizeMatchList(data.upcomingMatches);
        
        const completedMatchIds = new Set(normalizedMatches.map(m => m.id));
        const reconciledUpcoming = normalizedUpcoming.filter(um => !completedMatchIds.has(um.id));

        setTeams(normalizedTeams);
        setPlayers(normalizedPlayers);
        setMatches(normalizedMatches);
        setReviewItems(data.reviewItems || []);
        setTableUploaded(true);
        setUpcomingMatches(reconciledUpcoming);
        setFavoritedTeamId(data.favoritedTeamId || null);
        console.log('Daten erfolgreich importiert, normalisiert und abgeglichen!');

    }, [setTeams, setPlayers, setMatches, setReviewItems, setTableUploaded, setUpcomingMatches, setFavoritedTeamId]);


    const handleImportData = useCallback(() => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        input.onchange = (e) => {
            const file = (e.target as HTMLInputElement).files?.[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (event) => {
                try {
                    const data = JSON.parse(event.target?.result as string) as AppState;
                    
                    const isValid = data &&
                                    Array.isArray(data.teams) &&
                                    Array.isArray(data.players) &&
                                    Array.isArray(data.matches) &&
                                    Array.isArray(data.reviewItems) &&
                                    typeof data.isTableUploaded === 'boolean';

                    if (isValid) {
                        handleFullDataImport(data);
                    } else {
                        console.error('Ungültige oder beschädigte Datendatei. Der Import wurde abgebrochen. Bitte stellen Sie sicher, dass die Datei die korrekte Struktur hat.');
                    }
                } catch (error) {
                    console.error("Fehler beim Lesen oder Analysieren der Datei:", error);
                }
            };
            reader.readAsText(file);
        };
        input.click();
    }, [handleFullDataImport]);


    const dataContextValue = useMemo(() => ({
        teams,
        players,
        matches,
        reviewItems,
        upcomingMatches,
        favoritedTeamId,
        setFavoritedTeamId,
        updateData,
        updateReviewItem,
        approveReviewItem,
        navigate,
        handleDeleteImportSource,
        updateMatch,
        deleteMatch,
        updatePlayer,
        updateTeam,
    }), [teams, players, matches, reviewItems, upcomingMatches, favoritedTeamId, setFavoritedTeamId, updateData, updateReviewItem, approveReviewItem, navigate, handleDeleteImportSource, updateMatch, deleteMatch, updatePlayer, updateTeam]);

    const renderPage = () => {
        const pathParts = (route || '#/').substring(2).split('/');
        const page = pathParts[0] || 'dashboard';
        const param = pathParts[1];
        const param2 = pathParts[2];
    
        if (page === 'teams' && param) {
            return <TeamDetailView teamId={param} />;
        }
        if (page === 'players' && param) {
            return <PlayerDetailView playerId={param} />;
        }
        if (page === 'matches' && param) {
            return <MatchDetailView matchId={param} />;
        }
        if (page === 'compare' && param && param2) {
            return <PlayerComparisonView player1Id={param} player2Id={param2} />;
        }
        
        switch (page) {
            case 'dashboard': return <DashboardView />;
            case 'teams': return <TeamsView />;
            case 'players': return <PlayersView />;
            case 'upcoming': return <UpcomingView onUploadFixturesClick={() => setModalState({isOpen: true, mode: 'fixtures'})} />;
            case 'review': return <ReviewView />;
            case 'stats': return <StatsView />;
            default: return <DashboardView />;
        }
    };
    
    return (
        <DataContext.Provider value={dataContextValue}>
            <div className="min-h-screen font-sans">
                {!isTableUploaded ? (
                    <div className="relative flex flex-col items-center justify-center min-h-screen text-center p-6 overflow-hidden animate-fade-in bg-slate-950">
                        <div className="absolute inset-0 overflow-hidden">
                             <div className="absolute -top-1/2 -left-1/2 w-full h-full bg-red-600/10 rounded-full blur-[120px]"></div>
                        </div>
                        
                        <div className="relative z-10 flex flex-col items-center max-w-2xl">
                             <div className="relative inline-block p-8 bg-slate-900 rounded-2xl mb-8 border border-white/10 shadow-2xl shadow-red-900/20">
                                <DartsIcon className="relative h-24 w-24 text-red-600 drop-shadow-[0_0_15px_rgba(220,38,38,0.8)]"/>
                            </div>
                            <h2 className="text-5xl sm:text-7xl font-black text-white tracking-tighter leading-none mb-6">
                                TDSV<span className="text-red-600">Manager</span>
                            </h2>
                            <p className="text-xl text-slate-400 mb-12 font-light">
                                Advanced League Analytics & Management System.
                            </p>
                             <div className="flex flex-col items-center gap-4 w-full max-w-md">
                                <button
                                    onClick={() => setModalState({isOpen: true, mode: 'table'})}
                                    className="group relative flex w-full items-center justify-center rounded-lg bg-red-600 px-8 py-4 text-lg font-bold uppercase tracking-wider text-white shadow-lg shadow-red-900/40 transition-all hover:scale-105 hover:bg-red-500"
                                >
                                    <TableIcon className="mr-3 -ml-1 h-6 w-6" />
                                    Initialize League
                                </button>
                                <button
                                    onClick={handleImportData}
                                    className="flex w-full items-center justify-center rounded-lg border border-slate-700 bg-slate-900/50 px-8 py-4 text-lg font-bold uppercase tracking-wider text-slate-300 backdrop-blur-sm transition-colors hover:bg-slate-800 hover:text-white"
                                >
                                    <DatabaseIcon className="mr-3 -ml-1 h-6 w-6" />
                                    Import Backup
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <>
                        <Header 
                            onUploadMatchesClick={() => setModalState({isOpen: true, mode: 'matches'})}
                            onUpdateTableClick={() => setModalState({isOpen: true, mode: 'table'})}
                            onUploadFixturesClick={() => setModalState({isOpen: true, mode: 'fixtures'})}
                            reviewCount={reviewItems.length} 
                            onImport={handleImportData}
                            onExport={handleExportData}
                            onSearchClick={() => setIsCommandPaletteOpen(true)}
                        />
                        <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 pb-24">
                           {renderPage()}
                        </main>
                        <BottomNavBar />
                    </>
                )}
                
                {modalState.isOpen && (
                    <UploadModal 
                        onClose={() => setModalState({isOpen: false, mode: 'matches'})} 
                        onComplete={handleImportComplete}
                        uploadMode={modalState.mode}
                    />
                )}
                <CommandPalette 
                    isOpen={isCommandPaletteOpen} 
                    onClose={() => setIsCommandPaletteOpen(false)}
                    openUploadModal={(mode) => setModalState({isOpen: true, mode})}
                    importData={handleImportData}
                    exportData={handleExportData}
                />
            </div>
        </DataContext.Provider>
    );
};

export default App;
