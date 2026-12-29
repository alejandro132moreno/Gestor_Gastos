import os
import uuid
from datetime import datetime
from typing import List, Dict, Any, Optional
from pymongo import MongoClient, ASCENDING, DESCENDING, ReturnDocument
from dotenv import load_dotenv

# Cargar las variables de entorno desde el archivo .env
load_dotenv()

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
MONGO_DB_NAME = os.getenv("MONGO_DB_NAME", "control_gastos")

client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000)
db = client[MONGO_DB_NAME]

expenses_col = db["expenses"]
expense_notes_col = db["expense_notes"]
pending_expenses_col = db["pending_expenses"]
categories_col = db["categories"]
budgets_col = db["budgets"]
alerts_col = db["alerts"]
plots_col = db["plots"]
plot_forms_col = db["plot_forms"]
crop_cycles_col = db["crop_cycles"]
inventory_items_col = db["inventory_items"]
inventory_transactions_col = db["inventory_transactions"]
users_col = db["users"]
providers_col = db["providers"]
blacklist_col = db["token_blacklist"]


def ensure_indexes() -> None:
    """Crea los índices necesarios en las colecciones de MongoDB."""
    expenses_col.create_index("id", unique=True)
    expenses_col.create_index([("date", DESCENDING)])
    expenses_col.create_index("category")
    expenses_col.create_index("crop_cycle")
    expenses_col.create_index("plot_id")

    expense_notes_col.create_index("id", unique=True)
    expense_notes_col.create_index([("date", DESCENDING)])
    expense_notes_col.create_index("status")

    pending_expenses_col.create_index("id", unique=True)
    pending_expenses_col.create_index([("date", DESCENDING)])
    pending_expenses_col.create_index("status")
    pending_expenses_col.create_index("category")

    categories_col.create_index("id", unique=True)
    budgets_col.create_index("id", unique=True)
    budgets_col.create_index("month")
    budgets_col.create_index("crop_cycle_id")

    alerts_col.create_index("id", unique=True)
    plots_col.create_index("id", unique=True)
    plot_forms_col.create_index("id", unique=True)
    plot_forms_col.create_index("plot_id")
    plot_forms_col.create_index([("date", DESCENDING)])
    crop_cycles_col.create_index("id", unique=True)
    inventory_items_col.create_index("id", unique=True)
    inventory_transactions_col.create_index("id", unique=True)
    inventory_transactions_col.create_index([("date", DESCENDING)])

    users_col.create_index("id", unique=True)
    users_col.create_index("email", unique=True)

    providers_col.create_index("id", unique=True)
    blacklist_col.create_index("signature", unique=True)


# --- HELPERS INTERNOS ---
def _insert_entity(collection, data: dict, id_prefix: str, entity_type: str) -> dict:
    new_id = f"{id_prefix}{uuid.uuid4()}"
    doc = {k: v for k, v in data.items() if k != "_id"}
    doc["id"] = new_id
    doc["entity_type"] = entity_type
    collection.insert_one(dict(doc))
    return doc


def _list_entities(collection, query: Optional[dict] = None, sort: Optional[list] = None) -> List[dict]:
    cursor = collection.find(query or {}, {"_id": 0})
    if sort:
        cursor = cursor.sort(sort)
    return list(cursor)


def _update_entity(collection, entity_id: str, updates: dict) -> Optional[dict]:
    clean_updates = {k: v for k, v in updates.items() if k not in ("_id", "id")}
    if not clean_updates:
        return collection.find_one({"id": entity_id}, {"_id": 0})
    return collection.find_one_and_update(
        {"id": entity_id},
        {"$set": clean_updates},
        projection={"_id": 0},
        return_document=ReturnDocument.AFTER,
    )


def _delete_entity(collection, entity_id: str) -> bool:
    result = collection.delete_one({"id": entity_id})
    return result.deleted_count > 0


# --- BUDGET ALERTS AND SPENT ADJUSTMENT TRIGGERS ---
def adjust_budget_spent(category_name: str, date_str: str, amount_diff: float, crop_cycle_id: str = None) -> None:
    if not date_str or len(date_str) < 7 or not category_name:
        return
    month = date_str[:7]
    try:
        target_budget = None
        if crop_cycle_id:
            target_budget = budgets_col.find_one(
                {"crop_cycle_id": crop_cycle_id, "category_id": category_name},
                {"_id": 0},
            )

        # Fallback to monthly budget if crop_cycle budget not found
        if not target_budget:
            target_budget = budgets_col.find_one(
                {"month": month, "category_id": category_name},
                {"_id": 0},
            )

        if target_budget:
            new_spent = float(target_budget.get("spent", 0)) + amount_diff
            if new_spent < 0:
                new_spent = 0.0

            budgets_col.update_one(
                {"id": target_budget["id"]},
                {"$set": {"spent": new_spent}},
            )

            limit_amount = float(target_budget.get("amount", 0))
            if limit_amount > 0:
                percentage = (new_spent / limit_amount) * 100
                if percentage >= 80:
                    trigger_budget_alert(target_budget, new_spent, limit_amount, percentage)
    except Exception as e:
        print(f"Error adjusting budget spent: {e}")


