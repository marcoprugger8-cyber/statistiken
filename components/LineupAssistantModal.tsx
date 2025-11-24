import React, { useState, useMemo, useContext } from 'react';
import { DataContext, Player, Team } from '../types';
import { generateLineupSuggestions } from '../services/dataProcessor';
import { BrainCircuitIcon, MaleIcon, FemaleIcon, ShieldIcon } from './icons';

interface LineupAssistantModalProps {
    teamId: string;
    isOpen: boolean;
    onClose: () => void;
}

const LineupCard: React.FC<{ title: string, team?: Team, children: React.ReactNode }> = ({ title, team, children }) => (
    <div className="bg-slate-800/50 rounded-lg border border-slate-700 flex flex-col">
        <h3 className="text-xl font-bold p-4 border-b border-slate-700 flex items-center gap-3 text-white">
            <ShieldIcon className={`w-6 h-6 ${team ? 'text-primary-400' : 'text-rose-400'}`} />
            <span>{title} <span className="text-base font-medium text-slate-400">{team?.name}</span></span>
        </h3>
        <div className="p-4 space-y-4 flex-1">{children}</div>
    </div>
);

const GameBlock: React.FC<{ title: string, children: React.ReactNode }> = ({ title, children }) => (
     <div className="bg-slate-800 p-3 rounded-lg">
        <h4 className="font-semibold text-primary-400 mb-2 text-sm">{title}</h4>
        <div className="space-y-2 text-sm">{children}</div>
    </div>
);

const PlayerDisplay: React.FC<{ playerData: Player | Player[] | null }> = ({ playerData }) => {
    if (!playerData) return <span className="text-slate-500">-</span>;
    
    const playersToShow = (Array.isArray(playerData) ? playerData : [playerData]).filter(Boolean);

    if (playersToShow.length === 0) return <span className="text-slate-500">-</span>;

    return (
        <div className="flex flex-col items-start gap-1">
            {playersToShow.map((p) => (
                 <div key={p.id} className="flex items-center gap-1.5 font-semibold text-white">
                    {p.gender === 'female' ? <FemaleIcon className="w-4 h-4 text-rose-400" /> : <MaleIcon className="w-4 h-4 text-sky-400" />}
                    <span>{p.name}</span>
                    <span className="font-mono text-xs text-slate-400">({p.elo})</span>
                </div>
            ))}
        </div>
    );
};

const MatchupDisplay: React.FC<{ matchup: any }> = ({ matchup }) => {
    if (!matchup.home && !matchup.away) {
        return <div className="flex justify-between items-center"><span className="text-slate-500">-</span><span className="text-slate-500">-</span></div>;
    }

    const winChanceColor = matchup.winChance === null ? 'text-amber-400' 
        : matchup.winChance >= 60 ? 'text-emerald-400' 
        : matchup.winChance <= 40 ? 'text-rose-400' 
        : 'text-amber-400';

    return (
        <div className="flex justify-between items-center gap-2">
            <div className="w-2/5 flex justify-start"><PlayerDisplay playerData={matchup.home} /></div>
            <div className="w-1/5 text-center">
                {matchup.winChance !== null ? (
                     <div className="flex flex-col items-center">
                        <span className={`font-mono font-bold text-lg ${winChanceColor}`}>{matchup.winChance}%</span>
                        <span className="text-xs text-slate-500 -mt-1">Sieg-%</span>
                    </div>
                ) : <span className="text-slate-500 text-lg">vs</span>}
            </div>
            <div className="w-2/5 flex justify-end text-right"><PlayerDisplay playerData={matchup.away} /></div>
        </div>
    );
};

