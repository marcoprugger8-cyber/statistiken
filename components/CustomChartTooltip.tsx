import React from 'react';
import { EloHistoryPoint } from '../types';

interface CustomTooltipProps {
    active?: boolean;
    payload?: any[];
    label?: string;
    payloadLabels?: { key: string; name: string; color?: string }[];
}

export const CustomChartTooltip: React.FC<CustomTooltipProps> = ({ active, payload, label, payloadLabels }) => {
    if (active && payload && payload.length) {
        const data: EloHistoryPoint = payload[0].payload;
        return (
            <div className="p-3 bg-slate-700/80 backdrop-blur-md border border-slate-600 rounded-lg shadow-lg text-sm">
                <p className="font-bold text-white mb-2">{`Date: ${label}`}</p>
                {payload.map((p, i) => {
                    const labelInfo = payloadLabels?.find(pl => pl.key === p.dataKey);
                    return (
                        <p key={i} style={{ color: p.stroke || labelInfo?.color || '#3b82f6' }}>
                           {labelInfo?.name || p.name}: <span className="font-semibold">{p.value}</span>
                        </p>
                    )
                })}
                {data.opponent && <p className="text-slate-300 mt-1">{`vs ${data.opponent}`}</p>}
                {data.result && <p className="text-slate-300">{`Result: ${data.result}`}</p>}
            </div>
        );
    }
    return null;
};