def trigger_budget_alert(budget: dict, spent: float, limit: float, percentage: float) -> None:
    threshold = "100" if percentage >= 100 else "80"
    alert_id = f"alert#{budget['id']}#{threshold}"
    try:
        alert_doc = {
            "id": alert_id,
            "entity_type": "ALERT",
            "budget_id": budget["id"],
            "category_name": budget.get("category_id"),
            "month": budget.get("month"),
            "spent": spent,
            "limit": limit,
            "percentage": percentage,
            "message": f"El presupuesto para {budget.get('category_id')} ha alcanzado el {percentage:.0f}% de su límite.",
            "date_triggered": datetime.utcnow().isoformat().split("T")[0],
            "resolved": False,
        }
        alerts_col.replace_one({"id": alert_id}, alert_doc, upsert=True)
    except Exception as e:
        print(f"Error triggering budget alert: {e}")


def get_active_alerts() -> List[dict]:
    try:
        return _list_entities(alerts_col)
    except Exception as e:
        print(f"Error fetching alerts: {e}")
        return []


# --- EXPENSE INVENTORY HELPERS ---
def _convert_units(value: float, from_unit: str, to_unit: str) -> Optional[float]:
    f = (from_unit or "").strip().lower()
    t = (to_unit or "").strip().lower()
    if not f or not t or f == t:
        return value

    liter_units = ("l", "lt", "lts", "litro", "litros")
    ml_units = ("ml", "mililitro", "mililitros")
    gal_units = ("gal", "galon", "galón", "galones")
    kg_units = ("kg", "kilo", "kilos", "kilogramo", "kilogramos")
    g_units = ("g", "gr", "gramo", "gramos")
    piece_units = ("pieza", "piezas", "pz", "pza", "pzas")

    if f in piece_units and t in piece_units:
        return value

    # Volume conversions (via ml)
    def to_ml(val: float, u: str) -> Optional[float]:
        if u in ml_units:
            return val
        if u in liter_units:
            return val * 1000.0
        if u in gal_units:
            return val * 3785.41
        return None

    ml_val = to_ml(value, f)
    if ml_val is not None:
        if t in ml_units:
            return ml_val
        if t in liter_units:
            return ml_val / 1000.0
        if t in gal_units:
            return ml_val / 3785.41

    # Weight conversions (via g)
    def to_g(val: float, u: str) -> Optional[float]:
        if u in g_units:
            return val
        if u in kg_units:
            return val * 1000.0
        return None

    g_val = to_g(value, f)
    if g_val is not None:
        if t in g_units:
            return g_val
        if t in kg_units:
            return g_val / 1000.0

    return None


def _calculate_inventory_deduction(inv_item: dict, input_quantity: float, input_unit: str) -> tuple:
    inv_unit = (inv_item.get("unit") or "").strip().lower()
    in_unit = (input_unit or "").strip().lower()

    if input_quantity <= 0:
        raise ValueError(f"La cantidad para {inv_item.get('name', 'el insumo')} debe ser mayor a 0.")

    qty_per_unit = inv_item.get("quantity_per_unit")
    content_unit = (inv_item.get("content_unit") or "").strip().lower()

    if not in_unit or in_unit == inv_unit:
        deducted_stock = float(input_quantity)
    elif qty_per_unit and float(qty_per_unit) > 0 and content_unit:
        converted = _convert_units(float(input_quantity), in_unit, content_unit)
        if converted is not None:
            deducted_stock = converted / float(qty_per_unit)
        else:
            deducted_stock = float(input_quantity) / float(qty_per_unit)
    else:
        converted = _convert_units(float(input_quantity), in_unit, inv_unit)
        if converted is not None:
            deducted_stock = converted
        elif in_unit in ("ml", "mililitro", "mililitros"):
            deducted_stock = float(input_quantity) / 1000.0
        else:
            deducted_stock = float(input_quantity)

    deducted_stock = round(deducted_stock, 6)
    unit_cost = float(inv_item.get("average_cost", 0))
    subtotal = round(deducted_stock * unit_cost, 4)
    return deducted_stock, unit_cost, subtotal


