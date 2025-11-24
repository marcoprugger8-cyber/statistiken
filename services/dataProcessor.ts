import { Match, Team, Player, Game, DoublesPairStat, SinglesUpset, WeeklyAwardWinners, PowerRanking, EloHistoryPoint, TeamEloHistoryPoint } from '../types';

// ELO calculation constants and functions
const K_FACTOR = 32;

const calculateExpectedScore = (playerA_elo: number, playerB_elo: number): number => {
    return 1 / (1 + Math.pow(10, (playerB_elo - playerA_elo) / 400));
};

const updateElo = (playerA_elo: number, playerB_elo: number, scoreA: number): [number, number] => {
    const expectedA = calculateExpectedScore(playerA_elo, playerB_elo);
    const expectedB = 1 - expectedA;

    const newEloA = playerA_elo + K_FACTOR * (scoreA - expectedA);
    const newEloB = playerB_elo + K_FACTOR * ((1 - scoreA) - expectedB);

    return [Math.round(newEloA), Math.round(newEloB)];
};

/**
 * Normalizes a date string from various common German/international formats to YYYY-MM-DD.
 * @param dateString The date string to parse (e.g., "12.09.2024", "2024-09-12", "12.09.24").
 * @returns A string in YYYY-MM-DD format, or the original string if parsing fails.
 */
export function normalizeDate(dateString: string): string {
    if (!dateString || typeof dateString !== 'string') return dateString;

    // Try to match YYYY-MM-DD format first
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString.trim())) {
        return dateString.trim();
    }

    // Match DD.MM.YYYY, DD/MM/YYYY, DD-MM-YYYY, with 2 or 4 digit year
    const match = dateString.trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
    
    if (match) {
        const day = match[1].padStart(2, '0');
        const month = match[2].padStart(2, '0');
        let year = match[3];

        if (year.length === 2) {
            // Assume 21st century for 2-digit years
            year = `20${year}`;
        }
        
        // Basic validation
        const parsedMonth = parseInt(month, 10);
        const parsedDay = parseInt(day, 10);
        if (parsedMonth > 0 && parsedMonth <= 12 && parsedDay > 0 && parsedDay <= 31) {
            return `${year}-${month}-${day}`;
        }
    }
    
    // Fallback for other formats supported by Date.parse, but this can be unreliable.
    try {
        const date = new Date(dateString);
        if (!isNaN(date.getTime())) {
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const day = String(date.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
        }
    } catch (e) {
        // Ignore errors and fall through
    }

    console.warn(`Could not normalize date: "${dateString}". Returning original value.`);
    return dateString;
}


// Helper to normalize strings for ID generation, handling German characters.
function normalizeStringForId(name: string): string {
    if (!name) return '';
    return name
        .toLowerCase()
        // CRITICAL FIX: Remove dots and commas to handle abbreviations (e.g., "D.C." vs "DC").
        // This makes ID generation consistent regardless of punctuation in names.
        .replace(/[.,]/g, '')
        // Normalize Roman numerals to Arabic numerals at the end of a string
        .replace(/\s+v$/i, ' 5')
        .replace(/\s+iv$/i, ' 4')
        .replace(/\s+iii$/i, ' 3')
        .replace(/\s+ii$/i, ' 2')
        .replace(/\s+i$/i, ' 1')
        .normalize('NFD') // Decompose accented letters (e.g., 'ü' -> 'u' + '¨')
        .replace(/[\u0300-\u036f]/g, '') // Remove the diacritical marks
        .replace(/ß/g, 'ss'); // Replace ß with ss
}

// Generates a standard ID for entities like teams.
export function normalizeId(name: string): string {
    const normalized = normalizeStringForId(name);
    return normalized.replace(/[^a-z0-9]+/g, '_').replace(/_$/, '').replace(/^_/, '');
}

// Generates a canonical, order-independent ID for players.
function generatePlayerId(name: string): string {
    const normalized = normalizeStringForId(name);
    // Split by spaces or commas, filter out empty parts, sort them, and join.
    const parts = normalized.split(/[\s,]+/).filter(Boolean);
    parts.sort();
    return parts.join('_');
}

// Gender inference based on common German first names
const GERMAN_FEMALE_NAMES = new Set([
  'anna', 'maria', 'sophie', 'marie', 'sofia', 'emilia', 'emma', 'mia', 'hannah', 'johanna',
  'clara', 'ella', 'lina', 'laura', 'lea', 'lena', 'leonie', 'luisa', 'lisa', 'amelie',
  'charlotte', 'frieda', 'ida', 'julia', 'katharina', 'lara', 'martha', 'mathilda', 'nele',
  'paula', 'sarah', 'theresa', 'viktoria', 'zeynep', 'jasmin', 'jennifer', 'nicole',
  'sabrina', 'sandra', 'tanja', 'vanessa', 'yvonne', 'andrea', 'birgit', 'daniela',
  'heike', 'ingrid', 'karin', 'manuela', 'martina', 'monika', 'petra', 'simone', 'susanne',
  'ulrike', 'ursula', 'christina', 'stefanie', 'stephanie', 'melanie', 'nadine', 'claudia'
]);

