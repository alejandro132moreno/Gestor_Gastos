import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import type { PendingExpense, PendingExpenseInput, Category, CropCycle, Plot, Provider } from '../types';
import * as api from '../services/api';

const pendingSchema = z.object({
    description: z.string().min(3, 'La descripción debe tener al menos 3 caracteres'),
    amount: z.number().min(0, 'El monto no puede ser negativo'),
    product_quantity: z.string().optional(),
    product_unit: z.string().optional(),
    category: z.string().min(1, 'La categoría es obligatoria'),
    subcategory: z.string().optional(),
    crop_cycle: z.string().optional(),
    plot_id: z.string().optional(),
    provider_name: z.string().optional(),
    date: z.string().min(1, 'La fecha es obligatoria'),
    due_date: z.string().optional(),
    priority: z.string().min(1),
    status: z.string().min(1),
    notes: z.string().optional(),
});

const PRODUCT_UNITS = ['Kg', 'g', 'L', 'ml', 'Unidades', 'Piezas', 'Sacos', 'Bultos', 'Cajas', 'Toneladas'];

type PendingFormData = z.infer<typeof pendingSchema>;

interface PendingExpenseFormProps {
    onSubmitPending: (pending: PendingExpenseInput) => Promise<boolean> | void;
    isLoading: boolean;
    categories?: Category[];
    onCancel?: () => void;
    initialData?: PendingExpense | null;
}