def _prepare_expense_inventory_items(raw_items: List[dict], existing_items: Optional[List[dict]] = None) -> tuple:
    """Valida stock y prepara ítems enriquecidos + deltas de stock por item_id."""
    old_by_item: Dict[str, float] = {}
    for old in (existing_items or []):
        iid = old.get("item_id")
        if iid:
            old_by_item[iid] = old_by_item.get(iid, 0.0) + float(old.get("deducted_stock", 0.0))

    new_by_item: Dict[str, float] = {}
    enriched_items: List[dict] = []
    cached_docs: Dict[str, dict] = {}

    for entry in (raw_items or []):
        iid = entry.get("item_id")
        if not iid:
            continue
        inv_item = cached_docs.get(iid) or inventory_items_col.find_one({"id": iid}, {"_id": 0})
        if not inv_item:
            raise ValueError(f"Insumo no encontrado en inventario: {entry.get('item_name') or iid}")
        cached_docs[iid] = inv_item

        input_qty = float(entry.get("input_quantity", 0))
        input_unit = entry.get("input_unit") or inv_item.get("unit") or "ml"
        deducted_stock, unit_cost, subtotal = _calculate_inventory_deduction(inv_item, input_qty, input_unit)

        new_by_item[iid] = new_by_item.get(iid, 0.0) + deducted_stock
        enriched_items.append({
            "item_id": iid,
            "item_name": inv_item.get("name"),
            "input_quantity": input_qty,
            "input_unit": input_unit,
            "deducted_stock": deducted_stock,
            "inventory_unit": inv_item.get("unit"),
            "unit_cost_used": unit_cost,
            "subtotal": subtotal,
        })

    # Compute net stock delta (positive = deduct more, negative = restore)
    all_item_ids = set(old_by_item.keys()) | set(new_by_item.keys())
    deltas: Dict[str, float] = {}
    for iid in all_item_ids:
        inv_item = cached_docs.get(iid) or inventory_items_col.find_one({"id": iid}, {"_id": 0})
        if not inv_item:
            continue
        cached_docs[iid] = inv_item
        delta = round(new_by_item.get(iid, 0.0) - old_by_item.get(iid, 0.0), 6)
        current_stock = float(inv_item.get("current_stock", 0))
        if delta > current_stock:
            raise ValueError(
                f"Stock insuficiente para {inv_item.get('name')} "
                f"(disponible: {current_stock} {inv_item.get('unit', '')}, requerido adicional: {delta})."
            )
        deltas[iid] = delta

    return enriched_items, deltas, cached_docs


def _apply_expense_inventory_changes(
    expense_id: str,
    expense_desc: str,
    expense_date: str,
    crop_cycle: Optional[str],
    enriched_items: List[dict],
    deltas: Dict[str, float],
    cached_docs: Dict[str, dict],
) -> None:
    for iid, delta in deltas.items():
        if delta == 0:
            continue
        inv_item = cached_docs[iid]
        new_stock = max(0.0, round(float(inv_item.get("current_stock", 0)) - delta, 6))
        inventory_items_col.update_one({"id": iid}, {"$set": {"current_stock": new_stock}})

    # Replace any existing OUT transactions associated with this expense
    inventory_transactions_col.delete_many({"related_entity_id": expense_id, "transaction_type": "OUT"})
    for entry in enriched_items:
        trans_id = "tx_" + str(uuid.uuid4())
        tx_data = {
            "id": trans_id,
            "item_id": entry["item_id"],
            "transaction_type": "OUT",
            "quantity": entry["deducted_stock"],
            "unit_cost": entry["unit_cost_used"],
            "total_cost": entry["subtotal"],
            "date": expense_date or "Unknown",
            "related_entity_id": expense_id,
            "notes": f"Gasto: {expense_desc} ({entry['input_quantity']} {entry['input_unit']})"
            + (f" [Ciclo {crop_cycle}]" if crop_cycle else ""),
            "entity_type": "INVENTORY_TRANSACTION",
        }
        inventory_transactions_col.insert_one(dict(tx_data))


# --- EXPENSE CRUD ---
def create_expense(expense_data: dict) -> dict:
    raw_items = expense_data.get("inventory_items") or []
    enriched_items, deltas, cached_docs = _prepare_expense_inventory_items(raw_items)

    data_to_insert = dict(expense_data)
    data_to_insert["inventory_items"] = enriched_items
    doc = _insert_entity(expenses_col, data_to_insert, "", "EXPENSE")

    if enriched_items or deltas:
        _apply_expense_inventory_changes(
            doc["id"],
            doc.get("description", ""),
            doc.get("date", ""),
            doc.get("crop_cycle"),
            enriched_items,
            deltas,
            cached_docs,
        )

    # Trigger budget update
    adjust_budget_spent(
        doc.get("category"),
        doc.get("date"),
        float(doc.get("amount", 0)),
        doc.get("crop_cycle"),
    )
    return doc


def get_expense_by_id(expense_id: str) -> Optional[dict]:
    try:
        return expenses_col.find_one({"id": expense_id}, {"_id": 0})
    except Exception as e:
        print(f"Error fetching expense: {e}")
        return None


def get_expenses(
    category: str = None,
    subcategory: str = None,
    crop_cycle: str = None,
    plot_id: str = None,
    date_start: str = None,
    date_end: str = None,
    sort_by: str = None,
    limit: int = None,
    offset: int = 0,
) -> List[dict]:
    query: Dict[str, Any] = {}
    if category:
        query["category"] = category
    if subcategory:
        query["subcategory"] = subcategory
    if crop_cycle:
        query["crop_cycle"] = crop_cycle
    if plot_id:
        query["plot_id"] = plot_id
    if date_start or date_end:
        date_filter: Dict[str, str] = {}
        if date_start:
            date_filter["$gte"] = date_start
        if date_end:
            date_filter["$lte"] = date_end
        query["date"] = date_filter

    sort_spec = {
        "date_asc": [("date", ASCENDING)],
        "amount_desc": [("amount", DESCENDING)],
        "amount_asc": [("amount", ASCENDING)],
        "category": [("category", ASCENDING)],
    }.get(sort_by, [("date", DESCENDING)])

    cursor = expenses_col.find(query, {"_id": 0}).sort(sort_spec)
    if offset:
        cursor = cursor.skip(offset)
    if limit is not None:
        cursor = cursor.limit(limit)

    return list(cursor)


