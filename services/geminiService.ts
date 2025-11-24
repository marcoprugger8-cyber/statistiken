

import { GoogleGenAI, Type } from "@google/genai";
import { Match, ProcessedImport, ReviewItem, ProcessedTableImport, Team, Player, Game } from '../types';
import { API_KEY } from '../config';

const fileToGenerativePart = async (file: File) => {
  const base64EncodedData = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.readAsDataURL(file);
  });
  return {
    inlineData: {
      data: base64EncodedData,
      mimeType: file.type,
    },
  };
};

/**
 * Parses a JSON string that might be wrapped in markdown code fences or have leading/trailing text.
 * @param jsonString The raw string response from the AI model.
 * @returns The parsed JSON object.
 */
const parseJsonResponse = <T>(jsonString: string): T => {
    try {
        // First, try to parse directly in case the format is perfect.
        return JSON.parse(jsonString) as T;
    } catch (e) {
        // If it fails, attempt to clean the string.
        console.warn("Direct JSON parsing failed, attempting to clean response string.", e);
        
        let cleanedString = jsonString;

        // Remove markdown code fences (` ```json ... ``` ` or ` ``` ... ``` `)
        const codeBlockMatch = /```(?:json)?\s*([\s\S]*?)\s*```/.exec(cleanedString);
        if (codeBlockMatch && codeBlockMatch[1]) {
            cleanedString = codeBlockMatch[1];
        }

        // Find the start of the JSON object/array
        const startIndex = cleanedString.indexOf('{');
        const startArrayIndex = cleanedString.indexOf('[');
        
        let actualStartIndex = -1;

        if (startIndex !== -1 && startArrayIndex !== -1) {
            actualStartIndex = Math.min(startIndex, startArrayIndex);
        } else if (startIndex !== -1) {
            actualStartIndex = startIndex;
        } else {
            actualStartIndex = startArrayIndex;
        }

        if (actualStartIndex === -1) {
            throw new Error("Invalid response format: Could not find start of JSON object or array.");
        }

        // Find the end of the JSON object/array
        const lastBrace = cleanedString.lastIndexOf('}');
        const lastBracket = cleanedString.lastIndexOf(']');
        const actualEndIndex = Math.max(lastBrace, lastBracket);

        if (actualEndIndex === -1) {
             throw new Error("Invalid response format: Could not find end of JSON object or array.");
        }

        const finalJsonString = cleanedString.substring(actualStartIndex, actualEndIndex + 1);
        
        // Try parsing the cleaned string
        try {
            return JSON.parse(finalJsonString) as T;
        } catch (finalError) {
             console.error("Failed to parse even after cleaning the string:", finalJsonString);
             throw new Error(`Failed to parse AI response. Raw response: ${jsonString}. Error: ${finalError}`);
        }
    }
}


// FIX: Removed markdown bolding and quoted schema keys to avoid confusing the TypeScript parser.
const PROMPT_TABLE = `
You are an expert OCR and data extraction agent for dart league tables. Analyze the provided image of a league standings table. Your task is to extract all teams listed and their corresponding points.

Follow these rules strictly:
1.  "JSON Structure": Your entire response MUST be a single JSON object with one key: "teams".
    - "teams": An array of Team objects you have extracted.
2.  "Team Object Schema": Each object in the "teams" array must follow this schema:
    - "name": (string) The full name of the team.
    - "points": (number) The total points the team has. This is the most important value to find for each team.
3.  "Data Extraction Logic":
    - Scan the table for columns that typically represent "Team Name" and "Points" (might be labeled "Punkte", "Pts", etc.).
    - For each row, extract the team name and its points.
    - If you cannot find a points column, return an empty array for "teams".
4.  "Normalization":
    - "Team Names": Trim whitespace and use Title Case. CRITICAL: If a team name ends with a Roman numeral (e.g., I, II, III), convert it to an Arabic numeral (1, 2, 3). For example, "DC Darter II" must become "DC Darter 2".
5.  "Empty Response": If no valid team data can be extracted, return an empty JSON object: {"teams": []}.
6.  "Critical": Do not include any explanatory text, markdown formatting, or anything outside of the main JSON object. Your response must be parsable with JSON.parse().
`;

