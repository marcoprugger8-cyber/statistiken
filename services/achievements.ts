import { Player, Match, Achievement } from '../types';
import { AwardIcon, ZapIcon, TrophyIcon, CheckCircleIcon } from '../components/icons';

const ALL_ACHIEVEMENTS: Omit<Achievement, 'id'>[] = [
    {
        name: "Hot Streak",
        description: "Win 5 singles games in a row.",
        icon: ZapIcon,
    },
    {
        name: "Giant Killer",
        description: "Defeat an opponent with 100+ more ELO.",
        icon: TrophyIcon,
    },
    {
        name: "Flawless Victory",
        description: "Win a singles game 3-0.",
        icon: CheckCircleIcon,
    },
    {
        name: "Clutch Player",
        description: "Win a deciding leg (3-2) in a singles game.",
        icon: AwardIcon,
    }
];

export const getAchievementsForPlayer = (player: Player, matches: Match[], allPlayers: Player[]): Achievement[] => {
    const playerAchievements: Achievement[] = [];
    if (!player) return [];

    const playersMap = new Map<string, Player>(allPlayers.map(p => [p.id, p]));

    const playerGames = matches
        .flatMap(m => m.games?.map(g => ({ ...g, date: m.date })) || [])
        .filter(g => g.type === 'singles' && (g.homePlayerId === player.id || g.awayPlayerId === player.id))
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    let consecutiveWins = 0;
    let hasHotStreak = false;
    let hasGiantKiller = false;
    let hasFlawless = false;
    let hasClutch = false;

    for (const game of playerGames) {
        const isHome = game.homePlayerId === player.id;
        const opponentId = isHome ? game.awayPlayerId! : game.homePlayerId!;
        const opponent = playersMap.get(opponentId);
        const playerScore = isHome ? game.legs_home : game.legs_away;
        const opponentScore = isHome ? game.legs_away : game.legs_home;
        
        if (playerScore > opponentScore) {
            consecutiveWins++;
            if (consecutiveWins >= 5 && !hasHotStreak) {
                playerAchievements.push({ id: 'hot_streak', ...ALL_ACHIEVEMENTS[0] });
                hasHotStreak = true;
            }
            if (opponent && player.elo - opponent.elo < -100 && !hasGiantKiller) {
                 playerAchievements.push({ id: 'giant_killer', ...ALL_ACHIEVEMENTS[1] });
                 hasGiantKiller = true;
            }
            if (playerScore === 3 && opponentScore === 0 && !hasFlawless) {
                 playerAchievements.push({ id: 'flawless', ...ALL_ACHIEVEMENTS[2] });
                 hasFlawless = true;
            }
            if (playerScore === 3 && opponentScore === 2 && !hasClutch) {
                playerAchievements.push({ id: 'clutch', ...ALL_ACHIEVEMENTS[3] });
                hasClutch = true;
            }
        } else {
            consecutiveWins = 0;
        }
    }

    return playerAchievements;
};