def update_expense(expense_id: str, updates: dict) -> Optional[dict]:
    existing = expenses_col.find_one({"id": expense_id}, {"_id": 0})
    if not existing:
        return None

    old_amount = float(existing.get("amount", 0))
    old_category = existing.get("category")
    old_date = existing.get("date") or ""
    old_crop_cycle = existing.get("crop_cycle")
    old_inv_items = existing.get("inventory_items") or []

    clean_updates = dict(updates)
    if "inventory_items" in clean_updates:
        raw_items = clean_updates.get("inventory_items") or []
        enriched_items, deltas, cached_docs = _prepare_expense_inventory_items(raw_items, old_inv_items)
        clean_updates["inventory_items"] = enriched_items
    else:
        enriched_items, deltas, cached_docs = old_inv_items, {}, {}

    updated_doc = _update_entity(expenses_col, expense_id, clean_updates)
    if not updated_doc:
        return None

    if "inventory_items" in clean_updates:
        _apply_expense_inventory_changes(
            expense_id,
            updated_doc.get("description", ""),
            updated_doc.get("date", ""),
            updated_doc.get("crop_cycle"),
            enriched_items,
            deltas,
            cached_docs,
        )

    new_amount = float(updated_doc.get("amount", 0))
    new_category = updated_doc.get("category")
    new_date = updated_doc.get("date") or ""
    new_crop_cycle = updated_doc.get("crop_cycle")

    # Adjust budget spent
    if old_category == new_category and old_date[:7] == new_date[:7] and old_crop_cycle == new_crop_cycle:
        adjust_budget_spent(new_category, new_date, new_amount - old_amount, new_crop_cycle)
    else:
        adjust_budget_spent(old_category, old_date, -old_amount, old_crop_cycle)
        adjust_budget_spent(new_category, new_date, new_amount, new_crop_cycle)

    return updated_doc


def delete_expense(expense_id: str) -> bool:
    try:
        target_item = expenses_col.find_one_and_delete({"id": expense_id}, projection={"_id": 0})
        if not target_item:
            print("Gasto no encontrado en MongoDB.")
            return False

        # Restore inventory stock if this expense consumed inventory items
        old_inv_items = target_item.get("inventory_items") or []
        if old_inv_items:
            for entry in old_inv_items:
                iid = entry.get("item_id")
                deducted = float(entry.get("deducted_stock", 0))
                if iid and deducted > 0:
                    inv_item = inventory_items_col.find_one({"id": iid}, {"_id": 0})
                    if inv_item:
                        restored = round(float(inv_item.get("current_stock", 0)) + deducted, 6)
                        inventory_items_col.update_one({"id": iid}, {"$set": {"current_stock": restored}})
            inventory_transactions_col.delete_many({"related_entity_id": expense_id, "transaction_type": "OUT"})

        # Trigger budget update (subtract)
        adjust_budget_spent(
            target_item.get("category"),
            target_item.get("date"),
            -float(target_item.get("amount", 0)),
            target_item.get("crop_cycle"),
        )
        return True
    except Exception as e:
        print(f"Error al eliminar gasto: {e}")
        return False


# --- CRUD CATEGORIES ---
def create_category(cat_data: dict) -> dict:
    return _insert_entity(categories_col, cat_data, "cat_", "CATEGORY")


def update_category(cat_id: str, cat_data: dict) -> Optional[dict]:
    try:
        return _update_entity(categories_col, cat_id, cat_data)
    except Exception as e:
        print(f"Error updating category: {e}")
        return None


def get_categories() -> List[dict]:
    return _list_entities(categories_col)


def delete_category(cat_id: str) -> bool:
    try:
        return _delete_entity(categories_col, cat_id)
    except Exception as e:
        print(f"Error al eliminar categoria: {e}")
        return False


# --- CRUD BUDGETS ---
def create_budget(budget_data: dict) -> dict:
    data = dict(budget_data)
    data.setdefault("spent", 0.0)
    return _insert_entity(budgets_col, data, "bud_", "BUDGET")


def get_budgets(month: str = None, crop_cycle_id: str = None) -> List[dict]:
    query: Dict[str, Any] = {}
    if month:
        query["month"] = month
    elif crop_cycle_id:
        query["crop_cycle_id"] = crop_cycle_id
    return _list_entities(budgets_col, query)


def delete_budget(bud_id: str, month_or_cycle: str = None) -> bool:
    try:
        return _delete_entity(budgets_col, bud_id)
    except Exception as e:
        print(f"Error al eliminar budget: {e}")
        return False


