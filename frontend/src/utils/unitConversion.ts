import type { InventoryItem } from '../types';

export const LIQUID_LITER_UNITS = ['l', 'lt', 'lts', 'litro', 'litros'];
export const LIQUID_ML_UNITS = ['ml', 'mililitro', 'mililitros'];
export const GALLON_UNITS = ['gal', 'galon', 'galón', 'galones'];
export const KG_UNITS = ['kg', 'kilo', 'kilos', 'kilogramo', 'kilogramos'];
export const G_UNITS = ['g', 'gr', 'gramo', 'gramos'];
export const PIECE_UNITS = ['pieza', 'piezas', 'pz', 'pza', 'pzas'];

export function convertUnits(value: number, fromUnit: string, toUnit: string): number | null {
    const f = (fromUnit || '').trim().toLowerCase();
    const t = (toUnit || '').trim().toLowerCase();
    if (!f || !t || f === t) return value;

    if (PIECE_UNITS.includes(f) && PIECE_UNITS.includes(t)) return value;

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
}

export interface AccumulationPreview {
    equivalentAddedStock: number;
    newTotalStock: number;
    equivalentAddedContent?: number;
    newTotalContent?: number;
    targetContentUnit?: string;
    isConvertedPresentation: boolean;
    incompatibleError?: string;
}

export function previewAccumulatedStock(
    existing: InventoryItem,
    rawAddedStock: number,
    newUnit: string,
    newQtyPerUnit?: number,
    newContentUnit?: string
): AccumulationPreview {
    const oldUnit = (existing.unit || '').trim();
    const oldQtyPerUnit = existing.quantity_per_unit || 0;
    const oldContentUnit = (existing.content_unit || '').trim();

    const hasOldPack = oldQtyPerUnit > 0 && Boolean(oldContentUnit);
    const hasNewPack = Boolean(newQtyPerUnit && newQtyPerUnit > 0 && newContentUnit?.trim());

    if (Number.isNaN(rawAddedStock) || rawAddedStock <= 0) {
        return {
            equivalentAddedStock: 0,
            newTotalStock: existing.current_stock,
            equivalentAddedContent: hasOldPack ? 0 : undefined,
            newTotalContent: hasOldPack ? existing.current_stock * oldQtyPerUnit : undefined,
            targetContentUnit: hasOldPack ? oldContentUnit : undefined,
            isConvertedPresentation: false,
        };
    }

    let equivalentAddedStock = rawAddedStock;
    let isConvertedPresentation = false;

    if (hasOldPack && !hasNewPack && (!newUnit || newUnit.toLowerCase() === oldUnit.toLowerCase())) {
        equivalentAddedStock = rawAddedStock;
    } else if (!hasOldPack && !hasNewPack && (!newUnit || !oldUnit || newUnit.toLowerCase() === oldUnit.toLowerCase())) {
        equivalentAddedStock = rawAddedStock;
    } else {
        const incomingAmount = hasNewPack ? rawAddedStock * (newQtyPerUnit as number) : rawAddedStock;
        const incomingUnit = hasNewPack ? (newContentUnit as string).trim() : newUnit.trim();
        const targetUnit = hasOldPack ? oldContentUnit : oldUnit;
        const divisor = hasOldPack ? oldQtyPerUnit : 1;

        const converted = convertUnits(incomingAmount, incomingUnit, targetUnit);
        if (converted === null) {
            return {
                equivalentAddedStock: 0,
                newTotalStock: existing.current_stock,
                isConvertedPresentation: false,
                incompatibleError: `Unidad incompatible: "${existing.name}" usa ${targetUnit} y no se puede mezclar con ${incomingUnit}.`,
            };
        }

        equivalentAddedStock = Number((converted / divisor).toFixed(6));
        isConvertedPresentation =
            (hasNewPack &&
                (!hasOldPack ||
                    Math.abs((newQtyPerUnit as number) - oldQtyPerUnit) > 1e-9 ||
                    (newContentUnit as string).trim().toLowerCase() !== oldContentUnit.toLowerCase())) ||
            (!hasNewPack && incomingUnit.toLowerCase() !== oldUnit.toLowerCase());
    }

    const newTotalStock = Number((existing.current_stock + equivalentAddedStock).toFixed(6));
    return {
        equivalentAddedStock,
        newTotalStock,
        equivalentAddedContent: hasOldPack ? Number((equivalentAddedStock * oldQtyPerUnit).toFixed(4)) : undefined,
        newTotalContent: hasOldPack ? Number((newTotalStock * oldQtyPerUnit).toFixed(4)) : undefined,
        targetContentUnit: hasOldPack ? oldContentUnit : undefined,
        isConvertedPresentation,
    };
}