const inferGender = (name: string): 'male' | 'female' | 'unknown' => {
    if (!name) return 'unknown';
    const firstName = name.split(' ')[0].toLowerCase();
    if (GERMAN_FEMALE_NAMES.has(firstName)) {
        return 'female';
    }
    return 'male';
}


export const processImportedTableData = (
    extractedTeams: Partial<Team>[],
    existingTeams: Team[]
): Team[] => {
    const teamsMap = new Map<string, Team>(existingTeams.map(t => [t.id, t]));

    extractedTeams.forEach(extractedTeam => {
        if (!extractedTeam.name) return;
        const teamId = normalizeId(extractedTeam.name);
        if (teamsMap.has(teamId)) {
            // Update existing team with data from table if available
            const existingTeam = teamsMap.get(teamId)!;
            existingTeam.name = extractedTeam.name || existingTeam.name;
            // Points from the table are treated as the new baseline.
            // CRITICAL FIX: Ensure points are always treated as a number to prevent incorrect string sorting (e.g., "9" > "10").
            existingTeam.points = Number(extractedTeam.points ?? existingTeam.points);
        } else {
            // Create new team with defaults for missing data
            const newTeam: Team = {
                id: teamId,
                name: extractedTeam.name,
                // CRITICAL FIX: Ensure points are always treated as a number.
                points: Number(extractedTeam.points ?? 0),
            };
            teamsMap.set(teamId, newTeam);
        }
    });

    return Array.from(teamsMap.values()).sort((a,b) => b.points - a.points || a.name.localeCompare(b.name));
};

export const processImportedData = (
    newMatches: Match[],
    existingMatches: Match[],
    existingTeams: Team[],
    existingPlayers: Player[]
) => {
    const matchesMap = new Map<string, Match>(existingMatches.map(m => [m.id, m]));
    const teamsMap = new Map<string, Team>(existingTeams.map(t => [t.id, t]));
    const playersMap = new Map<string, Player>(existingPlayers.map(p => [p.id, p]));
    const newlyProcessedMatches: Match[] = [];

    const getOrCreateTeam = (teamName: string): Team => {
        const teamId = normalizeId(teamName);
        if (teamsMap.has(teamId)) {
            return teamsMap.get(teamId)!;
        }
        const newTeam: Team = { id: teamId, name: teamName, points: 0 };
        teamsMap.set(teamId, newTeam);
        return newTeam;
    };

    const getOrCreatePlayer = (playerName: string, teamId: string): Player => {
        const playerId = generatePlayerId(playerName);
        if (playersMap.has(playerId)) {
            const player = playersMap.get(playerId)!;
            if (player.teamId !== teamId) {
                player.teamId = teamId;
            }
            // Infer gender if not already set
            if (!player.gender || player.gender === 'unknown') {
                player.gender = inferGender(playerName);
            }
            return player;
        }
        const newPlayer: Player = { id: playerId, name: playerName, teamId, elo: 1500, gender: inferGender(playerName) };
        playersMap.set(playerId, newPlayer);
        return newPlayer;
    };

    newMatches.forEach(matchData => {
        const homeTeam = getOrCreateTeam(matchData.homeTeamId); 
        const awayTeam = getOrCreateTeam(matchData.awayTeamId);
        
        // Use a canonical, order-independent ID to prevent duplicate match imports
        // and correctly identify played fixtures.
        const teamIds = [homeTeam.id, awayTeam.id].sort();
        const normalizedDate = normalizeDate(matchData.date);
        const matchId = `m_${normalizedDate}_${teamIds[0]}_${teamIds[1]}`;

        if(matchesMap.has(matchId)) {
            return; // Skip if match already exists
        }

        const processedMatch: Match = {
            ...matchData,
            id: matchId,
            date: normalizedDate,
            homeTeamId: homeTeam.id,
            awayTeamId: awayTeam.id,
            timestamp: Date.now(),
            games: (matchData.games || []).map(game => {
                if (game.type === 'singles') {
                    const homePlayer = getOrCreatePlayer(game.homePlayerId!, homeTeam.id);
                    const awayPlayer = getOrCreatePlayer(game.awayPlayerId!, awayTeam.id);
                    return { ...game, homePlayerId: homePlayer.id, awayPlayerId: awayPlayer.id };
                }
                if (game.type === 'doubles') {
                    const homePair = game.homePair!.map(p => getOrCreatePlayer(p, homeTeam.id).id);
                    const awayPair = game.awayPair!.map(p => getOrCreatePlayer(p, awayTeam.id).id);
                    return { ...game, homePair, awayPair };
                }
                return game;
            }),
        };
        
        newlyProcessedMatches.push(processedMatch);

        // ELO calculation is performed after players are created/retrieved.
        (processedMatch.games || []).forEach(game => {
            if (game.type === 'singles') {
                const homePlayer = playersMap.get(game.homePlayerId!)!;
                const awayPlayer = playersMap.get(game.awayPlayerId!)!;
                const score = game.legs_home > game.legs_away ? 1 : (game.legs_home < game.legs_away ? 0 : 0.5);
                const [newHomeElo, newAwayElo] = updateElo(homePlayer.elo, awayPlayer.elo, score);
                homePlayer.elo = newHomeElo;
                awayPlayer.elo = newAwayElo;
            } else if (game.type === 'doubles') {
                const homePair = game.homePair!.map(id => playersMap.get(id)!);
                const awayPair = game.awayPair!.map(id => playersMap.get(id)!);
                
                const homeEloAvg = homePair.reduce((sum, p) => sum + p.elo, 0) / homePair.length;
                const awayEloAvg = awayPair.reduce((sum, p) => sum + p.elo, 0) / awayPair.length;
                
                const score = game.legs_home > game.legs_away ? 1 : (game.legs_home < game.legs_away ? 0 : 0.5);
                const [newHomeEloAvg, newAwayEloAvg] = updateElo(homeEloAvg, awayEloAvg, score);
                
                const homeEloDiff = newHomeEloAvg - homeEloAvg;
                const awayEloDiff = newAwayEloAvg - awayEloAvg;

                homePair.forEach(p => p.elo = Math.round(p.elo + homeEloDiff));
                awayPair.forEach(p => p.elo = Math.round(p.elo + awayEloDiff));
            }
        });

        matchesMap.set(processedMatch.id, processedMatch);
    });

    const updatedMatches = Array.from(matchesMap.values());
    const updatedPlayers = Array.from(playersMap.values());
    const updatedTeams = Array.from(teamsMap.values());

    return {
        updatedMatches,
        updatedTeams,
        updatedPlayers,
        newlyProcessedMatches,
    };
};