# --- CRUD PLOTS ---
def create_plot(plot_data: dict) -> dict:
    return _insert_entity(plots_col, plot_data, "plot_", "PLOT")


def get_plots() -> List[dict]:
    return _list_entities(plots_col)


def delete_plot(plot_id: str) -> bool:
    try:
        return _delete_entity(plots_col, plot_id)
    except Exception as e:
        print(f"Error al eliminar plot: {e}")
        return False


# --- CRUD PLOT FORMS (Productos, Clima y Suelo por Lote) ---
def create_plot_form(form_data: dict) -> dict:
    return _insert_entity(plot_forms_col, form_data, "pform_", "PLOT_FORM")


def get_plot_forms(plot_id: str = None) -> List[dict]:
    query = {"plot_id": plot_id} if plot_id else {}
    return _list_entities(plot_forms_col, query, sort=[("date", DESCENDING)])


def update_plot_form(form_id: str, updates: dict) -> Optional[dict]:
    return _update_entity(plot_forms_col, form_id, updates)


def delete_plot_form(form_id: str) -> bool:
    try:
        return _delete_entity(plot_forms_col, form_id)
    except Exception as e:
        print(f"Error al eliminar formulario de lote: {e}")
        return False


# --- CRUD CROP CYCLES ---
def create_crop_cycle(cycle_data: dict) -> dict:
    return _insert_entity(crop_cycles_col, cycle_data, "cycle_", "CROP_CYCLE")


def get_crop_cycles() -> List[dict]:
    cycles = _list_entities(crop_cycles_col)
    if not cycles:
        return cycles

    pipeline = [
        {"$match": {"crop_cycle": {"$ne": None}}},
        {"$group": {"_id": "$crop_cycle", "total": {"$sum": "$amount"}}},
    ]
    totals_by_cycle = {doc["_id"]: float(doc["total"]) for doc in expenses_col.aggregate(pipeline)}

    for c in cycles:
        c["total_expenses"] = totals_by_cycle.get(c["id"], 0.0)
    return cycles


def update_crop_cycle(cycle_id: str, updates: dict) -> Optional[dict]:
    return _update_entity(crop_cycles_col, cycle_id, updates)


def delete_crop_cycle(cycle_id: str) -> bool:
    try:
        return _delete_entity(crop_cycles_col, cycle_id)
    except Exception as e:
        print(f"Error al eliminar crop cycle: {e}")
        return False


# --- DASHBOARD METRICS (Basado exclusivamente en Notas de Gastos / Facturas) ---
def get_dashboard_summary() -> dict:
    notes = _list_entities(expense_notes_col, sort=[("date", DESCENDING)])

    total_spent = 0.0
    spending_by_category: Dict[str, float] = {}
    monthly_trend: Dict[str, float] = {}

    for n in notes:
        amount = float(n.get("estimated_amount") or 0)
        total_spent += amount

        if amount > 0:
            cat = n.get("category") or "Sin categoría"
            spending_by_category[cat] = spending_by_category.get(cat, 0.0) + amount

            date_str = n.get("date", "")
            if len(date_str) >= 7:
                month_key = date_str[:7]
                monthly_trend[month_key] = monthly_trend.get(month_key, 0.0) + amount

    recent_notes = notes[:10]

    return {
        "total_spent": total_spent,
        "total_notes": len(notes),
        "spending_by_category": spending_by_category,
        "monthly_trend": monthly_trend,
        "recent_notes": recent_notes,
    }


# --- CRUD INVENTORY ---
def _resolve_accumulated_stock(existing: dict, item_data: dict) -> tuple:
    """Convierte el stock y costo entrante a la escala/unidad del insumo existente."""
    raw_added_stock = float(item_data.get("current_stock", 0) or 0)
    raw_added_cost = float(item_data.get("average_cost", 0) or 0)
    if raw_added_stock <= 0:
        return 0.0, raw_added_cost, 0.0, ""

    old_unit = (existing.get("unit") or "").strip()
    old_qty_per_unit = float(existing.get("quantity_per_unit") or 0)
    old_content_unit = (existing.get("content_unit") or "").strip()

    new_unit = (item_data.get("unit") or "").strip()
    new_qty_per_unit = float(item_data.get("quantity_per_unit") or 0)
    new_content_unit = (item_data.get("content_unit") or "").strip()

    has_old_pack = old_qty_per_unit > 0 and bool(old_content_unit)
    has_new_pack = new_qty_per_unit > 0 and bool(new_content_unit)

    note_detail = ""
    if has_old_pack and not has_new_pack and (not new_unit or new_unit.lower() == old_unit.lower()):
        equivalent_added_stock = round(raw_added_stock, 6)
    elif not has_old_pack and not has_new_pack and (not new_unit or not old_unit or new_unit.lower() == old_unit.lower()):
        equivalent_added_stock = round(raw_added_stock, 6)
    else:
        incoming_amount = raw_added_stock * new_qty_per_unit if has_new_pack else raw_added_stock
        incoming_unit = new_content_unit if has_new_pack else new_unit
        target_unit = old_content_unit if has_old_pack else old_unit
        divisor = old_qty_per_unit if has_old_pack else 1.0

        converted = _convert_units(incoming_amount, incoming_unit, target_unit)
        if converted is None:
            raise ValueError(
                f"Unidad incompatible para '{existing.get('name')}': "
                f"el insumo existente usa {target_unit} y se intentó agregar {incoming_unit}."
            )
        equivalent_added_stock = round(converted / divisor, 6)

        if has_new_pack and (
            not has_old_pack
            or abs(new_qty_per_unit - old_qty_per_unit) > 1e-9
            or new_content_unit.lower() != old_content_unit.lower()
        ):
            note_detail = (
                f" ({raw_added_stock:g} × {new_qty_per_unit:g} {new_content_unit} "
                f"= {equivalent_added_stock:g} {old_unit})"
            )
        elif not has_new_pack and incoming_unit.lower() != old_unit.lower():
            note_detail = f" ({raw_added_stock:g} {incoming_unit} = {equivalent_added_stock:g} {old_unit})"

    total_added_value = round(raw_added_stock * raw_added_cost, 4) if raw_added_cost > 0 else 0.0
    equivalent_added_cost = (
        round(total_added_value / equivalent_added_stock, 4)
        if raw_added_cost > 0 and equivalent_added_stock > 0
        else 0.0
    )
    return equivalent_added_stock, equivalent_added_cost, total_added_value, note_detail


