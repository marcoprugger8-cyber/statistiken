import React, { useState, useEffect, useMemo } from 'react';
import { Player, Match } from '../types';

interface PlayerNode extends Player {
    x: number;
    y: number;
    radius: number;
}

interface MatchLink {
    source: PlayerNode;
    target: PlayerNode;
}

interface PlayerConstellationProps {
    players: Player[];
    matches: Match[];
    onPlayerClick: (playerId: string) => void;
}

export const PlayerConstellation: React.FC<PlayerConstellationProps> = ({ players, matches, onPlayerClick }) => {
    const [nodes, setNodes] = useState<PlayerNode[]>([]);
    const [links, setLinks] = useState<MatchLink[]>([]);
    const [hoveredPlayerId, setHoveredPlayerId] = useState<string | null>(null);

    const width = 800;
    const height = 600;

    useEffect(() => {
        const newNodes: PlayerNode[] = players.map(player => {
            const eloFactor = (player.elo - 1450) / 300; // Normalize ELO to a 0-1 range (approx)
            return {
                ...player,
                x: Math.random() * (width - 100) + 50,
                y: Math.random() * (height - 100) + 50,
                radius: 5 + Math.max(0, eloFactor) * 15,
            };
        });

        const playerMap = new Map(newNodes.map(p => [p.id, p]));
        
        const playedAgainst = new Set<string>();
        const newLinks: MatchLink[] = [];

        matches.forEach(match => {
            (match.games || []).forEach(game => {
                 if (game.type === 'singles') {
                    const p1 = playerMap.get(game.homePlayerId!);
                    const p2 = playerMap.get(game.awayPlayerId!);
                    if (p1 && p2) {
                        const linkKey = [p1.id, p2.id].sort().join('-');
                        if (!playedAgainst.has(linkKey)) {
                            newLinks.push({ source: p1, target: p2 });
                            playedAgainst.add(linkKey);
                        }
                    }
                }
            });
        });

        setNodes(newNodes);
        setLinks(newLinks);
    }, [players, matches]);

    const hoveredConnections = useMemo(() => {
        if (!hoveredPlayerId) return { players: new Set(), links: new Set() };
        
        const connectedPlayers = new Set<string>([hoveredPlayerId]);
        const connectedLinks = new Set<MatchLink>();

        links.forEach(link => {
            if (link.source.id === hoveredPlayerId) {
                connectedPlayers.add(link.target.id);
                connectedLinks.add(link);
            } else if (link.target.id === hoveredPlayerId) {
                connectedPlayers.add(link.source.id);
                connectedLinks.add(link);
            }
        });

        return { players: connectedPlayers, links: connectedLinks };
    }, [hoveredPlayerId, links]);

    return (
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" style={{ userSelect: 'none' }}>
            <defs>
                <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="4" result="coloredBlur" />
                    <feMerge>
                        <feMergeNode in="coloredBlur" />
                        <feMergeNode in="SourceGraphic" />
                    </feMerge>
                </filter>
            </defs>
            <g className="links">
                {links.map((link, i) => {
                    const isHovered = hoveredPlayerId && hoveredConnections.links.has(link);
                    return (
                        <line
                            key={i}
                            x1={link.source.x}
                            y1={link.source.y}
                            x2={link.target.x}
                            y2={link.target.y}
                            stroke="#334155"
                            strokeWidth={isHovered ? 1.5 : 0.5}
                            strokeOpacity={isHovered ? 1 : 0.5}
                            className="transition-all duration-200"
                        />
                    );
                })}
            </g>
            <g className="nodes">
                {nodes.map(node => {
                    const isHovered = hoveredPlayerId === node.id;
                    const isConnected = hoveredPlayerId && hoveredConnections.players.has(node.id);
                    const isDimmed = hoveredPlayerId && !isConnected;

                    return (
                        <g
                            key={node.id}
                            transform={`translate(${node.x},${node.y})`}
                            className="cursor-pointer group"
                            onClick={() => onPlayerClick(node.id)}
                            onMouseEnter={() => setHoveredPlayerId(node.id)}
                            onMouseLeave={() => setHoveredPlayerId(null)}
                        >
                            <circle
                                r={node.radius}
                                fill={isHovered ? '#60a5fa' : '#3b82f6'}
                                stroke="#93c5fd"
                                strokeWidth={isHovered ? 2 : 0}
                                opacity={isDimmed ? 0.2 : 1}
                                style={{ filter: isHovered ? 'url(#glow)' : 'none' }}
                                className="transition-all duration-200"
                            />
                            <text
                                textAnchor="middle"
                                dy=".3em"
                                fill="#f1f5f9"
                                fontSize={node.radius / 2.5}
                                className={`font-bold transition-opacity duration-200 ${isHovered || isConnected ? 'opacity-100' : 'opacity-0'} group-hover:opacity-100`}
                                style={{ pointerEvents: 'none' }}
                            >
                                {node.name.split(' ')[0]}
                            </text>
                        </g>
                    );
                })}
            </g>
        </svg>
    );
};
