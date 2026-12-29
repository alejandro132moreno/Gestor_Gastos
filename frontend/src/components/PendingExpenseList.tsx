import React from 'react';
import type { PendingExpense, Category, CropCycle, Plot } from '../types';
import {
    Trash2,
    Link as LinkIcon,
    Sprout,
    Tag,
    Edit2,
    Network,
    CheckCircle2,
    Clock,
    ArrowRightCircle,
    Calendar,
    Package,
} from 'lucide-react';

interface PendingExpenseListProps {
    items: PendingExpense[];
    categories?: Category[];
    cropCycles?: CropCycle[];
    plots?: Plot[];
    onDeletePending: (id: string) => void;
    onEditPending: (item: PendingExpense) => void;
    onToggleStatus: (item: PendingExpense) => void;
    onConvertToExpense: (item: PendingExpense) => void;
}

const PRIORITY_STYLES: Record<string, { bg: string; color: string }> = {
    Alta: { bg: 'rgba(239, 68, 68, 0.15)', color: '#f87171' },
    Media: { bg: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24' },
    Baja: { bg: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' },
};

const PendingExpenseList: React.FC<PendingExpenseListProps> = ({
    items,
    categories = [],
    cropCycles = [],
    plots = [],
    onDeletePending,
    onEditPending,
    onToggleStatus,
    onConvertToExpense,
}) => {
    if (items.length === 0) {
        return (
            <div className="glass-panel animate-slide-up" style={{ padding: '3rem', textAlign: 'center', marginTop: '1rem' }}>
                <p style={{ color: 'var(--text-muted)' }}>No se encontraron pendientes que coincidan con los filtros.</p>
            </div>
        );
    }

    return (
        <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', overflowX: 'auto' }}>
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(180px, 2fr) minmax(130px, 1.3fr) minmax(130px, 1.1fr) minmax(95px, 0.9fr) minmax(95px, 0.9fr) 150px',
                    gap: '1rem',
                    padding: '0.75rem 1.25rem',
                    borderBottom: '1px solid var(--card-border)',
                    color: 'var(--text-muted)',
                    fontSize: '0.85rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    minWidth: '820px',
                }}
            >
                <div>Descripción</div>
                <div>Categoría</div>
                <div>Estado / Prioridad</div>
                <div>Fecha</div>
                <div style={{ textAlign: 'right' }}>Monto / Producto</div>
                <div style={{ textAlign: 'center' }}>Acción</div>
            </div>

            {items.map((item) => {
                const catObj = categories.find((c) => c.name === item.category || item.category.endsWith(c.name));
                const color = catObj?.color || 'var(--primary)';
                const icon = catObj?.icon || '🏷️';
                const plotObj = plots.find((p) => p.id === item.plot_id);
                const isCompleted = item.status === 'COMPLETADO';
                const prioStyle = PRIORITY_STYLES[item.priority] || PRIORITY_STYLES.Media;

                return (
                    <div
                        key={item.id}
                        className="glass-panel"
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'minmax(180px, 2fr) minmax(130px, 1.3fr) minmax(130px, 1.1fr) minmax(95px, 0.9fr) minmax(95px, 0.9fr) 150px',
                            gap: '1rem',
                            padding: '1rem 1.25rem',
                            alignItems: 'center',
                            background: isCompleted ? 'rgba(16, 185, 129, 0.04)' : 'rgba(255, 255, 255, 0.02)',
                            opacity: isCompleted ? 0.85 : 1,
                            transition: 'transform 0.2s',
                            minWidth: '820px',
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-2px)')}
                        onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
                    >
                        <div>
                            <div
                                style={{
                                    fontWeight: 500,
                                    fontSize: '1rem',
                                    marginBottom: '0.25rem',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.5rem',
                                    textDecoration: isCompleted ? 'line-through' : 'none',
                                }}
                            >
                                {item.description}
                                {item.receipt_url && (
                                    <a
                                        href={item.receipt_url}
                                        target="_blank"
                                        rel="noreferrer"
                                        title="Ver archivo adjunto"
                                        style={{ display: 'inline-flex', color: 'var(--secondary)', textDecoration: 'none' }}
                                    >
                                        <LinkIcon size={14} />
                                    </a>
                                )}
                            </div>

                            {item.notes && (
                                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0.15rem 0' }}>{item.notes}</p>
                            )}

                            {(item.subcategory || item.crop_cycle || item.plot_id || item.provider_name || item.due_date || item.converted_expense_id) && (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                                    {item.subcategory && (
                                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                            <Tag size={12} /> {item.subcategory}
                                        </span>
                                    )}
                                    {item.plot_id && (
                                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#6366f1' }}>
                                            <Network size={12} /> {plotObj ? plotObj.name : 'Lote'}
                                        </span>
                                    )}
                                    {item.crop_cycle && (
                                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#10b981' }}>
                                            <Sprout size={12} /> {cropCycles.find((c) => c.id === item.crop_cycle)?.name || 'Ciclo'}
                                        </span>
                                    )}
                                    {item.provider_name && (
                                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--primary)' }}>
                                            🚚 {item.provider_name}
                                        </span>
                                    )}
                                    {item.due_date && (
                                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#fbbf24' }}>
                                            <Calendar size={12} /> Vence: {new Date(item.due_date).toLocaleDateString()}
                                        </span>
                                    )}
                                    {item.converted_expense_id && (
                                        <span style={{ color: '#10b981', fontWeight: 600 }}>• Registrado en Gastos</span>
                                    )}
                                </div>
                            )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span
                                style={{
                                    border: `1px solid ${color}40`,
                                    background: `${color}15`,
                                    borderRadius: '12px',
                                    padding: '0.2rem 0.6rem',
                                    color: color,
                                    fontSize: '0.85rem',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem',
                                }}
                            >
                                <span>{icon}</span> {catObj?.name || item.category}
                            </span>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', alignItems: 'flex-start' }}>
                            <span
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.3rem',
                                    fontSize: '0.78rem',
                                    fontWeight: 600,
                                    padding: '0.2rem 0.55rem',
                                    borderRadius: '999px',
                                    background: isCompleted ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                                    color: isCompleted ? '#10b981' : '#fbbf24',
                                }}
                            >
                                {isCompleted ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                                {isCompleted ? 'Completado' : 'Pendiente'}
                            </span>
                            <span
                                style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 600,
                                    padding: '0.12rem 0.5rem',
                                    borderRadius: '999px',
                                    background: prioStyle.bg,
                                    color: prioStyle.color,
                                }}
                            >
                                Prioridad {item.priority || 'Media'}
                            </span>
                        </div>

                        <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                            {new Date(item.date).toLocaleDateString()}
                        </div>

                        <div style={{ textAlign: 'right' }}>
                            <div style={{ fontWeight: 600, fontSize: '1.1rem' }}>
                                ${(item.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </div>
                            {item.product_quantity !== undefined && item.product_quantity !== null && item.product_quantity > 0 && (
                                <div
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.25rem',
                                        fontSize: '0.8rem',
                                        color: '#38bdf8',
                                        fontWeight: 600,
                                        marginTop: '0.2rem',
                                    }}
                                >
                                    <Package size={12} />
                                    {item.product_quantity.toLocaleString(undefined, { maximumFractionDigits: 3 })}{' '}
                                    {item.product_unit || ''}
                                </div>
                            )}
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.35rem' }}>
                            {!item.converted_expense_id && item.amount > 0 && (
                                <button
                                    onClick={() => onConvertToExpense(item)}
                                    style={{
                                        padding: '0.45rem',
                                        borderRadius: '8px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        border: 'none',
                                        background: 'rgba(16, 185, 129, 0.12)',
                                        color: 'var(--primary)',
                                        cursor: 'pointer',
                                    }}
                                    title="Registrar en Gastos y marcar completado"
                                >
                                    <ArrowRightCircle size={17} />
                                </button>
                            )}
                            <button
                                onClick={() => onToggleStatus(item)}
                                style={{
                                    padding: '0.45rem',
                                    borderRadius: '8px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    border: 'none',
                                    background: 'transparent',
                                    color: isCompleted ? '#10b981' : 'var(--text-muted)',
                                    cursor: 'pointer',
                                }}
                                title={isCompleted ? 'Marcar como pendiente' : 'Marcar como completado'}
                            >
                                <CheckCircle2 size={17} />
                            </button>
                            <button
                                onClick={() => onEditPending(item)}
                                style={{
                                    padding: '0.45rem',
                                    borderRadius: '8px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    border: 'none',
                                    background: 'transparent',
                                    color: 'var(--text-muted)',
                                    cursor: 'pointer',
                                }}
                                title="Editar"
                            >
                                <Edit2 size={17} />
                            </button>
                            <button
                                onClick={() => onDeletePending(item.id)}
                                className="btn-danger"
                                style={{
                                    padding: '0.45rem',
                                    borderRadius: '8px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    border: 'none',
                                    background: 'transparent',
                                    cursor: 'pointer',
                                }}
                                title="Eliminar"
                            >
                                <Trash2 size={17} />
                            </button>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export default PendingExpenseList;