def create_inventory_item(item_data: dict) -> dict:
    raw_name = (item_data.get("name") or "").strip()
    if raw_name:
        import re
        existing = inventory_items_col.find_one(
            {"name": {"$regex": f"^{re.escape(raw_name)}$", "$options": "i"}},
            {"_id": 0},
        )
        if existing:
            old_stock = float(existing.get("current_stock", 0))
            old_cost = float(existing.get("average_cost", 0))
            equivalent_added_stock, equivalent_added_cost, total_added_value, note_detail = (
                _resolve_accumulated_stock(existing, item_data)
            )

            new_stock = round(old_stock + equivalent_added_stock, 6)
            if new_stock > 0 and equivalent_added_stock > 0:
                effective_added_value = (
                    total_added_value if total_added_value > 0 else (equivalent_added_stock * old_cost)
                )
                new_avg_cost = round(((old_stock * old_cost) + effective_added_value) / new_stock, 4)
            elif equivalent_added_cost > 0:
                new_avg_cost = equivalent_added_cost
            else:
                new_avg_cost = old_cost

            updates: Dict[str, Any] = {
                "current_stock": new_stock,
                "average_cost": new_avg_cost,
            }
            if item_data.get("provider_name"):
                updates["provider_name"] = item_data["provider_name"]

            updated_item = _update_entity(inventory_items_col, existing["id"], updates)

            if equivalent_added_stock > 0:
                effective_unit_cost = equivalent_added_cost if equivalent_added_cost > 0 else old_cost
                effective_total_cost = (
                    total_added_value
                    if total_added_value > 0
                    else round(equivalent_added_stock * effective_unit_cost, 4)
                )
                trans_id = "tx_" + str(uuid.uuid4())
                tx_data = {
                    "id": trans_id,
                    "item_id": existing["id"],
                    "transaction_type": "IN",
                    "quantity": equivalent_added_stock,
                    "unit_cost": effective_unit_cost,
                    "total_cost": effective_total_cost,
                    "date": (item_data.get("date_added") or datetime.utcnow().isoformat()).split("T")[0],
                    "related_entity_id": None,
                    "notes": f"Acumulación de stock por nombre ({raw_name}){note_detail}",
                    "entity_type": "INVENTORY_TRANSACTION",
                }
                inventory_transactions_col.insert_one(dict(tx_data))

            return updated_item

    clean_data = dict(item_data)
    if raw_name:
        clean_data["name"] = raw_name
    doc = _insert_entity(inventory_items_col, clean_data, "inv_", "INVENTORY_ITEM")

    initial_stock = float(doc.get("current_stock", 0))
    if initial_stock > 0:
        unit_cost = float(doc.get("average_cost", 0))
        trans_id = "tx_" + str(uuid.uuid4())
        tx_data = {
            "id": trans_id,
            "item_id": doc["id"],
            "transaction_type": "IN",
            "quantity": initial_stock,
            "unit_cost": unit_cost,
            "total_cost": round(initial_stock * unit_cost, 4),
            "date": (doc.get("date_added") or datetime.utcnow().isoformat()).split("T")[0],
            "related_entity_id": None,
            "notes": "Stock inicial registrado",
            "entity_type": "INVENTORY_TRANSACTION",
        }
        inventory_transactions_col.insert_one(dict(tx_data))

    return doc


def get_inventory_items() -> List[dict]:
    return _list_entities(inventory_items_col)


def get_inventory_transactions() -> List[dict]:
    return _list_entities(inventory_transactions_col, sort=[("date", DESCENDING)])


