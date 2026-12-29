import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X, FileBarChart2, Download, Printer, Calendar } from 'lucide-react';
import * as api from '../../services/api';
import type { ExpenseNote, Plot } from '../../types';

interface ExpenseNotesReportModalProps {
    isOpen: boolean;
    onClose: () => void;
    plots: Plot[];
}

function getCurrentMonthValue(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
}

function getCurrentIsoWeekValue(): string {
    const now = new Date();
    const utc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const day = utc.getUTCDay() || 7;
    utc.setUTCDate(utc.getUTCDate() + 4 - day);
    const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((utc.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
    return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function getIsoWeekRange(weekStr: string): { start: string; end: string } | null {
    const match = /^(\d{4})-W(\d{2})$/.exec(weekStr);
    if (!match) return null;
    const year = Number(match[1]);
    const week = Number(match[2]);
    if (!year || !week) return null;

    const jan4 = new Date(Date.UTC(year, 0, 4));
    const jan4Day = jan4.getUTCDay() || 7;
    const week1Monday = new Date(jan4);
    week1Monday.setUTCDate(jan4.getUTCDate() - (jan4Day - 1));

    const start = new Date(week1Monday);
    start.setUTCDate(week1Monday.getUTCDate() + (week - 1) * 7);
    const end = new Date(start);
    end.setUTCDate(start.getUTCDate() + 6);

    return {
        start: start.toISOString().slice(0, 10),
        end: end.toISOString().slice(0, 10),
    };
}

function getMonthRange(monthStr: string): { start: string; end: string } | null {
    const match = /^(\d{4})-(\d{2})$/.exec(monthStr);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    if (!year || month < 1 || month > 12) return null;
    const lastDay = new Date(year, month, 0).getDate();
    return {
        start: `${match[1]}-${match[2]}-01`,
        end: `${match[1]}-${match[2]}-${String(lastDay).padStart(2, '0')}`,
    };
}

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

export default function ExpenseNotesReportModal({ isOpen, onClose, plots }: ExpenseNotesReportModalProps) {
    const [periodType, setPeriodType] = useState<'week' | 'month'>('week');
    const [selectedWeek, setSelectedWeek] = useState<string>(getCurrentIsoWeekValue);
    const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthValue);
    const [statusFilter, setStatusFilter] = useState<string>('');
    const [allNotes, setAllNotes] = useState<ExpenseNote[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        setIsLoading(true);
        api.fetchExpenseNotes()
            .then((data) => setAllNotes(data))
            .finally(() => setIsLoading(false));
    }, [isOpen]);

    const dateRange = useMemo(() => {
        return periodType === 'week' ? getIsoWeekRange(selectedWeek) : getMonthRange(selectedMonth);
    }, [periodType, selectedWeek, selectedMonth]);

    const reportNotes = useMemo(() => {
        if (!dateRange) return [];
        return allNotes.filter((note) => {
            const noteDate = (note.date || '').slice(0, 10);
            if (!noteDate || noteDate < dateRange.start || noteDate > dateRange.end) return false;
            if (statusFilter && note.status !== statusFilter) return false;
            return true;
        });
    }, [allNotes, dateRange, statusFilter]);

    const summary = useMemo(() => {
        let totalAmount = 0;
        const byStatus: Record<string, { count: number; amount: number }> = {
            PENDIENTE: { count: 0, amount: 0 },
            REVISADA: { count: 0, amount: 0 },
            ARCHIVADA: { count: 0, amount: 0 },
        };
        const byCategory: Record<string, { count: number; amount: number }> = {};

        for (const n of reportNotes) {
            const amt = Number(n.estimated_amount || 0);
            totalAmount += amt;

            const st = n.status || 'PENDIENTE';
            if (!byStatus[st]) byStatus[st] = { count: 0, amount: 0 };
            byStatus[st].count += 1;
            byStatus[st].amount += amt;

            const cat = n.category || 'Sin categoría';
            if (!byCategory[cat]) byCategory[cat] = { count: 0, amount: 0 };
            byCategory[cat].count += 1;
            byCategory[cat].amount += amt;
        }

        return {
            totalCount: reportNotes.length,
            totalAmount,
            byStatus,
            categories: Object.entries(byCategory).sort((a, b) => b[1].amount - a[1].amount),
        };
    }, [reportNotes]);

    if (!isOpen) return null;

    const getPlotName = (plotId?: string) => plots.find((p) => p.id === plotId)?.name || '';

    const periodLabel =
        periodType === 'week'
            ? `Semana ${selectedWeek}${dateRange ? ` (${dateRange.start} al ${dateRange.end})` : ''}`
            : `Mes ${selectedMonth}${dateRange ? ` (${dateRange.start} al ${dateRange.end})` : ''}`;

    const handleDownloadCSV = () => {
        if (reportNotes.length === 0) {
            alert('No hay notas de gastos en el periodo seleccionado para exportar.');
            return;
        }

        const headers = ['Fecha', 'Título', 'Estado', 'Monto ($)', 'Folio Factura', 'Categoría', 'Lote', 'Detalle'];
        const rows = reportNotes.map((n) => [
            n.date || '',
            `"${(n.title || '').replace(/"/g, '""')}"`,
            n.status || 'PENDIENTE',
            n.estimated_amount ?? 0,
            `"${(n.invoice_number || '').replace(/"/g, '""')}"`,
            `"${(n.category || '').replace(/"/g, '""')}"`,
            `"${getPlotName(n.plot_id).replace(/"/g, '""')}"`,
            `"${(n.content || '').replace(/"/g, '""')}"`,
        ]);

        const summaryRows = [
            [],
            ['Resumen del Reporte', `"${periodLabel}"`],
            ['Total de Notas', summary.totalCount],
            ['Monto Total ($)', summary.totalAmount.toFixed(2)],
        ];

        const csvContent = [
            headers.join(','),
            ...rows.map((r) => r.join(',')),
            ...summaryRows.map((r) => r.join(',')),
        ].join('\n');

        const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download =
            periodType === 'week'
                ? `reporte_notas_semana_${selectedWeek}.csv`
                : `reporte_notas_mes_${selectedMonth}.csv`;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const handlePrintReport = () => {
        if (reportNotes.length === 0) {
            alert('No hay notas de gastos en el periodo seleccionado para imprimir.');
            return;
        }

        const printWin = window.open('', '_blank', 'width=960,height=720');
        if (!printWin) {
            alert('Por favor permite las ventanas emergentes para imprimir o guardar el reporte en PDF.');
            return;
        }

        const rowsHtml = reportNotes
            .map((n) => {
                const amt = Number(n.estimated_amount || 0).toLocaleString('es-MX', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                });
                return `
                    <tr>
                        <td>${escapeHtml(n.date || '')}</td>
                        <td><strong>${escapeHtml(n.title || '')}</strong><div class="sub">${escapeHtml(n.content || '')}</div></td>
                        <td>${escapeHtml(n.status || 'PENDIENTE')}</td>
                        <td>${escapeHtml(n.invoice_number || '-')}</td>
                        <td>${escapeHtml(n.category || '-')}</td>
                        <td>${escapeHtml(getPlotName(n.plot_id) || '-')}</td>
                        <td class="num">$${amt}</td>
                    </tr>
                `;
            })
            .join('');

        const categoriesHtml = summary.categories
            .map(
                ([cat, info]) =>
                    `<li><strong>${escapeHtml(cat)}</strong>: ${info.count} nota(s) — $${info.amount.toLocaleString('es-MX', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                    })}</li>`
            )
            .join('');

        printWin.document.write(`
            <!doctype html>
            <html lang="es">
            <head>
                <meta charset="utf-8" />
                <title>Reporte de Notas de Gastos - ${escapeHtml(periodLabel)}</title>
                <style>
                    body { font-family: Arial, sans-serif; color: #111827; padding: 24px; }
                    h1 { margin: 0 0 4px 0; font-size: 20px; }
                    .meta { color: #4b5563; font-size: 13px; margin-bottom: 18px; }
                    .cards { display: flex; gap: 12px; margin-bottom: 18px; flex-wrap: wrap; }
                    .card { border: 1px solid #d1d5db; border-radius: 8px; padding: 10px 14px; min-width: 150px; }
                    .card-label { font-size: 11px; color: #6b7280; text-transform: uppercase; }
                    .card-val { font-size: 18px; font-weight: bold; margin-top: 4px; }
                    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12px; }
                    th, td { border: 1px solid #e5e7eb; padding: 8px; text-align: left; vertical-align: top; }
                    th { background: #f3f4f6; font-weight: 600; }
                    td.num, th.num { text-align: right; white-space: nowrap; }
                    .sub { color: #4b5563; font-size: 11px; margin-top: 3px; white-space: pre-wrap; }
                    ul { margin: 8px 0 16px 18px; font-size: 12px; }
                    @media print { body { padding: 0; } }
                </style>
            </head>
            <body>
                <h1>Reporte de Notas de Gastos</h1>
                <div class="meta">Periodo: ${escapeHtml(periodLabel)}${statusFilter ? ` • Estado: ${escapeHtml(statusFilter)}` : ''}</div>
                <div class="cards">
                    <div class="card"><div class="card-label">Total Notas</div><div class="card-val">${summary.totalCount}</div></div>
                    <div class="card"><div class="card-label">Monto Total</div><div class="card-val">$${summary.totalAmount.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div></div>
                    <div class="card"><div class="card-label">Pendientes</div><div class="card-val">${summary.byStatus.PENDIENTE.count}</div></div>
                    <div class="card"><div class="card-label">Revisadas</div><div class="card-val">${summary.byStatus.REVISADA.count}</div></div>
                </div>
                ${categoriesHtml ? `<div><strong>Desglose por categoría:</strong><ul>${categoriesHtml}</ul></div>` : ''}
                <table>
                    <thead>
                        <tr>
                            <th>Fecha</th>
                            <th>Título y Detalle</th>
                            <th>Estado</th>
                            <th>Folio</th>
                            <th>Categoría</th>
                            <th>Lote</th>
                            <th class="num">Monto</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </body>
            </html>
        `);
        printWin.document.close();
        printWin.focus();
        printWin.print();
    };

    return createPortal(
        <div
            style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0,0,0,0.72)',
                backdropFilter: 'blur(4px)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                zIndex: 99999,
                padding: '1rem',
            }}
        >
            <div
                className="glass-panel animate-slide-up"
                style={{
                    width: '100%',
                    maxWidth: '820px',
                    maxHeight: '90vh',
                    overflowY: 'auto',
                    padding: '1.75rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1.25rem',
                }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <FileBarChart2 size={24} color="var(--primary)" />
                        <div>
                            <h3 style={{ margin: 0, fontSize: '1.3rem' }}>Generar Reporte de Notas de Gastos</h3>
                            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                                Elige un periodo semanal o mensual para ver el resumen y descargarlo.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                    >
                        <X size={22} />
                    </button>
                </div>

                {/* Controls */}
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                        gap: '0.85rem',
                        background: 'rgba(255,255,255,0.03)',
                        padding: '1rem',
                        borderRadius: '10px',
                        border: '1px solid var(--card-border)',
                    }}
                >
                    <div>
                        <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                            Periodo del Reporte
                        </label>
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                            <button
                                type="button"
                                onClick={() => setPeriodType('week')}
                                style={{
                                    flex: 1,
                                    padding: '0.55rem 0.75rem',
                                    borderRadius: '8px',
                                    border: '1px solid var(--card-border)',
                                    cursor: 'pointer',
                                    fontWeight: 600,
                                    fontSize: '0.85rem',
                                    background: periodType === 'week' ? 'var(--primary)' : 'rgba(0,0,0,0.2)',
                                    color: periodType === 'week' ? '#052e16' : 'var(--text-main)',
                                }}
                            >
                                Semanal
                            </button>
                            <button
                                type="button"
                                onClick={() => setPeriodType('month')}
                                style={{
                                    flex: 1,
                                    padding: '0.55rem 0.75rem',
                                    borderRadius: '8px',
                                    border: '1px solid var(--card-border)',
                                    cursor: 'pointer',
                                    fontWeight: 600,
                                    fontSize: '0.85rem',
                                    background: periodType === 'month' ? 'var(--primary)' : 'rgba(0,0,0,0.2)',
                                    color: periodType === 'month' ? '#052e16' : 'var(--text-main)',
                                }}
                            >
                                Mensual
                            </button>
                        </div>
                    </div>

                    <div>
                        <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                            {periodType === 'week' ? 'Seleccionar Semana' : 'Seleccionar Mes'}
                        </label>
                        {periodType === 'week' ? (
                            <input
                                type="week"
                                className="glass-input"
                                value={selectedWeek}
                                onChange={(e) => setSelectedWeek(e.target.value)}
                            />
                        ) : (
                            <input
                                type="month"
                                className="glass-input"
                                value={selectedMonth}
                                onChange={(e) => setSelectedMonth(e.target.value)}
                            />
                        )}
                    </div>

                    <div>
                        <label style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                            Filtrar por Estado
                        </label>
                        <select
                            className="glass-input"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                        >
                            <option value="">Todos los estados</option>
                            <option value="PENDIENTE">Pendientes</option>
                            <option value="REVISADA">Revisadas</option>
                            <option value="ARCHIVADA">Archivadas</option>
                        </select>
                    </div>
                </div>

                {dateRange && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        <Calendar size={15} color="var(--primary)" />
                        <span>
                            Rango incluido: <strong style={{ color: 'var(--text-main)' }}>{dateRange.start}</strong> al{' '}
                            <strong style={{ color: 'var(--text-main)' }}>{dateRange.end}</strong>
                        </span>
                    </div>
                )}

                {/* Summary Cards */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem' }}>
                    <div style={{ background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)', borderRadius: '10px', padding: '0.85rem' }}>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Monto Total</div>
                        <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--primary)' }}>
                            ${summary.totalAmount.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid var(--card-border)', borderRadius: '10px', padding: '0.85rem' }}>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Notas en el Periodo</div>
                        <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{summary.totalCount}</div>
                    </div>
                    <div style={{ background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.25)', borderRadius: '10px', padding: '0.85rem' }}>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Pendientes</div>
                        <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#fbbf24' }}>{summary.byStatus.PENDIENTE.count}</div>
                    </div>
                    <div style={{ background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.25)', borderRadius: '10px', padding: '0.85rem' }}>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Revisadas</div>
                        <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#38bdf8' }}>{summary.byStatus.REVISADA.count}</div>
                    </div>
                </div>

                {/* Preview Table */}
                <div style={{ border: '1px solid var(--card-border)', borderRadius: '10px', overflowX: 'auto', maxHeight: '260px', overflowY: 'auto' }}>
                    {isLoading ? (
                        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Cargando notas...</div>
                    ) : reportNotes.length === 0 ? (
                        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                            No hay notas de gastos registradas en este periodo.
                        </div>
                    ) : (
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                            <thead>
                                <tr style={{ borderBottom: '1px solid var(--card-border)', background: 'rgba(255,255,255,0.03)' }}>
                                    <th style={{ padding: '0.65rem 0.75rem' }}>Fecha</th>
                                    <th style={{ padding: '0.65rem 0.75rem' }}>Título</th>
                                    <th style={{ padding: '0.65rem 0.75rem' }}>Categoría</th>
                                    <th style={{ padding: '0.65rem 0.75rem' }}>Estado</th>
                                    <th style={{ padding: '0.65rem 0.75rem', textAlign: 'right' }}>Monto</th>
                                </tr>
                            </thead>
                            <tbody>
                                {reportNotes.map((n) => (
                                    <tr key={n.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                        <td style={{ padding: '0.6rem 0.75rem', whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>{n.date}</td>
                                        <td style={{ padding: '0.6rem 0.75rem', fontWeight: 500 }}>{n.title}</td>
                                        <td style={{ padding: '0.6rem 0.75rem', color: 'var(--text-muted)' }}>{n.category || '-'}</td>
                                        <td style={{ padding: '0.6rem 0.75rem' }}>{n.status}</td>
                                        <td style={{ padding: '0.6rem 0.75rem', textAlign: 'right', fontWeight: 600 }}>
                                            ${Number(n.estimated_amount || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        onClick={onClose}
                        className="glass-input"
                        style={{ width: 'auto', background: 'transparent', cursor: 'pointer' }}
                    >
                        Cerrar
                    </button>
                    <button
                        type="button"
                        onClick={handlePrintReport}
                        className="btn"
                        disabled={reportNotes.length === 0}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            background: 'rgba(99, 102, 241, 0.2)',
                            border: '1px solid rgba(99, 102, 241, 0.45)',
                            opacity: reportNotes.length === 0 ? 0.5 : 1,
                        }}
                    >
                        <Printer size={17} />
                        Imprimir / PDF
                    </button>
                    <button
                        type="button"
                        onClick={handleDownloadCSV}
                        className="btn"
                        disabled={reportNotes.length === 0}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            opacity: reportNotes.length === 0 ? 0.5 : 1,
                        }}
                    >
                        <Download size={17} />
                        Descargar CSV (Excel)
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