export const recalculatePlayerElos = (
    matchesToProcess: Match[],
    existingPlayers: Player[]
): Player[] => {
    const playersMap = new Map<string, Player>(
        existingPlayers.map(p => [p.id, { ...p, elo: 1500 }]) // Deep copy and reset ELO
    );

    const sortedMatches = [...matchesToProcess]
        .filter(m => !m.isUpcoming && m.games && m.games.length > 0)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime() || a.timestamp - b.timestamp);

    sortedMatches.forEach(match => {
        (match.games || []).forEach(game => {
            if (game.type === 'singles') {
                const homePlayer = playersMap.get(game.homePlayerId!);
                const awayPlayer = playersMap.get(game.awayPlayerId!);
                if (!homePlayer || !awayPlayer) return;

                const score = game.legs_home > game.legs_away ? 1 : (game.legs_home < game.legs_away ? 0 : 0.5);
                const [newHomeElo, newAwayElo] = updateElo(homePlayer.elo, awayPlayer.elo, score);
                homePlayer.elo = newHomeElo;
                awayPlayer.elo = newAwayElo;
            } else if (game.type === 'doubles') {
                if (!game.homePair || !game.awayPair) return;
                const homePair = game.homePair.map(id => playersMap.get(id)!);
                const awayPair = game.awayPair.map(id => playersMap.get(id)!);
                if (homePair.some(p => !p) || awayPair.some(p => !p)) return;
                
                const homeEloAvg = homePair.reduce((sum, p) => sum + p.elo, 0) / homePair.length;
                const awayEloAvg = awayPair.reduce((sum, p) => sum + p.elo, 0) / awayPair.length;
                
                const score = game.legs_home > game.legs_away ? 1 : (game.legs_home < game.legs_away ? 0 : 0.5);
                const [newHomeEloAvg, newAwayEloAvg] = updateElo(homeEloAvg, awayEloAvg, score);
                
                const homeEloDiff = newHomeEloAvg - homeEloAvg;
                const awayEloDiff = newAwayEloAvg - awayEloAvg;

                homePair.forEach(p => p.elo = Math.round(p.elo + homeEloDiff));
                awayPair.forEach(p => p.elo = Math.round(p.elo + awayEloDiff));
            }
        });
    });

    return Array.from(playersMap.values());
};