export const LineupAssistantModal: React.FC<LineupAssistantModalProps> = ({ teamId, isOpen, onClose }) => {
    const { teams, matches, players } = useContext(DataContext);
    const [opponentId, setOpponentId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    const suggestions = useMemo(() => {
        if (!opponentId) return null;
        setIsLoading(true);
        // This is a synchronous operation, but we simulate loading to provide user feedback
        const result = generateLineupSuggestions(teamId, opponentId, matches, players);
        setTimeout(() => setIsLoading(false), 300); // Simulate processing time
        return result;
    }, [teamId, opponentId, matches, players]);

    const myTeam = useMemo(() => teams.find(t => t.id === teamId), [teams, teamId]);
    const opponentTeam = useMemo(() => opponentId ? teams.find(t => t.id === opponentId) : null, [teams, opponentId]);
    const opponentOptions = useMemo(() => {
        return teams.filter(t => t.id !== teamId).sort((a,b) => a.name.localeCompare(b.name));
    }, [teams, teamId]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-70 backdrop-blur-sm animate-fade-in" onClick={onClose}>
            <div className="relative bg-slate-900/70 backdrop-blur-xl border border-slate-700 rounded-xl shadow-2xl w-full max-w-6xl mx-4 animate-fade-in-down h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
                <div className="p-6 border-b border-slate-700/80">
                    <h2 className="text-2xl font-bold text-white flex items-center gap-3">
                        <BrainCircuitIcon className="w-8 h-8 text-primary-400" />
                        Strategie-Assistent
                    </h2>
                    <p className="mt-1 text-sm text-slate-400">Analysieren Sie Gegner und optimieren Sie Ihre Aufstellung basierend auf historischen Daten.</p>
                </div>

                <div className="p-6">
                    <label htmlFor="opponent-select" className="block text-sm font-medium text-slate-300">
                        Wählen Sie den Gegner aus, um die Analyse zu starten:
                    </label>
                    <select
                        id="opponent-select"
                        value={opponentId || ''}
                        onChange={(e) => setOpponentId(e.target.value)}
                        className="mt-1 block w-full max-w-md bg-slate-700 border-slate-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                    >
                        <option value="" disabled>-- Gegner auswählen --</option>
                        {opponentOptions.map(team => (
                            <option key={team.id} value={team.id}>{team.name}</option>
                        ))}
                    </select>
                </div>

                <div className="flex-1 overflow-y-auto px-6 pb-6">
                    {!opponentId ? (
                         <div className="flex items-center justify-center h-full text-slate-500">
                            Bitte wählen Sie einen Gegner aus.
                        </div>
                    ) : isLoading ? (
                        <div className="flex items-center justify-center h-full text-slate-400">
                            <svg className="animate-spin -ml-1 mr-3 h-8 w-8 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Analysiere Spieldaten...
                        </div>
                    ) : suggestions && (
                        <div>
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-6">
                                <LineupCard title="Unsere Empfehlung" team={myTeam}>
                                    <GameBlock title="1. Einzelblock">
                                        {[1,2,3,4].map(i => <p key={i}>Pos {i}: <PlayerDisplay playerData={suggestions.matchups[`S${i}`].home} /></p>)}
                                    </GameBlock>
                                    <GameBlock title="Doppel">
                                        <p>Mixed: <PlayerDisplay playerData={suggestions.matchups['D1'].home} /></p>
                                        <p>Offen: <PlayerDisplay playerData={suggestions.matchups['D2'].home} /></p>
                                    </GameBlock>
                                    <GameBlock title="2. Einzelblock">
                                        {[5,6,7,8].map(i => <p key={i}>Pos {i}: <PlayerDisplay playerData={suggestions.matchups[`S${i}`].home} /></p>)}
                                    </GameBlock>
                                </LineupCard>
                                 <LineupCard title="Gegner-Prognose" team={opponentTeam!}>
                                    <GameBlock title="1. Einzelblock">
                                        {[1,2,3,4].map(i => <p key={i}>Pos {i}: <PlayerDisplay playerData={suggestions.matchups[`S${i}`].away} /></p>)}
                                    </GameBlock>
                                    <GameBlock title="Doppel">
                                        <p>Mixed: <PlayerDisplay playerData={suggestions.matchups['D1'].away} /></p>
                                        <p>Offen: <PlayerDisplay playerData={suggestions.matchups['D2'].away} /></p>
                                    </GameBlock>
                                    <GameBlock title="2. Einzelblock">
                                        {[5,6,7,8].map(i => <p key={i}>Pos {i}: <PlayerDisplay playerData={suggestions.matchups[`S${i}`].away} /></p>)}
                                    </GameBlock>
                                </LineupCard>
                            </div>
                             <div>
                                <h3 className="text-xl font-bold p-4 text-white text-center">Simulierte Matchups</h3>
                                <div className="space-y-4">
                                     <GameBlock title="1. Einzelblock">
                                        {[1,2,3,4].map(i => <div key={i}><MatchupDisplay matchup={suggestions.matchups[`S${i}`]} />{i < 4 && <hr className="border-slate-700 my-2"/>}</div>)}
                                    </GameBlock>
                                    <GameBlock title="Doppel">
                                        <div><MatchupDisplay matchup={suggestions.matchups['D1']} /></div>
                                        <hr className="border-slate-700 my-2"/>
                                        <div><MatchupDisplay matchup={suggestions.matchups['D2']} /></div>
                                    </GameBlock>
                                    <GameBlock title="2. Einzelblock">
                                         {[5,6,7,8].map(i => <div key={i}><MatchupDisplay matchup={suggestions.matchups[`S${i}`]} />{i < 8 && <hr className="border-slate-700 my-2"/>}</div>)}
                                    </GameBlock>
                                </div>
                             </div>
                              <div className="mt-6 text-center text-xs text-slate-500 p-3 bg-slate-800/50 rounded-md">
                                <strong>Hinweis:</strong> Die Empfehlungen basieren rein auf der Häufigkeit, mit der Spieler auf bestimmten Positionen gespielt haben. Die Sieg-Wahrscheinlichkeit wird aus dem ELO-Unterschied der gegenübergestellten Spieler/Paare berechnet.
                            </div>
                        </div>
                    )}
                </div>

                 <div className="p-4 flex justify-end items-center border-t border-slate-700/80 bg-slate-900/50 rounded-b-xl">
                    <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-200 bg-slate-700 border border-slate-600 rounded-md hover:bg-slate-600 transition-colors">Schließen</button>
                </div>
            </div>
        </div>
    );
};