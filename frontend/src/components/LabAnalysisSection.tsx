import type { LabAnalysis, MainElements, TraceElements } from '../types';

export const MAIN_ELEMENT_DEFS: { key: keyof MainElements; label: string; placeholder: string }[] = [
    { key: 'nh4', label: 'NH4', placeholder: '<0,10' },
    { key: 'k', label: 'K', placeholder: '0,4' },
    { key: 'na', label: 'Na', placeholder: '3,1' },
    { key: 'ca', label: 'Ca', placeholder: '1,2' },
    { key: 'k_ca', label: 'K/Ca', placeholder: '0,29' },
    { key: 'mg', label: 'Mg', placeholder: '0,3' },
    { key: 'si', label: 'Si', placeholder: '1,0' },
    { key: 'no3', label: 'NO3', placeholder: '<0,3' },
    { key: 'cl', label: 'Cl', placeholder: '0,2' },
    { key: 's', label: 'S', placeholder: '0,4' },
    { key: 'hco3', label: 'HCO3', placeholder: '5,74' },
    { key: 'p', label: 'P', placeholder: '<0,05' },
];

export const TRACE_ELEMENT_DEFS: { key: keyof TraceElements; label: string; placeholder: string }[] = [
    { key: 'fe', label: 'Fe', placeholder: '<0,3' },
    { key: 'mn', label: 'Mn', placeholder: '<0,3' },
    { key: 'zn', label: 'Zn', placeholder: '<0,2' },
    { key: 'b', label: 'B', placeholder: '31,1' },
    { key: 'cu', label: 'Cu', placeholder: '<0,3' },
    { key: 'mo', label: 'Mo', placeholder: '<0,3' },
    { key: 'al', label: 'Al *', placeholder: '<5,0' },
];

export function hasLabAnalysisData(analysis?: LabAnalysis): boolean {
    if (!analysis) return false;
    if (analysis.sample_date || analysis.sample_number || analysis.ec_ms_cm || analysis.ph) return true;
    const mainValues = Object.values(analysis.main_elements || {});
    if (mainValues.some((v) => v && v.trim() !== '')) return true;
    const traceValues = Object.values(analysis.trace_elements || {});
    return traceValues.some((v) => v && v.trim() !== '');
}

export function cleanLabAnalysis(analysis: LabAnalysis): LabAnalysis | undefined {
    const trimOrUndef = (v?: string) => (v && v.trim() !== '' ? v.trim() : undefined);

    const main_elements: MainElements = {};
    for (const def of MAIN_ELEMENT_DEFS) {
        const val = trimOrUndef(analysis.main_elements?.[def.key]);
        if (val !== undefined) main_elements[def.key] = val;
    }

    const trace_elements: TraceElements = {};
    for (const def of TRACE_ELEMENT_DEFS) {
        const val = trimOrUndef(analysis.trace_elements?.[def.key]);
        if (val !== undefined) trace_elements[def.key] = val;
    }

    const cleaned: LabAnalysis = {
        sample_date: trimOrUndef(analysis.sample_date),
        sample_number: trimOrUndef(analysis.sample_number),
        ec_ms_cm: trimOrUndef(analysis.ec_ms_cm),
        ph: trimOrUndef(analysis.ph),
        main_elements,
        trace_elements,
    };

    return hasLabAnalysisData(cleaned) ? cleaned : undefined;
}

interface LabAnalysisFieldsProps {
    title: string;
    value: LabAnalysis;
    onChange: (next: LabAnalysis) => void;
    accentColor?: string;
}

