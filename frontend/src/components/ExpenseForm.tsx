import React, { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Package, Plus, Trash2, AlertTriangle } from 'lucide-react';
import type { Expense, ExpenseInput, Category, InventoryItem, ExpenseInventoryItem } from '../types';
import * as api from '../services/api';

const expenseSchema = z.object({
    description: z.string().min(3, 'La descripción debe tener al menos 3 caracteres'),
    amount: z.number().positive('El monto debe ser mayor a 0'),
    category: z.string().min(1, 'La categoría es obligatoria'),
    subcategory: z.string().optional(),
    crop_cycle: z.string().optional(),
    plot_id: z.string().optional(),
    provider_name: z.string().optional(),
    date: z.string().min(1, 'La fecha es obligatoria'),
});

type ExpenseFormData = z.infer<typeof expenseSchema>;

interface InventoryRowState {
    rowId: string;
    item_id: string;
    input_quantity: string;
    input_unit: string;
}

interface ExpenseFormProps {
    onSubmitExpense: (expense: ExpenseInput) => Promise<boolean> | void;
    isLoading: boolean;
    categories?: Category[];
    onCancel?: () => void;
    initialData?: Expense | null;
}

const LIQUID_LITER_UNITS = ['l', 'lt', 'lts', 'litro', 'litros'];
const LIQUID_ML_UNITS = ['ml', 'mililitro', 'mililitros'];
const GALLON_UNITS = ['gal', 'galon', 'galón', 'galones'];
const KG_UNITS = ['kg', 'kilo', 'kilos', 'kilogramo', 'kilogramos'];
const G_UNITS = ['g', 'gr', 'gramo', 'gramos'];

const convertUnits = (value: number, fromUnit: string, toUnit: string): number | null => {
    const f = (fromUnit || '').trim().toLowerCase();
    const t = (toUnit || '').trim().toLowerCase();
    if (!f || !t || f === t) return value;

    let mlVal: number | null = null;
    if (LIQUID_ML_UNITS.includes(f)) mlVal = value;
    else if (LIQUID_LITER_UNITS.includes(f)) mlVal = value * 1000;
    else if (GALLON_UNITS.includes(f)) mlVal = value * 3785.41;

    if (mlVal !== null) {
        if (LIQUID_ML_UNITS.includes(t)) return mlVal;
        if (LIQUID_LITER_UNITS.includes(t)) return mlVal / 1000;
        if (GALLON_UNITS.includes(t)) return mlVal / 3785.41;
    }

    let gVal: number | null = null;
    if (G_UNITS.includes(f)) gVal = value;
    else if (KG_UNITS.includes(f)) gVal = value * 1000;

    if (gVal !== null) {
        if (G_UNITS.includes(t)) return gVal;
        if (KG_UNITS.includes(t)) return gVal / 1000;
    }

    return null;
};

const getDefaultInputUnit = (item: InventoryItem): string => {
    if (item.quantity_per_unit && item.quantity_per_unit > 0 && item.content_unit) {
        const cNorm = item.content_unit.trim().toLowerCase();
        if (LIQUID_LITER_UNITS.includes(cNorm) || LIQUID_ML_UNITS.includes(cNorm) || GALLON_UNITS.includes(cNorm)) {
            return 'ml';
        }
        return item.content_unit;
    }
    const norm = (item.unit || '').trim().toLowerCase();
    if (LIQUID_LITER_UNITS.includes(norm) || LIQUID_ML_UNITS.includes(norm) || GALLON_UNITS.includes(norm)) {
        return 'ml';
    }
    return item.unit || 'ml';
};

const getUnitOptions = (item: InventoryItem): string[] => {
    const norm = (item.unit || '').trim().toLowerCase();
    const cNorm = (item.content_unit || '').trim().toLowerCase();
    const opts = new Set<string>();
    if (item.content_unit && item.content_unit.trim()) {
        opts.add(item.content_unit.trim());
    }
    opts.add('ml');
    if (KG_UNITS.includes(norm) || KG_UNITS.includes(cNorm) || G_UNITS.includes(cNorm)) {
        opts.add('g');
    }
    if (item.unit && item.unit.trim()) {
        opts.add(item.unit.trim());
    }
    return Array.from(opts);
};