export const calculatePlayerEloHistory = (playerId: string, allMatches: Match[], allPlayers: Player[]): EloHistoryPoint[] => {
    const playersMap = new Map<string, Player>(allPlayers.map(p => [p.id, { ...p, elo: 1500 }]));
    const initialPlayerState = playersMap.get(playerId)!;
    const history: EloHistoryPoint[] = [{ date: 'Start', elo: 1500 }];

    const sortedMatches = [...allMatches]
        .filter(m => !m.isUpcoming && m.games && m.games.length > 0)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime() || a.timestamp - b.timestamp);

    sortedMatches.forEach(match => {
        let playerWasInMatch = false;
        let opponentName: string | undefined;
        let result: string | undefined;

        (match.games || []).forEach(game => {
            const isParticipant = (game.type === 'singles' && (game.homePlayerId === playerId || game.awayPlayerId === playerId)) ||
                                  (game.type === 'doubles' && (game.homePair?.includes(playerId) || game.awayPair?.includes(playerId)));
            
            if (isParticipant) {
                playerWasInMatch = true;
                if(game.type === 'singles'){
                    const isHome = game.homePlayerId === playerId;
                    const opponentId = isHome ? game.awayPlayerId! : game.homePlayerId!;
                    opponentName = playersMap.get(opponentId)?.name || 'Unknown';
                    const playerLegs = isHome ? game.legs_home : game.legs_away;
                    const opponentLegs = isHome ? game.legs_away : game.legs_home;
                    result = `${playerLegs > opponentLegs ? 'W' : 'L'} ${playerLegs}-${opponentLegs}`;
                }
            }

            if (game.type === 'singles') {
                const homePlayer = playersMap.get(game.homePlayerId!);
                const awayPlayer = playersMap.get(game.awayPlayerId!);
                if (!homePlayer || !awayPlayer) return;

                const score = game.legs_home > game.legs_away ? 1 : (game.legs_home < game.legs_away ? 0 : 0.5);
                const [newHomeElo, newAwayElo] = updateElo(homePlayer.elo, awayPlayer.elo, score);
                homePlayer.elo = newHomeElo;
                awayPlayer.elo = newAwayElo;
            } else if (game.type === 'doubles' && game.homePair && game.awayPair) {
                const homePair = game.homePair.map(id => playersMap.get(id)!);
                const awayPair = game.awayPair.map(id => playersMap.get(id)!);
                if (homePair.some(p => !p) || awayPair.some(p => !p)) return;
                
                const homeEloAvg = homePair.reduce((sum, p) => sum + p.elo, 0) / homePair.length;
                const awayEloAvg = awayPair.reduce((sum, p) => sum + p.elo, 0) / awayPair.length;
                
                const score = game.legs_home > game.legs_away ? 1 : (game.legs_home < game.legs_away ? 0 : 0.5);
                const [newHomeEloAvg, newAwayEloAvg] = updateElo(homeEloAvg, awayEloAvg, score);
                
                const homeEloDiff = newHomeEloAvg - homeEloAvg;
                const awayEloDiff = newAwayEloAvg - awayEloAvg;

                homePair.forEach(p => p.elo = Math.round(p.elo + homeEloDiff));
                awayPair.forEach(p => p.elo = Math.round(p.elo + awayEloDiff));
            }
        });
        
        if (playerWasInMatch) {
            const playerElo = playersMap.get(playerId)?.elo || 1500;
            const lastEntry = history[history.length - 1];
            if (lastEntry && lastEntry.date === match.date) {
                lastEntry.elo = playerElo;
                lastEntry.opponent = opponentName; // Overwrite with last game of the day
                lastEntry.result = result;
            } else {
                history.push({ date: match.date, elo: playerElo, matchId: match.id, opponent: opponentName, result });
            }
        }
    });
    return history;
};

