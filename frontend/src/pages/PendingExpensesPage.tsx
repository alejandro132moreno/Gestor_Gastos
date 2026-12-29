import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Filter, Download, Clock, CheckCircle2, DollarSign, Package } from 'lucide-react';
import type { PendingExpense, PendingExpenseInput, Category, CropCycle, Plot } from '../types';
import * as api from '../services/api';
import PendingExpenseForm from '../components/PendingExpenseForm';
import PendingExpenseList from '../components/PendingExpenseList';

export default function PendingExpensesPage() {
    const [pendingItems, setPendingItems] = useState<PendingExpense[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [cropCycles, setCropCycles] = useState<CropCycle[]>([]);
    const [plots, setPlots] = useState<Plot[]>([]);

    // UI State
    const [isLoading, setIsLoading] = useState(true);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingPending, setEditingPending] = useState<PendingExpense | null>(null);

    // Filters
    const [filterCategory, setFilterCategory] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [filterPriority, setFilterPriority] = useState('');
    const [dateFilterType, setDateFilterType] = useState<'month' | 'week' | 'date'>('month');
    const [filterMonth, setFilterMonth] = useState('');
    const [filterWeek, setFilterWeek] = useState('');
    const [filterDateStart, setFilterDateStart] = useState('');
    const [filterDateEnd, setFilterDateEnd] = useState('');

    // Pagination
    const limit = 15;
    const [offset, setOffset] = useState(0);

    useEffect(() => {
        Promise.all([api.fetchCategories(), api.fetchCropCycles(), api.fetchPlots()]).then(
            ([catData, cycleData, plotData]) => {
                setCategories(catData);
                setCropCycles(cycleData);
                setPlots(plotData);
            }
        );
    }, []);

    useEffect(() => {
        loadPendingExpenses();
    }, [
        filterCategory,
        filterStatus,
        filterPriority,
        dateFilterType,
        filterMonth,
        filterWeek,
        filterDateStart,
        filterDateEnd,
        limit,
        offset,
    ]);

    const loadPendingExpenses = async () => {
        setIsLoading(true);
        const params: any = { limit, offset };

        if (filterCategory) params.category = filterCategory;
        if (filterStatus) params.status = filterStatus;
        if (filterPriority) params.priority = filterPriority;

        if (dateFilterType === 'month' && filterMonth) {
            params.date_start = `${filterMonth}-01`;
            params.date_end = `${filterMonth}-31`;
        } else if (dateFilterType === 'week' && filterWeek) {
            const parts = filterWeek.split('-W');
            if (parts.length === 2) {
                const year = parseInt(parts[0]);
                const week = parseInt(parts[1]);
                const d = new Date(year, 0, 1 + (week - 1) * 7);
                const day = d.getDay();
                const start = new Date(d.setDate(d.getDate() - day + 1));
                const end = new Date(d.setDate(d.getDate() + 6));
                params.date_start = start.toISOString().split('T')[0];
                params.date_end = end.toISOString().split('T')[0];
            }
        } else if (dateFilterType === 'date') {
            if (filterDateStart) params.date_start = filterDateStart;
            if (filterDateEnd) params.date_end = filterDateEnd;
        }

        const data = await api.fetchPendingExpenses(params);
        setPendingItems(data);
        setIsLoading(false);
    };

    const handleSubmitPending = async (data: PendingExpenseInput): Promise<boolean> => {
        setIsLoading(true);
        try {
            if (editingPending) {
                const result = await api.updatePendingExpense(editingPending.id, data);
                if (result) {
                    setPendingItems(pendingItems.map((p) => (p.id === editingPending.id ? result : p)));
                    setIsFormOpen(false);
                    setEditingPending(null);
                    return true;
                }
                alert('Error al actualizar pendiente');
                return false;
            } else {
                const result = await api.createPendingExpense(data);
                if (result) {
                    setPendingItems([result, ...pendingItems]);
                    setIsFormOpen(false);
                    return true;
                }
                alert('Error al guardar pendiente');
                return false;
            }
        } catch (err: any) {
            const detail = err?.response?.data?.detail;
            alert(detail || (editingPending ? 'Error al actualizar pendiente' : 'Error al guardar pendiente'));
            return false;
        } finally {
            setIsLoading(false);
        }
    };

    const handleDeletePending = async (id: string) => {
        if (!confirm('¿Seguro que deseas eliminar este pendiente?')) return;
        const success = await api.deletePendingExpense(id);
        if (success) {
            setPendingItems(pendingItems.filter((p) => p.id !== id));
        } else {
            alert('Error eliminando pendiente. Solo Administradores, Gerentes y Supervisores tienen permiso.');
        }
    };

    const handleToggleStatus = async (item: PendingExpense) => {
        const nextStatus = item.status === 'COMPLETADO' ? 'PENDIENTE' : 'COMPLETADO';
        try {
            const updated = await api.updatePendingExpense(item.id, {
                amount: item.amount,
                product_quantity: item.product_quantity,
                product_unit: item.product_unit,
                description: item.description,
                category: item.category,
                subcategory: item.subcategory,
                crop_cycle: item.crop_cycle,
                plot_id: item.plot_id,
                provider_name: item.provider_name,
                date: item.date,
                due_date: item.due_date,
                priority: item.priority,
                status: nextStatus,
                notes: item.notes,
                receipt_url: item.receipt_url,
                converted_expense_id: item.converted_expense_id,
            });
            if (updated) {
                setPendingItems(pendingItems.map((p) => (p.id === item.id ? updated : p)));
            }
        } catch (err) {
            console.error(err);
            alert('Error al cambiar el estado del pendiente.');
        }
    };

    const handleConvertToExpense = async (item: PendingExpense) => {
        if (
            !confirm(
                `¿Registrar "${item.description}" ($${item.amount.toFixed(2)}) en el apartado de Gastos y marcarlo como completado?`
            )
        ) {
            return;
        }
        try {
            const res = await api.convertPendingToExpense(item.id);
            if (res?.pending) {
                setPendingItems(pendingItems.map((p) => (p.id === item.id ? res.pending : p)));
                alert('Registrado en Gastos correctamente.');
            }
        } catch (err: any) {
            const detail = err?.response?.data?.detail;
            alert(detail || 'No se pudo convertir el pendiente a gasto.');
        }
    };

    const handleEditPending = (item: PendingExpense) => {
        setEditingPending(item);
        setIsFormOpen(true);
    };

    const handleCancelForm = () => {
        setIsFormOpen(false);
        setEditingPending(null);
    };

    const handleExportCSV = (e: React.MouseEvent) => {
        e.preventDefault();
        if (!pendingItems || pendingItems.length === 0) {
            alert('No hay datos para exportar.');
            return;
        }
        try {
            const headers = ['Fecha', 'Fecha Límite', 'Estado', 'Prioridad', 'Categoría', 'Descripción', 'Total Producto', 'Unidad', 'Monto', 'Lote', 'Ciclo'];
            const rows = pendingItems.map((item) => [
                item.date || '',
                item.due_date || '',
                item.status || '',
                item.priority || '',
                item.category || '',
                `"${(item.description || '').replace(/"/g, '""')}"`,
                item.product_quantity ?? '',
                item.product_unit || '',
                item.amount || 0,
                item.plot_id || '',
                item.crop_cycle || '',
            ]);
            const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
            const BOM = '\uFEFF';
            const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'pendientes_exportados.csv';
            link.style.display = 'none';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error('Error al exportar CSV:', error);
            alert('Error al generar el archivo para descargar.');
        }
    };

    const summary = useMemo(() => {
        const active = pendingItems.filter((p) => p.status !== 'COMPLETADO');
        const completed = pendingItems.filter((p) => p.status === 'COMPLETADO');
        const totalPendingAmount = active.reduce((acc, cur) => acc + (cur.amount || 0), 0);

        const productTotalsByUnit: Record<string, number> = {};
        for (const item of active) {
            if (item.product_quantity && item.product_quantity > 0) {
                const unit = (item.product_unit || 'Unidades').trim();
                productTotalsByUnit[unit] = (productTotalsByUnit[unit] || 0) + item.product_quantity;
            }
        }
        const productTotalsLabel = Object.entries(productTotalsByUnit)
            .map(([unit, qty]) => `${qty.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${unit}`)
            .join(' • ');

        return {
            activeCount: active.length,
            completedCount: completed.length,
            totalPendingAmount,
            productTotalsLabel,
        };
    }, [pendingItems]);

    return (
        <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                    <h2 style={{ fontSize: '2rem', fontWeight: 600 }}>Registro de Pendientes</h2>
                    <p style={{ color: 'var(--text-muted)' }}>Control de pagos, compras y gastos por realizar</p>
                </div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <button
                        className="btn"
                        onClick={handleExportCSV}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}
                    >
                        <Download size={20} />
                        <span>Exportar</span>
                    </button>
                    <button
                        className="btn"
                        onClick={() => {
                            setEditingPending(null);
                            setIsFormOpen(!isFormOpen);
                        }}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                    >
                        <Plus size={20} />
                        <span>Nuevo Pendiente</span>
                    </button>
                </div>
            </div>

            {/* Summary Strip */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                <div className="glass-panel" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24', padding: '0.75rem', borderRadius: '12px' }}>
                        <DollarSign size={22} />
                    </div>
                    <div>
                        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>Monto Pendiente</p>
                        <p style={{ fontSize: '1.35rem', fontWeight: 700, margin: 0 }}>
                            ${summary.totalPendingAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                    </div>
                </div>
                <div className="glass-panel" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', padding: '0.75rem', borderRadius: '12px' }}>
                        <Clock size={22} />
                    </div>
                    <div>
                        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>Pendientes Activos</p>
                        <p style={{ fontSize: '1.35rem', fontWeight: 700, margin: 0 }}>{summary.activeCount}</p>
                    </div>
                </div>
                <div className="glass-panel" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ background: 'rgba(16, 185, 129, 0.15)', color: 'var(--primary)', padding: '0.75rem', borderRadius: '12px' }}>
                        <Package size={22} />
                    </div>
                    <div>
                        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>Total de Producto</p>
                        <p style={{ fontSize: summary.productTotalsLabel ? '1.1rem' : '1.35rem', fontWeight: 700, margin: 0 }}>
                            {summary.productTotalsLabel || '0'}
                        </p>
                    </div>
                </div>
                <div className="glass-panel" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ background: 'rgba(16, 185, 129, 0.15)', color: 'var(--primary)', padding: '0.75rem', borderRadius: '12px' }}>
                        <CheckCircle2 size={22} />
                    </div>
                    <div>
                        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>Completados</p>
                        <p style={{ fontSize: '1.35rem', fontWeight: 700, margin: 0 }}>{summary.completedCount}</p>
                    </div>
                </div>
            </div>

            {isFormOpen && (
                <div className="glass-panel animate-slide-up" style={{ padding: '2rem', marginBottom: '1rem' }}>
                    <h3 style={{ marginBottom: '1.5rem', fontSize: '1.25rem' }}>
                        {editingPending ? 'Editar Pendiente Seleccionado' : 'Registrar Nuevo Pendiente'}
                    </h3>
                    <PendingExpenseForm
                        onSubmitPending={handleSubmitPending}
                        isLoading={isLoading}
                        categories={categories}
                        onCancel={handleCancelForm}
                        initialData={editingPending}
                    />
                </div>
            )}

            <div className="glass-panel" style={{ padding: '1.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)' }}>
                        <Filter size={20} />
                        <span>Filtros:</span>
                    </div>
                    <select
                        className="glass-input"
                        style={{ width: 'auto', minWidth: '190px', padding: '0.5rem 1rem' }}
                        value={filterCategory}
                        onChange={(e) => {
                            setOffset(0);
                            setFilterCategory(e.target.value);
                        }}
                    >
                        <option value="">Todas las Categorías</option>
                        {categories.map((cat) => (
                            <option key={cat.id} value={cat.name}>
                                {cat.icon} {cat.name}
                            </option>
                        ))}
                    </select>

                    <select
                        className="glass-input"
                        style={{ width: 'auto', padding: '0.5rem 1rem' }}
                        value={filterStatus}
                        onChange={(e) => {
                            setOffset(0);
                            setFilterStatus(e.target.value);
                        }}
                    >
                        <option value="">Todos los Estados</option>
                        <option value="PENDIENTE">Pendientes</option>
                        <option value="COMPLETADO">Completados</option>
                    </select>

                    <select
                        className="glass-input"
                        style={{ width: 'auto', padding: '0.5rem 1rem' }}
                        value={filterPriority}
                        onChange={(e) => {
                            setOffset(0);
                            setFilterPriority(e.target.value);
                        }}
                    >
                        <option value="">Todas las Prioridades</option>
                        <option value="Alta">Prioridad Alta</option>
                        <option value="Media">Prioridad Media</option>
                        <option value="Baja">Prioridad Baja</option>
                    </select>

                    <span style={{ color: 'var(--text-muted)' }}>|</span>

                    <select
                        className="glass-input"
                        style={{ width: 'auto', padding: '0.5rem 1rem' }}
                        value={dateFilterType}
                        onChange={(e) => setDateFilterType(e.target.value as any)}
                    >
                        <option value="month">Por Mes</option>
                        <option value="week">Por Semana</option>
                        <option value="date">Por Fechas</option>
                    </select>

                    {dateFilterType === 'month' && (
                        <input
                            type="month"
                            className="glass-input"
                            style={{ width: 'auto', padding: '0.5rem 1rem' }}
                            value={filterMonth}
                            onChange={(e) => {
                                setOffset(0);
                                setFilterMonth(e.target.value);
                            }}
                        />
                    )}

                    {dateFilterType === 'week' && (
                        <input
                            type="week"
                            className="glass-input"
                            style={{ width: 'auto', padding: '0.5rem 1rem' }}
                            value={filterWeek}
                            onChange={(e) => {
                                setOffset(0);
                                setFilterWeek(e.target.value);
                            }}
                        />
                    )}

                    {dateFilterType === 'date' && (
                        <>
                            <input
                                type="date"
                                className="glass-input"
                                style={{ width: 'auto', padding: '0.5rem 1rem' }}
                                value={filterDateStart}
                                onChange={(e) => {
                                    setOffset(0);
                                    setFilterDateStart(e.target.value);
                                }}
                                title="Fecha inicio"
                            />
                            <span style={{ color: 'var(--text-muted)' }}>-</span>
                            <input
                                type="date"
                                className="glass-input"
                                style={{ width: 'auto', padding: '0.5rem 1rem' }}
                                value={filterDateEnd}
                                onChange={(e) => {
                                    setOffset(0);
                                    setFilterDateEnd(e.target.value);
                                }}
                                title="Fecha fin"
                            />
                        </>
                    )}
                </div>

                {isLoading && pendingItems.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>Cargando pendientes...</div>
                ) : (
                    <PendingExpenseList
                        items={pendingItems}
                        onDeletePending={handleDeletePending}
                        onEditPending={handleEditPending}
                        onToggleStatus={handleToggleStatus}
                        onConvertToExpense={handleConvertToExpense}
                        categories={categories}
                        cropCycles={cropCycles}
                        plots={plots}
                    />
                )}

                {/* Pagination Controls */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1.5rem', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                        Mostrando hasta {limit} pendientes
                    </span>
                    <button
                        className="glass-input"
                        style={{ width: 'auto', padding: '0.4rem 1rem', cursor: offset === 0 ? 'default' : 'pointer', opacity: offset === 0 ? 0.5 : 1 }}
                        disabled={offset === 0}
                        onClick={() => setOffset(Math.max(0, offset - limit))}
                    >
                        Anterior
                    </button>
                    <button
                        className="glass-input"
                        style={{
                            width: 'auto',
                            padding: '0.4rem 1rem',
                            cursor: pendingItems.length < limit ? 'default' : 'pointer',
                            opacity: pendingItems.length < limit ? 0.5 : 1,
                        }}
                        disabled={pendingItems.length < limit}
                        onClick={() => setOffset(offset + limit)}
                    >
                        Siguiente
                    </button>
                </div>
            </div>
        </div>
    );
}
