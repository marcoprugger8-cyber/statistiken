
import React, { useContext, useState } from 'react';
import { DataContext } from '../types';
import { CalendarIcon, ShieldIcon, UploadIcon, ShareIcon } from '../components/icons';
import { ShareCardModal } from '../components/ShareCardModal';

interface UpcomingViewProps {
    onUploadFixturesClick: () => void;
}

export const UpcomingView: React.FC<UpcomingViewProps> = ({ onUploadFixturesClick }) => {
    const { upcomingMatches, teams, navigate } = useContext(DataContext);
    const teamsMap = new Map(teams.map(t => [t.id, t.name]));
    
    const [shareModalState, setShareModalState] = useState<{isOpen: boolean, data: any | null}>({isOpen: false, data: null});

    const handleShareClick = (match: any, homeTeamName: string, awayTeamName: string) => {
        setShareModalState({
            isOpen: true,
            data: {
                homeTeamName,
                awayTeamName,
                date: match.date
            }
        });
    };

    return (
        <div className="animate-fade-in">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6">
                <h1 className="text-3xl font-bold tracking-tight text-white">Upcoming Fixtures</h1>
                <button
                    onClick={onUploadFixturesClick}
                    type="button"
                    className="mt-4 sm:mt-0 inline-flex items-center rounded-md border border-transparent bg-primary-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 focus:ring-offset-slate-800"
                >
                    <UploadIcon className="mr-2 -ml-1 h-5 w-5" />
                    Upload Fixtures
                </button>
            </div>
            {upcomingMatches.length > 0 ? (
                <div className="space-y-4">
                    {upcomingMatches.map(match => {
                        const homeTeamName = teamsMap.get(match.homeTeamId) || match.homeTeamId;
                        const awayTeamName = teamsMap.get(match.awayTeamId) || match.awayTeamId;
                        return (
                             <div key={match.id} className="bg-slate-800 rounded-lg shadow-lg p-5 border border-slate-700/50 hover:border-slate-600 transition-colors">
                                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                    <div className="flex-1 w-full">
                                        <div className="flex items-center justify-between text-lg font-bold text-white w-full">
                                            <div className="flex items-center flex-wrap gap-2">
                                                <button onClick={() => navigate(`#/teams/${match.homeTeamId}`)} className="flex items-center hover:underline group">
                                                    <ShieldIcon className="w-5 h-5 mr-2 text-primary-400 group-hover:text-primary-300 transition-colors" />
                                                    <span>{homeTeamName}</span>
                                                </button>
                                                <span className="text-slate-500 mx-2 text-sm font-medium">VS</span>
                                                <button onClick={() => navigate(`#/teams/${match.awayTeamId}`)} className="flex items-center hover:underline group">
                                                    <ShieldIcon className="w-5 h-5 mr-2 text-rose-400 group-hover:text-rose-300 transition-colors" />
                                                    <span>{awayTeamName}</span>
                                                </button>
                                            </div>
                                        </div>
                                        <div className="mt-2 text-sm text-slate-400 flex items-center">
                                            <CalendarIcon className="w-4 h-4 mr-2" />
                                            <span>{match.date}</span>
                                        </div>
                                    </div>
                                    
                                    <button 
                                        onClick={() => handleShareClick(match, homeTeamName, awayTeamName)}
                                        className="flex-shrink-0 inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-white bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors border border-slate-600"
                                        title="Erstelle eine Matchday Grafik für Instagram"
                                    >
                                        <ShareIcon className="w-4 h-4" />
                                        <span>Matchday Card</span>
                                    </button>
                                </div>
                            </div>
                        )
                    })}
                </div>
            ) : (
                <div className="text-center py-16 px-6 bg-slate-800 rounded-lg">
                    <CalendarIcon className="mx-auto h-16 w-16 text-slate-600" />
                    <h2 className="mt-4 text-2xl font-bold tracking-tight text-white mb-2">No Fixtures Scheduled</h2>
                    <p className="text-lg text-slate-400">Upload a match schedule to see upcoming games here.</p>
                </div>
            )}

            <ShareCardModal 
                isOpen={shareModalState.isOpen}
                onClose={() => setShareModalState({isOpen: false, data: null})}
                type="fixture"
                data={shareModalState.data}
            />
        </div>
    );
};
