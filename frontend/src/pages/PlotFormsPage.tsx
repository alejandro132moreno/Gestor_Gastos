import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
    ClipboardList,
    Plus,
    Trash2,
    Edit2,
    Search,
    CloudSun,
    Layers,
    Package,
    Thermometer,
    Droplets,
    Network,
} from 'lucide-react';
import * as api from '../services/api';
import type { Plot, PlotForm, PlotFormInput } from '../types';
import PlotFormModal from '../components/modals/PlotFormModal';
import { LabAnalysisTable, hasLabAnalysisData } from '../components/LabAnalysisSection';

export default function PlotFormsPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const initialPlotId = searchParams.get('plotId') || '';

    const [plots, setPlots] = useState<Plot[]>([]);
    const [forms, setForms] = useState<PlotForm[]>([]);
    const [selectedPlotId, setSelectedPlotId] = useState<string>(initialPlotId);
    const [searchTerm, setSearchTerm] = useState('');
    const [isLoading, setIsLoading] = useState(true);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingForm, setEditingForm] = useState<PlotForm | null>(null);

    useEffect(() => {
        loadPlots();
    }, []);

    useEffect(() => {
        loadForms(selectedPlotId || undefined);
    }, [selectedPlotId]);

    const loadPlots = async () => {
        const data = await api.fetchPlots();
        setPlots(data);
    };

    const loadForms = async (plotId?: string) => {
        setIsLoading(true);
        const data = await api.fetchPlotForms(plotId);
        setForms(data);
        setIsLoading(false);
    };

    const handlePlotFilterChange = (value: string) => {
        setSelectedPlotId(value);
        if (value) {
            setSearchParams({ plotId: value });
        } else {
            setSearchParams({});
        }
    };

    const handleSaveForm = async (formData: PlotFormInput) => {
        if (editingForm) {
            const updated = await api.updatePlotForm(editingForm.id, formData);
            if (!updated) {
                alert('Error al actualizar el formulario.');
                return;
            }
        } else {
            const created = await api.createPlotForm(formData);
            if (!created) {
                alert('Error al crear el formulario.');
                return;
            }
        }
        setIsModalOpen(false);
        setEditingForm(null);
        await loadForms(selectedPlotId || undefined);
    };

    const handleDeleteForm = async (id: string) => {
        if (!window.confirm('¿Seguro que deseas eliminar este formulario de lote?')) return;
        const ok = await api.deletePlotForm(id);
        if (ok) {
            setForms(forms.filter((f) => f.id !== id));
        } else {
            alert('Error al eliminar el formulario.');
        }
    };

    const openCreateModal = () => {
        setEditingForm(null);
        setIsModalOpen(true);
    };

    const openEditModal = (form: PlotForm) => {
        setEditingForm(form);
        setIsModalOpen(true);
    };

    const getPlotName = (plotId: string) => {
        const found = plots.find((p) => p.id === plotId);
        return found ? found.name : 'Lote eliminado';
    };

    const filteredForms = forms.filter((form) => {
        if (!searchTerm.trim()) return true;
        const q = searchTerm.toLowerCase();
        const plotName = getPlotName(form.plot_id).toLowerCase();
        const matchesTitle = form.title.toLowerCase().includes(q) || plotName.includes(q);
        const matchesProducts = form.products?.some((p) => p.name.toLowerCase().includes(q));
        const matchesNotes = form.notes?.toLowerCase().includes(q);
        return matchesTitle || matchesProducts || matchesNotes;
    });

    return (
        <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                    <h2 style={{ fontSize: '2rem', fontWeight: 600 }}>Formularios de Lotes</h2>
                    <p style={{ color: 'var(--text-muted)' }}>
                        Crea y administra formularios de productos aplicados, condiciones del clima y suelo para cada lote.
                    </p>
                </div>

                <button
                    className="btn"
                    onClick={openCreateModal}
                    disabled={plots.length === 0}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        opacity: plots.length === 0 ? 0.5 : 1,
                        cursor: plots.length === 0 ? 'not-allowed' : 'pointer',
                    }}
                >
                    <Plus size={20} />
                    Nuevo Formulario
                </button>
            </div>

            {plots.length === 0 && !isLoading && (
                <div className="glass-panel" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', borderLeft: '4px solid var(--secondary)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <Network size={22} color="var(--secondary)" />
                        <span>Primero debes registrar al menos un lote para poder crearle formularios.</span>
                    </div>
                    <Link to="/plots" className="btn" style={{ textDecoration: 'none', padding: '0.5rem 1rem', fontSize: '0.9rem' }}>
                        Ir a Lotes
                    </Link>
                </div>
            )}

            {/* Filter Bar */}
            <div className="glass-panel" style={{ padding: '1rem', display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ minWidth: '240px', flex: '0 1 280px' }}>
                    <select
                        className="glass-input"
                        value={selectedPlotId}
                        onChange={(e) => handlePlotFilterChange(e.target.value)}
                    >
                        <option value="">Todos los lotes ({plots.length})</option>
                        {plots.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.name} ({p.type.replace('_', ' ')})
                            </option>
                        ))}
                    </select>
                </div>

                <div style={{ flex: 1, minWidth: '220px', display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--card-border)', borderRadius: '8px', padding: '0.65rem 1rem' }}>
                    <Search size={18} color="var(--text-muted)" />
                    <input
                        type="text"
                        placeholder="Buscar por título, lote o producto..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        style={{ background: 'transparent', border: 'none', color: 'var(--text-main)', flex: 1, outline: 'none', fontSize: '0.95rem' }}
                    />
                </div>
            </div>

            {/* Forms List */}
            {isLoading ? (
                <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>Cargando formularios...</div>
            ) : filteredForms.length === 0 ? (
                <div className="glass-panel" style={{ padding: '3.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                    <ClipboardList size={48} style={{ opacity: 0.5, marginBottom: '1rem' }} />
                    <h3 style={{ fontSize: '1.25rem', color: 'var(--text-main)', marginBottom: '0.5rem' }}>
                        No hay formularios registrados
                    </h3>
                    <p style={{ fontSize: '0.95rem' }}>
                        {selectedPlotId
                            ? 'Este lote aún no tiene formularios de productos, clima y suelo.'
                            : 'Crea un formulario para registrar productos y condiciones de clima y suelo de un lote.'}
                    </p>
                </div>
            ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '1.5rem' }}>
                    {filteredForms.map((form) => {
                        const c = form.climate_conditions || {};
                        const s = form.soil_conditions || {};
                        const w = form.water_conditions || {};
                        const hasSoilTable = hasLabAnalysisData(s.analysis);
                        const hasWaterTable = hasLabAnalysisData(w.analysis);

                        return (
                            <div key={form.id} className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                                {/* Card Header */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
                                    <div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
                                            <span style={{ fontSize: '0.75rem', fontWeight: 600, background: 'rgba(16, 185, 129, 0.15)', color: 'var(--primary)', padding: '0.2rem 0.6rem', borderRadius: '999px' }}>
                                                {getPlotName(form.plot_id)}
                                            </span>
                                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{form.date}</span>
                                        </div>
                                        <h3 style={{ fontSize: '1.15rem', fontWeight: 600 }}>{form.title}</h3>
                                    </div>

                                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                                        <button
                                            onClick={() => openEditModal(form)}
                                            style={{ background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: '8px', padding: '0.45rem', cursor: 'pointer', color: 'var(--text-main)' }}
                                            title="Editar formulario"
                                        >
                                            <Edit2 size={16} />
                                        </button>
                                        <button
                                            onClick={() => handleDeleteForm(form.id)}
                                            style={{ background: 'rgba(239, 68, 68, 0.12)', border: 'none', borderRadius: '8px', padding: '0.45rem', cursor: 'pointer', color: 'var(--danger)' }}
                                            title="Eliminar formulario"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>

                                {/* Products */}
                                <div style={{ borderTop: '1px solid var(--card-border)', paddingTop: '0.85rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.5rem', fontSize: '0.9rem', fontWeight: 500 }}>
                                        <Package size={15} color="var(--primary)" />
                                        <span>Productos ({form.products?.length || 0})</span>
                                    </div>
                                    {form.products && form.products.length > 0 ? (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                                            {form.products.map((prod) => (
                                                <div
                                                    key={prod.id}
                                                    style={{
                                                        display: 'flex',
                                                        justifyContent: 'space-between',
                                                        alignItems: 'center',
                                                        gap: '0.5rem',
                                                        background: 'rgba(255,255,255,0.04)',
                                                        padding: '0.45rem 0.7rem',
                                                        borderRadius: '8px',
                                                        fontSize: '0.85rem',
                                                    }}
                                                >
                                                    <div>
                                                        <span style={{ fontWeight: 500 }}>{prod.name}</span>
                                                        {prod.category && (
                                                            <span style={{ color: 'var(--text-muted)', marginLeft: '0.4rem', fontSize: '0.78rem' }}>
                                                                ({prod.category})
                                                            </span>
                                                        )}
                                                        {prod.notes && (
                                                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{prod.notes}</div>
                                                        )}
                                                    </div>
                                                    <span style={{ color: 'var(--primary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                                                        {prod.quantity} {prod.unit}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Sin productos registrados.</p>
                                    )}
                                </div>

                                {/* Climate & Soil Grid */}
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', borderTop: '1px solid var(--card-border)', paddingTop: '0.85rem' }}>
                                    <div style={{ background: 'rgba(56, 189, 248, 0.06)', padding: '0.75rem', borderRadius: '10px', border: '1px solid rgba(56, 189, 248, 0.15)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.45rem', fontSize: '0.85rem', fontWeight: 600, color: '#38bdf8' }}>
                                            <CloudSun size={15} />
                                            <span>Clima</span>
                                        </div>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                            {c.weather && <div>Estado: <strong style={{ color: 'var(--text-main)' }}>{c.weather}</strong></div>}
                                            {c.temperature_c !== undefined && c.temperature_c !== null && (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                                    <Thermometer size={13} /> Temp: <strong style={{ color: 'var(--text-main)' }}>{c.temperature_c} °C</strong>
                                                </div>
                                            )}
                                            {c.humidity_pct !== undefined && c.humidity_pct !== null && (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                                    <Droplets size={13} /> Humedad: <strong style={{ color: 'var(--text-main)' }}>{c.humidity_pct}%</strong>
                                                </div>
                                            )}
                                            {c.rainfall_mm !== undefined && c.rainfall_mm !== null && (
                                                <div>Lluvia: <strong style={{ color: 'var(--text-main)' }}>{c.rainfall_mm} mm</strong></div>
                                            )}
                                            {c.sunlight_hours !== undefined && c.sunlight_hours !== null && (
                                                <div>Luz: <strong style={{ color: 'var(--text-main)' }}>{c.sunlight_hours} h</strong></div>
                                            )}
                                            {c.wind_speed_kmh !== undefined && c.wind_speed_kmh !== null && (
                                                <div>Viento: <strong style={{ color: 'var(--text-main)' }}>{c.wind_speed_kmh} km/h</strong></div>
                                            )}
                                            {c.notes && <div style={{ marginTop: '0.2rem', fontStyle: 'italic' }}>{c.notes}</div>}
                                            {!c.weather && c.temperature_c === undefined && c.humidity_pct === undefined && c.rainfall_mm === undefined && c.sunlight_hours === undefined && c.wind_speed_kmh === undefined && !c.notes && (
                                                <span>Sin datos de clima</span>
                                            )}
                                        </div>
                                    </div>

                                    <div style={{ background: 'rgba(132, 204, 22, 0.06)', padding: '0.75rem', borderRadius: '10px', border: '1px solid rgba(132, 204, 22, 0.18)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.45rem', fontSize: '0.85rem', fontWeight: 600, color: 'var(--secondary)' }}>
                                            <Layers size={15} />
                                            <span>Suelo</span>
                                        </div>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                            {s.soil_type && <div>Tipo: <strong style={{ color: 'var(--text-main)' }}>{s.soil_type}</strong></div>}
                                            {s.ph !== undefined && s.ph !== null && (
                                                <div>pH: <strong style={{ color: 'var(--text-main)' }}>{s.ph}</strong></div>
                                            )}
                                            {s.moisture_pct !== undefined && s.moisture_pct !== null && (
                                                <div>Humedad: <strong style={{ color: 'var(--text-main)' }}>{s.moisture_pct}%</strong></div>
                                            )}
                                            {s.electrical_conductivity !== undefined && s.electrical_conductivity !== null && (
                                                <div>CE: <strong style={{ color: 'var(--text-main)' }}>{s.electrical_conductivity} dS/m</strong></div>
                                            )}
                                            {s.organic_matter_pct !== undefined && s.organic_matter_pct !== null && (
                                                <div>Mat. Org.: <strong style={{ color: 'var(--text-main)' }}>{s.organic_matter_pct}%</strong></div>
                                            )}
                                            {s.drainage && <div>Drenaje: <strong style={{ color: 'var(--text-main)' }}>{s.drainage}</strong></div>}
                                            {s.nutrients_notes && <div style={{ marginTop: '0.2rem', fontStyle: 'italic' }}>{s.nutrients_notes}</div>}
                                            {!s.soil_type && s.ph === undefined && s.moisture_pct === undefined && s.electrical_conductivity === undefined && s.organic_matter_pct === undefined && !s.drainage && !s.nutrients_notes && (
                                                <span>Sin datos de suelo</span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Water Summary (if present) */}
                                {(w.water_source || w.notes) && (
                                    <div style={{ background: 'rgba(16, 185, 129, 0.06)', padding: '0.75rem', borderRadius: '10px', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.35rem', fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary)' }}>
                                            <Droplets size={15} />
                                            <span>Agua</span>
                                        </div>
                                        <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                                            {w.water_source && <div>Fuente: <strong style={{ color: 'var(--text-main)' }}>{w.water_source}</strong></div>}
                                            {w.notes && <div style={{ fontStyle: 'italic' }}>{w.notes}</div>}
                                        </div>
                                    </div>
                                )}

                                {/* Lab Analysis Tables for Soil & Water */}
                                {(hasSoilTable || hasWaterTable) && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', borderTop: '1px solid var(--card-border)', paddingTop: '0.85rem' }}>
                                        {hasSoilTable && (
                                            <LabAnalysisTable
                                                title="Análisis de Suelo"
                                                analysis={s.analysis}
                                            />
                                        )}
                                        {hasWaterTable && (
                                            <LabAnalysisTable
                                                title={w.water_source ? `Análisis ${w.water_source}` : 'Análisis de Agua'}
                                                analysis={w.analysis}
                                            />
                                        )}
                                    </div>
                                )}

                                {form.notes && (
                                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', borderTop: '1px solid var(--card-border)', paddingTop: '0.75rem' }}>
                                        {form.notes}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            <PlotFormModal
                isOpen={isModalOpen}
                onClose={() => {
                    setIsModalOpen(false);
                    setEditingForm(null);
                }}
                onSave={handleSaveForm}
                plots={plots}
                defaultPlotId={selectedPlotId || undefined}
                editingForm={editingForm}
            />
        </div>
    );
}
