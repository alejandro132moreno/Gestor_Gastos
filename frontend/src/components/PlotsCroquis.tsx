import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Map, Plus, ClipboardList, CheckCircle2, Info } from 'lucide-react';
import type { Plot } from '../types';

interface CroquisZone {
    key: string;
    name: string;
    x: number;
    y: number;
    w: number;
    h: number;
    fill: string;
    textColor?: string;
    plotType: 'invernadero' | 'suelo_abierto' | 'hidroponia';
    isUtility?: boolean;
    multiline?: string[];
}

interface PlotsCroquisProps {
    plots: Plot[];
    onCreateFromCroquis: (name: string, type: string) => void;
    onOpenForms?: (plotId: string) => void;
    canManagePlots?: boolean;
}

const CROQUIS_ZONES: CroquisZone[] = [
    // Upper left green column: Lote 11, 12, 13
    { key: 'lote-11', name: 'Lote 11', x: 160, y: 10, w: 75, h: 76.67, fill: '#b8f0c0', plotType: 'suelo_abierto' },
    { key: 'lote-12', name: 'Lote 12', x: 160, y: 86.67, w: 75, h: 76.67, fill: '#b8f0c0', plotType: 'suelo_abierto' },
    { key: 'lote-13', name: 'Lote 13', x: 160, y: 163.34, w: 75, h: 76.66, fill: '#b8f0c0', plotType: 'suelo_abierto' },

    // Upper middle block: Lote 9, Red Invernaderos 17-20, Bodega y pila, Lote 10
    { key: 'lote-9', name: 'Lote 9', x: 245, y: 10, w: 185, h: 72, fill: '#78e882', plotType: 'suelo_abierto' },
    { key: 'inv-18', name: 'Invernadero 18', x: 245, y: 82, w: 74, h: 43, fill: '#ef4444', textColor: '#ffffff', plotType: 'invernadero' },
    { key: 'inv-17', name: 'Invernadero 17', x: 319, y: 82, w: 74, h: 43, fill: '#ef4444', textColor: '#ffffff', plotType: 'invernadero' },
    { key: 'inv-19', name: 'Invernadero 19', x: 245, y: 125, w: 74, h: 43, fill: '#ef4444', textColor: '#ffffff', plotType: 'invernadero' },
    { key: 'inv-20', name: 'Invernadero 20', x: 319, y: 125, w: 74, h: 43, fill: '#ef4444', textColor: '#ffffff', plotType: 'invernadero' },
    {
        key: 'bodega-pila',
        name: 'Bodega y pila',
        x: 393,
        y: 82,
        w: 37,
        h: 86,
        fill: '#9fd3ff',
        plotType: 'suelo_abierto',
        isUtility: true,
        multiline: ['Bodega', 'y pila'],
    },
    { key: 'lote-10', name: 'Lote 10', x: 245, y: 168, w: 185, h: 72, fill: '#78e882', plotType: 'suelo_abierto' },

    // Upper right-middle column: Lote 8, 7, 6
    { key: 'lote-8', name: 'Lote 8', x: 440, y: 10, w: 56, h: 76.67, fill: '#f5ccf0', plotType: 'suelo_abierto' },
    { key: 'lote-7', name: 'Lote 7', x: 440, y: 86.67, w: 56, h: 76.67, fill: '#f6c49e', plotType: 'suelo_abierto' },
    { key: 'lote-6', name: 'Lote 6', x: 440, y: 163.34, w: 56, h: 76.66, fill: '#f6c49e', plotType: 'suelo_abierto' },

    // Upper right 4x4 grid: Invernaderos 1-16
    // Row 1: 13, 14, 15, 16
    { key: 'inv-13', name: 'Invernadero 13', x: 496, y: 10, w: 62.5, h: 57.5, fill: '#bce3fa', plotType: 'invernadero' },
    { key: 'inv-14', name: 'Invernadero 14', x: 558.5, y: 10, w: 62.5, h: 57.5, fill: '#bce3fa', plotType: 'invernadero' },
    { key: 'inv-15', name: 'Invernadero 15', x: 621, y: 10, w: 62.5, h: 57.5, fill: '#bce3fa', plotType: 'invernadero' },
    { key: 'inv-16', name: 'Invernadero 16', x: 683.5, y: 10, w: 62.5, h: 57.5, fill: '#bce3fa', plotType: 'invernadero' },
    // Row 2: 12, 11, 10, 9
    { key: 'inv-12', name: 'Invernadero 12', x: 496, y: 67.5, w: 62.5, h: 57.5, fill: '#bce3fa', plotType: 'invernadero' },
    { key: 'inv-11', name: 'Invernadero 11', x: 558.5, y: 67.5, w: 62.5, h: 57.5, fill: '#bce3fa', plotType: 'invernadero' },
    { key: 'inv-10', name: 'Invernadero 10', x: 621, y: 67.5, w: 62.5, h: 57.5, fill: '#bce3fa', plotType: 'invernadero' },
    { key: 'inv-9', name: 'Invernadero 9', x: 683.5, y: 67.5, w: 62.5, h: 57.5, fill: '#bce3fa', plotType: 'invernadero' },
    // Row 3: 5, 6, 7, 8
    { key: 'inv-5', name: 'Invernadero 5', x: 496, y: 125, w: 62.5, h: 57.5, fill: '#bce3fa', plotType: 'invernadero' },
    { key: 'inv-6', name: 'Invernadero 6', x: 558.5, y: 125, w: 62.5, h: 57.5, fill: '#bce3fa', plotType: 'invernadero' },
    { key: 'inv-7', name: 'Invernadero 7', x: 621, y: 125, w: 62.5, h: 57.5, fill: '#bce3fa', plotType: 'invernadero' },
    { key: 'inv-8', name: 'Invernadero 8', x: 683.5, y: 125, w: 62.5, h: 57.5, fill: '#bce3fa', plotType: 'invernadero' },
    // Row 4: 4, 3, 2, 1
    { key: 'inv-4', name: 'Invernadero 4', x: 496, y: 182.5, w: 62.5, h: 57.5, fill: '#bce3fa', plotType: 'invernadero' },
    { key: 'inv-3', name: 'Invernadero 3', x: 558.5, y: 182.5, w: 62.5, h: 57.5, fill: '#bce3fa', plotType: 'invernadero' },
    { key: 'inv-2', name: 'Invernadero 2', x: 621, y: 182.5, w: 62.5, h: 57.5, fill: '#bce3fa', plotType: 'invernadero' },
    { key: 'inv-1', name: 'Invernadero 1', x: 683.5, y: 182.5, w: 62.5, h: 57.5, fill: '#bce3fa', plotType: 'invernadero' },

    // Lower left: Lote 14, Lote 15
    { key: 'lote-14', name: 'Lote 14', x: 5, y: 254, w: 110, h: 118, fill: '#b8f0c0', plotType: 'suelo_abierto' },
    { key: 'lote-15', name: 'Lote 15', x: 5, y: 372, w: 110, h: 118, fill: '#b8f0c0', plotType: 'suelo_abierto' },

    // Lower center-left 2x2: Lote Viuda A-B, Lote Texas 1
    { key: 'viuda-top', name: 'Lote Viuda A-B', x: 245, y: 254, w: 92.5, h: 118, fill: '#f6c49e', plotType: 'suelo_abierto' },
    { key: 'texas-top', name: 'Lote Texas 1', x: 337.5, y: 254, w: 92.5, h: 118, fill: '#f6c49e', plotType: 'suelo_abierto' },
    { key: 'viuda-bottom', name: 'Lote Viuda A-B', x: 245, y: 372, w: 92.5, h: 118, fill: '#f6c49e', plotType: 'suelo_abierto' },
    { key: 'texas-bottom', name: 'Lote Texas 1', x: 337.5, y: 372, w: 92.5, h: 118, fill: '#f6c49e', plotType: 'suelo_abierto' },

    // Lower center-right: Lote 3, 4, 5
    { key: 'lote-3', name: 'Lote 3', x: 440, y: 254, w: 240, h: 78.67, fill: '#9bc2ee', plotType: 'suelo_abierto' },
    { key: 'lote-4', name: 'Lote 4', x: 440, y: 332.67, w: 240, h: 78.67, fill: '#9bc2ee', plotType: 'suelo_abierto' },
    { key: 'lote-5', name: 'Lote 5', x: 440, y: 411.34, w: 240, h: 78.66, fill: '#9bc2ee', plotType: 'suelo_abierto' },

    // Lower right: Lote 1, Lote 2
    { key: 'lote-1', name: 'Lote 1', x: 800, y: 254, w: 170, h: 118, fill: '#9bc2ee', plotType: 'suelo_abierto' },
    { key: 'lote-2', name: 'Lote 2', x: 800, y: 372, w: 170, h: 118, fill: '#9bc2ee', plotType: 'suelo_abierto' },
];

