import React, { useContext, useState, useEffect, useMemo } from 'react';
import { DataContext } from '../types';
import { ReviewItem, Match, Game } from '../types';
import { CheckCircleIcon, TrashIcon } from '../components/icons';
import { ConfirmationModal } from '../components/ConfirmationModal';

const inputFieldClass = "mt-1 block w-full bg-slate-700 border-slate-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm";
const labelClass = "block text-xs font-medium text-slate-400";

interface EditableMatch extends Omit<Match, 'games'> {
    games: (Omit<Game, 'homePair' | 'awayPair'> & { homePair: string; awayPair: string })[];
}

// Reusable component for editing any match's details
const EditableMatchCard: React.FC<{
    match: Match;
    onSave: (updatedMatch: Match) => void;
    onDelete: () => void;
    children?: React.ReactNode; // For optional header info like review reason
}> = ({ match, onSave, onDelete, children }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [editableData, setEditableData] = useState<EditableMatch>(() => ({
        ...match,
        games: (match.games || []).map(g => ({
            ...g,
            homePair: g.homePair ? g.homePair.join(' & ') : '',
            awayPair: g.awayPair ? g.awayPair.join(' & ') : '',
        }))
    }));

    useEffect(() => {
        setEditableData({
            ...match,
            games: (match.games || []).map(g => ({
                ...g,
                homePair: g.homePair ? g.homePair.join(' & ') : '',
                awayPair: g.awayPair ? g.awayPair.join(' & ') : '',
            }))
        });
    }, [match]);

    const handleFieldChange = (e: React.ChangeEvent<HTMLInputElement>, field: keyof EditableMatch) => {
        const value = e.target.type === 'number' ? Number(e.target.value) : e.target.value;
        setEditableData(prev => ({ ...prev, [field]: value }));
    };

    const handleGameFieldChange = (e: React.ChangeEvent<HTMLInputElement>, gameIndex: number, field: keyof EditableMatch['games'][0]) => {
        const newGames = [...editableData.games];
        const value = e.target.type === 'number' ? Number(e.target.value) : e.target.value;
        (newGames[gameIndex] as any)[field] = value;
        setEditableData(prev => ({ ...prev, games: newGames }));
    };

    const handleSaveChanges = () => {
        const finalMatchData: Match = {
            ...editableData,
            games: editableData.games.map(g => ({
                ...g,
                homePair: g.type === 'doubles' ? g.homePair.split('&').map(s => s.trim()).filter(Boolean) : undefined,
                awayPair: g.type === 'doubles' ? g.awayPair.split('&').map(s => s.trim()).filter(Boolean) : undefined,
            }))
        }
        onSave(finalMatchData);
        setIsEditing(false);
    };

    return (
        <>
            <div className="bg-slate-800 rounded-lg shadow-lg p-6">
                <div className="flex justify-between items-start">
                    <div>
                        {children}
                        <div className="mt-1 text-sm text-slate-300">
                            <p><strong>Date:</strong> {match.date}</p>
                            <p><strong>Match:</strong> {match.homeTeamId} vs {match.awayTeamId} <strong>({match.legs_home || 0}:{match.legs_away || 0})</strong></p>
                        </div>
                    </div>
                    <div className="flex space-x-2 flex-shrink-0 ml-4">
                        <button onClick={() => setIsEditing(!isEditing)} className="px-3 py-1 text-sm rounded-md text-primary-400 hover:bg-slate-700">{isEditing ? 'Cancel' : 'Edit'}</button>
                        <button onClick={() => setShowDeleteConfirm(true)} className="px-3 py-1 text-sm font-medium text-white bg-rose-600 rounded-md hover:bg-rose-700">Delete</button>
                    </div>
                </div>
                {isEditing && (
                     <div className="mt-6 space-y-4">
                        <fieldset className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 border p-4 rounded-md border-slate-700">
                            <legend className="text-sm font-medium px-2 text-slate-300">Match Details</legend>
                            <div>
                                <label htmlFor={`date-${match.id}`} className={labelClass}>Date</label>
                                <input id={`date-${match.id}`} type="date" value={editableData.date} onChange={e => handleFieldChange(e, 'date')} className={inputFieldClass} />
                            </div>
                             <div>
                                <label htmlFor={`homeTeam-${match.id}`} className={labelClass}>Home Team</label>
                                <input id={`homeTeam-${match.id}`} value={editableData.homeTeamId} onChange={e => handleFieldChange(e, 'homeTeamId')} className={inputFieldClass}/>
                            </div>
                            <div>
                               <label htmlFor={`awayTeam-${match.id}`} className={labelClass}>Away Team</label>
                               <input id={`awayTeam-${match.id}`} value={editableData.awayTeamId} onChange={e => handleFieldChange(e, 'awayTeamId')} className={inputFieldClass}/>
                           </div>
                            <div>
                               <label className={labelClass}>Final Score</label>
                                <div className="flex items-center gap-2 mt-1">
                                    <input type="number" value={editableData.legs_home || 0} onChange={e => handleFieldChange(e, 'legs_home')} className={`${inputFieldClass} w-16 text-center !mt-0`} />
                                    <span className="font-bold">:</span>
                                    <input type="number" value={editableData.legs_away || 0} onChange={e => handleFieldChange(e, 'legs_away')} className={`${inputFieldClass} w-16 text-center !mt-0`} />
                                </div>
                            </div>
                        </fieldset>
                         
                         <div className="space-y-3">
                            <h4 className="font-medium text-white">Games</h4>
                            {editableData.games.map((game, index) => (
                                <div key={index} className="p-3 border rounded-md border-slate-700 grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                                    {game.type === 'singles' ? (
                                       <>
                                           <div>
                                               <label className={labelClass}>Home Player</label>
                                               <input value={game.homePlayerId} onChange={e => handleGameFieldChange(e, index, 'homePlayerId')} className={inputFieldClass} />
                                           </div>
                                           <div>
                                               <label className={labelClass}>Away Player</label>
                                               <input value={game.awayPlayerId} onChange={e => handleGameFieldChange(e, index, 'awayPlayerId')} className={inputFieldClass} />
                                           </div>
                                       </>
                                    ) : (
                                       <>
                                           <div>
                                               <label className={labelClass}>Home Pair (A & B)</label>
                                               <input value={game.homePair} onChange={e => handleGameFieldChange(e, index, 'homePair')} className={inputFieldClass} />
                                           </div>
                                           <div>
                                               <label className={labelClass}>Away Pair (C & D)</label>
                                               <input value={game.awayPair} onChange={e => handleGameFieldChange(e, index, 'awayPair')} className={inputFieldClass} />
                                           </div>
                                       </>
                                    )}
                                    <div>
                                        <label className={labelClass}>Game Score</label>
                                        <div className="flex items-center gap-1 mt-1">
                                            <input type="number" value={game.legs_home} onChange={e => handleGameFieldChange(e, index, 'legs_home')} className={`${inputFieldClass} w-14 text-center !mt-0`} />
                                            <span>:</span>
                                            <input type="number" value={game.legs_away} onChange={e => handleGameFieldChange(e, index, 'legs_away')} className={`${inputFieldClass} w-14 text-center !mt-0`} />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                         <button onClick={handleSaveChanges} className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700">Save Changes</button>
                     </div>
                )}
            </div>
            {showDeleteConfirm && (
                <ConfirmationModal
                    title="Delete Match"
                    message={`Are you sure you want to delete the match between ${match.homeTeamId} and ${match.awayTeamId} on ${match.date}? This will recalculate all ELO scores and team points.`}
                    onConfirm={() => { onDelete(); setShowDeleteConfirm(false); }}
                    onCancel={() => setShowDeleteConfirm(false)}
                />
            )}
        </>
    );
}

const ReviewQueue: React.FC = () => {
    const { reviewItems, updateReviewItem, approveReviewItem, deleteMatch } = useContext(DataContext);
    
    if (reviewItems.length === 0) {
        return (
            <div className="text-center py-10">
                <CheckCircleIcon className="mx-auto h-16 w-16 text-emerald-500" />
                <h2 className="mt-4 text-2xl font-bold tracking-tight text-white mb-2">Review Queue Clear</h2>
                <p className="text-lg text-slate-400">No items need your attention.</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {reviewItems.map(item => (
                <div key={item.id} className="bg-slate-800/50 border border-slate-700 rounded-lg shadow-lg">
                    <div className="p-6">
                         <div className="flex justify-between items-start">
                             <div>
                                <p className="text-sm font-medium text-rose-400">Reason for review:</p>
                                <p className="text-lg font-semibold text-white">{item.reason}</p>
                                <p className="text-xs text-slate-400 mt-1">From: {item.originalFileName}</p>
                            </div>
                            <button onClick={() => approveReviewItem(item.id)} className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-md hover:bg-emerald-700">Approve & Import</button>
                        </div>
                    </div>
                    <div className="border-t border-slate-700">
                        <EditableMatchCard
                            match={item.matchData}
                            onSave={(updatedMatch) => updateReviewItem({ ...item, matchData: updatedMatch })}
                            onDelete={() => { /* On review, delete just dismisses it */ approveReviewItem(item.id); deleteMatch(item.matchData.id); }}
                        />
                    </div>
                </div>
            ))}
        </div>
    );
};

const AllMatchesList: React.FC = () => {
    const { matches, updateMatch, deleteMatch } = useContext(DataContext);
    const [searchTerm, setSearchTerm] = useState('');

    const filteredMatches = useMemo(() => {
        const sorted = [...matches].sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime() || b.timestamp - a.timestamp);
        if (!searchTerm) return sorted;
        return sorted.filter(m => 
            m.homeTeamId.toLowerCase().includes(searchTerm.toLowerCase()) || 
            m.awayTeamId.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [matches, searchTerm]);

    return (
        <div>
            <input
                type="text"
                placeholder="Search by team name..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full max-w-lg mb-6 bg-slate-700 border-slate-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
            />
            <div className="space-y-6">
                {filteredMatches.map(match => (
                    <EditableMatchCard key={match.id} match={match} onSave={updateMatch} onDelete={() => deleteMatch(match.id)} />
                ))}
            </div>
        </div>
    );
};

const ImportManagement: React.FC = () => {
    const { matches, handleDeleteImportSource } = useContext(DataContext);
    const [showConfirm, setShowConfirm] = useState<string | null>(null);

    const importSources = useMemo(() => {
        const sources = new Map<string, { count: number, lastImported: number }>();
        matches.forEach(match => {
            if (!match.importSource) return;
            const entry = sources.get(match.importSource) || { count: 0, lastImported: 0 };
            entry.count++;
            if (match.timestamp > entry.lastImported) {
                entry.lastImported = match.timestamp;
            }
            sources.set(match.importSource, entry);
        });
        return Array.from(sources.entries())
            .map(([name, data]) => ({ name, ...data }))
            .sort((a, b) => b.lastImported - a.lastImported);
    }, [matches]);

    return (
        <div>
            <div className="bg-slate-800 rounded-lg shadow-lg">
                {importSources.length > 0 ? (
                    <ul className="divide-y divide-slate-700">
                        {importSources.map(source => (
                            <li key={source.name} className="px-6 py-4 flex items-center justify-between">
                                <div>
                                    <p className="font-medium text-white">{source.name}</p>
                                    <p className="text-sm text-slate-400">{source.count} matches imported on {new Date(source.lastImported).toLocaleString()}</p>
                                </div>
                                <button 
                                    onClick={() => setShowConfirm(source.name)}
                                    className="p-2 rounded-md text-rose-400 hover:bg-rose-900/50 hover:text-rose-300 transition-colors"
                                    title={`Delete all matches from ${source.name}`}
                                >
                                    <TrashIcon className="h-5 w-5" />
                                </button>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-slate-400 px-6 py-4">No imported match files found.</p>
                )}
            </div>
            <p className="mt-4 text-xs text-slate-500 max-w-2xl">
                Das Löschen eines Imports entfernt alle zugehörigen Spiele und berechnet alle Spieler-ELO-Werte aus den verbleibenden Daten neu. 
                Die Teampunkte sind von dieser Aktion nicht betroffen. Wenn die Team-Tabellen nach dem Löschen nicht korrekt sind, laden Sie bitte eine aktualisierte Ligatabelle hoch.
            </p>
            {showConfirm && (
                <ConfirmationModal
                    title="Delete Import Source"
                    message={`Are you sure you want to delete all ${importSources.find(s => s.name === showConfirm)?.count} matches from "${showConfirm}"? This action cannot be undone and will recalculate all ELO scores.`}
                    onConfirm={() => { handleDeleteImportSource(showConfirm); setShowConfirm(null); }}
                    onCancel={() => setShowConfirm(null)}
                />
            )}
        </div>
    );
};

// Fix: Define the ActiveTab type to resolve "Cannot find name" errors.
type ActiveTab = 'review' | 'all_matches' | 'imports';

export const ReviewView: React.FC = () => {
    const { reviewItems } = useContext(DataContext);
    const [activeTab, setActiveTab] = useState<ActiveTab>('review');

    useEffect(() => {
        // If the review queue becomes empty, switch to the 'all matches' tab
        if (reviewItems.length === 0 && activeTab === 'review') {
            setActiveTab('all_matches');
        }
    }, [reviewItems, activeTab]);

    const tabButtonClass = (tabName: ActiveTab) => 
        `whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm capitalize transition-colors ${
            activeTab === tabName 
            ? 'border-primary-500 text-primary-400' 
            : 'border-transparent text-slate-400 hover:text-slate-300 hover:border-slate-600'
        }`;

    return (
        <div className="animate-fade-in">
             <h1 className="text-3xl font-bold tracking-tight text-white mb-6">Data Management</h1>
             
             <div className="border-b border-slate-700 mb-8">
                <nav className="-mb-px flex space-x-8" aria-label="Tabs">
                    <button onClick={() => setActiveTab('review')} className={tabButtonClass('review')}>
                        Review Queue {reviewItems.length > 0 && <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-500 text-white">{reviewItems.length}</span>}
                    </button>
                    <button onClick={() => setActiveTab('all_matches')} className={tabButtonClass('all_matches')}>
                        All Matches
                    </button>
                    <button onClick={() => setActiveTab('imports')} className={tabButtonClass('imports')}>
                        Import Management
                    </button>
                </nav>
            </div>
            
            {activeTab === 'review' && <ReviewQueue />}
            {activeTab === 'all_matches' && <AllMatchesList />}
            {activeTab === 'imports' && <ImportManagement />}
        </div>
    );
}