// FIX: Added explicit rules for handling "Lastname, Firstname" format and identifying singles games to fix major data extraction errors.
const PROMPT_MATCHES = `
You are an expert OCR and data extraction agent for German dart league match reports. Your task is to analyze an image of a match report and extract the data according to very specific rules.

IMPORTANT: First, determine the document type. A "Match Report" shows a single, completed match with player names and individual game scores (e.g., 3:1, 3:2). A "Fixture List" shows multiple future matches with dates but NO individual game scores.

IF THE IMAGE IS A FIXTURE LIST AND NOT A COMPLETED MATCH REPORT:
- You MUST create a single item in the "reviewItems" array.
- The "reason" for the review item MUST be exactly: "This appears to be a list of upcoming fixtures. Please use the 'Upload Fixtures' option instead."
- The "matchData" object within the review item can contain placeholder data (e.g., 'Team A' vs 'Team B').
- The "matches" array MUST be empty.
- Stop here and do not proceed with the rules below.

IF THE IMAGE IS A MATCH REPORT, proceed with the following extraction rules:

League Rules - Read Carefully:
1.  A "team match" is between a Home Team and an Away Team.
2.  A team match ideally consists of 10 individual games (singles or doubles).
3.  An individual "game" is won by the first player/pair to win 3 legs. The score for a single game will look like 3:0, 3:1, or 3:2.
4.  The winner of an individual game earns 1 point for their team for the overall team match.
5.  The top-level score for the team match represents the total number of games won. The final score will be between 10:0 and 5:5 (e.g., 6:4).

Your Task & JSON Output Rules:
1.  "JSON Structure": Your entire response MUST be a single JSON object with two keys: "matches" and "reviewItems".
    - "matches": An array of successfully parsed Match objects (only if confidence is high).
    - "reviewItems": An array for matches where you have low confidence or find inconsistencies.
2.  "Match Object Schema":
    - "id": (string) A temporary unique ID.
    - "date": (string) The date of the match in YYYY-MM-DD format.
    - "homeTeamId": (string) The name of the home team. Be precise with the name.
    - "awayTeamId": (string) The name of the away team. Be precise with the name.
    - "legs_home": (number) Total games won by the home team (e.g., 6).
    - "legs_away": (number) Total games won by the away team (e.g., 4).
    - "games": (array) An array of all individual game objects you can find.
        - "type": (string) "singles" or "doubles".
        - "homePlayerId" / "homePair": (string / array of string) Name(s) of home player(s). Be precise with names.
        - "awayPlayerId" / "awayPair": (string / array of string) Name(s) of away player(s). Be precise with names.
        - "legs_home": (number) Legs won by home player/pair in this specific game (e.g., 3).
        - "legs_away": (number) Legs won by away player/pair in this specific game (e.g., 2).
    - "importSource": (string) Leave empty.
    - "timestamp": (number) Use 0.
3.  "Review Item Schema": If uncertain, use this schema:
    - "id": (string) A temporary unique ID.
    - "reason": (string) A brief explanation (e.g., "Score mismatch: 6-4 reported, but game wins calculate to 5-4.", "Only found 8 of 10 games.").
    - "matchData": (object) Your best attempt at the Match object.
    - "originalFileName": (string) Leave empty.
4.  "Extraction & Verification Logic (Crucial!)":
    - Step 1: Your primary goal is to extract ALL VISIBLE individual games and their leg scores. This includes both singles and doubles games.
    - Step 2: For each game, determine the winner (the one with 3 legs).
    - Step 3: Count the total number of games won by the home team and away team based on the games you extracted.
    - Step 4 (Verification):
        - If the number of games you found is NOT 10, OR if the calculated game wins from Step 3 do NOT match the main score reported at the top of the sheet, you MUST place the entire result in the "reviewItems" array.
        - In the "reason" field, explain the discrepancy (e.g., "Only found 9 games", "Score mismatch").
        - Even if putting it in review, you MUST still provide your best effort at extracting all the data in the "matchData" field. DO NOT return an empty "matches" array if you can extract partial data. The goal is to avoid data loss.
    - Game Type Identification: A game is "singles" if it involves one player against another. A game is "doubles" if it involves a pair of players against another pair.
    - Doubles Detection: Recognize pairs using patterns like "Player A & Player B", "Player A / Player B", or two names in one cell.
5.  "Normalization":
    - "Player Names": Player names may be written as "Lastname, Firstname". You MUST reformat these to "Firstname Lastname".
    - "Team Names": If a team name ends with a Roman numeral (e.g., I, II, III), convert it to an Arabic numeral (1, 2, 3). For example, "Team Name II" must become "Team Name 2".
    - "General": Trim all whitespace from names and use Title Case.
6.  "Empty Response": Only if the image is completely unreadable, return \`{"matches": [], "reviewItems": []}\`.
7.  "Critical": Your response must be ONLY the JSON object, nothing else.
`;

