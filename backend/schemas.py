from pydantic import BaseModel
from typing import Optional, List

class ExpenseInventoryItem(BaseModel):
    item_id: str
    item_name: Optional[str] = None
    input_quantity: float
    input_unit: str = "ml"
    deducted_stock: float = 0.0
    inventory_unit: Optional[str] = None
    unit_cost_used: float = 0.0
    subtotal: float = 0.0


class ExpenseBase(BaseModel):
    amount: float
    description: str
    category: str
    subcategory: Optional[str] = None
    crop_cycle: Optional[str] = None
    plot_id: Optional[str] = None
    provider_name: Optional[str] = None
    date: str
    receipt_url: Optional[str] = None
    inventory_items: List[ExpenseInventoryItem] = []
    entity_type: str = "EXPENSE"


class ExpenseCreate(ExpenseBase):
    pass

class Expense(ExpenseBase):
    id: str

    class Config:
        from_attributes = True

class CategoryBase(BaseModel):
    name: str
    icon: str
    color: str
    subcategories: List[str] = []
    priority: str = "Media"
    entity_type: str = "CATEGORY"

class CategoryCreate(CategoryBase):
    pass

class Category(CategoryBase):
    id: str

    class Config:
        from_attributes = True

class BudgetBase(BaseModel):
    category_id: str
    month: Optional[str] = None # e.g. "2024-03"
    crop_cycle_id: Optional[str] = None
    amount: float
    entity_type: str = "BUDGET"


class BudgetCreate(BudgetBase):
    pass

class Budget(BudgetBase):
    id: str
    spent: float = 0.0

    class Config:
        from_attributes = True

class PlotBase(BaseModel):
    name: str
    type: str # 'invernadero', 'suelo_abierto', 'hidroponia'
    hectareas: float
    capacidad_plantas: Optional[int] = None
    entity_type: str = "PLOT"

class PlotCreate(PlotBase):
    pass

class Plot(PlotBase):
    id: str

    class Config:
        from_attributes = True

class CropCycleBase(BaseModel):
    name: str
    start_date: str
    end_date: str
    hectareas: float
    variety: str
    plot_id: str
    total_harvest_kg: Optional[float] = 0.0
    status: str = "ACTIVE" # ACTIVE, COMPLETED, CANCELLED
    entity_type: str = "CROP_CYCLE"

class CropCycleCreate(CropCycleBase):
    pass

class CropCycle(CropCycleBase):
    id: str
    total_expenses: float = 0.0

    class Config:
        from_attributes = True

class InventoryItemBase(BaseModel):
    name: str # e.g. "Semilla Rafaello", "Fertilizante NPK"
    category: str # e.g. "Semilla", "Fertilizante"
    unit: str # e.g. "Kg", "Litros", "Envase"
    quantity_per_unit: Optional[float] = None # e.g. 500 (ml o g cuando la unidad es menor a 1 L o 1 Kg)
    content_unit: Optional[str] = None # e.g. "ml", "g", "L", "Kg"
    current_stock: float = 0.0
    average_cost: float = 0.0
    entity_type: str = "INVENTORY_ITEM"
    date_added: Optional[str] = None
    provider_name: Optional[str] = None

class InventoryItemCreate(InventoryItemBase):
    pass

class InventoryItem(InventoryItemBase):
    id: str

    class Config:
        from_attributes = True

class InventoryTransactionBase(BaseModel):
    item_id: str
    transaction_type: str # "IN" (compra) o "OUT" (consumo)
    quantity: float
    unit_cost: float = 0.0
    total_cost: float = 0.0
    date: str
    related_entity_id: Optional[str] = None
    notes: Optional[str] = None
    entity_type: str = "INVENTORY_TRANSACTION"

class InventoryTransactionCreate(InventoryTransactionBase):
    pass

class InventoryTransaction(InventoryTransactionBase):
    id: str

    class Config:
        from_attributes = True

class InventoryConsume(BaseModel):
    quantity: float
    date: str
    crop_cycle_id: Optional[str] = None
    notes: Optional[str] = None

class UserLogin(BaseModel):
    email: str
    password: str

# Use Pydantic EmailStr if 'pydantic[email]' is installed, but str is fine to avoid compatibility issues.
class UserBase(BaseModel):
    email: str
    full_name: str
    role: str = "Trabajador" # Admin, Gerente, Supervisor, Trabajador
    currency: str = "USD"
    theme: str = "light"
    default_plot_id: Optional[str] = None
    default_crop_cycle_id: Optional[str] = None
    entity_type: str = "USER"


class UserCreate(UserBase):
    password: str

class UserOut(UserBase):
    id: str

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    refresh_token: Optional[str] = None