const getReferenceCostLabel = (item: InventoryItem): string => {
    if (item.quantity_per_unit && item.quantity_per_unit > 0 && item.content_unit) {
        const mlVal = convertUnits(item.quantity_per_unit, item.content_unit, 'ml');
        if (mlVal && mlVal > 0) {
            return `Costo ref.: $${(item.average_cost / mlVal).toFixed(4)} / ml (${item.quantity_per_unit} ${item.content_unit} por ${item.unit})`;
        }
        return `Costo ref.: $${(item.average_cost / item.quantity_per_unit).toFixed(4)} / ${item.content_unit} (${item.quantity_per_unit} ${item.content_unit} por ${item.unit})`;
    }
    const inv = (item.unit || '').trim().toLowerCase();
    const costPerMl = LIQUID_ML_UNITS.includes(inv)
        ? item.average_cost
        : GALLON_UNITS.includes(inv)
        ? item.average_cost / 3785.41
        : item.average_cost / 1000;
    return `Costo ref.: $${costPerMl.toFixed(4)} / ml ($${item.average_cost} / ${item.unit})`;
};

const calculateRowMetrics = (item: InventoryItem, inputQty: number, inputUnit: string) => {
    const inv = (item.unit || '').trim().toLowerCase();
    const inp = (inputUnit || '').trim().toLowerCase();

    let deductedStock: number;
    if (!inp || inp === inv) {
        deductedStock = inputQty;
    } else if (item.quantity_per_unit && item.quantity_per_unit > 0 && item.content_unit) {
        const converted = convertUnits(inputQty, inp, item.content_unit);
        deductedStock = (converted !== null ? converted : inputQty) / item.quantity_per_unit;
    } else {
        const converted = convertUnits(inputQty, inp, inv);
        if (converted !== null) {
            deductedStock = converted;
        } else if (LIQUID_ML_UNITS.includes(inp)) {
            deductedStock = inputQty / 1000;
        } else {
            deductedStock = inputQty;
        }
    }

    deductedStock = Number(deductedStock.toFixed(6));
    const subtotal = Number((deductedStock * item.average_cost).toFixed(4));
    return { deductedStock, subtotal };
};

const makeRowId = () =>
    typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : Math.random().toString(36).substring(2);