export const getEloChangesForMatch = (match: Match, allMatches: Match[], allPlayers: Player[]): { playerId: string; playerName: string; eloBefore: number; eloAfter: number; change: number }[] => {
    const matchTimestamp = match.timestamp || new Date(match.date).getTime();
    const matchesBefore = allMatches.filter(m => {
        const mTimestamp = m.timestamp || new Date(m.date).getTime();
        return mTimestamp < matchTimestamp;
    });

    const playersWithEloBefore = recalculatePlayerElos(matchesBefore, allPlayers);
    const playersWithEloAfter = recalculatePlayerElos([...matchesBefore, match], allPlayers);

    const eloBeforeMap = new Map(playersWithEloBefore.map(p => [p.id, p.elo]));
    const eloAfterMap = new Map(playersWithEloAfter.map(p => [p.id, p.elo]));
    const allPlayersMap = new Map(allPlayers.map(p => [p.id, p.name]));

    const participantIds = new Set<string>();
    (match.games || []).forEach(g => {
        if(g.type === 'singles') {
            participantIds.add(g.homePlayerId!);
            participantIds.add(g.awayPlayerId!);
        } else {
            g.homePair?.forEach(id => participantIds.add(id));
            g.awayPair?.forEach(id => participantIds.add(id));
        }
    });

    return Array.from(participantIds).map(playerId => {
        const eloBefore = eloBeforeMap.get(playerId) || 1500;
        const eloAfter = eloAfterMap.get(playerId) || eloBefore;
        return {
            playerId,
            playerName: allPlayersMap.get(playerId) || 'Unknown',
            eloBefore,
            eloAfter,
            change: eloAfter - eloBefore
        };
    }).sort((a,b) => b.change - a.change);
};

export const getHotPlayers = (matches: Match[], allPlayers: Player[], days: number = 7): { playerId: string, name: string, eloChange: number, currentElo: number }[] => {
    const timeLimit = Date.now() - days * 24 * 60 * 60 * 1000;
    const matchesBefore = matches.filter(m => new Date(m.date).getTime() < timeLimit);
    
    const elosBefore = recalculatePlayerElos(matchesBefore, allPlayers);
    const currentElos = recalculatePlayerElos(matches, allPlayers);

    const elosBeforeMap = new Map(elosBefore.map(p => [p.id, p.elo]));
    
    return currentElos.map(player => {
        const eloBefore = elosBeforeMap.get(player.id) || 1500;
        return {
            playerId: player.id,
            name: player.name,
            eloChange: player.elo - eloBefore,
            currentElo: player.elo,
        }
    }).filter(p => p.eloChange !== 0)
      .sort((a, b) => b.eloChange - a.eloChange);
};

export const calculatePlayerStreaks = (playerId: string, matches: Match[]): { type: 'win' | 'loss', count: number } | null => {
    const playerGames = matches
        .flatMap(m => m.games?.map(g => ({ ...g, date: m.date })) || [])
        .filter(g => (g.homePlayerId === playerId || g.awayPlayerId === playerId || g.homePair?.includes(playerId) || g.awayPair?.includes(playerId)))
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    if (playerGames.length === 0) return null;

    const firstGame = playerGames[0];
    const isHome = firstGame.homePlayerId === playerId || firstGame.homePair?.includes(playerId);
    const lastResultWon = isHome ? firstGame.legs_home > firstGame.legs_away : firstGame.legs_away > firstGame.legs_home;
    
    let streakCount = 0;
    for (const game of playerGames) {
        const isHomeInGame = game.homePlayerId === playerId || game.homePair?.includes(playerId);
        const gameWon = isHomeInGame ? game.legs_home > game.legs_away : game.legs_away > game.legs_home;
        if (gameWon === lastResultWon) {
            streakCount++;
        } else {
            break;
        }
    }

    return {
        type: lastResultWon ? 'win' : 'loss',
        count: streakCount,
    };
};

export const analyzeDoublesPairs = (teamId: string, matches: Match[], players: Player[]): DoublesPairStat[] => {
    const playersMap = new Map(players.map(p => [p.id, p]));
    const pairStats = new Map<string, { pair: [string, string], played: number, wins: number }>();

    const teamMatches = matches.filter(m => m.homeTeamId === teamId || m.awayTeamId === teamId);

    teamMatches.forEach(match => {
        const isHome = match.homeTeamId === teamId;
        (match.games || []).filter(g => g.type === 'doubles').forEach(game => {
            const teamPair = isHome ? game.homePair : game.awayPair;
            if (!teamPair || teamPair.length !== 2) return;

            // Sort to create a canonical key for the pair
            const sortedPair = [...teamPair].sort() as [string, string];
            const pairKey = sortedPair.join('-');
            
            const stats = pairStats.get(pairKey) || { pair: sortedPair, played: 0, wins: 0 };
            stats.played++;
            
            const won = isHome ? game.legs_home > game.legs_away : game.legs_away > game.legs_home;
            if (won) {
                stats.wins++;
            }
            pairStats.set(pairKey, stats);
        });
    });

    return Array.from(pairStats.values()).map(stat => {
        const losses = stat.played - stat.wins;
        const player1 = playersMap.get(stat.pair[0]);
        const player2 = playersMap.get(stat.pair[1]);
        return {
            ...stat,
            pairNames: [player1?.name || '?', player2?.name || '?'] as [string, string],
            losses,
            winRate: stat.played > 0 ? (stat.wins / stat.played) * 100 : 0,
            isMixed: player1?.gender !== player2?.gender,
        };
    }).sort((a,b) => b.winRate - a.winRate || b.played - a.played);
};

