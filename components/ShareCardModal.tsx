
import React, { useRef, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { DownloadIcon, InstagramIcon } from './icons';

interface ShareCardModalProps {
    isOpen: boolean;
    onClose: () => void;
    type: 'match' | 'player' | 'fixture';
    data: any;
}

type AspectRatio = 'story' | 'post' | 'square' | 'landscape';

const FORMATS: Record<AspectRatio, { width: number; height: number; label: string; icon: React.ReactNode }> = {
    story: { width: 1080, height: 1920, label: 'Story (9:16)', icon: <div className="w-3 h-5 border border-current rounded-sm" /> },
    post: { width: 1080, height: 1350, label: 'Post (4:5)', icon: <div className="w-4 h-5 border border-current rounded-sm" /> },
    square: { width: 1080, height: 1080, label: 'Square (1:1)', icon: <div className="w-4 h-4 border border-current rounded-sm" /> },
    landscape: { width: 1920, height: 1080, label: 'Landscape (16:9)', icon: <div className="w-5 h-3 border border-current rounded-sm" /> },
};

// --- SVG HELPERS ---
const SVG_DIM = "512"; 

const getShieldSvgUrl = (color: string) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SVG_DIM}" height="${SVG_DIM}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>`;
    return `data:image/svg+xml;base64,${window.btoa(svg)}`;
};
const getCalendarIconUrl = (color: string) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SVG_DIM}" height="${SVG_DIM}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>`;
    return `data:image/svg+xml;base64,${window.btoa(svg)}`;
};