const PROMPT_FIXTURES = `
You are an expert OCR agent for dart league fixture lists. Your task is to analyze an image of a schedule or list of upcoming matches and extract the fixtures.

Follow these rules strictly:
1.  "JSON Structure": Your entire response MUST be a single JSON object with one key: "matches".
    - "matches": An array of Match objects you have extracted.
2.  "Match Object Schema": Each object in the "matches" array must follow this schema:
    - "date": (string) The date of the match in YYYY-MM-DD format.
    - "homeTeamId": (string) The full name of the home team (usually the one listed first).
    - "awayTeamId": (string) The full name of the away team (usually the one listed second).
3.  "Data Extraction Logic":
    - For each line or entry that represents a match, extract the date, the home team, and the away team.
    - IGNORE any scores, points, player names, or other data. You are only interested in future matches.
    - If a date is mentioned for a group of matches, apply that date to all matches in that group.
4.  "Normalization":
    - "Team Names": Trim whitespace and use Title Case. CRITICAL: If a team name ends with a Roman numeral (e.g., I, II, III), convert it to an Arabic numeral (1, 2, 3). For example, "DC Darter II" must become "DC Darter 2".
5.  "Empty Response": If no valid fixture data can be extracted, return an empty JSON object: {"matches": []}.
6.  "Critical": Do not include any explanatory text, markdown formatting, or anything outside of the main JSON object. Your response must be parsable with JSON.parse().
`;


export const extractTableDataFromImage = async (file: File): Promise<ProcessedTableImport> => {
    if (!API_KEY) throw new Error("API key is not configured. Please set up your VITE_API_KEY in your environment.");
    const ai = new GoogleGenAI({ apiKey: API_KEY });
    
    try {
        const imagePart = await fileToGenerativePart(file);
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts: [imagePart, { text: PROMPT_TABLE }] },
            config: {
                responseMimeType: "application/json",
            }
        });
        const jsonString = response.text.trim();
        const parsed = parseJsonResponse<{ teams: Partial<Team>[] }>(jsonString);
        return parsed || { teams: [] };

    } catch (error) {
         console.error(`Error processing table file ${file.name}:`, error);
         throw new Error(`Failed to extract data from table. Please check the image and try again. Error: ${error instanceof Error ? error.message : 'Unknown'}`);
    }
}

export const extractDataFromImages = async (files: File[]): Promise<ProcessedImport> => {
    if (!API_KEY) throw new Error("API key is not configured. Please set up your VITE_API_KEY in your environment.");
    const ai = new GoogleGenAI({ apiKey: API_KEY });

    let allMatches: Match[] = [];
    let allReviewItems: ReviewItem[] = [];

    for (const file of files) {
        try {
            const imagePart = await fileToGenerativePart(file);
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: { parts: [imagePart, { text: PROMPT_MATCHES }] },
                config: {
                    responseMimeType: "application/json",
                }
            });

            const jsonString = response.text.trim();
            const parsed = parseJsonResponse<{ matches: Match[], reviewItems: ReviewItem[] }>(jsonString);

            if (parsed.matches) {
                const matchesWithSource = parsed.matches.map(m => ({...m, importSource: file.name, id: `match_${Date.now()}_${Math.random()}`}));
                allMatches.push(...matchesWithSource);
            }
            if (parsed.reviewItems) {
                const reviewItemsWithSource = parsed.reviewItems.map(r => ({ ...r, id: `rev_${Date.now()}_${Math.random()}`, originalFileName: file.name, matchData: {...r.matchData, importSource: file.name} }));
                allReviewItems.push(...reviewItemsWithSource);
            }
        } catch (error) {
            console.error(`Error processing file ${file.name}:`, error);
            // Create a review item for failed files
            allReviewItems.push({
                id: `rev_err_${Date.now()}_${Math.random()}`,
                reason: `Failed to process image with error: ${error instanceof Error ? error.message : 'Unknown error'}. Please enter data manually.`,
                matchData: { id: '', date: new Date().toISOString().split('T')[0], homeTeamId: 'Team A', awayTeamId: 'Team B', legs_home: 0, legs_away: 0, games: [], importSource: file.name, timestamp: 0 },
                originalFileName: file.name,
            });
        }
    }
    
    return { matches: allMatches, reviewItems: allReviewItems };
};