class TokenRefreshRequest(BaseModel):
    refresh_token: str

class PasswordChange(BaseModel):
    old_password: str
    new_password: str

class TokenData(BaseModel):
    email: Optional[str] = None

class ProviderProduct(BaseModel):
    id: str
    name: str
    price: float = 0.0
    description: Optional[str] = None

class ProviderBase(BaseModel):
    name: str
    contact_name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    service_type: Optional[str] = None
    notes: Optional[str] = None
    products: List[ProviderProduct] = []
    entity_type: str = "PROVIDER"

class ProviderCreate(ProviderBase):
    pass

class Provider(ProviderBase):
    id: str

    class Config:
        from_attributes = True


class PlotFormProduct(BaseModel):
    id: str
    name: str
    category: Optional[str] = None
    quantity: float = 0.0
    unit: str = "Kg"
    notes: Optional[str] = None


class ClimateConditions(BaseModel):
    temperature_c: Optional[float] = None
    humidity_pct: Optional[float] = None
    weather: Optional[str] = None
    rainfall_mm: Optional[float] = None
    sunlight_hours: Optional[float] = None
    wind_speed_kmh: Optional[float] = None
    notes: Optional[str] = None


class MainElements(BaseModel):
    nh4: Optional[str] = None
    k: Optional[str] = None
    na: Optional[str] = None
    ca: Optional[str] = None
    k_ca: Optional[str] = None
    mg: Optional[str] = None
    si: Optional[str] = None
    no3: Optional[str] = None
    cl: Optional[str] = None
    s: Optional[str] = None
    hco3: Optional[str] = None
    p: Optional[str] = None


class TraceElements(BaseModel):
    fe: Optional[str] = None
    mn: Optional[str] = None
    zn: Optional[str] = None
    b: Optional[str] = None
    cu: Optional[str] = None
    mo: Optional[str] = None
    al: Optional[str] = None


class LabAnalysis(BaseModel):
    sample_date: Optional[str] = None
    sample_number: Optional[str] = None
    ec_ms_cm: Optional[str] = None
    ph: Optional[str] = None
    main_elements: MainElements = MainElements()
    trace_elements: TraceElements = TraceElements()


class SoilConditions(BaseModel):
    soil_type: Optional[str] = None
    ph: Optional[float] = None
    moisture_pct: Optional[float] = None
    electrical_conductivity: Optional[float] = None
    organic_matter_pct: Optional[float] = None
    drainage: Optional[str] = None
    nutrients_notes: Optional[str] = None
    analysis: Optional[LabAnalysis] = None


class WaterConditions(BaseModel):
    water_source: Optional[str] = None
    notes: Optional[str] = None
    analysis: Optional[LabAnalysis] = None


class PlotFormBase(BaseModel):
    plot_id: str
    title: str
    date: str
    products: List[PlotFormProduct] = []
    climate_conditions: ClimateConditions = ClimateConditions()
    soil_conditions: SoilConditions = SoilConditions()
    water_conditions: WaterConditions = WaterConditions()
    notes: Optional[str] = None
    entity_type: str = "PLOT_FORM"


class PlotFormCreate(PlotFormBase):
    pass


class PlotForm(PlotFormBase):
    id: str

    class Config:
        from_attributes = True


class ExpenseNoteBase(BaseModel):
    title: str
    content: str
    date: str
    estimated_amount: Optional[float] = None
    invoice_number: Optional[str] = None
    receipt_url: Optional[str] = None
    category: Optional[str] = None
    plot_id: Optional[str] = None
    status: str = "PENDIENTE" # PENDIENTE, REVISADA, ARCHIVADA
    entity_type: str = "EXPENSE_NOTE"


class ExpenseNoteCreate(ExpenseNoteBase):
    pass


class ExpenseNote(ExpenseNoteBase):
    id: str

    class Config:
        from_attributes = True


class PendingExpenseBase(BaseModel):
    amount: float = 0.0
    product_quantity: Optional[float] = None
    product_unit: Optional[str] = None
    description: str
    category: str
    subcategory: Optional[str] = None
    crop_cycle: Optional[str] = None
    plot_id: Optional[str] = None
    provider_name: Optional[str] = None
    date: str
    due_date: Optional[str] = None
    priority: str = "Media"  # Alta, Media, Baja
    status: str = "PENDIENTE"  # PENDIENTE, COMPLETADO
    notes: Optional[str] = None
    receipt_url: Optional[str] = None
    converted_expense_id: Optional[str] = None
    entity_type: str = "PENDING_EXPENSE"


class PendingExpenseCreate(PendingExpenseBase):
    pass


class PendingExpense(PendingExpenseBase):
    id: str

    class Config:
        from_attributes = True