export const ShareCardModal: React.FC<ShareCardModalProps> = ({ isOpen, onClose, type, data }) => {
    const captureRef = useRef<HTMLDivElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    
    const [format, setFormat] = useState<AspectRatio>(type === 'player' ? 'post' : 'story');
    const [scale, setScale] = useState(0.4); 

    // USE ABSOLUTE POSITIONING AT TOP OF DOCUMENT
    // This is the most reliable way for mobile. Fixed positioning can drift with viewport changes.
    // Absolute 0,0 puts it at the true top of the page.
    const [portalNode] = useState(() => {
        const el = document.createElement('div');
        el.id = 'share-card-portal';
        el.style.position = 'absolute'; 
        el.style.top = '0';
        el.style.left = '0';
        el.style.zIndex = '-9999'; // Hide behind everything
        el.style.opacity = '0'; // Invisible but rendered
        el.style.pointerEvents = 'none';
        document.body.appendChild(el);
        return el;
    });

    useEffect(() => {
        return () => {
            if (portalNode && document.body.contains(portalNode)) {
                document.body.removeChild(portalNode);
            }
        }
    }, [portalNode]);

    useEffect(() => {
        if (isOpen) {
            setFormat(type === 'player' ? 'post' : 'story');
        }
    }, [isOpen, type]);

    useEffect(() => {
        if (!isOpen) return;

        const calculateScale = () => {
            if (containerRef.current) {
                const { clientWidth, clientHeight } = containerRef.current;
                const padding = 20; 
                const availableWidth = clientWidth - padding;
                const availableHeight = clientHeight - padding;
                const targetWidth = FORMATS[format].width;
                const targetHeight = FORMATS[format].height;
                const scaleW = availableWidth / targetWidth;
                const scaleH = availableHeight / targetHeight;
                setScale(Math.min(scaleW, scaleH));
            }
        };

        const timeout = setTimeout(calculateScale, 100);
        window.addEventListener('resize', calculateScale);
        return () => {
            clearTimeout(timeout);
            window.removeEventListener('resize', calculateScale);
        };
    }, [isOpen, format]);

    if (!isOpen) return null;

    const handleDownload = async () => {
        if (captureRef.current && (window as any).html2canvas) {
            setIsGenerating(true);
            
            // 1. SAVE CURRENT SCROLL POSITION
            const scrollX = window.scrollX;
            const scrollY = window.scrollY;

            const targetWidth = FORMATS[format].width;
            const targetHeight = FORMATS[format].height;

            // 2. PREPARE PORTAL
            if (portalNode) {
                portalNode.style.opacity = '1'; // Make fully visible to the engine (still covered by app z-index potentially)
                // Force dimensions to match target exactly
                portalNode.style.width = `${targetWidth}px`;
                portalNode.style.height = `${targetHeight}px`;
                portalNode.style.top = '0px';
                portalNode.style.left = '0px';
            }

            // 3. SCROLL RESET (The Mobile Fix)
            // We jump to the top of the page so the absolute positioning matches the viewport origin.
            window.scrollTo(0, 0);
            
            // 4. WAIT FOR LAYOUT/REPAINT
            await new Promise(resolve => setTimeout(resolve, 300));

            try {
                const canvas = await (window as any).html2canvas(captureRef.current, {
                    backgroundColor: '#020617',
                    scale: 1, // FORCE 1:1 SCALE. Do not use device pixel ratio.
                    useCORS: true,
                    allowTaint: true,
                    logging: false,
                    width: targetWidth,
                    height: targetHeight,
                    windowWidth: targetWidth, // Tell html2canvas the window is this wide
                    windowHeight: targetHeight,
                    x: 0,
                    y: 0,
                    scrollX: 0,
                    scrollY: 0,
                });
                
                const image = canvas.toDataURL("image/png", 1.0);
                const link = document.createElement("a");
                link.href = image;
                const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
                link.download = `tdsv-${type}-${format}-${timestamp}.png`;
                link.click();
            } catch (error) {
                console.error("Error generating image:", error);
                alert("Fehler beim Erstellen des Bildes.");
            } finally {
                // 5. RESTORE STATE
                if (portalNode) {
                    portalNode.style.opacity = '0';
                    portalNode.style.width = '0px';
                    portalNode.style.height = '0px';
                }
                window.scrollTo(scrollX, scrollY);
                setIsGenerating(false);
            }
        }
    };

    const renderContent = () => {
        const commonContainerStyle = {
            width: `${FORMATS[format].width}px`, 
            height: `${FORMATS[format].height}px`,
            position: 'relative' as const,
            overflow: 'hidden',
        };

        if (type === 'match') {
            const { homeTeamName, awayTeamName, legs_home, legs_away, date } = data;
            const homeWon = legs_home > legs_away;
            const awayWon = legs_away > legs_home;
            const isLandscape = format === 'landscape';
            
            const containerFlexDir = isLandscape ? 'flex-row' : 'flex-col';
            const teamGap = isLandscape ? 'gap-[80px]' : 'gap-[40px]';

            const bgGradient = homeWon 
                ? `radial-gradient(circle at 50% 0%, rgba(220, 38, 38, 0.4), transparent 70%), linear-gradient(145deg, #1e1e1e 0%, #020617 100%)`
                : awayWon 
                    ? `radial-gradient(circle at 50% 100%, rgba(220, 38, 38, 0.4), transparent 70%), linear-gradient(145deg, #020617 0%, #1e1e1e 100%)`
                    : `radial-gradient(circle at 50% 50%, rgba(51, 65, 85, 0.4), transparent 70%), linear-gradient(to bottom, #0f172a, #020617)`;

            const winnerGlow = "drop-shadow-[0_0_35px_rgba(220,38,38,0.6)]";
            const scoreGlow = "text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.5)]";

            return (
                <div className="flex flex-col font-sans text-white" style={{...commonContainerStyle, background: bgGradient }}>
                    {/* Header */}
                    <div className="absolute top-[60px] w-full text-center z-10">
                         <div className="inline-block px-[40px] py-[15px] border-[2px] border-white/10 bg-black/40 backdrop-blur-md rounded-full shadow-2xl">
                            <span className="text-[32px] font-black tracking-[0.3em] uppercase text-red-500 block" style={{ lineHeight: 1 }}>Full Time</span>
                         </div>
                    </div>

                    <div className="relative z-10 w-full h-full flex flex-col justify-center p-[60px]">
                        <div className={`flex ${containerFlexDir} ${teamGap} items-center justify-center flex-1 mt-[60px]`}>
                            
                            {/* Home Team */}
                            <div className={`flex-1 w-full flex flex-col items-center justify-center transition-all ${homeWon ? 'opacity-100 scale-105' : 'opacity-60 grayscale-[0.5]'}`}>
                                <div className={`w-[200px] h-[200px] rounded-[50px] flex items-center justify-center mb-[40px] bg-slate-900 border-[8px] border-slate-700 shadow-2xl ${homeWon ? winnerGlow : ''}`}>
                                    <img src={getShieldSvgUrl(homeWon ? '#ef4444' : '#94a3b8')} alt="Home" style={{ width: '120px', height: '120px' }} />
                                </div>
                                <h2 className="text-[54px] leading-[1.1] font-black uppercase tracking-tighter text-center break-words w-full drop-shadow-lg">{homeTeamName}</h2>
                                {homeWon && <div className="mt-[20px] px-[30px] py-[8px] bg-red-600 text-white font-black uppercase text-[24px] rounded-full tracking-wider shadow-[0_0_20px_rgba(220,38,38,0.5)]">Winner</div>}
                            </div>

                            {/* Score */}
                            <div className="flex items-center gap-[20px] mx-[20px]">
                                 <span className={`text-[180px] font-black leading-none ${homeWon ? scoreGlow : 'text-slate-600'}`}>{legs_home}</span>
                                 <div className="flex flex-col gap-[20px] opacity-50">
                                     <div className="w-[12px] h-[12px] bg-slate-500 rounded-full"></div>
                                     <div className="w-[12px] h-[12px] bg-slate-500 rounded-full"></div>
                                 </div>
                                 <span className={`text-[180px] font-black leading-none ${awayWon ? scoreGlow : 'text-slate-600'}`}>{legs_away}</span>
                            </div>

                            {/* Away Team */}
                            <div className={`flex-1 w-full flex flex-col items-center justify-center transition-all ${awayWon ? 'opacity-100 scale-105' : 'opacity-60 grayscale-[0.5]'}`}>
                                <div className={`w-[200px] h-[200px] rounded-[50px] flex items-center justify-center mb-[40px] bg-slate-900 border-[8px] border-slate-700 shadow-2xl ${awayWon ? winnerGlow : ''}`}>
                                    <img src={getShieldSvgUrl(awayWon ? '#ef4444' : '#94a3b8')} alt="Away" style={{ width: '120px', height: '120px' }} />
                                </div>
                                <h2 className="text-[54px] leading-[1.1] font-black uppercase tracking-tighter text-center break-words w-full drop-shadow-lg">{awayTeamName}</h2>
                                {awayWon && <div className="mt-[20px] px-[30px] py-[8px] bg-red-600 text-white font-black uppercase text-[24px] rounded-full tracking-wider shadow-[0_0_20px_rgba(220,38,38,0.5)]">Winner</div>}
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="w-full bg-black/40 backdrop-blur-md rounded-[30px] p-[30px] flex items-center justify-center gap-[30px] mt-[60px] border border-white/5">
                             <img src={getCalendarIconUrl('#cbd5e1')} alt="Date" style={{ width: '48px', height: '48px' }} />
                             <span className="text-[40px] font-bold text-slate-200 uppercase tracking-widest">{date}</span>
                        </div>
                    </div>
                </div>
            );
        }

        if (type === 'fixture') {
            const { homeTeamName, awayTeamName, date } = data;
            const isLandscape = format === 'landscape';
            const containerFlexDir = isLandscape ? 'flex-row' : 'flex-col';
            const teamGap = isLandscape ? 'gap-[80px]' : 'gap-[40px]';

            return (
                 <div className="flex flex-col font-sans bg-slate-950 text-white" style={{...commonContainerStyle, background: 'radial-gradient(circle at 50% 0%, #1e293b, #020617)' }}>
                    <div className="absolute top-[60px] w-full text-center z-10">
                         <div className="inline-block px-[40px] py-[15px] border-[2px] border-white/10 bg-slate-800/80 backdrop-blur-md rounded-full shadow-lg">
                            <span className="text-[32px] font-black tracking-[0.3em] uppercase text-white block" style={{ lineHeight: 1 }}>Matchday</span>
                         </div>
                    </div>

                    <div className="relative z-10 w-full h-full flex flex-col justify-center p-[60px]">
                        <div className={`flex ${containerFlexDir} ${teamGap} items-center justify-center flex-1 mt-[60px]`}>
                            <div className="flex-1 w-full flex flex-col items-center justify-center">
                                <div className="w-[220px] h-[220px] bg-slate-800 rounded-[60px] border-[4px] border-slate-700 flex items-center justify-center mb-[40px] shadow-[0_0_40px_rgba(0,0,0,0.5)]">
                                    <img src={getShieldSvgUrl('#ef4444')} alt="Home" style={{ width: '130px', height: '130px' }} />
                                </div>
                                <h2 className="text-[54px] leading-[1.1] font-black text-white uppercase tracking-tighter text-center drop-shadow-lg">{homeTeamName}</h2>
                            </div>
                            
                            <div className="relative flex-shrink-0 z-20 mx-[20px]">
                                <span className="text-[120px] font-black text-transparent bg-clip-text bg-gradient-to-b from-white to-slate-600 italic" style={{ WebkitTextStroke: '2px rgba(255,255,255,0.1)' }}>VS</span>
                            </div>

                            <div className="flex-1 w-full flex flex-col items-center justify-center">
                                 <div className="w-[220px] h-[220px] bg-slate-800 rounded-[60px] border-[4px] border-slate-700 flex items-center justify-center mb-[40px] shadow-[0_0_40px_rgba(0,0,0,0.5)]">
                                    <img src={getShieldSvgUrl('#3b82f6')} alt="Away" style={{ width: '130px', height: '130px' }} />
                                </div>
                                <h2 className="text-[54px] leading-[1.1] font-black text-white uppercase tracking-tighter text-center drop-shadow-lg">{awayTeamName}</h2>
                            </div>
                        </div>
                        
                        <div className="w-full bg-gradient-to-r from-red-600 to-red-800 rounded-[40px] p-[30px] flex items-center justify-center gap-[30px] mt-[40px] shadow-[0_10px_40px_rgba(220,38,38,0.4)] border border-white/20">
                             <img src={getCalendarIconUrl('#ffffff')} alt="Date" style={{ width: '48px', height: '48px' }} />
                             <span className="text-[48px] font-black text-white uppercase tracking-tighter">{date}</span>
                        </div>
                    </div>
                </div>
            );
        }

        const { player, stats, teamName } = data;
        const name_initials = player.name.split(' ').map((n: string) => n[0]).join('').substring(0,2).toUpperCase();
        const safeStats = {
            winRate: stats?.winRate || '0',
            wins: stats?.wins || 0,
            played: stats?.played || 0,
            elo: player?.elo || 1500
        };

        return (
            <div className="flex flex-col font-sans bg-slate-950 text-white" style={commonContainerStyle}>
                <div className="absolute inset-0 bg-[#020617]"></div>
                <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-red-600 rounded-full blur-[150px] opacity-20 translate-x-1/3 -translate-y-1/3"></div>
                <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-blue-600 rounded-full blur-[150px] opacity-10 -translate-x-1/3 translate-y-1/3"></div>
                
                <div className="relative z-20 px-[60px] pt-[60px] flex justify-between items-start">
                    <div className="flex flex-col max-w-[700px]">
                        <span className="text-red-500 font-bold uppercase tracking-[0.4em] text-[24px] mb-[10px] block drop-shadow-md">Player Card</span>
                        <h2 className="text-[80px] font-black text-white uppercase tracking-tighter leading-[0.9] drop-shadow-xl">{player.name}</h2>
                        <span className="text-[40px] text-slate-400 font-bold mt-[10px] block">{teamName}</span>
                    </div>
                    
                    <div className="flex flex-col items-end">
                        <span className="text-[120px] font-black text-white leading-[0.8] drop-shadow-xl">{safeStats.elo}</span>
                        <span className="text-[32px] font-bold text-red-500 uppercase tracking-widest mt-2">ELO Rating</span>
                    </div>
                </div>

                <div className="flex-1 flex flex-col items-center justify-center w-full relative z-10 mt-[-40px]">
                    <div className="w-[640px] h-[640px] rounded-full p-[20px] bg-gradient-to-b from-slate-700 to-slate-900 shadow-[0_0_60px_rgba(0,0,0,0.5)]">
                         <div className="w-full h-full rounded-full overflow-hidden bg-slate-950 border-[10px] border-slate-800 flex items-center justify-center relative">
                            {player.avatar ? (
                                <img src={`data:image/png;base64,${player.avatar}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="avatar" />
                            ) : (
                                <span className="text-[280px] font-black text-slate-800 block">{name_initials}</span>
                            )}
                            <div className="absolute inset-0 rounded-full border-[4px] border-white/10 pointer-events-none"></div>
                        </div>
                    </div>
                </div>

                <div className="relative z-20 px-[60px] pb-[60px]">
                    <div className="bg-slate-900/80 backdrop-blur-xl border border-white/10 rounded-[50px] p-[50px] shadow-2xl flex justify-between items-center">
                        <div className="flex flex-col items-center w-1/3 border-r border-white/10">
                            <span className="text-[26px] font-bold text-slate-400 uppercase tracking-widest mb-[10px]">Win Rate</span>
                            <span className="text-[70px] font-black text-white leading-none drop-shadow-lg">{safeStats.winRate}<span className="text-[40px] text-emerald-500">%</span></span>
                        </div>
                        <div className="flex flex-col items-center w-1/3 border-r border-white/10">
                             <span className="text-[26px] font-bold text-slate-400 uppercase tracking-widest mb-[10px]">Matches</span>
                             <span className="text-[70px] font-black text-white leading-none drop-shadow-lg">{safeStats.played}</span>
                        </div>
                         <div className="flex flex-col items-center w-1/3">
                             <span className="text-[26px] font-bold text-slate-400 uppercase tracking-widest mb-[10px]">Wins</span>
                             <span className="text-[70px] font-black text-white leading-none drop-shadow-lg">{safeStats.wins}</span>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <>
            {createPortal(
                <div 
                    data-capture-target
                    style={{ 
                        // STRICT SIZING AND POSITIONING FOR PORTAL CONTENT
                        // This div is what actually gets captured.
                        width: `${FORMATS[format].width}px`, 
                        height: `${FORMATS[format].height}px`,
                        backgroundColor: '#020617',
                        margin: 0,
                        padding: 0,
                        overflow: 'hidden',
                        position: 'absolute', // ensure it stays in flow of portal
                        top: 0,
                        left: 0
                    }}
                >
                    <div ref={captureRef} style={{ width: '100%', height: '100%' }}>
                        {data && renderContent()}
                    </div>
                </div>,
                portalNode
            )}

            <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/95 backdrop-blur-xl p-0 sm:p-4 animate-fade-in" onClick={onClose}>
                 <div 
                    className="relative bg-slate-900/50 backdrop-blur-md border border-slate-700 rounded-xl shadow-2xl flex flex-col max-h-full overflow-hidden w-auto max-w-full" 
                    onClick={e => e.stopPropagation()}
                    style={{ zIndex: 70 }}
                >
                    <div className="p-4 border-b border-slate-700/80 flex justify-between items-center bg-slate-900">
                        <h2 className="text-lg font-bold text-white flex items-center gap-2">
                            <InstagramIcon className="w-5 h-5 text-red-500" />
                            Share Preview
                        </h2>
                        <button onClick={onClose} className="text-slate-400 hover:text-white">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>
                    </div>

                    <div className="flex-1 overflow-hidden relative bg-[#020617] flex items-center justify-center p-4 sm:p-8" ref={containerRef}>
                        <div 
                            style={{
                                width: `${FORMATS[format].width}px`, 
                                height: `${FORMATS[format].height}px`,
                                transform: `scale(${scale})`,
                                transformOrigin: 'center center',
                                boxShadow: '0 0 40px rgba(0,0,0,0.5)',
                                pointerEvents: 'none' 
                            }}
                        >
                            {data && renderContent()}
                        </div>
                    </div>

                    <div className="p-4 border-t border-slate-700/80 bg-slate-900 space-y-4">
                        <div className="flex justify-center gap-2 overflow-x-auto pb-2 sm:pb-0">
                            {(Object.keys(FORMATS) as AspectRatio[]).map((fmt) => (
                                <button
                                    key={fmt}
                                    onClick={() => setFormat(fmt)}
                                    className={`flex flex-col items-center p-2 rounded-lg border transition-all min-w-[80px] ${
                                        format === fmt 
                                        ? 'bg-slate-800 border-red-500 text-white' 
                                        : 'border-transparent text-slate-500 hover:bg-slate-800 hover:text-slate-300'
                                    }`}
                                >
                                    {FORMATS[fmt].icon}
                                    <span className="text-[10px] mt-1 font-medium whitespace-nowrap">{FORMATS[fmt].label}</span>
                                </button>
                            ))}
                        </div>

                        <div className="flex justify-end gap-3">
                            <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors">
                                Cancel
                            </button>
                            <button 
                                onClick={handleDownload}
                                disabled={isGenerating}
                                className="inline-flex items-center gap-2 px-6 py-2 text-sm font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-lg shadow-red-900/20 transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isGenerating ? (
                                    <>
                                        <svg className="animate-spin -ml-1 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                                        Generating...
                                    </>
                                ) : (
                                    <>
                                        <DownloadIcon className="w-4 h-4" />
                                        Download Image
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};
