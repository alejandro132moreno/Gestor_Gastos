import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { InventoryItem, InventoryItemInput, Provider } from '../../types';
import { previewAccumulatedStock } from '../../utils/unitConversion';

interface ItemModalProps {
    providers: Provider[];
    existingItems?: InventoryItem[];
    onClose: () => void;
    onSubmit: (item: InventoryItemInput) => void;
}

export default function ItemModal({ providers, existingItems = [], onClose, onSubmit }: ItemModalProps) {
    const [name, setName] = useState('');
    const [category, setCategory] = useState('');
    const [quantityPerUnit, setQuantityPerUnit] = useState('');
    const [contentUnit, setContentUnit] = useState('ml');
    const [averageCost, setAverageCost] = useState('');
    const [currentStock, setCurrentStock] = useState('0');
    const [providerName, setProviderName] = useState('');

    const matchedExisting = existingItems.find(
        (i) => i.name.trim().toLowerCase() === name.trim().toLowerCase()
    );

    const parsedQtyPreview = parseFloat(quantityPerUnit);
    const hasQtyPerUnit = !Number.isNaN(parsedQtyPreview) && parsedQtyPreview > 0;
    const resolvedUnit = hasQtyPerUnit ? 'Unidad' : contentUnit;
    const parsedStockPreview = parseFloat(currentStock);
    const parsedCostPreview = parseFloat(averageCost);

    const accumulationPreview = matchedExisting
        ? previewAccumulatedStock(
              matchedExisting,
              Number.isNaN(parsedStockPreview) ? 0 : parsedStockPreview,
              resolvedUnit,
              hasQtyPerUnit ? parsedQtyPreview : undefined,
              hasQtyPerUnit ? contentUnit : undefined
          )
        : null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (accumulationPreview?.incompatibleError) {
            return;
        }

        onSubmit({
            name,
            category,
            unit: resolvedUnit,
            quantity_per_unit: hasQtyPerUnit ? parsedQtyPreview : undefined,
            content_unit: hasQtyPerUnit ? contentUnit : undefined,
            average_cost: parseFloat(averageCost) || 0,
            current_stock: parseFloat(currentStock) || 0,
            provider_name: providerName || undefined,
            date_added: new Date().toISOString()
        });
    };

    const handleNameChange = (nextName: string) => {
        setName(nextName);
        const match = existingItems.find(
            (i) => i.name.trim().toLowerCase() === nextName.trim().toLowerCase()
        );
        if (match) {
            if (!category) setCategory(match.category);
            if (!quantityPerUnit && match.quantity_per_unit) setQuantityPerUnit(String(match.quantity_per_unit));
            if (match.content_unit) setContentUnit(match.content_unit);
            else if (match.unit && ['ml', 'g', 'L', 'Kg', 'Piezas'].includes(match.unit)) setContentUnit(match.unit);
            if (!providerName && match.provider_name) setProviderName(match.provider_name);
        }
    };

    const unitEquivalentCost =
        hasQtyPerUnit && !Number.isNaN(parsedCostPreview) && parsedCostPreview > 0
            ? parsedCostPreview / parsedQtyPreview
            : null;

    return createPortal(
        <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)',
            display: 'flex', justifyContent: 'center', alignItems: 'center',
            zIndex: 99999, padding: '1rem'
        }}>
            <div className="glass-panel animate-slide-up" style={{ width: '100%', maxWidth: '500px', padding: '2rem', maxHeight: '90vh', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                    <h2 style={{ margin: 0 }}>Registrar Nuevo Insumo</h2>
                    <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                        <X size={24} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Nombre del producto</label>
                        <input
                            className="glass-input"
                            list="existing-inventory-names"
                            required
                            value={name}
                            onChange={e => handleNameChange(e.target.value)}
                            placeholder="Ej. Semilla Rafaello"
                        />
                        <datalist id="existing-inventory-names">
                            {existingItems.map(item => (
                                <option key={item.id} value={item.name} />
                            ))}
                        </datalist>
                        {matchedExisting && (
                            <div style={{
                                marginTop: '0.4rem',
                                padding: '0.5rem 0.75rem',
                                borderRadius: '8px',
                                background: accumulationPreview?.incompatibleError ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.12)',
                                border: accumulationPreview?.incompatibleError ? '1px solid rgba(239, 68, 68, 0.35)' : '1px solid rgba(16, 185, 129, 0.3)',
                                fontSize: '0.8rem',
                                color: accumulationPreview?.incompatibleError ? '#fca5a5' : 'var(--primary)'
                            }}>
                                {accumulationPreview?.incompatibleError ? (
                                    <span>{accumulationPreview.incompatibleError}</span>
                                ) : (
                                    <>
                                        Producto existente (Stock actual:{' '}
                                        <strong>
                                            {matchedExisting.current_stock} {matchedExisting.unit}
                                        </strong>
                                        {matchedExisting.quantity_per_unit && matchedExisting.content_unit
                                            ? ` · ${(matchedExisting.current_stock * matchedExisting.quantity_per_unit).toLocaleString('es-MX', { maximumFractionDigits: 2 })} ${matchedExisting.content_unit}`
                                            : ''}
                                        ).{' '}
                                        {accumulationPreview?.isConvertedPresentation && !Number.isNaN(parsedStockPreview) && parsedStockPreview > 0 ? (
                                            <span>
                                                Se convertirá a la presentación base y se sumará{' '}
                                                <strong>
                                                    +{accumulationPreview.equivalentAddedStock} {matchedExisting.unit}
                                                </strong>
                                                {accumulationPreview.equivalentAddedContent !== undefined && accumulationPreview.targetContentUnit
                                                    ? ` (+${accumulationPreview.equivalentAddedContent} ${accumulationPreview.targetContentUnit})`
                                                    : ''}
                                                . Nuevo stock:{' '}
                                                <strong>
                                                    {accumulationPreview.newTotalStock} {matchedExisting.unit}
                                                </strong>
                                                {accumulationPreview.newTotalContent !== undefined && accumulationPreview.targetContentUnit
                                                    ? ` (${accumulationPreview.newTotalContent} ${accumulationPreview.targetContentUnit})`
                                                    : ''}
                                                .
                                            </span>
                                        ) : (
                                            <span>Se acumulará la cantidad ingresada y se recalculará el costo promedio.</span>
                                        )}
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Categoría</label>
                        <select className="glass-input" required value={category} onChange={e => setCategory(e.target.value)} style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
                            <option value="" disabled>Selecciona una categoría...</option>
                            <option value="Semillas">Semillas</option>
                            <option value="Fertilizantes">Fertilizantes</option>
                            <option value="Pesticidas">Pesticidas</option>
                            <option value="Materiales">Materiales</option>
                        </select>
                    </div>
                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Proveedor (Opcional)</label>
                        <select className="glass-input" value={providerName} onChange={e => setProviderName(e.target.value)} style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
                            <option value="">Selecciona un proveedor...</option>
                            {providers.map(prov => (
                                <option key={prov.id} value={prov.name}>{prov.name}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>
                            Cantidad por Unidad (Opcional)
                        </label>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <input
                                type="number"
                                step="any"
                                min="0"
                                className="glass-input"
                                style={{ flex: 2 }}
                                value={quantityPerUnit}
                                onChange={e => setQuantityPerUnit(e.target.value)}
                                placeholder="Ej. 500 o 250"
                            />
                            <select
                                className="glass-input"
                                style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }}
                                value={contentUnit}
                                onChange={e => setContentUnit(e.target.value)}
                            >
                                <option value="ml">ml</option>
                                <option value="g">g</option>
                                <option value="L">L</option>
                                <option value="Kg">Kg</option>
                                <option value="Piezas">Piezas</option>
                            </select>
                        </div>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.25rem' }}>
                            Úsalo cuando cada unidad o presentación es menor a 1 Kg o 1 Litro (ej. envase de 500 ml o bolsa de 250 g).
                        </span>
                        {unitEquivalentCost !== null && (
                            <span style={{ fontSize: '0.8rem', color: 'var(--primary)', display: 'block', marginTop: '0.25rem', fontWeight: 500 }}>
                                Costo equivalente: ${unitEquivalentCost.toFixed(4)} / {contentUnit}
                            </span>
                        )}
                    </div>
                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Costo Promedio (Por Unidad)</label>
                        <input type="number" step="0.01" className="glass-input" required value={averageCost} onChange={e => setAverageCost(e.target.value)} placeholder="0.00" />
                    </div>
                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>
                            {matchedExisting ? 'Cantidad a agregar' : 'Stock Inicial (Opcional)'}
                        </label>
                        <input type="number" step="0.01" className="glass-input" required value={currentStock} onChange={e => setCurrentStock(e.target.value)} placeholder="0.00" />
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Puedes iniciar con alguna cantidad para poder probar el consumo.</span>
                    </div>

                    <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                        <button type="button" onClick={onClose} style={{ flex: 1, padding: '0.75rem', background: 'transparent', border: '1px solid var(--card-border)', color: 'white', borderRadius: '8px', cursor: 'pointer' }}>
                            Cancelar
                        </button>
                        <button type="submit" className="btn" style={{ flex: 1 }} disabled={Boolean(accumulationPreview?.incompatibleError)}>
                            {matchedExisting ? 'Acumular Stock' : 'Guardar Insumo'}
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
}