export function LabAnalysisFields({
    title,
    value,
    onChange,
    accentColor = '#10b981',
}: LabAnalysisFieldsProps) {
    const updateTop = (field: 'sample_date' | 'sample_number' | 'ec_ms_cm' | 'ph', val: string) => {
        onChange({ ...value, [field]: val });
    };

    const updateMain = (key: keyof MainElements, val: string) => {
        onChange({
            ...value,
            main_elements: { ...(value.main_elements || {}), [key]: val },
        });
    };

    const updateTrace = (key: keyof TraceElements, val: string) => {
        onChange({
            ...value,
            trace_elements: { ...(value.trace_elements || {}), [key]: val },
        });
    };

    return (
        <div
            style={{
                marginTop: '0.85rem',
                padding: '1rem',
                borderRadius: '10px',
                background: 'rgba(0, 0, 0, 0.2)',
                border: `1px solid ${accentColor}33`,
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem',
            }}
        >
            <div style={{ fontSize: '0.92rem', fontWeight: 600, color: accentColor }}>{title}</div>

            {/* Datos de muestra, EC y pH */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.7rem' }}>
                <div>
                    <label style={{ display: 'block', marginBottom: '0.25rem', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                        Fecha de muestra
                    </label>
                    <input
                        type="date"
                        className="glass-input"
                        style={{ padding: '0.5rem 0.65rem', fontSize: '0.88rem' }}
                        value={value.sample_date || ''}
                        onChange={(e) => updateTop('sample_date', e.target.value)}
                    />
                </div>
                <div>
                    <label style={{ display: 'block', marginBottom: '0.25rem', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                        Número de muestra
                    </label>
                    <input
                        type="text"
                        className="glass-input"
                        style={{ padding: '0.5rem 0.65rem', fontSize: '0.88rem' }}
                        placeholder="Ej. 202611270144"
                        value={value.sample_number || ''}
                        onChange={(e) => updateTop('sample_number', e.target.value)}
                    />
                </div>
                <div>
                    <label style={{ display: 'block', marginBottom: '0.25rem', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                        EC (mS/cm)
                    </label>
                    <input
                        type="text"
                        className="glass-input"
                        style={{ padding: '0.5rem 0.65rem', fontSize: '0.88rem' }}
                        placeholder="Ej. 0,7"
                        value={value.ec_ms_cm || ''}
                        onChange={(e) => updateTop('ec_ms_cm', e.target.value)}
                    />
                </div>
                <div>
                    <label style={{ display: 'block', marginBottom: '0.25rem', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                        pH
                    </label>
                    <input
                        type="text"
                        className="glass-input"
                        style={{ padding: '0.5rem 0.65rem', fontSize: '0.88rem' }}
                        placeholder="Ej. 7,8"
                        value={value.ph || ''}
                        onChange={(e) => updateTop('ph', e.target.value)}
                    />
                </div>
            </div>

            {/* Elementos principales (mmol/l) */}
            <div>
                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '0.5rem' }}>
                    Elementos principales (mmol/l)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(90px, 1fr))', gap: '0.5rem' }}>
                    {MAIN_ELEMENT_DEFS.map((def) => (
                        <div key={def.key}>
                            <label style={{ display: 'block', marginBottom: '0.2rem', color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                                {def.label}
                            </label>
                            <input
                                type="text"
                                className="glass-input"
                                style={{ padding: '0.45rem 0.55rem', fontSize: '0.85rem' }}
                                placeholder={def.placeholder}
                                value={value.main_elements?.[def.key] || ''}
                                onChange={(e) => updateMain(def.key, e.target.value)}
                            />
                        </div>
                    ))}
                </div>
            </div>

            {/* Oligoelementos (µmol/l) */}
            <div>
                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '0.5rem' }}>
                    Oligoelementos (µmol/l)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(90px, 1fr))', gap: '0.5rem' }}>
                    {TRACE_ELEMENT_DEFS.map((def) => (
                        <div key={def.key}>
                            <label style={{ display: 'block', marginBottom: '0.2rem', color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                                {def.label}
                            </label>
                            <input
                                type="text"
                                className="glass-input"
                                style={{ padding: '0.45rem 0.55rem', fontSize: '0.85rem' }}
                                placeholder={def.placeholder}
                                value={value.trace_elements?.[def.key] || ''}
                                onChange={(e) => updateTrace(def.key, e.target.value)}
                            />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

interface LabAnalysisTableProps {
    title: string;
    analysis?: LabAnalysis;
}

export function LabAnalysisTable({ title, analysis }: LabAnalysisTableProps) {
    if (!analysis || !hasLabAnalysisData(analysis)) return null;

    const headerStyle: React.CSSProperties = {
        background: '#0b660b',
        color: '#ffffff',
        fontWeight: 600,
        padding: '0.35rem 0.45rem',
        textAlign: 'center',
        border: '1px solid rgba(255, 255, 255, 0.25)',
        whiteSpace: 'nowrap',
        fontSize: '0.72rem',
    };

    const cellStyle: React.CSSProperties = {
        background: 'rgba(255, 255, 255, 0.94)',
        color: '#111827',
        padding: '0.35rem 0.45rem',
        textAlign: 'center',
        border: '1px solid #cbd5e1',
        whiteSpace: 'nowrap',
        fontSize: '0.74rem',
        fontWeight: 500,
    };

    return (
        <div style={{ width: '100%', overflowX: 'auto', borderRadius: '8px', border: '1px solid var(--card-border)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '920px' }}>
                <thead>
                    <tr>
                        <th colSpan={4} style={{ ...headerStyle, textAlign: 'left', fontSize: '0.78rem' }}>
                            {title}
                        </th>
                        <th colSpan={12} style={{ ...headerStyle, fontSize: '0.76rem' }}>
                            Elementos principales (mmol/l)
                        </th>
                        <th colSpan={7} style={{ ...headerStyle, fontSize: '0.76rem' }}>
                            Oligoelementos (µmol/l)
                        </th>
                    </tr>
                    <tr>
                        <th style={headerStyle}>Fecha de muestra</th>
                        <th style={headerStyle}>Número de muestra</th>
                        <th style={headerStyle}>EC (mS/cm)</th>
                        <th style={headerStyle}>pH</th>
                        {MAIN_ELEMENT_DEFS.map((def) => (
                            <th key={def.key} style={headerStyle}>
                                {def.label}
                            </th>
                        ))}
                        {TRACE_ELEMENT_DEFS.map((def) => (
                            <th key={def.key} style={headerStyle}>
                                {def.label}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td style={cellStyle}>{analysis.sample_date || '-'}</td>
                        <td style={cellStyle}>{analysis.sample_number || '-'}</td>
                        <td style={cellStyle}>{analysis.ec_ms_cm || '-'}</td>
                        <td style={cellStyle}>{analysis.ph || '-'}</td>
                        {MAIN_ELEMENT_DEFS.map((def) => (
                            <td key={def.key} style={cellStyle}>
                                {analysis.main_elements?.[def.key] || '-'}
                            </td>
                        ))}
                        {TRACE_ELEMENT_DEFS.map((def) => (
                            <td key={def.key} style={cellStyle}>
                                {analysis.trace_elements?.[def.key] || '-'}
                            </td>
                        ))}
                    </tr>
                </tbody>
            </table>
        </div>
    );
}