const PendingExpenseForm: React.FC<PendingExpenseFormProps> = ({
    onSubmitPending,
    isLoading,
    categories = [],
    onCancel,
    initialData,
}) => {
    const [receiptFile, setReceiptFile] = useState<File | null>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [cropCycles, setCropCycles] = useState<CropCycle[]>([]);
    const [plots, setPlots] = useState<Plot[]>([]);
    const [providers, setProviders] = useState<Provider[]>([]);

    const {
        register,
        handleSubmit,
        watch,
        reset,
        setValue,
        formState: { errors },
    } = useForm<PendingFormData>({
        resolver: zodResolver(pendingSchema),
        defaultValues: {
            date: new Date().toISOString().split('T')[0],
            amount: 0,
            product_quantity: '',
            product_unit: 'Kg',
            priority: 'Media',
            status: 'PENDIENTE',
        },
    });

    useEffect(() => {
        Promise.all([api.fetchCropCycles(), api.fetchPlots(), api.fetchProviders()]).then(
            ([cycleData, plotData, provData]) => {
                setCropCycles(cycleData);
                setPlots(plotData);
                setProviders(provData);
            }
        );
    }, []);

    useEffect(() => {
        if (initialData) {
            reset({
                description: initialData.description,
                amount: initialData.amount ?? 0,
                product_quantity:
                    initialData.product_quantity !== undefined && initialData.product_quantity !== null
                        ? String(initialData.product_quantity)
                        : '',
                product_unit: initialData.product_unit || 'Kg',
                category: initialData.category,
                subcategory: initialData.subcategory || '',
                crop_cycle: initialData.crop_cycle || '',
                plot_id: initialData.plot_id || '',
                provider_name: initialData.provider_name || '',
                date: initialData.date,
                due_date: initialData.due_date || '',
                priority: initialData.priority || 'Media',
                status: initialData.status || 'PENDIENTE',
                notes: initialData.notes || '',
            });
            setReceiptFile(null);
        } else {
            reset({
                description: '',
                amount: 0,
                product_quantity: '',
                product_unit: 'Kg',
                category: '',
                subcategory: '',
                crop_cycle: '',
                plot_id: '',
                provider_name: '',
                date: new Date().toISOString().split('T')[0],
                due_date: '',
                priority: 'Media',
                status: 'PENDIENTE',
                notes: '',
            });
            setReceiptFile(null);
        }
    }, [initialData, reset]);

    const selectedCategoryName = watch('category');
    const watchedAmount = watch('amount');
    const watchedProductQty = watch('product_quantity');
    const watchedProductUnit = watch('product_unit') || 'Kg';
    const parsedProductQty = parseFloat(watchedProductQty || '');
    const unitPricePreview =
        !Number.isNaN(watchedAmount) &&
        watchedAmount > 0 &&
        !Number.isNaN(parsedProductQty) &&
        parsedProductQty > 0
            ? watchedAmount / parsedProductQty
            : null;
    const selectedCategory = categories.find(
        (c) => c.name === selectedCategoryName || `${c.icon} ${c.name}` === selectedCategoryName
    );

    useEffect(() => {
        if (!initialData) {
            setValue('subcategory', '');
        }
    }, [selectedCategoryName, setValue, initialData]);

    const onSubmit = async (data: PendingFormData) => {
        setIsUploading(true);
        let receiptUrl = initialData?.receipt_url;

        if (receiptFile) {
            const uploadedUrl = await api.uploadReceipt(receiptFile);
            if (uploadedUrl) {
                receiptUrl = uploadedUrl;
            } else {
                alert('No se pudo subir el comprobante, el pendiente se guardará sin el nuevo archivo.');
            }
        }

        const parsedQty = parseFloat(data.product_quantity || '');
        const hasValidQty = !Number.isNaN(parsedQty) && parsedQty > 0;

        const payload: PendingExpenseInput = {
            description: data.description,
            amount: Number.isNaN(data.amount) ? 0 : data.amount,
            product_quantity: hasValidQty ? parsedQty : undefined,
            product_unit: hasValidQty ? (data.product_unit || 'Kg') : undefined,
            category: data.category,
            subcategory: data.subcategory || undefined,
            crop_cycle: data.crop_cycle || undefined,
            plot_id: data.plot_id || undefined,
            provider_name: data.provider_name || undefined,
            date: data.date,
            due_date: data.due_date || undefined,
            priority: data.priority || 'Media',
            status: data.status || 'PENDIENTE',
            notes: data.notes || undefined,
            receipt_url: receiptUrl,
            converted_expense_id: initialData?.converted_expense_id,
        };

        const result = await onSubmitPending(payload);
        if (result !== false && !initialData) {
            reset();
            setReceiptFile(null);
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
                    placeholder="Ej. Pago de fertilizante pendiente / Reparación de bomba"
                    {...register('description')}
                />
                {errors.description && (
                    <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginTop: '0.25rem' }}>
                        {errors.description.message}
                    </p>
                )}
            </div>

            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 180px' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>
                        Monto Estimado ($)
                    </label>
                    <input
                        className="glass-input"
                        type="number"
                        step="0.01"
                        min="0"
                        {...register('amount', { valueAsNumber: true })}
                    />
                    {errors.amount && (
                        <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginTop: '0.25rem' }}>
                            {errors.amount.message}
                        </p>
                    )}
                </div>

                <div style={{ flex: '1 1 180px' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>
                        Total de Producto (Opcional)
                    </label>
                    <input
                        className="glass-input"
                        type="number"
                        step="any"
                        min="0"
                        placeholder="Ej. 25"
                        {...register('product_quantity')}
                    />
                </div>

                <div style={{ flex: '0 1 150px', minWidth: '130px' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Unidad</label>
                    <select className="glass-input" {...register('product_unit')}>
                        {PRODUCT_UNITS.map((unit) => (
                            <option key={unit} value={unit}>
                                {unit}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {unitPricePreview !== null && (
                <div style={{ fontSize: '0.82rem', color: 'var(--primary)', marginTop: '-0.5rem', fontWeight: 500 }}>
                    Precio unitario estimado: ${unitPricePreview.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })} / {watchedProductUnit}
                </div>
            )}

            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 180px' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Fecha</label>
                    <input className="glass-input" type="date" {...register('date')} />
                    {errors.date && (
                        <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginTop: '0.25rem' }}>
                            {errors.date.message}
                        </p>
                    )}
                </div>

                <div style={{ flex: '1 1 180px' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>
                        Fecha Límite (Opcional)
                    </label>
                    <input className="glass-input" type="date" {...register('due_date')} />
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
                        <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginTop: '0.25rem' }}>
                            {errors.category.message}
                        </p>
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

                <div style={{ flex: '1 1 160px' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Prioridad</label>
                    <select className="glass-input" {...register('priority')}>
                        <option value="Alta">Alta</option>
                        <option value="Media">Media</option>
                        <option value="Baja">Baja</option>
                    </select>
                </div>

                <div style={{ flex: '1 1 160px' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Estado</label>
                    <select className="glass-input" {...register('status')}>
                        <option value="PENDIENTE">Pendiente</option>
                        <option value="COMPLETADO">Completado</option>
                    </select>
                </div>
            </div>

            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 200px' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>
                        Lote / Invernadero (Opcional)
                    </label>
                    <select className="glass-input" {...register('plot_id')}>
                        <option value="">Ninguno / Generales</option>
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
                        <option value="">Ninguno / Generales</option>
                        {cropCycles.map((cycle) => (
                            <option key={cycle.id} value={cycle.id}>
                                {cycle.name} ({cycle.variety})
                            </option>
                        ))}
                    </select>
                </div>
                <div style={{ flex: '1 1 200px' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>
                        Proveedor (Opcional)
                    </label>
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

            <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>
                    Notas / Observaciones (Opcional)
                </label>
                <textarea
                    className="glass-input"
                    rows={2}
                    placeholder="Detalles adicionales, condiciones de pago o recordatorio..."
                    {...register('notes')}
                />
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
                    Comprobante / Cotización (PDF o Imagen)
                </label>
                {initialData?.receipt_url && (
                    <p style={{ fontSize: '0.85rem', marginBottom: '0.5rem' }}>
                        Archivo actual:{' '}
                        <a href={initialData.receipt_url} target="_blank" rel="noreferrer" style={{ color: 'var(--secondary)' }}>
                            Ver Archivo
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

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '0.5rem' }}>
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
                    {isUploading ? 'Subiendo Archivo...' : isLoading ? 'Guardando...' : initialData ? 'Guardar Cambios' : 'Añadir Pendiente'}
                </button>
            </div>
        </form>
    );
};

export default PendingExpenseForm;