export const extractFixturesFromImages = async (files: File[]): Promise<{matches: Match[]}> => {
    if (!API_KEY) throw new Error("API key is not configured. Please set up your VITE_API_KEY in your environment.");
    const ai = new GoogleGenAI({ apiKey: API_KEY });

    let allFixtures: Match[] = [];

    for (const file of files) {
        try {
            const imagePart = await fileToGenerativePart(file);
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: { parts: [imagePart, { text: PROMPT_FIXTURES }] },
                config: {
                    responseMimeType: "application/json",
                }
            });
            const jsonString = response.text.trim();
            const parsed = parseJsonResponse<{ matches: Omit<Match, 'id' | 'importSource' | 'timestamp'>[] }>(jsonString);
            
            if (parsed.matches) {
                const fixturesWithMetadata = parsed.matches.map(m => ({
                    ...m,
                    importSource: file.name,
                    timestamp: Date.now(),
                    isUpcoming: true
                })) as Match[];
                allFixtures.push(...fixturesWithMetadata);
            }

        } catch (error) {
             console.error(`Error processing fixture file ${file.name}:`, error);
             // Optionally, you could create a review item or just throw an error for the batch
             throw new Error(`Failed to extract fixtures from ${file.name}. Error: ${error instanceof Error ? error.message : 'Unknown'}`);
        }
    }
    return { matches: allFixtures };
}

export const generatePlayerAvatar = async (prompt: string): Promise<string> => {
    if (!API_KEY) throw new Error("API key is not configured.");
    const ai = new GoogleGenAI({ apiKey: API_KEY });

    try {
        const response = await ai.models.generateImages({
            model: 'imagen-4.0-generate-001',
            prompt: prompt,
            config: {
                numberOfImages: 1,
                outputMimeType: 'image/png',
                aspectRatio: '1:1',
            },
        });
        
        if (response.generatedImages && response.generatedImages.length > 0) {
            return response.generatedImages[0].image.imageBytes;
        } else {
            throw new Error("AI did not return an image.");
        }
    } catch (error) {
        console.error("Error generating player avatar:", error);
        throw new Error(`Failed to generate avatar. Error: ${error instanceof Error ? error.message : 'Unknown'}`);
    }
}

export const generatePlayerAnalysis = async (
    player: Player,
    games: { matchId: string; date: string; game: Game }[],
    playersMap: Map<string, Player>
): Promise<string> => {
    if (!API_KEY) throw new Error("API key is not configured.");
    const ai = new GoogleGenAI({ apiKey: API_KEY });

    const recentGames = games.slice(0, 10); // Analyze last 10 games
    
    const gameSummaries = recentGames.map(({ game, date }) => {
        const isHome = (game.type === 'singles' && game.homePlayerId === player.id) || (game.type === 'doubles' && game.homePair?.includes(player.id));
        
        let opponentInfo = 'Gegner (Doppel)';
        if(game.type === 'singles') {
            const opponentId = isHome ? game.awayPlayerId : game.homePlayerId;
            const opponent = opponentId ? playersMap.get(opponentId) : null;
            opponentInfo = `${opponent?.name || 'Unbekannt'} (ELO: ${opponent?.elo || 'N/A'})`;
        }

        const playerScore = isHome ? game.legs_home : game.legs_away;
        const opponentScore = isHome ? game.legs_away : game.legs_home;
        const result = playerScore > opponentScore ? 'Sieg' : 'Niederlage';
        
        return `- ${date} [${game.type}]: ${result} (${playerScore}-${opponentScore}) vs ${opponentInfo}`;
    }).join('\n');

    const prompt = `
    Du bist ein professioneller Darts-Analyst und schreibst eine kurze Zusammenfassung für eine Webanwendung. Dein Tonfall sollte aufschlussreich, professionell und leicht dramatisch sein, wie der eines Sportkommentators.
    Deine gesamte Antwort MUSS auf Deutsch sein.
    Erstelle eine prägnante Leistungsanalyse für den folgenden Spieler auf Basis seiner letzten Spieldaten. Die Zusammenfassung sollte aus 2-3 kurzen Absätzen bestehen.
    Analysiere die aktuelle Form des Spielers, erwähne signifikante Siegesserien. Kommentiere die Leistung, insbesondere Siege gegen Spieler mit höherem ELO (Upset-Siege) oder Niederlagen gegen Spieler mit niedrigerem ELO.
    Identifiziere eine klare Stärke (z.B. "starkes Finishing unter Druck", "konstantes Scoring") und einen potenziellen Verbesserungsbereich auf Grundlage der Daten.

    Spielerinformationen:
    - Name: ${player.name}
    - Aktuelles ELO: ${player.elo}

    Letzte Spiele (neueste zuerst):
    ${gameSummaries}

    Deine Analyse (auf Deutsch):
    `;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-pro',
            contents: prompt,
        });
        
        return response.text;
    } catch (error) {
        console.error("Error generating player analysis:", error);
        throw new Error(`Failed to generate analysis. Error: ${error instanceof Error ? error.message : 'Unknown'}`);
    }
};
