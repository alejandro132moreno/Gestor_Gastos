import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Plus, Trash2, CloudSun, Layers, Package, Droplets } from 'lucide-react';
import type {
    Plot,
    PlotForm,
    PlotFormInput,
    PlotFormProduct,
    ClimateConditions,
    SoilConditions,
    WaterConditions,
    LabAnalysis,
} from '../../types';
import { LabAnalysisFields, cleanLabAnalysis } from '../LabAnalysisSection';

interface PlotFormModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (form: PlotFormInput) => Promise<void> | void;
    plots: Plot[];
    defaultPlotId?: string;
    editingForm?: PlotForm | null;
}

const parseOptionalNumber = (value: string): number | undefined => {
    if (value.trim() === '') return undefined;
    const parsed = parseFloat(value);
    return Number.isNaN(parsed) ? undefined : parsed;
};

const toInputValue = (value?: number): string => (value !== undefined && value !== null ? String(value) : '');

export default function PlotFormModal({
    isOpen,
    onClose,
    onSave,
    plots,
    defaultPlotId,
    editingForm,
}: PlotFormModalProps) {
    const [plotId, setPlotId] = useState('');
    const [title, setTitle] = useState('');
    const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
    const [products, setProducts] = useState<PlotFormProduct[]>([]);
    const [notes, setNotes] = useState('');

    // Climate fields
    const [temperatureC, setTemperatureC] = useState('');
    const [humidityPct, setHumidityPct] = useState('');
    const [weather, setWeather] = useState('');
    const [rainfallMm, setRainfallMm] = useState('');
    const [sunlightHours, setSunlightHours] = useState('');
    const [windSpeedKmh, setWindSpeedKmh] = useState('');
    const [climateNotes, setClimateNotes] = useState('');

    // Soil fields
    const [soilType, setSoilType] = useState('');
    const [ph, setPh] = useState('');
    const [moisturePct, setMoisturePct] = useState('');
    const [ec, setEc] = useState('');
    const [organicMatterPct, setOrganicMatterPct] = useState('');
    const [drainage, setDrainage] = useState('');
    const [nutrientsNotes, setNutrientsNotes] = useState('');
    const [soilAnalysis, setSoilAnalysis] = useState<LabAnalysis>({});

    // Water fields
    const [waterSource, setWaterSource] = useState('');
    const [waterNotes, setWaterNotes] = useState('');
    const [waterAnalysis, setWaterAnalysis] = useState<LabAnalysis>({});

    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (!isOpen) return;

        if (editingForm) {
            setPlotId(editingForm.plot_id);
            setTitle(editingForm.title);
            setDate(editingForm.date);
            setProducts(editingForm.products || []);
            setNotes(editingForm.notes || '');

            const c = editingForm.climate_conditions || {};
            setTemperatureC(toInputValue(c.temperature_c));
            setHumidityPct(toInputValue(c.humidity_pct));
            setWeather(c.weather || '');
            setRainfallMm(toInputValue(c.rainfall_mm));
            setSunlightHours(toInputValue(c.sunlight_hours));
            setWindSpeedKmh(toInputValue(c.wind_speed_kmh));
            setClimateNotes(c.notes || '');

            const s = editingForm.soil_conditions || {};
            setSoilType(s.soil_type || '');
            setPh(toInputValue(s.ph));
            setMoisturePct(toInputValue(s.moisture_pct));
            setEc(toInputValue(s.electrical_conductivity));
            setOrganicMatterPct(toInputValue(s.organic_matter_pct));
            setDrainage(s.drainage || '');
            setNutrientsNotes(s.nutrients_notes || '');
            setSoilAnalysis(s.analysis || {});

            const w = editingForm.water_conditions || {};
            setWaterSource(w.water_source || '');
            setWaterNotes(w.notes || '');
            setWaterAnalysis(w.analysis || {});
        } else {
            setPlotId(defaultPlotId || (plots[0]?.id ?? ''));
            setTitle('');
            setDate(new Date().toISOString().slice(0, 10));
            setProducts([]);
            setNotes('');
            setTemperatureC('');
            setHumidityPct('');
            setWeather('');
            setRainfallMm('');
            setSunlightHours('');
            setWindSpeedKmh('');
            setClimateNotes('');
            setSoilType('');
            setPh('');
            setMoisturePct('');
            setEc('');
            setOrganicMatterPct('');
            setDrainage('');
            setNutrientsNotes('');
            setSoilAnalysis({});
            setWaterSource('');
            setWaterNotes('');
            setWaterAnalysis({});
        }
    }, [editingForm, isOpen, defaultPlotId, plots]);

    const handleAddProduct = () => {
        const tempId =
            typeof crypto !== 'undefined' && crypto.randomUUID
                ? crypto.randomUUID()
                : Math.random().toString(36).substring(2);
        setProducts([...products, { id: tempId, name: '', category: 'Fertilizante', quantity: 0, unit: 'Kg', notes: '' }]);
    };

    const handleRemoveProduct = (index: number) => {
        setProducts(products.filter((_, i) => i !== index));
    };

    const handleProductChange = (index: number, field: keyof PlotFormProduct, value: string | number) => {
        setProducts(products.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!plotId) {
            alert('Debes seleccionar un lote.');
            return;
        }
        setIsSaving(true);

        const climate_conditions: ClimateConditions = {
            temperature_c: parseOptionalNumber(temperatureC),
            humidity_pct: parseOptionalNumber(humidityPct),
            weather: weather || undefined,
            rainfall_mm: parseOptionalNumber(rainfallMm),
            sunlight_hours: parseOptionalNumber(sunlightHours),
            wind_speed_kmh: parseOptionalNumber(windSpeedKmh),
            notes: climateNotes.trim() || undefined,
        };

        const soil_conditions: SoilConditions = {
            soil_type: soilType || undefined,
            ph: parseOptionalNumber(ph),
            moisture_pct: parseOptionalNumber(moisturePct),
            electrical_conductivity: parseOptionalNumber(ec),
            organic_matter_pct: parseOptionalNumber(organicMatterPct),
            drainage: drainage || undefined,
            nutrients_notes: nutrientsNotes.trim() || undefined,
            analysis: cleanLabAnalysis(soilAnalysis),
        };

        const water_conditions: WaterConditions = {
            water_source: waterSource || undefined,
            notes: waterNotes.trim() || undefined,
            analysis: cleanLabAnalysis(waterAnalysis),
        };

        try {
            await onSave({
                plot_id: plotId,
                title: title.trim(),
                date,
                products,
                climate_conditions,
                soil_conditions,
                water_conditions,
                notes: notes.trim() || undefined,
            });
        } finally {
            setIsSaving(false);
        }
    };

    if (!isOpen) return null;

    return createPortal(
        <div
            style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: 'rgba(15, 23, 42, 0.75)',
                backdropFilter: 'blur(8px)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                zIndex: 1000,
                padding: '1rem',
            }}
        >
            <div
                className="glass-panel animate-slide-up"
                style={{ width: '100%', maxWidth: '760px', maxHeight: '90vh', overflowY: 'auto', padding: '2rem' }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                    <h3 style={{ fontSize: '1.5rem', fontWeight: 600 }}>
                        {editingForm ? 'Editar Formulario de Lote' : 'Nuevo Formulario de Lote'}
                    </h3>
                    <button
                        type="button"
                        onClick={onClose}
                        style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                    >
                        <X size={24} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    {/* Datos generales del lote */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Lote *</label>
                            <select
                                className="glass-input"
                                value={plotId}
                                onChange={(e) => setPlotId(e.target.value)}
                                required
                            >
                                <option value="">Seleccionar lote...</option>
                                {plots.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.name} ({p.type.replace('_', ' ')})
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Título del Registro *</label>
                            <input
                                type="text"
                                className="glass-input"
                                placeholder="Ej. Evaluación y fertilización semanal"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                required
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Fecha *</label>
                            <input
                                type="date"
                                className="glass-input"
                                value={date}
                                onChange={(e) => setDate(e.target.value)}
                                required
                            />
                        </div>
                    </div>

                    {/* Productos */}
                    <div
                        style={{
                            padding: '1.25rem',
                            background: 'rgba(0, 0, 0, 0.15)',
                            borderRadius: '12px',
                            border: '1px dashed var(--card-border)',
                        }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', gap: '1rem', flexWrap: 'wrap' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Package size={18} color="var(--primary)" />
                                <h4 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Productos Aplicados / Asignados</h4>
                            </div>
                            <button
                                type="button"
                                onClick={handleAddProduct}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.4rem',
                                    background: 'rgba(16, 185, 129, 0.15)',
                                    color: 'var(--primary)',
                                    border: '1px solid rgba(16, 185, 129, 0.35)',
                                    padding: '0.45rem 0.9rem',
                                    borderRadius: '8px',
                                    cursor: 'pointer',
                                    fontSize: '0.85rem',
                                    fontWeight: 500,
                                }}
                            >
                                <Plus size={16} /> Añadir Producto
                            </button>
                        </div>

                        {products.length === 0 ? (
                            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center', margin: '0.75rem 0' }}>
                                No hay productos agregados. Pulsa "Añadir Producto" para registrar insumos, semillas o fertilizantes.
                            </p>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                {products.map((prod, index) => (
                                    <div
                                        key={prod.id}
                                        style={{
                                            display: 'grid',
                                            gridTemplateColumns: '2fr 1.2fr 1fr 1fr 1.5fr auto',
                                            gap: '0.5rem',
                                            alignItems: 'center',
                                            background: 'rgba(0, 0, 0, 0.2)',
                                            padding: '0.75rem',
                                            borderRadius: '8px',
                                        }}
                                    >
                                        <input
                                            type="text"
                                            className="glass-input"
                                            placeholder="Producto *"
                                            required
                                            value={prod.name}
                                            onChange={(e) => handleProductChange(index, 'name', e.target.value)}
                                        />
                                        <select
                                            className="glass-input"
                                            value={prod.category || ''}
                                            onChange={(e) => handleProductChange(index, 'category', e.target.value)}
                                        >
                                            <option value="Fertilizante">Fertilizante</option>
                                            <option value="Semilla">Semilla</option>
                                            <option value="Plaguicida">Plaguicida</option>
                                            <option value="Sustrato">Sustrato</option>
                                            <option value="Nutriente">Nutriente</option>
                                            <option value="Otro">Otro</option>
                                        </select>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            className="glass-input"
                                            placeholder="Cant."
                                            value={prod.quantity === 0 ? '' : prod.quantity}
                                            onChange={(e) => handleProductChange(index, 'quantity', parseFloat(e.target.value) || 0)}
                                        />
                                        <select
                                            className="glass-input"
                                            value={prod.unit}
                                            onChange={(e) => handleProductChange(index, 'unit', e.target.value)}
                                        >
                                            <option value="Kg">Kg</option>
                                            <option value="Litros">Litros</option>
                                            <option value="Gramos">Gramos</option>
                                            <option value="ml">ml</option>
                                            <option value="Bultos">Bultos</option>
                                            <option value="Unidades">Unidades</option>
                                        </select>
                                        <input
                                            type="text"
                                            className="glass-input"
                                            placeholder="Dosis / notas"
                                            value={prod.notes || ''}
                                            onChange={(e) => handleProductChange(index, 'notes', e.target.value)}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveProduct(index)}
                                            style={{
                                                background: 'rgba(239, 68, 68, 0.2)',
                                                color: 'var(--danger)',
                                                border: 'none',
                                                borderRadius: '8px',
                                                padding: '0.6rem',
                                                cursor: 'pointer',
                                            }}
                                            title="Quitar producto"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Condiciones del Clima */}
                    <div
                        style={{
                            padding: '1.25rem',
                            background: 'rgba(56, 189, 248, 0.05)',
                            borderRadius: '12px',
                            border: '1px solid rgba(56, 189, 248, 0.2)',
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                            <CloudSun size={18} color="#38bdf8" />
                            <h4 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Condiciones del Clima</h4>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.85rem' }}>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.35rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                    Temperatura (°C)
                                </label>
                                <input
                                    type="number"
                                    step="0.1"
                                    className="glass-input"
                                    placeholder="Ej. 24.5"
                                    value={temperatureC}
                                    onChange={(e) => setTemperatureC(e.target.value)}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.35rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                    Humedad Relativa (%)
                                </label>
                                <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    max="100"
                                    className="glass-input"
                                    placeholder="Ej. 65"
                                    value={humidityPct}
                                    onChange={(e) => setHumidityPct(e.target.value)}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.35rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                    Estado Climático
                                </label>
                                <select className="glass-input" value={weather} onChange={(e) => setWeather(e.target.value)}>
                                    <option value="">Seleccionar...</option>
                                    <option value="Soleado">Soleado</option>
                                    <option value="Parcialmente Nublado">Parcialmente Nublado</option>
                                    <option value="Nublado">Nublado</option>
                                    <option value="Lluvioso">Lluvioso</option>
                                    <option value="Ventoso">Ventoso</option>
                                    <option value="Controlado (Invernadero)">Controlado (Invernadero)</option>
                                </select>
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.35rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                    Precipitación (mm)
                                </label>
                                <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    className="glass-input"
                                    placeholder="Ej. 12.0"
                                    value={rainfallMm}
                                    onChange={(e) => setRainfallMm(e.target.value)}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.35rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                    Horas de Luz
                                </label>
                                <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    max="24"
                                    className="glass-input"
                                    placeholder="Ej. 10.5"
                                    value={sunlightHours}
                                    onChange={(e) => setSunlightHours(e.target.value)}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.35rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                    Viento (km/h)
                                </label>
                                <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    className="glass-input"
                                    placeholder="Ej. 14"
                                    value={windSpeedKmh}
                                    onChange={(e) => setWindSpeedKmh(e.target.value)}
                                />
                            </div>
                        </div>
                        <div style={{ marginTop: '0.85rem' }}>
                            <input
                                type="text"
                                className="glass-input"
                                placeholder="Observaciones del clima (ej. heladas nocturnas, ventilación abierta...)"
                                value={climateNotes}
                                onChange={(e) => setClimateNotes(e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Condiciones del Suelo */}
                    <div
                        style={{
                            padding: '1.25rem',
                            background: 'rgba(132, 204, 22, 0.05)',
                            borderRadius: '12px',
                            border: '1px solid rgba(132, 204, 22, 0.25)',
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                            <Layers size={18} color="var(--secondary)" />
                            <h4 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Condiciones del Suelo</h4>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.85rem' }}>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.35rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                    Tipo de Suelo / Sustrato
                                </label>
                                <select className="glass-input" value={soilType} onChange={(e) => setSoilType(e.target.value)}>
                                    <option value="">Seleccionar...</option>
                                    <option value="Franco">Franco</option>
                                    <option value="Arcilloso">Arcilloso</option>
                                    <option value="Arenoso">Arenoso</option>
                                    <option value="Limoso">Limoso</option>
                                    <option value="Fibra de coco">Fibra de coco</option>
                                    <option value="Turba / Peat moss">Turba / Peat moss</option>
                                    <option value="Perlita / Hidropónico">Perlita / Hidropónico</option>
                                    <option value="Otro">Otro</option>
                                </select>
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.35rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                    pH del Suelo
                                </label>
                                <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    max="14"
                                    className="glass-input"
                                    placeholder="Ej. 6.5"
                                    value={ph}
                                    onChange={(e) => setPh(e.target.value)}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.35rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                    Humedad Suelo (%)
                                </label>
                                <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    max="100"
                                    className="glass-input"
                                    placeholder="Ej. 45"
                                    value={moisturePct}
                                    onChange={(e) => setMoisturePct(e.target.value)}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.35rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                    CE (dS/m)
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    className="glass-input"
                                    placeholder="Ej. 1.8"
                                    value={ec}
                                    onChange={(e) => setEc(e.target.value)}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.35rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                    Materia Orgánica (%)
                                </label>
                                <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    max="100"
                                    className="glass-input"
                                    placeholder="Ej. 3.5"
                                    value={organicMatterPct}
                                    onChange={(e) => setOrganicMatterPct(e.target.value)}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.35rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                    Drenaje
                                </label>
                                <select className="glass-input" value={drainage} onChange={(e) => setDrainage(e.target.value)}>
                                    <option value="">Seleccionar...</option>
                                    <option value="Bueno">Bueno</option>
                                    <option value="Moderado">Moderado</option>
                                    <option value="Deficiente">Deficiente</option>
                                </select>
                            </div>
                        </div>
                        <div style={{ marginTop: '0.85rem' }}>
                            <input
                                type="text"
                                className="glass-input"
                                placeholder="Nutrientes y notas de suelo (ej. N-P-K equilibrado, compactación baja...)"
                                value={nutrientsNotes}
                                onChange={(e) => setNutrientsNotes(e.target.value)}
                            />
                        </div>

                        <LabAnalysisFields
                            title="Análisis de Suelo (Elementos principales y Oligoelementos)"
                            value={soilAnalysis}
                            onChange={setSoilAnalysis}
                            accentColor="#84cc16"
                        />
                    </div>

                    {/* Condiciones y Análisis del Agua */}
                    <div
                        style={{
                            padding: '1.25rem',
                            background: 'rgba(16, 185, 129, 0.05)',
                            borderRadius: '12px',
                            border: '1px solid rgba(16, 185, 129, 0.25)',
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                            <Droplets size={18} color="var(--primary)" />
                            <h4 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Condiciones y Análisis del Agua</h4>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem' }}>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.35rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                    Fuente de Agua
                                </label>
                                <select className="glass-input" value={waterSource} onChange={(e) => setWaterSource(e.target.value)}>
                                    <option value="">Seleccionar...</option>
                                    <option value="Agua de manantial">Agua de manantial</option>
                                    <option value="Pozo">Pozo</option>
                                    <option value="Presa / Canal">Presa / Canal</option>
                                    <option value="Captación pluvial">Captación pluvial</option>
                                    <option value="Solución nutritiva">Solución nutritiva</option>
                                    <option value="Red / Municipal">Red / Municipal</option>
                                    <option value="Otro">Otro</option>
                                </select>
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.35rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                    Observaciones del Agua
                                </label>
                                <input
                                    type="text"
                                    className="glass-input"
                                    placeholder="Ej. Agua tratada / filtrada, sin sedimentos..."
                                    value={waterNotes}
                                    onChange={(e) => setWaterNotes(e.target.value)}
                                />
                            </div>
                        </div>

                        <LabAnalysisFields
                            title="Análisis de Agua (Elementos principales y Oligoelementos)"
                            value={waterAnalysis}
                            onChange={setWaterAnalysis}
                            accentColor="#10b981"
                        />
                    </div>

                    {/* Notas generales */}
                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Notas Generales</label>
                        <textarea
                            className="glass-input"
                            rows={2}
                            placeholder="Comentarios adicionales sobre el estado del lote..."
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                        />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '0.5rem' }}>
                        <button
                            type="button"
                            onClick={onClose}
                            className="glass-input"
                            style={{ width: 'auto', background: 'transparent' }}
                        >
                            Cancelar
                        </button>
                        <button type="submit" className="btn" disabled={isSaving}>
                            {isSaving ? 'Guardando...' : editingForm ? 'Guardar Cambios' : 'Guardar Formulario'}
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
}