export const findBiggestSinglesUpset = (matches: Match[], players: Player[], days = 7): SinglesUpset | null => {
    const playersMap = new Map(players.map(p => [p.id, p]));
    const timeLimit = Date.now() - days * 24 * 60 * 60 * 1000;
    
    const recentMatches = matches.filter(m => new Date(m.date).getTime() >= timeLimit && m.games && m.games.length > 0);
    
    let biggestUpset: SinglesUpset | null = null;

    recentMatches.forEach(match => {
        const games = match.games || [];
        games.filter(g => g.type === 'singles').forEach(game => {
            const homePlayer = playersMap.get(game.homePlayerId!);
            const awayPlayer = playersMap.get(game.awayPlayerId!);
            if(!homePlayer || !awayPlayer) return;

            const homeWon = game.legs_home > game.legs_away;
            const winner = homeWon ? homePlayer : awayPlayer;
            const loser = homeWon ? awayPlayer : homePlayer;

            if (winner.elo < loser.elo) {
                const eloDiff = loser.elo - winner.elo;
                if (!biggestUpset || eloDiff > biggestUpset.eloDiff) {
                    biggestUpset = { match, player: winner, opponent: loser, eloDiff };
                }
            }
        });
    });

    return biggestUpset;
};

export const getWeeklyTopPerformers = (matches: Match[], players: Player[], days = 7): WeeklyAwardWinners => {
    const timeLimit = Date.now() - days * 24 * 60 * 60 * 1000;
    const recentMatches = matches.filter(m => new Date(m.date).getTime() >= timeLimit);

    // MVP
    const hotPlayers = getHotPlayers(matches, players, days);
    const mvp = hotPlayers.length > 0 ? { player: players.find(p => p.id === hotPlayers[0].playerId)!, eloChange: hotPlayers[0].eloChange } : null;

    // Sharpshooter
    const legDiffs = new Map<string, number>();
    recentMatches.forEach(match => {
        (match.games || []).filter(g => g.type === 'singles').forEach(game => {
            legDiffs.set(game.homePlayerId!, (legDiffs.get(game.homePlayerId!) || 0) + (game.legs_home - game.legs_away));
            legDiffs.set(game.awayPlayerId!, (legDiffs.get(game.awayPlayerId!) || 0) + (game.legs_away - game.legs_home));
        });
    });

    let topSharpshooter: { player: Player, legDiff: number } | null = null;
    if (legDiffs.size > 0) {
        const sortedDiffs = [...legDiffs.entries()].sort((a, b) => b[1] - a[1]);
        const sharpshooterId = sortedDiffs[0][0];
        topSharpshooter = { player: players.find(p => p.id === sharpshooterId)!, legDiff: sortedDiffs[0][1] };
    }

    // On Fire
    let topOnFire: { player: Player, streak: number } | null = null;
    players.forEach(player => {
        const streak = calculatePlayerStreaks(player.id, matches);
        if (streak && streak.type === 'win' && streak.count >= 3) {
            if (!topOnFire || streak.count > topOnFire.streak) {
                topOnFire = { player, streak: streak.count };
            }
        }
    });
    
    return { mvp, sharpshooter: topSharpshooter, onFire: topOnFire };
}

export const calculateTeamPowerRankings = (matches: Match[], teams: Team[], players: Player[]): PowerRanking[] => {
    const timeLimit = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const matchesBeforeLastWeek = matches.filter(m => new Date(m.date).getTime() < timeLimit);

    const calculateRankings = (relevantMatches: Match[], relevantTeams: Team[], relevantPlayers: Player[]): Map<string, number> => {
        const currentElos = recalculatePlayerElos(relevantMatches, relevantPlayers);
        
        const rankings = relevantTeams.map(team => {
            const teamPlayers = currentElos.filter(p => p.teamId === team.id).sort((a,b) => b.elo - a.elo).slice(0, 4);
            const avgElo = teamPlayers.length > 0 ? teamPlayers.reduce((sum, p) => sum + p.elo, 0) / teamPlayers.length : 1500;
            // Use the points directly from the passed-in team objects, which are the source of truth.
            const points = team.points;
            const powerScore = (points * 1000) + avgElo; // Prioritize points, use ELO as tie-breaker
            return { teamId: team.id, powerScore };
        });

        rankings.sort((a, b) => b.powerScore - a.powerScore);
        return new Map(rankings.map((r, index) => [r.teamId, index + 1]));
    };

    const currentRanksMap = calculateRankings(matches, teams, players);
    const lastWeekRanksMap = calculateRankings(matchesBeforeLastWeek, teams, players);

    // Build the final result using the original `teams` array to ensure point consistency.
    const powerRankings: PowerRanking[] = teams.map(team => {
        const currentRank = currentRanksMap.get(team.id) || 0;
        const lastWeekRank = lastWeekRanksMap.get(team.id) || currentRank; // Assume same rank if not present before
        return {
            team, // This uses the original team object, with its correct points.
            rank: currentRank,
            rankChange: lastWeekRank - currentRank, // e.g. 2 - 1 = +1 (moved up)
        };
    });
    
    // Sort the final list by the calculated rank to ensure visual order matches the rank number.
    return powerRankings.sort((a, b) => a.rank - b.rank);
};