export default function PlotsCroquis({ plots, onCreateFromCroquis, onOpenForms, canManagePlots = true }: PlotsCroquisProps) {
    const [selectedZone, setSelectedZone] = useState<CroquisZone | null>(null);
    const [hoveredKey, setHoveredKey] = useState<string | null>(null);

    const findMatchingPlot = (zoneName: string): Plot | undefined => {
        const normalized = zoneName.trim().toLowerCase();
        return plots.find((p) => p.name.trim().toLowerCase() === normalized);
    };

    const registeredCount = CROQUIS_ZONES.filter((z) => !z.isUtility && findMatchingPlot(z.name)).length;
    const matchedPlot = selectedZone ? findMatchingPlot(selectedZone.name) : undefined;

    return (
        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ background: 'rgba(16, 185, 129, 0.12)', padding: '0.6rem', borderRadius: '10px', color: 'var(--primary)' }}>
                        <Map size={22} />
                    </div>
                    <div>
                        <h3 style={{ fontSize: '1.2rem', fontWeight: 600, margin: 0 }}>Croquis General de Lotes e Invernaderos</h3>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>
                            Haz clic en cualquier lote o invernadero para ver su estado, registrarlo o abrir sus formularios ({registeredCount} registrados en el mapa).
                        </p>
                    </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '0.8rem', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
                        Registrado
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#6b7280', display: 'inline-block' }} />
                        Caminos / Áreas reservadas
                    </span>
                </div>
            </div>

            <div style={{ width: '100%', overflowX: 'auto', background: 'rgba(255, 255, 255, 0.94)', borderRadius: '12px', padding: '0.75rem', border: '1px solid var(--card-border)' }}>
                <svg
                    viewBox="0 0 975 500"
                    style={{ width: '100%', minWidth: '720px', height: 'auto', display: 'block', userSelect: 'none' }}
                    role="img"
                    aria-label="Croquis de Lotes e Invernaderos"
                >
                    <defs>
                        {/* Fine dotted hatch pattern (left reserved area) */}
                        <pattern id="croquis-dots" width="4" height="4" patternUnits="userSpaceOnUse">
                            <rect width="4" height="4" fill="#f3f4f6" />
                            <circle cx="1.5" cy="1.5" r="0.9" fill="#374151" />
                            <circle cx="3.5" cy="3.5" r="0.9" fill="#374151" />
                        </pattern>
                        {/* Diagonal stripe pattern (right reserved area) */}
                        <pattern id="croquis-diagonal" width="6" height="6" patternTransform="rotate(-45 0 0)" patternUnits="userSpaceOnUse">
                            <rect width="6" height="6" fill="#f3f4f6" />
                            <line x1="0" y1="0" x2="0" y2="6" stroke="#374151" strokeWidth="2" />
                        </pattern>
                    </defs>

                    {/* Hatched areas */}
                    <rect x={115} y={254} width={130} height={236} fill="url(#croquis-dots)" stroke="#1f2937" strokeWidth={1.2} />
                    <rect x={680} y={254} width={120} height={236} fill="url(#croquis-diagonal)" stroke="#1f2937" strokeWidth={1.2} />

                    {/* Roads / Corridors */}
                    <rect x={235} y={10} width={10} height={230} fill="#6b7280" stroke="#1f2937" strokeWidth={1.2} />
                    <rect x={430} y={10} width={10} height={230} fill="#6b7280" stroke="#1f2937" strokeWidth={1.2} />
                    <rect x={430} y={254} width={10} height={236} fill="#6b7280" stroke="#1f2937" strokeWidth={1.2} />
                    <rect x={5} y={240} width={965} height={14} fill="#6b7280" stroke="#1f2937" strokeWidth={1.2} />

                    {/* Interactive Lotes & Invernaderos */}
                    {CROQUIS_ZONES.map((zone) => {
                        const isRegistered = Boolean(findMatchingPlot(zone.name));
                        const isSelected = selectedZone?.key === zone.key;
                        const isHovered = hoveredKey === zone.key;
                        const centerX = zone.x + zone.w / 2;
                        const centerY = zone.y + zone.h / 2;
                        const fontSize = zone.isUtility
                            ? 7.5
                            : zone.name.startsWith('Invernadero')
                            ? zone.w < 70
                                ? 7.5
                                : 8.5
                            : zone.w < 70
                            ? 9
                            : 10.5;

                        return (
                            <g
                                key={zone.key}
                                onClick={() => setSelectedZone(zone)}
                                onMouseEnter={() => setHoveredKey(zone.key)}
                                onMouseLeave={() => setHoveredKey(null)}
                                style={{ cursor: 'pointer' }}
                            >
                                <rect
                                    x={zone.x}
                                    y={zone.y}
                                    width={zone.w}
                                    height={zone.h}
                                    fill={zone.fill}
                                    stroke={isSelected ? '#0f172a' : '#1f2937'}
                                    strokeWidth={isSelected ? 2.8 : isHovered ? 2 : 1.1}
                                    opacity={isHovered && !isSelected ? 0.88 : 1}
                                />

                                {isSelected && (
                                    <rect
                                        x={zone.x + 2}
                                        y={zone.y + 2}
                                        width={zone.w - 4}
                                        height={zone.h - 4}
                                        fill="none"
                                        stroke="#10b981"
                                        strokeWidth={2}
                                        pointerEvents="none"
                                    />
                                )}

                                {zone.multiline ? (
                                    <text
                                        x={centerX}
                                        y={centerY - 4}
                                        textAnchor="middle"
                                        dominantBaseline="middle"
                                        fill={zone.textColor || '#111827'}
                                        fontSize={fontSize}
                                        fontWeight={600}
                                        pointerEvents="none"
                                    >
                                        {zone.multiline.map((line, i) => (
                                            <tspan key={line} x={centerX} dy={i === 0 ? 0 : 10}>
                                                {line}
                                            </tspan>
                                        ))}
                                    </text>
                                ) : (
                                    <text
                                        x={centerX}
                                        y={centerY}
                                        textAnchor="middle"
                                        dominantBaseline="middle"
                                        fill={zone.textColor || '#111827'}
                                        fontSize={fontSize}
                                        fontWeight={600}
                                        pointerEvents="none"
                                    >
                                        {zone.name}
                                    </text>
                                )}

                                {isRegistered && (
                                    <circle
                                        cx={zone.x + zone.w - 6}
                                        cy={zone.y + 6}
                                        r={3.5}
                                        fill="#10b981"
                                        stroke="#ffffff"
                                        strokeWidth={1}
                                        pointerEvents="none"
                                    />
                                )}
                            </g>
                        );
                    })}
                </svg>
            </div>

            {/* Selected Zone Details / Action Bar */}
            {selectedZone ? (
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '1rem',
                        padding: '1rem 1.25rem',
                        borderRadius: '12px',
                        background: 'rgba(255, 255, 255, 0.04)',
                        border: '1px solid var(--card-border)',
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        {matchedPlot ? (
                            <CheckCircle2 size={20} color="var(--primary)" />
                        ) : (
                            <Info size={20} color="#38bdf8" />
                        )}
                        <div>
                            <div style={{ fontWeight: 600, fontSize: '1rem' }}>
                                {selectedZone.name}
                                {matchedPlot && (
                                    <span style={{ marginLeft: '0.5rem', fontSize: '0.75rem', background: 'rgba(16, 185, 129, 0.15)', color: 'var(--primary)', padding: '0.15rem 0.5rem', borderRadius: '999px' }}>
                                        Registrado
                                    </span>
                                )}
                            </div>
                            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                                {matchedPlot
                                    ? `Tipo: ${matchedPlot.type.replace('_', ' ')} • ${matchedPlot.hectareas} ha • Capacidad: ${matchedPlot.capacidad_plantas || 0} plantas`
                                    : selectedZone.isUtility
                                    ? 'Área operativa de almacenamiento y pila de agua.'
                                    : `Este espacio aún no está dado de alta en la base de datos (${selectedZone.plotType.replace('_', ' ')}).`}
                            </div>
                        </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                        {matchedPlot ? (
                            onOpenForms ? (
                                <button
                                    type="button"
                                    className="btn"
                                    onClick={() => onOpenForms(matchedPlot.id)}
                                    style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.55rem 1rem', fontSize: '0.9rem' }}
                                >
                                    <ClipboardList size={16} />
                                    Ver / Crear Formularios
                                </button>
                            ) : (
                                <Link
                                    to={`/plots?tab=formularios&plotId=${matchedPlot.id}`}
                                    className="btn"
                                    style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', textDecoration: 'none', padding: '0.55rem 1rem', fontSize: '0.9rem' }}
                                >
                                    <ClipboardList size={16} />
                                    Ver / Crear Formularios
                                </Link>
                            )
                        ) : (
                            !selectedZone.isUtility && canManagePlots && (
                                <button
                                    type="button"
                                    className="btn"
                                    onClick={() => onCreateFromCroquis(selectedZone.name, selectedZone.plotType)}
                                    style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.55rem 1rem', fontSize: '0.9rem' }}
                                >
                                    <Plus size={16} />
                                    Registrar "{selectedZone.name}"
                                </button>
                            )
                        )}
                    </div>
                </div>
            ) : (
                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                    Selecciona cualquier lote o invernadero en el croquis para ver su información o registrarlo.
                </div>
            )}
        </div>
    );
}
