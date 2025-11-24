import React from 'react';

export interface H2HStat {
  opponentId: string;
  opponentName: string;
  played: number;
  wins: number;
  losses: number;
  winRate: number;
  legDiff: number;
}

export interface Team {
    id: string;
    name: string;
    points: number;
}

export interface Player {
    id:string;
    name: string;
    teamId: string;
    elo: number;
    gender?: 'male' | 'female' | 'unknown';
    avatar?: string; // base64 string
    aiAnalysis?: {
        text: string;
        timestamp: number;
    };
}

export interface Game {
    type: 'singles' | 'doubles';
    homePlayerId?: string;
    awayPlayerId?: string;
    homePair?: string[];
    awayPair?: string[];
    legs_home: number;
    legs_away: number;
}

export interface Match {
    id: string;
    date: string; // YYYY-MM-DD
    homeTeamId: string;
    awayTeamId: string;
    legs_home?: number;
    legs_away?: number;
    games: Game[];
    importSource: string;
    timestamp: number;
    isUpcoming?: boolean;
}

export interface ProcessedImport {
    matches: Match[];
    reviewItems: ReviewItem[];
}

export interface ProcessedTableImport {
    teams: Partial<Team>[];
}

export interface ReviewItem {
    id: string;
    reason: string;
    matchData: Match;
    originalFileName: string;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: React.FC<React.SVGProps<SVGSVGElement>>;
}

export interface AppState {
    teams: Team[];
    players: Player[];
    matches: Match[];
    reviewItems: ReviewItem[];
    isTableUploaded: boolean;
    upcomingMatches: Match[];
    favoritedTeamId?: string | null;
}

export interface DoublesPairStat {
    pair: [string, string];
    pairNames: [string, string];
    played: number;
    wins: number;
    losses: number;
    winRate: number;
    isMixed?: boolean;
}

export interface SinglesUpset {
    match: Match;
    player: Player;
    opponent: Player;
    eloDiff: number;
}

export interface WeeklyAwardWinners {
    mvp: { player: Player, eloChange: number } | null;
    sharpshooter: { player: Player, legDiff: number } | null;
    onFire: { player: Player, streak: number } | null;
}

export interface PowerRanking {
    team: Team;
    rank: number;
    rankChange: number; // Positive for up, negative for down, 0 for same
}

export interface EloHistoryPoint {
    date: string;
    elo: number;
    matchId?: string;
    opponent?: string;
    result?: string;
}

export interface TeamEloHistoryPoint {
    date: string;
    elo: number;
}

export const DataContext = React.createContext<{
    teams: Team[];
    players: Player[];
    matches: Match[];
    reviewItems: ReviewItem[];
    upcomingMatches: Match[];
    favoritedTeamId: string | null;
    setFavoritedTeamId: (id: string | null) => void;
    updateData: (newMatches: Match[], newReviewItems: ReviewItem[]) => void;
    updateReviewItem: (updatedItem: ReviewItem) => void;
    approveReviewItem: (itemId: string) => void;
    navigate: (path: string) => void;
    handleDeleteImportSource: (source: string) => void;
    updateMatch: (updatedMatch: Match) => void;
    deleteMatch: (matchId: string) => void;
    updatePlayer: (updatedPlayer: Player) => void;
    updateTeam: (updatedTeam: Team) => void;
}>({
    teams: [],
    players: [],
    matches: [],
    reviewItems: [],
    upcomingMatches: [],
    favoritedTeamId: null,
    setFavoritedTeamId: () => {},
    updateData: () => {},
    updateReviewItem: () => {},
    approveReviewItem: () => {},
    navigate: () => {},
    handleDeleteImportSource: () => {},
    updateMatch: () => {},
    deleteMatch: () => {},
    updatePlayer: () => {},
    updateTeam: () => {},
});