def consume_inventory_item(item_id: str, consume_data: dict) -> Optional[dict]:
    inv_item = inventory_items_col.find_one({"id": item_id}, {"_id": 0})
    if not inv_item:
        return None

    qty_to_consume = float(consume_data.get("quantity", 0))
    current_stock = float(inv_item.get("current_stock", 0))

    if qty_to_consume > current_stock:
        raise ValueError("Stock insuficiente")

    avg_cost = float(inv_item.get("average_cost", 0))
    deducted_cost = qty_to_consume * avg_cost

    new_stock = current_stock - qty_to_consume
    inv_item["current_stock"] = new_stock

    trans_id = "tx_" + str(uuid.uuid4())
    tx_data = {
        "id": trans_id,
        "item_id": item_id,
        "transaction_type": "OUT",
        "quantity": qty_to_consume,
        "unit_cost": avg_cost,
        "total_cost": deducted_cost,
        "date": consume_data.get("date", "Unknown"),
        "related_entity_id": consume_data.get("crop_cycle_id"),
        "notes": consume_data.get("notes"),
        "entity_type": "INVENTORY_TRANSACTION",
    }

    inventory_items_col.update_one({"id": item_id}, {"$set": {"current_stock": new_stock}})
    inventory_transactions_col.insert_one(dict(tx_data))

    return inv_item


def delete_inventory_item(item_id: str) -> bool:
    try:
        return _delete_entity(inventory_items_col, item_id)
    except Exception as e:
        print(f"Error deleting inventory item: {e}")
        return False


# --- CRUD USERS ---
def get_user_by_email(email: str) -> Optional[dict]:
    try:
        return users_col.find_one({"email": email}, {"_id": 0})
    except Exception as e:
        print(f"Error querying user by email: {e}")
        return None


def create_user(user_data: dict) -> dict:
    return _insert_entity(users_col, user_data, "user_", "USER")


def update_user_profile(user_id: str, updates: dict) -> Optional[dict]:
    return _update_entity(users_col, user_id, updates)


# --- CRUD PROVIDERS ---
def create_provider(provider_data: dict) -> dict:
    return _insert_entity(providers_col, provider_data, "prov_", "PROVIDER")


def get_providers() -> List[dict]:
    return _list_entities(providers_col)


def update_provider(provider_id: str, updates: dict) -> Optional[dict]:
    return _update_entity(providers_col, provider_id, updates)


def delete_provider(provider_id: str) -> bool:
    try:
        return _delete_entity(providers_col, provider_id)
    except Exception as e:
        print(f"Error al eliminar proveedor: {e}")
        return False


# --- CRUD EXPENSE NOTES (Apartado separado de Gastos) ---
def create_expense_note(note_data: dict) -> dict:
    return _insert_entity(expense_notes_col, note_data, "note_", "EXPENSE_NOTE")


def get_expense_notes(status: str = None, plot_id: str = None) -> List[dict]:
    query: Dict[str, Any] = {}
    if status:
        query["status"] = status
    if plot_id:
        query["plot_id"] = plot_id
    return _list_entities(expense_notes_col, query, sort=[("date", DESCENDING)])


def update_expense_note(note_id: str, updates: dict) -> Optional[dict]:
    return _update_entity(expense_notes_col, note_id, updates)


def delete_expense_note(note_id: str) -> bool:
    try:
        return _delete_entity(expense_notes_col, note_id)
    except Exception as e:
        print(f"Error al eliminar nota de gasto: {e}")
        return False


# --- CRUD PENDING EXPENSES (Pendientes parecido a Gastos) ---
def create_pending_expense(pending_data: dict) -> dict:
    return _insert_entity(pending_expenses_col, pending_data, "pend_", "PENDING_EXPENSE")


def get_pending_expenses(
    category: str = None,
    status: str = None,
    priority: str = None,
    date_start: str = None,
    date_end: str = None,
    limit: int = None,
    offset: int = 0,
) -> List[dict]:
    query: Dict[str, Any] = {}
    if category:
        query["category"] = category
    if status:
        query["status"] = status
    if priority:
        query["priority"] = priority
    if date_start or date_end:
        date_filter: Dict[str, str] = {}
        if date_start:
            date_filter["$gte"] = date_start
        if date_end:
            date_filter["$lte"] = date_end
        query["date"] = date_filter

    cursor = pending_expenses_col.find(query, {"_id": 0}).sort([("date", DESCENDING)])
    if offset:
        cursor = cursor.skip(offset)
    if limit is not None:
        cursor = cursor.limit(limit)
    return list(cursor)


def update_pending_expense(pending_id: str, updates: dict) -> Optional[dict]:
    return _update_entity(pending_expenses_col, pending_id, updates)


def delete_pending_expense(pending_id: str) -> bool:
    try:
        return _delete_entity(pending_expenses_col, pending_id)
    except Exception as e:
        print(f"Error al eliminar pendiente: {e}")
        return False


