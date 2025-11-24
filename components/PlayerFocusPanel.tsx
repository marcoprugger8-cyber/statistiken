import React from 'react';
import { Player } from '../types';
import { ShieldIcon, BarChartIcon, CheckCircleIcon, XCircleIcon } from './icons';

interface PlayerFocusPanelProps {
    player: Player;
    teamName: string;
    stats: { wins: number; losses: number; played: number; winRate: string; };
    onClose: () => void;
    onNavigate: (path: string) => void;
}

export const PlayerFocusPanel: React.FC<PlayerFocusPanelProps> = ({ player, teamName, stats, onClose, onNavigate }) => {
    return (
        <div className="absolute top-0 right-0 h-full w-80 bg-slate-800/80 backdrop-blur-md border-l border-slate-700 shadow-2xl animate-slide-in-right p-6 flex flex-col">
            <div className="flex-1">
                <div className="flex justify-between items-start">
                    <div>
                        <h3 className="text-2xl font-bold text-white">{player.name}</h3>
                        <button onClick={() => onNavigate(`#/teams/${player.teamId}`)} className="text-sm text-slate-400 hover:underline flex items-center">
                            <ShieldIcon className="w-4 h-4 mr-1.5" />
                            {teamName}
                        </button>
                    </div>
                     <button onClick={onClose} className="p-1 rounded-full hover:bg-slate-700 text-slate-400 hover:text-white">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>
                
                <div className="mt-6">
                    <p className="text-4xl font-mono text-primary-400">{player.elo} <span className="text-2xl text-slate-500">ELO</span></p>
                </div>

                <div className="mt-6 space-y-4">
                    <div className="flex items-center">
                        <BarChartIcon className="w-5 h-5 text-slate-400 mr-3" />
                        <div>
                            <p className="text-sm text-slate-400">Win Rate</p>
                            <p className="font-semibold text-white">{stats.winRate}%</p>
                        </div>
                    </div>
                     <div className="flex items-center">
                        <CheckCircleIcon className="w-5 h-5 text-emerald-400 mr-3" />
                        <div>
                            <p className="text-sm text-slate-400">Wins</p>
                            <p className="font-semibold text-white">{stats.wins}</p>
                        </div>
                    </div>
                     <div className="flex items-center">
                        <XCircleIcon className="w-5 h-5 text-rose-400 mr-3" />
                        <div>
                            <p className="text-sm text-slate-400">Losses</p>
                            <p className="font-semibold text-white">{stats.losses}</p>
                        </div>
                    </div>
                </div>

            </div>
            
            <button 
                onClick={() => onNavigate(`#/players/${player.id}`)}
                className="w-full mt-6 bg-primary-600 text-white font-bold py-2 px-4 rounded-md hover:bg-primary-700 transition-colors"
            >
                View Full Profile
            </button>
        </div>
    );
};