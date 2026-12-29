import React, { useState, useEffect } from 'react';
import { StickyNote, Plus, Trash2, Edit2, Search, CheckCircle2, Clock, Archive, Network, FileText, ExternalLink, FileBarChart2 } from 'lucide-react';
import * as api from '../services/api';
import type { ExpenseNote, ExpenseNoteInput, Category, Plot } from '../types';
import ExpenseNotesReportModal from '../components/modals/ExpenseNotesReportModal';

export default function ExpenseNotesPage() {
    const [notes, setNotes] = useState<ExpenseNote[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [plots, setPlots] = useState<Plot[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    // Filter state
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState('');

    // Form state
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [isReportModalOpen, setIsReportModalOpen] = useState(false);
    const [editingNote, setEditingNote] = useState<ExpenseNote | null>(null);
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [estimatedAmount, setEstimatedAmount] = useState('');
    const [invoiceNumber, setInvoiceNumber] = useState('');
    const [invoiceFile, setInvoiceFile] = useState<File | null>(null);
    const [category, setCategory] = useState('');
    const [plotId, setPlotId] = useState('');
    const [status, setStatus] = useState<'PENDIENTE' | 'REVISADA' | 'ARCHIVADA' | string>('PENDIENTE');
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        loadInitialData();
    }, []);

    useEffect(() => {
        loadNotes();
    }, [filterStatus]);

    const loadInitialData = async () => {
        const [cats, plotsData] = await Promise.all([api.fetchCategories(), api.fetchPlots()]);
        setCategories(cats);
        setPlots(plotsData);
    };

    const loadNotes = async () => {
        setIsLoading(true);
        const data = await api.fetchExpenseNotes(filterStatus || undefined);
        setNotes(data);
        setIsLoading(false);
    };

    const resetForm = () => {
        setEditingNote(null);
        setTitle('');
        setContent('');
        setDate(new Date().toISOString().split('T')[0]);
        setEstimatedAmount('');
        setInvoiceNumber('');
        setInvoiceFile(null);
        setCategory('');
        setPlotId('');
        setStatus('PENDIENTE');
    };

    const openCreateForm = () => {
        resetForm();
        setIsFormOpen(true);
    };

    const openEditForm = (note: ExpenseNote) => {
        setEditingNote(note);
        setTitle(note.title);
        setContent(note.content);
        setDate(note.date);
        setEstimatedAmount(note.estimated_amount !== undefined && note.estimated_amount !== null ? String(note.estimated_amount) : '');
        setInvoiceNumber(note.invoice_number || '');
        setInvoiceFile(null);
        setCategory(note.category || '');
        setPlotId(note.plot_id || '');
        setStatus(note.status || 'PENDIENTE');
        setIsFormOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        let receiptUrl: string | undefined = editingNote?.receipt_url;

        if (invoiceFile) {
            const uploadedUrl = await api.uploadReceipt(invoiceFile);
            if (uploadedUrl) {
                receiptUrl = uploadedUrl;
            } else {
                alert('No se pudo subir el archivo de factura al servidor de archivos, se guardará la nota sin adjunto nuevo.');
            }
        }

        const parsedEst = parseFloat(estimatedAmount);
        const payload: ExpenseNoteInput = {
            title: title.trim(),
            content: content.trim(),
            date,
            estimated_amount: !Number.isNaN(parsedEst) && parsedEst >= 0 ? parsedEst : undefined,
            invoice_number: invoiceNumber.trim() || undefined,
            receipt_url: receiptUrl,
            category: category || undefined,
            plot_id: plotId || undefined,
            status,
        };

        if (editingNote) {
            const updated = await api.updateExpenseNote(editingNote.id, payload);
            if (!updated) {
                alert('Error al actualizar la nota de gasto.');
                setIsSaving(false);
                return;
            }
        } else {
            const created = await api.createExpenseNote(payload);
            if (!created) {
                alert('Error al guardar la nota de gasto.');
                setIsSaving(false);
                return;
            }
        }

        setIsSaving(false);
        setIsFormOpen(false);
        resetForm();
        await loadNotes();
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm('¿Seguro que deseas eliminar esta nota de gasto?')) return;
        const ok = await api.deleteExpenseNote(id);
        if (ok) {
            setNotes(notes.filter((n) => n.id !== id));
        } else {
            alert('Error al eliminar la nota de gasto.');
        }
    };

    const handleToggleReviewed = async (note: ExpenseNote) => {
        const nextStatus = note.status === 'REVISADA' ? 'PENDIENTE' : 'REVISADA';
        const updated = await api.updateExpenseNote(note.id, {
            title: note.title,
            content: note.content,
            date: note.date,
            estimated_amount: note.estimated_amount,
            invoice_number: note.invoice_number,
            receipt_url: note.receipt_url,
            category: note.category,
            plot_id: note.plot_id,
            status: nextStatus,
        });
        if (updated) {
            setNotes(notes.map((n) => (n.id === note.id ? updated : n)));
        }
    };

    const filteredNotes = notes.filter((n) => {
        if (!searchTerm.trim()) return true;
        const q = searchTerm.toLowerCase();
        return (
            n.title.toLowerCase().includes(q) ||
            n.content.toLowerCase().includes(q) ||
            (n.category && n.category.toLowerCase().includes(q))
        );
    });

    const getStatusBadge = (st: string) => {
        if (st === 'REVISADA') {
            return { label: 'Revisada', color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)', icon: <CheckCircle2 size={13} /> };
        }
        if (st === 'ARCHIVADA') {
            return { label: 'Archivada', color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.15)', icon: <Archive size={13} /> };
        }
        return { label: 'Pendiente', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.15)', icon: <Clock size={13} /> };
    };

    return (
        <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                    <h2 style={{ fontSize: '2rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <StickyNote size={28} color="var(--primary)" />
                        Notas de Gastos
                    </h2>
                    <p style={{ color: 'var(--text-muted)' }}>
                        Apartado para registrar notas de gastos y facturas (aparece en el Dashboard; el apartado de Gastos no se muestra en el Dashboard).
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        className="btn"
                        onClick={() => setIsReportModalOpen(true)}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            background: 'var(--card-bg)',
                            border: '1px solid var(--card-border)',
                        }}
                    >
                        <FileBarChart2 size={20} />
                        Generar Reporte
                    </button>
                    <button className="btn" onClick={openCreateForm} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Plus size={20} />
                        Nueva Nota
                    </button>
                </div>
            </div>

            {/* Inline Create / Edit Form */}
            {isFormOpen && (
                <div className="glass-panel animate-slide-up" style={{ padding: '2rem' }}>
                    <h3 style={{ marginBottom: '1.25rem', fontSize: '1.25rem' }}>
                        {editingNote ? 'Editar Nota de Gasto' : 'Nueva Nota de Gasto'}
                    </h3>
                    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-muted)' }}>Título *</label>
                                <input
                                    type="text"
                                    className="glass-input"
                                    placeholder="Ej. Cotización fertilizante junio"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    required
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-muted)' }}>Fecha *</label>
                                <input
                                    type="date"
                                    className="glass-input"
                                    value={date}
                                    onChange={(e) => setDate(e.target.value)}
                                    required
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-muted)' }}>Estado</label>
                                <select className="glass-input" value={status} onChange={(e) => setStatus(e.target.value)}>
                                    <option value="PENDIENTE">Pendiente</option>
                                    <option value="REVISADA">Revisada</option>
                                    <option value="ARCHIVADA">Archivada</option>
                                </select>
                            </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-muted)' }}>Monto de Factura / Nota ($)</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    className="glass-input"
                                    placeholder="0.00"
                                    value={estimatedAmount}
                                    onChange={(e) => setEstimatedAmount(e.target.value)}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-muted)' }}>Número / Folio de Factura</label>
                                <input
                                    type="text"
                                    className="glass-input"
                                    placeholder="Ej. FAC-2026-001"
                                    value={invoiceNumber}
                                    onChange={(e) => setInvoiceNumber(e.target.value)}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-muted)' }}>Categoría de Referencia (Opcional)</label>
                                <select className="glass-input" value={category} onChange={(e) => setCategory(e.target.value)}>
                                    <option value="">Ninguna</option>
                                    {categories.map((cat) => (
                                        <option key={cat.id} value={cat.name}>
                                            {cat.icon} {cat.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-muted)' }}>Lote (Opcional)</label>
                                <select className="glass-input" value={plotId} onChange={(e) => setPlotId(e.target.value)}>
                                    <option value="">Ninguno</option>
                                    {plots.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div>
                            <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-muted)' }}>Detalle de la Nota *</label>
                            <textarea
                                className="glass-input"
                                rows={3}
                                placeholder="Escribe aquí los detalles, precios cotizados, pendientes o aclaraciones sobre la factura..."
                                value={content}
                                onChange={(e) => setContent(e.target.value)}
                                required
                            />
                        </div>

                        <div style={{ background: 'rgba(0,0,0,0.12)', padding: '1rem', borderRadius: '8px', border: '1px dashed var(--card-border)' }}>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                                Archivo de Factura (PDF o Imagen)
                            </label>
                            {editingNote?.receipt_url && (
                                <p style={{ fontSize: '0.85rem', marginBottom: '0.5rem' }}>
                                    Factura actual:{' '}
                                    <a href={editingNote.receipt_url} target="_blank" rel="noreferrer" style={{ color: 'var(--secondary)' }}>
                                        Ver Factura Adjunta
                                    </a>{' '}
                                    (Sube un archivo nuevo para reemplazarla)
                                </p>
                            )}
                            <input
                                type="file"
                                accept="image/*,application/pdf"
                                onChange={(e) => setInvoiceFile(e.target.files?.[0] || null)}
                                style={{ color: 'var(--text-main)', fontSize: '0.85rem' }}
                            />
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '0.5rem' }}>
                            <button
                                type="button"
                                className="glass-input"
                                style={{ width: 'auto', background: 'transparent' }}
                                onClick={() => {
                                    setIsFormOpen(false);
                                    resetForm();
                                }}
                            >
                                Cancelar
                            </button>
                            <button type="submit" className="btn" disabled={isSaving}>
                                {isSaving ? 'Guardando...' : editingNote ? 'Guardar Cambios' : 'Guardar Nota'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Filter Bar */}
            <div className="glass-panel" style={{ padding: '1rem', display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: '220px', display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--card-border)', borderRadius: '8px', padding: '0.65rem 1rem' }}>
                    <Search size={18} color="var(--text-muted)" />
                    <input
                        type="text"
                        placeholder="Buscar en notas de gastos..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        style={{ background: 'transparent', border: 'none', color: 'var(--text-main)', flex: 1, outline: 'none', fontSize: '0.95rem' }}
                    />
                </div>
                <select
                    className="glass-input"
                    style={{ width: 'auto', minWidth: '180px' }}
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                >
                    <option value="">Todos los estados</option>
                    <option value="PENDIENTE">Pendientes</option>
                    <option value="REVISADA">Revisadas</option>
                    <option value="ARCHIVADA">Archivadas</option>
                </select>
            </div>

            {/* Notes Grid */}
            {isLoading ? (
                <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>Cargando notas...</div>
            ) : filteredNotes.length === 0 ? (
                <div className="glass-panel" style={{ padding: '3.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                    <StickyNote size={48} style={{ opacity: 0.5, marginBottom: '1rem' }} />
                    <h3 style={{ fontSize: '1.25rem', color: 'var(--text-main)', marginBottom: '0.5rem' }}>
                        No hay notas de gastos registradas
                    </h3>
                    <p>Usa "Nueva Nota" para guardar apuntes, cotizaciones o recordatorios separados de tus gastos oficiales.</p>
                </div>
            ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: '1.25rem' }}>
                    {filteredNotes.map((note) => {
                        const badge = getStatusBadge(note.status);
                        const plotName = plots.find((p) => p.id === note.plot_id)?.name;

                        return (
                            <div key={note.id} className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                                    <div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.4rem' }}>
                                            <span
                                                style={{
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '0.3rem',
                                                    fontSize: '0.75rem',
                                                    fontWeight: 600,
                                                    color: badge.color,
                                                    background: badge.bg,
                                                    padding: '0.2rem 0.6rem',
                                                    borderRadius: '999px',
                                                }}
                                            >
                                                {badge.icon}
                                                {badge.label}
                                            </span>
                                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{note.date}</span>
                                        </div>
                                        <h3 style={{ fontSize: '1.15rem', fontWeight: 600 }}>{note.title}</h3>
                                    </div>

                                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                                        <button
                                            onClick={() => openEditForm(note)}
                                            style={{ background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: '8px', padding: '0.45rem', cursor: 'pointer', color: 'var(--text-main)' }}
                                            title="Editar nota"
                                        >
                                            <Edit2 size={15} />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(note.id)}
                                            style={{ background: 'rgba(239, 68, 68, 0.12)', border: 'none', borderRadius: '8px', padding: '0.45rem', cursor: 'pointer', color: 'var(--danger)' }}
                                            title="Eliminar nota"
                                        >
                                            <Trash2 size={15} />
                                        </button>
                                    </div>
                                </div>

                                <p style={{ color: 'var(--text-main)', fontSize: '0.92rem', lineHeight: 1.5, whiteSpace: 'pre-wrap', margin: 0 }}>
                                    {note.content}
                                </p>

                                {(note.estimated_amount !== undefined && note.estimated_amount !== null || note.invoice_number || note.receipt_url || note.category || plotName) && (
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.8rem', borderTop: '1px solid var(--card-border)', paddingTop: '0.75rem' }}>
                                        {note.estimated_amount !== undefined && note.estimated_amount !== null && (
                                            <span style={{ background: 'rgba(16, 185, 129, 0.12)', color: 'var(--primary)', padding: '0.2rem 0.55rem', borderRadius: '6px', fontWeight: 600 }}>
                                                Monto: ${note.estimated_amount.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </span>
                                        )}
                                        {note.invoice_number && (
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: 'rgba(56, 189, 248, 0.12)', color: '#38bdf8', padding: '0.2rem 0.55rem', borderRadius: '6px', fontWeight: 500 }}>
                                                <FileText size={12} /> Factura: {note.invoice_number}
                                            </span>
                                        )}
                                        {note.receipt_url && (
                                            <a
                                                href={note.receipt_url}
                                                target="_blank"
                                                rel="noreferrer"
                                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: 'rgba(132, 204, 22, 0.14)', color: 'var(--secondary)', padding: '0.2rem 0.55rem', borderRadius: '6px', textDecoration: 'none', fontWeight: 500 }}
                                            >
                                                <ExternalLink size={12} /> Ver Factura
                                            </a>
                                        )}
                                        {note.category && (
                                            <span style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--text-muted)', padding: '0.2rem 0.55rem', borderRadius: '6px' }}>
                                                {note.category}
                                            </span>
                                        )}
                                        {plotName && (
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: 'rgba(99, 102, 241, 0.12)', color: '#818cf8', padding: '0.2rem 0.55rem', borderRadius: '6px' }}>
                                                <Network size={12} /> {plotName}
                                            </span>
                                        )}
                                    </div>
                                )}

                                <div style={{ marginTop: 'auto', paddingTop: '0.5rem' }}>
                                    <button
                                        type="button"
                                        onClick={() => handleToggleReviewed(note)}
                                        style={{
                                            width: '100%',
                                            padding: '0.5rem',
                                            borderRadius: '8px',
                                            border: '1px solid var(--card-border)',
                                            background: 'rgba(255, 255, 255, 0.04)',
                                            color: 'var(--text-main)',
                                            cursor: 'pointer',
                                            fontSize: '0.82rem',
                                            fontWeight: 500,
                                        }}
                                    >
                                        {note.status === 'REVISADA' ? 'Marcar como Pendiente' : 'Marcar como Revisada'}
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <ExpenseNotesReportModal
                isOpen={isReportModalOpen}
                onClose={() => setIsReportModalOpen(false)}
                plots={plots}
            />
        </div>
    );
}