export const calculateTeamEloHistory = (teamId: string, allMatches: Match[], allPlayers: Player[], numTopPlayers: number = 4): TeamEloHistoryPoint[] => {
    const playersMap = new Map<string, Player>(allPlayers.map(p => [p.id, { ...p, elo: 1500 }]));
    const history: TeamEloHistoryPoint[] = [{ date: 'Start', elo: 1500 }];

    const sortedMatches = [...allMatches]
        .filter(m => !m.isUpcoming && m.games && m.games.length > 0)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime() || a.timestamp - b.timestamp);
    
    const teamPlayerIds = allPlayers.filter(p => p.teamId === teamId).map(p => p.id);

    sortedMatches.forEach(match => {
         (match.games || []).forEach(game => {
            if (game.type === 'singles') {
                const homePlayer = playersMap.get(game.homePlayerId!);
                const awayPlayer = playersMap.get(game.awayPlayerId!);
                if (!homePlayer || !awayPlayer) return;

                const score = game.legs_home > game.legs_away ? 1 : (game.legs_home < game.legs_away ? 0 : 0.5);
                const [newHomeElo, newAwayElo] = updateElo(homePlayer.elo, awayPlayer.elo, score);
                homePlayer.elo = newHomeElo;
                awayPlayer.elo = newAwayElo;
            } else if (game.type === 'doubles' && game.homePair && game.awayPair) {
                const homePair = game.homePair.map(id => playersMap.get(id)!);
                const awayPair = game.awayPair.map(id => playersMap.get(id)!);
                if (homePair.some(p => !p) || awayPair.some(p => !p)) return;
                
                const homeEloAvg = homePair.reduce((sum, p) => sum + p.elo, 0) / homePair.length;
                const awayEloAvg = awayPair.reduce((sum, p) => sum + p.elo, 0) / awayPair.length;
                
                const score = game.legs_home > game.legs_away ? 1 : (game.legs_home < game.legs_away ? 0 : 0.5);
                const [newHomeEloAvg, newAwayEloAvg] = updateElo(homeEloAvg, awayEloAvg, score);
                
                const homeEloDiff = newHomeEloAvg - homeEloAvg;
                const awayEloDiff = newAwayEloAvg - awayEloAvg;

                homePair.forEach(p => p.elo = Math.round(p.elo + homeEloDiff));
                awayPair.forEach(p => p.elo = Math.round(p.elo + awayEloDiff));
            }
        });

        const teamPlayers = teamPlayerIds.map(id => playersMap.get(id)!);
        const topPlayers = teamPlayers.sort((a, b) => b.elo - a.elo).slice(0, numTopPlayers);
        
        if (topPlayers.length > 0) {
            const avgElo = Math.round(topPlayers.reduce((sum, p) => sum + p.elo, 0) / topPlayers.length);
            const lastEntry = history[history.length - 1];
            if (lastEntry && lastEntry.date === match.date) {
                lastEntry.elo = avgElo;
            } else {
                history.push({ date: match.date, elo: avgElo });
            }
        }
    });
    return history;
};