def convert_pending_to_expense(pending_id: str, payment_date: Optional[str] = None) -> Optional[dict]:
    pending = pending_expenses_col.find_one({"id": pending_id}, {"_id": 0})
    if not pending:
        return None
    if pending.get("converted_expense_id"):
        raise ValueError("Este pendiente ya fue registrado en Gastos.")
    amount = float(pending.get("amount") or 0)
    if amount <= 0:
        raise ValueError("El monto debe ser mayor a 0 para registrarlo como gasto.")

    description = pending.get("description") or "Gasto desde Pendientes"
    prod_qty = pending.get("product_quantity")
    prod_unit = (pending.get("product_unit") or "").strip()
    if prod_qty is not None and float(prod_qty) > 0:
        qty_str = f"{float(prod_qty):g}"
        unit_suffix = f" {prod_unit}" if prod_unit else ""
        description = f"{description} ({qty_str}{unit_suffix})"

    expense_payload = {
        "amount": amount,
        "description": description,
        "category": pending.get("category") or "Otros",
        "subcategory": pending.get("subcategory"),
        "crop_cycle": pending.get("crop_cycle"),
        "plot_id": pending.get("plot_id"),
        "provider_name": pending.get("provider_name"),
        "date": payment_date or datetime.utcnow().strftime("%Y-%m-%d"),
        "receipt_url": pending.get("receipt_url"),
        "inventory_items": [],
        "entity_type": "EXPENSE",
    }
    created_expense = create_expense(expense_payload)
    updated_pending = _update_entity(
        pending_expenses_col,
        pending_id,
        {"status": "COMPLETADO", "converted_expense_id": created_expense["id"]},
    )
    return {"pending": updated_pending, "expense": created_expense}


# --- TOKEN BLACKLIST & PASSWORDS ---
def blacklist_token(token: str) -> None:
    parts = token.split(".")
    if len(parts) < 3:
        return
    signature = parts[2]
    blacklist_col.replace_one(
        {"signature": signature},
        {
            "signature": signature,
            "entity_type": "BLACKLIST",
            "token": token,
        },
        upsert=True,
    )


def is_token_blacklisted(token: str) -> bool:
    parts = token.split(".")
    if len(parts) < 3:
        return False
    signature = parts[2]
    try:
        return blacklist_col.find_one({"signature": signature}, {"_id": 1}) is not None
    except Exception as e:
        print(f"Error checking blacklisted token: {e}")
        return False


def change_user_password(user_id: str, hashed_password: str) -> bool:
    try:
        result = users_col.update_one(
            {"id": user_id},
            {"$set": {"password": hashed_password}},
        )
        return result.matched_count > 0
    except Exception as e:
        print(f"Error changing user password: {e}")
        return False


def seed_default_categories() -> None:
    try:
        ensure_indexes()
        existing = get_categories()
        if len(existing) > 0:
            print("Categories already seeded.")
            return

        default_categories = [
            {"name": "Insumos agrícolas", "icon": "🌱", "color": "#10b981", "subcategories": ["Semillas", "Fertilizantes", "Sustrato", "Plaguicidas", "Nutrientes"], "priority": "Alta"},
            {"name": "Mano de obra", "icon": "👨‍🌾", "color": "#f59e0b", "subcategories": ["Siembra", "Riego", "Podas", "Cosecha", "Supervisión", "Seguridad social"], "priority": "Alta"},
            {"name": "Infraestructura", "icon": "🏗️", "color": "#3b82f6", "subcategories": ["Invernaderos", "Riego", "Malla sombra", "Plásticos", "Estructuras"], "priority": "Media"},
            {"name": "Servicios públicos", "icon": "💡", "color": "#ef4444", "subcategories": ["Agua", "Electricidad", "Gas", "Internet/Teléfono"], "priority": "Media"},
            {"name": "Mantenimiento", "icon": "🔧", "color": "#6366f1", "subcategories": ["Maquinaria", "Bombas", "Herramientas", "Sistemas de control"], "priority": "Media"},
            {"name": "Post-cosecha", "icon": "📦", "color": "#ec4899", "subcategories": ["Empaque", "Selección", "Almacenamiento", "Transporte interno"], "priority": "Alta"},
            {"name": "Logística", "icon": "🚛", "color": "#14b8a6", "subcategories": ["Combustible", "Fletes", "Mantenimiento vehículos", "Seguro carga", "Peajes"], "priority": "Alta"},
            {"name": "Certificaciones", "icon": "🔬", "color": "#a855f7", "subcategories": ["Análisis suelo", "Análisis agua", "Certificaciones", "Control calidad"], "priority": "Baja"},
            {"name": "Administración", "icon": "📋", "color": "#64748b", "subcategories": ["Sueldos admin", "Software", "Papelería", "Contador/Abogado", "Impuestos"], "priority": "Media"},
            {"name": "Contingencias", "icon": "⚠️", "color": "#f43f5e", "subcategories": ["Plagas", "Clima", "Emergencias", "Multas"], "priority": "Baja"},
            {"name": "Gastos financieros", "icon": "💳", "color": "#8b5cf6", "subcategories": ["Intereses bancarios", "Comisiones", "Factoraje"], "priority": "Baja"},
        ]

        for cat in default_categories:
            create_category(cat)
        print("Default categories seeded successfully.")
    except Exception as e:
        print(f"Error seeding default categories: {e}")