const ExpenseForm: React.FC<ExpenseFormProps> = ({
    onSubmitExpense,
    isLoading,
    categories = [],
    onCancel,
    initialData,
}) => {
    const {
        register,
        handleSubmit,
        watch,
        setValue,
        getValues,
        formState: { errors },
        reset,
    } = useForm<ExpenseFormData>({
        resolver: zodResolver(expenseSchema),
        defaultValues: {
            date: new Date().toISOString().split('T')[0],
            amount: 0,
            subcategory: '',
            crop_cycle: '',
            plot_id: '',
            provider_name: '',
        },
    });

    const [receiptFile, setReceiptFile] = useState<File | null>(null);
    const [isUploading, setIsUploading] = useState(false);

    const [cropCycles, setCropCycles] = useState<any[]>([]);
    const [providers, setProviders] = useState<any[]>([]);
    const [plots, setPlots] = useState<any[]>([]);
    const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
    const [inventoryRows, setInventoryRows] = useState<InventoryRowState[]>([]);
    const prevInventoryTotalRef = useRef<number>(0);

    const refreshInventory = async () => {
        const items = await api.fetchInventoryItems();
        setInventoryItems(items);
    };

    useEffect(() => {
        Promise.all([
            api.fetchCropCycles(),
            api.fetchProviders(),
            api.fetchPlots(),
            api.fetchInventoryItems(),
        ]).then(([cycles, provs, plotsData, invItems]) => {
            setCropCycles(cycles);
            setProviders(provs);
            setPlots(plotsData);
            setInventoryItems(invItems);
        });
    }, []);

    // Load initialData when editing
    useEffect(() => {
        if (initialData) {
            reset({
                description: initialData.description,
                amount: initialData.amount,
                category: initialData.category,
                subcategory: initialData.subcategory || '',
                crop_cycle: initialData.crop_cycle || '',
                plot_id: initialData.plot_id || '',
                provider_name: initialData.provider_name || '',
                date: initialData.date,
            });
            const existingRows: InventoryRowState[] = (initialData.inventory_items || []).map((entry) => ({
                rowId: makeRowId(),
                item_id: entry.item_id,
                input_quantity: String(entry.input_quantity),
                input_unit: entry.input_unit || 'ml',
            }));
            setInventoryRows(existingRows);
            const existingSum = (initialData.inventory_items || []).reduce(
                (acc, entry) => acc + (entry.subtotal || 0),
                0
            );
            prevInventoryTotalRef.current = existingSum;
        } else {
            reset({
                description: '',
                amount: 0,
                category: '',
                subcategory: '',
                crop_cycle: '',
                plot_id: '',
                provider_name: '',
                date: new Date().toISOString().split('T')[0],
            });
            setInventoryRows([]);
            prevInventoryTotalRef.current = 0;
        }
    }, [initialData, reset]);

    // Compute total cost of currently selected inventory rows and adjust amount by delta
    const computeRowsSubtotal = (rows: InventoryRowState[]): number => {
        return rows.reduce((sum, row) => {
            const invItem = inventoryItems.find((i) => i.id === row.item_id);
            const qty = parseFloat(row.input_quantity);
            if (!invItem || Number.isNaN(qty) || qty <= 0) return sum;
            const { subtotal } = calculateRowMetrics(invItem, qty, row.input_unit);
            return sum + subtotal;
        }, 0);
    };

    const syncRowsAndAmount = (nextRows: InventoryRowState[]) => {
        setInventoryRows(nextRows);
        const nextTotal = computeRowsSubtotal(nextRows);
        const delta = nextTotal - prevInventoryTotalRef.current;
        prevInventoryTotalRef.current = nextTotal;

        if (Math.abs(delta) > 0.0001) {
            const currentAmount = Number(getValues('amount')) || 0;
            const updatedAmount = Math.max(0, Number((currentAmount + delta).toFixed(2)));
            setValue('amount', updatedAmount, { shouldValidate: true });
        }
    };

    const handleAddInventoryRow = () => {
        if (inventoryItems.length === 0) return;
        const firstAvailable = inventoryItems.find((i) => i.current_stock > 0) || inventoryItems[0];
        const nextRow: InventoryRowState = {
            rowId: makeRowId(),
            item_id: firstAvailable.id,
            input_quantity: '',
            input_unit: getDefaultInputUnit(firstAvailable),
        };
        syncRowsAndAmount([...inventoryRows, nextRow]);
    };

    const handleRemoveInventoryRow = (rowId: string) => {
        syncRowsAndAmount(inventoryRows.filter((r) => r.rowId !== rowId));
    };

    const handleChangeInventoryRow = (
        rowId: string,
        field: 'item_id' | 'input_quantity' | 'input_unit',
        value: string
    ) => {
        const nextRows = inventoryRows.map((row) => {
            if (row.rowId !== rowId) return row;
            if (field === 'item_id') {
                const newItem = inventoryItems.find((i) => i.id === value);
                return {
                    ...row,
                    item_id: value,
                    input_unit: newItem ? getDefaultInputUnit(newItem) : row.input_unit,
                };
            }
            return { ...row, [field]: value };
        });
        syncRowsAndAmount(nextRows);
    };

    // Aggregate deducted stock per item_id (taking into account previous deductions if editing)
    const oldDeductedByItem: Record<string, number> = {};
    for (const old of initialData?.inventory_items || []) {
        oldDeductedByItem[old.item_id] = (oldDeductedByItem[old.item_id] || 0) + (old.deducted_stock || 0);
    }

    const requestedByItem: Record<string, number> = {};
    for (const row of inventoryRows) {
        const invItem = inventoryItems.find((i) => i.id === row.item_id);
        const qty = parseFloat(row.input_quantity);
        if (invItem && !Number.isNaN(qty) && qty > 0) {
            const { deductedStock } = calculateRowMetrics(invItem, qty, row.input_unit);
            requestedByItem[invItem.id] = (requestedByItem[invItem.id] || 0) + deductedStock;
        }
    }

    const inventorySubtotal = computeRowsSubtotal(inventoryRows);

    // Watch selected category to update subcategories
    const selectedCategoryName = watch('category');
    const selectedCategory = categories.find((c) => c.name === selectedCategoryName);

    const onSubmit = async (data: ExpenseFormData) => {
        const preparedInventoryItems: ExpenseInventoryItem[] = [];

        for (const row of inventoryRows) {
            const invItem = inventoryItems.find((i) => i.id === row.item_id);
            const qty = parseFloat(row.input_quantity);
            if (!invItem) {
                alert('Selecciona un insumo válido en todas las filas agregadas.');
                return;
            }
            if (Number.isNaN(qty) || qty <= 0) {
                alert(`Ingresa una cantidad válida mayor a 0 para "${invItem.name}".`);
                return;
            }
            const { deductedStock, subtotal } = calculateRowMetrics(invItem, qty, row.input_unit);
            preparedInventoryItems.push({
                item_id: invItem.id,
                item_name: invItem.name,
                input_quantity: qty,
                input_unit: row.input_unit,
                deducted_stock: deductedStock,
                inventory_unit: invItem.unit,
                unit_cost_used: invItem.average_cost,
                subtotal,
            });
        }

        for (const [itemId, totalRequested] of Object.entries(requestedByItem)) {
            const invItem = inventoryItems.find((i) => i.id === itemId);
            if (!invItem) continue;
            const maxAllowed = invItem.current_stock + (oldDeductedByItem[itemId] || 0);
            if (totalRequested > maxAllowed + 1e-6) {
                alert(
                    `Stock insuficiente para "${invItem.name}". Disponible: ${maxAllowed} ${invItem.unit}, requerido: ${totalRequested} ${invItem.unit}.`
                );
                return;
            }
        }

        setIsUploading(true);
        let receiptUrl: string | undefined = initialData?.receipt_url;

        if (receiptFile) {
            const uploadedUrl = await api.uploadReceipt(receiptFile);
            if (uploadedUrl) {
                receiptUrl = uploadedUrl;
            } else {
                console.warn('Fallo al subir recibo.');
            }
        }

        // Clean empty fields to avoid sending empty strings when optional
        const payload: any = {
            ...data,
            subcategory: data.subcategory || undefined,
            crop_cycle: data.crop_cycle || undefined,
            plot_id: data.plot_id || undefined,
            provider_name: data.provider_name || undefined,
            receipt_url: receiptUrl,
            inventory_items: preparedInventoryItems,
        };

        const result = await onSubmitExpense(payload);

        if (result !== false) {
            await refreshInventory();
            if (!initialData) {
                reset();
                setReceiptFile(null);
                setInventoryRows([]);
                prevInventoryTotalRef.current = 0;
            }
        }
        setIsUploading(false);
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Descripción</label>
                <input
                    className="glass-input"
                    type="text"
                    placeholder="Ej. Fertilizante NPK"
                    {...register('description')}
                />
                {errors.description && (
                    <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginTop: '0.25rem' }}>{errors.description.message}</p>
                )}
            </div>

            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 200px' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Monto ($)</label>
                    <input
                        className="glass-input"
                        type="number"
                        step="0.01"
                        {...register('amount', { valueAsNumber: true })}
                    />
                    {errors.amount && (
                        <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginTop: '0.25rem' }}>{errors.amount.message}</p>
                    )}
                </div>
                <div style={{ flex: '1 1 200px' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Fecha</label>
                    <input className="glass-input" type="date" {...register('date')} />
                    {errors.date && (
                        <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginTop: '0.25rem' }}>{errors.date.message}</p>
                    )}
                </div>
            </div>

            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 200px' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Categoría</label>
                    <select className="glass-input" {...register('category')}>
                        <option value="">Selecciona una categoría...</option>
                        {categories.map((cat) => (
                            <option key={cat.id} value={cat.name}>
                                {cat.icon} {cat.name}
                            </option>
                        ))}
                    </select>
                    {errors.category && (
                        <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginTop: '0.25rem' }}>{errors.category.message}</p>
                    )}
                </div>

                {selectedCategory && selectedCategory.subcategories && selectedCategory.subcategories.length > 0 && (
                    <div style={{ flex: '1 1 200px' }} className="animate-slide-up">
                        <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Subcategoría</label>
                        <select className="glass-input" {...register('subcategory')}>
                            <option value="">(Opcional)</option>
                            {selectedCategory.subcategories.map((sub) => (
                                <option key={sub} value={sub}>
                                    {sub}
                                </option>
                            ))}
                        </select>
                    </div>
                )}
            </div>

            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 200px' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>
                        Lote / Invernadero (Opcional)
                    </label>
                    <select className="glass-input" {...register('plot_id')}>
                        <option value="">Ninguno / Gastos Generales</option>
                        {plots.map((plot) => (
                            <option key={plot.id} value={plot.id}>
                                {plot.name} ({plot.type.replace('_', ' ')})
                            </option>
                        ))}
                    </select>
                </div>
                <div style={{ flex: '1 1 200px' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>
                        Ciclo de Cultivo (Opcional)
                    </label>
                    <select className="glass-input" {...register('crop_cycle')}>
                        <option value="">Ninguno / Gastos Generales</option>
                        {cropCycles.map((cycle) => (
                            <option key={cycle.id} value={cycle.id}>
                                {cycle.name} ({cycle.variety})
                            </option>
                        ))}
                    </select>
                </div>
                <div style={{ flex: '1 1 200px' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Proveedor (Opcional)</label>
                    <select className="glass-input" {...register('provider_name')}>
                        <option value="">Ninguno</option>
                        {providers.map((prov) => (
                            <option key={prov.id} value={prov.name}>
                                {prov.name}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Sección de Insumos del Inventario */}
            <div
                style={{
                    background: 'rgba(16, 185, 129, 0.05)',
                    padding: '1rem',
                    borderRadius: '10px',
                    border: '1px dashed rgba(16, 185, 129, 0.35)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.75rem',
                }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Package size={18} color="var(--primary)" />
                        <div>
                            <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>
                                Productos del Inventario (Se suman al monto y se descuentan del stock)
                            </div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                Ingresa la cantidad en mililitros (ml) o en la unidad del insumo para calcular el costo automáticamente.
                            </div>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleAddInventoryRow}
                        disabled={inventoryItems.length === 0}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            background: 'rgba(16, 185, 129, 0.15)',
                            color: 'var(--primary)',
                            border: '1px solid rgba(16, 185, 129, 0.35)',
                            padding: '0.45rem 0.9rem',
                            borderRadius: '8px',
                            cursor: inventoryItems.length === 0 ? 'not-allowed' : 'pointer',
                            opacity: inventoryItems.length === 0 ? 0.5 : 1,
                            fontSize: '0.85rem',
                            fontWeight: 500,
                        }}
                    >
                        <Plus size={16} /> Agregar del Inventario
                    </button>
                </div>

                {inventoryItems.length === 0 ? (
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>
                        No tienes insumos registrados en el inventario todavía.
                    </p>
                ) : inventoryRows.length === 0 ? (
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>
                        Sin insumos agregados. Usa "Agregar del Inventario" si este gasto utiliza productos del almacén.
                    </p>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        {inventoryRows.map((row) => {
                            const invItem = inventoryItems.find((i) => i.id === row.item_id);
                            const qty = parseFloat(row.input_quantity);
                            const validQty = !Number.isNaN(qty) && qty > 0;
                            const metrics = invItem && validQty ? calculateRowMetrics(invItem, qty, row.input_unit) : null;
                            const maxAllowed = invItem
                                ? invItem.current_stock + (oldDeductedByItem[invItem.id] || 0)
                                : 0;
                            const totalRequested = invItem ? requestedByItem[invItem.id] || 0 : 0;
                            const isInsufficient = invItem ? totalRequested > maxAllowed + 1e-6 : false;
                            const unitOptions = invItem ? getUnitOptions(invItem) : ['ml'];
                            const refCostLabel = invItem ? getReferenceCostLabel(invItem) : '';

                            return (
                                <div
                                    key={row.rowId}
                                    style={{
                                        background: 'rgba(0, 0, 0, 0.25)',
                                        padding: '0.75rem',
                                        borderRadius: '8px',
                                        border: isInsufficient
                                            ? '1px solid var(--danger)'
                                            : '1px solid var(--card-border)',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '0.5rem',
                                    }}
                                >
                                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                                        <select
                                            className="glass-input"
                                            style={{ flex: '2 1 220px', padding: '0.55rem 0.75rem' }}
                                            value={row.item_id}
                                            onChange={(e) => handleChangeInventoryRow(row.rowId, 'item_id', e.target.value)}
                                        >
                                            {inventoryItems.map((item) => (
                                                <option key={item.id} value={item.id}>
                                                    {item.name} (Stock: {item.current_stock} {item.unit} • ${item.average_cost}/{item.unit})
                                                </option>
                                            ))}
                                        </select>

                                        <input
                                            type="number"
                                            step="any"
                                            min="0"
                                            className="glass-input"
                                            placeholder="Cantidad"
                                            style={{ flex: '1 1 110px', padding: '0.55rem 0.75rem' }}
                                            value={row.input_quantity}
                                            onChange={(e) =>
                                                handleChangeInventoryRow(row.rowId, 'input_quantity', e.target.value)
                                            }
                                        />

                                        <select
                                            className="glass-input"
                                            style={{ flex: '0 1 110px', padding: '0.55rem 0.75rem' }}
                                            value={row.input_unit}
                                            onChange={(e) =>
                                                handleChangeInventoryRow(row.rowId, 'input_unit', e.target.value)
                                            }
                                        >
                                            {unitOptions.map((u) => (
                                                <option key={u} value={u}>
                                                    {u}
                                                </option>
                                            ))}
                                        </select>

                                        <button
                                            type="button"
                                            onClick={() => handleRemoveInventoryRow(row.rowId)}
                                            style={{
                                                background: 'rgba(239, 68, 68, 0.2)',
                                                color: 'var(--danger)',
                                                border: 'none',
                                                borderRadius: '8px',
                                                padding: '0.55rem',
                                                cursor: 'pointer',
                                            }}
                                            title="Quitar insumo"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>

                                    {invItem && (
                                        <div
                                            style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                flexWrap: 'wrap',
                                                gap: '0.5rem',
                                                fontSize: '0.8rem',
                                                color: 'var(--text-muted)',
                                            }}
                                        >
                                            <span>
                                                {refCostLabel}
                                            </span>
                                            {metrics ? (
                                                <span style={{ color: isInsufficient ? 'var(--danger)' : 'var(--primary)', fontWeight: 600 }}>
                                                    Descuenta: -{metrics.deductedStock} {invItem.unit} • Subtotal: $
                                                    {metrics.subtotal.toFixed(2)}
                                                </span>
                                            ) : (
                                                <span>Ingresa la cantidad para calcular el costo</span>
                                            )}
                                        </div>
                                    )}

                                    {isInsufficient && invItem && (
                                        <div
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '0.35rem',
                                                color: 'var(--danger)',
                                                fontSize: '0.8rem',
                                            }}
                                        >
                                            <AlertTriangle size={14} />
                                            <span>
                                                Stock insuficiente: disponible {maxAllowed} {invItem.unit}, requerido{' '}
                                                {totalRequested} {invItem.unit}.
                                            </span>
                                        </div>
                                    )}
                                </div>
                            );
                        })}

                        {inventorySubtotal > 0 && (
                            <div
                                style={{
                                    display: 'flex',
                                    justifyContent: 'flex-end',
                                    fontSize: '0.9rem',
                                    fontWeight: 600,
                                    color: 'var(--primary)',
                                }}
                            >
                                Total de insumos agregados: ${inventorySubtotal.toFixed(2)}
                            </div>
                        )}
                    </div>
                )}
            </div>

            <div
                style={{
                    background: 'rgba(0,0,0,0.1)',
                    padding: '1rem',
                    borderRadius: '8px',
                    border: '1px dashed var(--card-border)',
                }}
            >
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                    Comprobante (Factura/Ticket en PDF o Imagen)
                </label>
                {initialData?.receipt_url && (
                    <p style={{ fontSize: '0.85rem', marginBottom: '0.5rem' }}>
                        Archivo actual:{' '}
                        <a href={initialData.receipt_url} target="_blank" rel="noreferrer" style={{ color: 'var(--secondary)' }}>
                            Ver Comprobante
                        </a>{' '}
                        (Subir uno nuevo para reemplazarlo)
                    </p>
                )}
                <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                    style={{ color: 'var(--text-main)', fontSize: '0.85rem' }}
                />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1rem' }}>
                {onCancel && (
                    <button
                        type="button"
                        className="glass-input"
                        style={{ width: 'auto', background: 'transparent' }}
                        onClick={onCancel}
                    >
                        Cancelar
                    </button>
                )}
                <button type="submit" className="btn" disabled={isLoading || isUploading}>
                    {isUploading ? 'Subiendo Archivo...' : isLoading ? 'Guardando...' : initialData ? 'Guardar Cambios' : 'Añadir Gasto'}
                </button>
            </div>
        </form>
    );
};

export default ExpenseForm;