export const generateLineupSuggestions = (
    teamId: string,
    opponentId: string,
    allMatches: Match[],
    allPlayers: Player[]
) => {
    // Inner function to generate a single team's most frequent lineup
    const generateLineup = (forTeamId: string) => {
        const playersOnTeam = allPlayers.filter(p => p.teamId === forTeamId);
        const teamMatches = allMatches.filter(m => !m.isUpcoming && (m.homeTeamId === forTeamId || m.awayTeamId === forTeamId));
        const playersMap = new Map(playersOnTeam.map(p => [p.id, p]));

        const positionalCounts = new Map<string, Map<string, number>>(); // pos -> playerId -> count
        const doublesCounts = new Map<string, Map<string, number>>(); // pos -> pairKey -> count
        const positionKeys = ['S1', 'S2', 'S3', 'S4', 'D1', 'D2', 'S5', 'S6', 'S7', 'S8'];

        positionKeys.forEach(pos => {
            if (pos.startsWith('S')) positionalCounts.set(pos, new Map());
            else doublesCounts.set(pos, new Map());
        });

        teamMatches.forEach(match => {
            const isHome = match.homeTeamId === forTeamId;
            let singlesCounter = 0;
            let doublesCounter = 0;

            (match.games || []).forEach((game) => {
                if (game.type === 'singles') {
                    singlesCounter++;
                    const posKey = `S${singlesCounter}`;
                    if (positionalCounts.has(posKey)) {
                        const playerId = isHome ? game.homePlayerId! : game.awayPlayerId!;
                        if (playersMap.has(playerId)) {
                            const counts = positionalCounts.get(posKey)!;
                            counts.set(playerId, (counts.get(playerId) || 0) + 1);
                        }
                    }
                } else if (game.type === 'doubles') {
                    doublesCounter++;
                    const posKey = `D${doublesCounter}`;
                    if (doublesCounts.has(posKey)) {
                        const pairIds = isHome ? game.homePair : game.awayPair;
                        if (pairIds && pairIds.length === 2 && pairIds.every(id => playersMap.has(id))) {
                            const pairKey = pairIds.sort().join('-');
                            const counts = doublesCounts.get(posKey)!;
                            counts.set(pairKey, (counts.get(pairKey) || 0) + 1);
                        }
                    }
                }
            });
        });

        const candidates: { type: 'single' | 'double', id: string, position: string, count: number }[] = [];
        positionalCounts.forEach((playerMap, position) => {
            playerMap.forEach((count, playerId) => candidates.push({ type: 'single', id: playerId, position, count }));
        });
        doublesCounts.forEach((pairMap, position) => {
            pairMap.forEach((count, pairKey) => candidates.push({ type: 'double', id: pairKey, position, count }));
        });

        candidates.sort((a, b) => b.count - a.count);

        const lineup: { [key: string]: any } = {};
        const assignedB1 = new Set<string>();
        const assignedB2 = new Set<string>();
        const assignedD = new Set<string>();

        for (const candidate of candidates) {
            if (lineup[candidate.position]) continue;

            if (candidate.type === 'single') {
                const blockSet = ['S1', 'S2', 'S3', 'S4'].includes(candidate.position) ? assignedB1 : assignedB2;
                if (!blockSet.has(candidate.id)) {
                    lineup[candidate.position] = playersMap.get(candidate.id);
                    blockSet.add(candidate.id);
                }
            } else if (candidate.type === 'double') {
                const [p1Id, p2Id] = candidate.id.split('-');
                if (!assignedD.has(p1Id) && !assignedD.has(p2Id)) {
                    const pair = [playersMap.get(p1Id), playersMap.get(p2Id)].filter(Boolean);
                    if (pair.length === 2) {
                       lineup[candidate.position] = pair;
                       assignedD.add(p1Id);
                       assignedD.add(p2Id);
                    }
                }
            }
        }
        return lineup;
    };
    
    // Generate both lineups
    const recommended = generateLineup(teamId);
    const predicted = generateLineup(opponentId);

    // Create the final matchups structure with win probabilities
    const matchups: { [key: string]: any } = {};
    const positionKeys = ['S1', 'S2', 'S3', 'S4', 'D1', 'D2', 'S5', 'S6', 'S7', 'S8'];

    positionKeys.forEach(pos => {
        const homePlayerOrPair = recommended[pos];
        const awayPlayerOrPair = predicted[pos];
        let winChance: number | null = null;

        if (pos.startsWith('S')) { // Singles
            const homePlayer = homePlayerOrPair as Player | undefined;
            const awayPlayer = awayPlayerOrPair as Player | undefined;
            if (homePlayer && awayPlayer) {
                const expectedScore = calculateExpectedScore(homePlayer.elo, awayPlayer.elo);
                winChance = Math.round(expectedScore * 100);
            }
            matchups[pos] = { home: homePlayer, away: awayPlayer, winChance };
        } else { // Doubles
            const homePair = homePlayerOrPair as Player[] | undefined;
            const awayPair = awayPlayerOrPair as Player[] | undefined;
            if (homePair && homePair.length === 2 && awayPair && awayPair.length === 2) {
                 const homeEloAvg = homePair.reduce((sum, p) => sum + p.elo, 0) / 2;
                 const awayEloAvg = awayPair.reduce((sum, p) => sum + p.elo, 0) / 2;
                 const expectedScore = calculateExpectedScore(homeEloAvg, awayEloAvg);
                 winChance = Math.round(expectedScore * 100);
            }
            matchups[pos] = { home: homePair, away: awayPair, winChance };
        }
    });

    return { matchups };
};