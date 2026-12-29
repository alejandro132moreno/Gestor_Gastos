export interface ExpenseInventoryItem {
    item_id: string;
    item_name?: string;
    input_quantity: number;
    input_unit: string;
    deducted_stock?: number;
    inventory_unit?: string;
    unit_cost_used?: number;
    subtotal?: number;
}

export interface Expense {
    id: string;
    amount: number;
    description: string;
    category: string;
    subcategory?: string;
    crop_cycle?: string;
    plot_id?: string;
    provider_name?: string;
    date: string;
    receipt_url?: string;
    inventory_items?: ExpenseInventoryItem[];
}
export type ExpenseInput = Omit<Expense, 'id'>;

export interface Category {
    id: string;
    name: string;
    icon: string;
    color: string;
    subcategories: string[];
    priority: string;
}
export type CategoryInput = Omit<Category, 'id'>;

export interface Budget {
    id: string;
    category_id: string;
    month: string;
    amount: number;
    spent: number;
}
export type BudgetInput = Omit<Budget, 'id' | 'spent'>;

export interface Plot {
    id: string;
    name: string;
    type: string;
    hectareas: number;
    capacidad_plantas?: number;
}
export type PlotInput = Omit<Plot, 'id'>;

export interface CropCycle {
    id: string;
    name: string;
    start_date: string;
    end_date: string;
    hectareas: number;
    variety: string;
    plot_id: string;
    total_harvest_kg?: number;
    status: string;
    total_expenses?: number;
}
export type CropCycleInput = Omit<CropCycle, 'id' | 'total_expenses'>;

export interface DashboardSummary {
    total_spent: number;
    total_notes?: number;
    spending_by_category: Record<string, number>;
    monthly_trend: Record<string, number>;
    recent_notes: ExpenseNote[];
}

export interface InventoryItem {
    id: string;
    name: string;
    category: string;
    unit: string;
    quantity_per_unit?: number;
    content_unit?: string;
    current_stock: number;
    average_cost: number;
    date_added?: string;
    provider_name?: string;
}
export type InventoryItemInput = Omit<InventoryItem, 'id'>;

export interface InventoryConsume {
    quantity: number;
    date: string;
    crop_cycle_id?: string;
    notes?: string;
}

export interface InventoryTransaction {
    id: string;
    item_id: string;
    transaction_type: string;
    quantity: number;
    unit_cost: number;
    total_cost: number;
    date: string;
    related_entity_id?: string;
    notes?: string;
}

export interface ProviderProduct {
    id: string;
    name: string;
    price: number;
    description?: string;
}

export interface Provider {
    id: string;
    name: string;
    contact_name?: string;
    phone?: string;
    email?: string;
    service_type?: string;
    notes?: string;
    products: ProviderProduct[];
}

export type ProviderInput = Omit<Provider, 'id'>;

export interface PlotFormProduct {
    id: string;
    name: string;
    category?: string;
    quantity: number;
    unit: string;
    notes?: string;
}

export interface ClimateConditions {
    temperature_c?: number;
    humidity_pct?: number;
    weather?: string;
    rainfall_mm?: number;
    sunlight_hours?: number;
    wind_speed_kmh?: number;
    notes?: string;
}

export interface MainElements {
    nh4?: string;
    k?: string;
    na?: string;
    ca?: string;
    k_ca?: string;
    mg?: string;
    si?: string;
    no3?: string;
    cl?: string;
    s?: string;
    hco3?: string;
    p?: string;
}

export interface TraceElements {
    fe?: string;
    mn?: string;
    zn?: string;
    b?: string;
    cu?: string;
    mo?: string;
    al?: string;
}

export interface LabAnalysis {
    sample_date?: string;
    sample_number?: string;
    ec_ms_cm?: string;
    ph?: string;
    main_elements?: MainElements;
    trace_elements?: TraceElements;
}

export interface SoilConditions {
    soil_type?: string;
    ph?: number;
    moisture_pct?: number;
    electrical_conductivity?: number;
    organic_matter_pct?: number;
    drainage?: string;
    nutrients_notes?: string;
    analysis?: LabAnalysis;
}

export interface WaterConditions {
    water_source?: string;
    notes?: string;
    analysis?: LabAnalysis;
}

export interface PlotForm {
    id: string;
    plot_id: string;
    title: string;
    date: string;
    products: PlotFormProduct[];
    climate_conditions: ClimateConditions;
    soil_conditions: SoilConditions;
    water_conditions?: WaterConditions;
    notes?: string;
}

export type PlotFormInput = Omit<PlotForm, 'id'>;

export interface ExpenseNote {
    id: string;
    title: string;
    content: string;
    date: string;
    estimated_amount?: number;
    invoice_number?: string;
    receipt_url?: string;
    category?: string;
    plot_id?: string;
    status: 'PENDIENTE' | 'REVISADA' | 'ARCHIVADA' | string;
}

export type ExpenseNoteInput = Omit<ExpenseNote, 'id'>;

export interface PendingExpense {
    id: string;
    amount: number;
    product_quantity?: number;
    product_unit?: string;
    description: string;
    category: string;
    subcategory?: string;
    crop_cycle?: string;
    plot_id?: string;
    provider_name?: string;
    date: string;
    due_date?: string;
    priority: 'Alta' | 'Media' | 'Baja' | string;
    status: 'PENDIENTE' | 'COMPLETADO' | string;
    notes?: string;
    receipt_url?: string;
    converted_expense_id?: string;
}

export type PendingExpenseInput = Omit<PendingExpense, 'id'>;
