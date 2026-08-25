// =================================================================
// productionInterfaces.ts
// Interface ทั้งหมดที่อ้างอิงจาก Mongoose model จริง
// ยังไม่ได้ดึง DB — ใช้ mock data ก่อน
// วางที่: types/productionInterfaces.ts
// =================================================================

// ─── Enums ตรงกับ model ────────────────────────────────────────

/** productionOrderModel → production_status */
export type ProductionStatus = "planned" | "in_progress" | "done" | "cancelled";

/** productionItemModel → item_status */
export type ProductionItemStatus = "pending" | "in_progress" | "done" | "cancelled";

/** productionOrderModel → source_type */
export type SourceType = "manual" | "preorder";

/** productModel → product_type */
export type ProductType = "ready" | "preorder";

/** unitModel → unit_type */
export type UnitType =
  | "IngredientWeight"
  | "IngredientVolume"
  | "ProductWeight"
  | "ProductVolume"
  | "ProductCount"
  | "Package"
  | "Sheet"
  | "Tray"
  | "Slice"
  | "Piece"
  | "Custom";

/** preorderRoundModel → round_status */
export type RoundStatus = "open" | "closed" | "cancelled";

// ─── Sub-interfaces ─────────────────────────────────────────────

/**
 * unitModel
 * ใช้ใน: Recipe.ingredients, Recipe.components, Product.unit_id
 */
export interface IUnit {
  _id:           string;
  unit_name:     string;   // เช่น "กรัม", "ชิ้น"
  unit_abbr:     string;   // เช่น "g", "ชิ้น"
  unit_type:     UnitType;
  usage_context: ("Ingredient" | "Product" | "Both")[];
}

/**
 * productCategoryModel
 */
export interface IProductCategory {
  _id:                  string;
  product_category_name:string;
}

/**
 * productModel (เฉพาะ field ที่ใช้ในหน้าการผลิต)
 */
export interface IProduct {
  _id:                    string;
  product_name_th:        string;
  product_name_eng:       string;
  category_id:            string;
  product_price:          number;
  product_type:           ProductType;
  yield_per_batch:        number | null;
  unit_id:                string;
  product_stock_quantity: number | null;   // null ถ้า preorder
  // populated
  unit?:     IUnit;
  category?: IProductCategory;
}

/**
 * Ingredient item ใน recipeModel
 * (sub-schema ไม่มี _id)
 */
export interface IIngredientItem {
  ingredient_id: string;
  quantity:      number;
  unit_id:       string;
  // populated
  ingredient?: {
    _id:             string;
    ingredient_name: string;
    current_stock?:  number;   // จาก ingredientModel
  };
  unit?: IUnit;
}

/**
 * Component item ใน recipeModel
 * (sub-schema ไม่มี _id)
 */
export interface IComponentItem {
  component_id: string;
  quantity:     number;
  unit_id:      string;
  // populated
  component?: { _id: string; component_name: string };
  unit?:      IUnit;
}

/**
 * recipeModel
 */
export interface IRecipe {
  _id:                      string;
  recipe_name:              string;
  product_id:               string;
  yield_qty:                number;
  yield_unit_id:            string;
  estimated_cost_per_batch: number;
  ingredients:              IIngredientItem[];
  components:               IComponentItem[];
  created_by:               string;
  // populated
  yield_unit?: IUnit;
}

/**
 * stockImpact sub-schema ใน productionItemModel
 * (บันทึกวัตถุดิบที่ถูกใช้จริง)
 */
export interface IStockImpact {
  ingredient_id: string;
  qty_consumed:  number;
  unit_id:       string;
  // populated
  ingredient?: { ingredient_name: string };
  unit?:       IUnit;
}

/**
 * productionItemModel
 * แต่ละ item = 1 สินค้าใน 1 ใบสั่งผลิต
 */
export interface IProductionItem {
  _id:                 string;
  production_order_id: string;
  product_id:          string;
  recipe_id:           string;
  round_item_id:       string | null;   // ref PreorderRoundItems (ถ้ามาจากพรีออเดอร์)
  planned_qty:         number;
  actual_qty:          number | null;   // null จนกว่าจะผลิตจริง
  item_status:         ProductionItemStatus;
  stock_impact:        IStockImpact[];  // บันทึกตอน done
  stock_updated_at:    string | null;
  notes:               string | null;
  deleted_at:          string | null;
  created_at:          string;
  updated_at:          string;
  // populated
  product?: IProduct;
  recipe?:  IRecipe;
}

/**
 * userModel (เฉพาะ field ที่ใช้แสดง)
 */
export interface IUser {
  _id:          string;
  user_fullname:string;
  user_img:     string | null;
  emp_status:   boolean | null;
  employment_type: "full_time" | "part_time" | null;
}

/**
 * preorderRoundModel
 */
export interface IPreorderRound {
  _id:          string;
  round_name:   string;
  open_date:    string;
  close_date:   string;
  pickup_date:  string;
  round_status: RoundStatus;
}

/**
 * productionOrderModel  ← core document
 */
export interface IProductionOrder {
  _id:               string;
  production_no:     string;                // auto-gen เช่น "PO-240619-1234"
  production_date:   string;                // ISO date
  source_type:       SourceType;
  round_id:          string | null;         // ref PreorderRounds
  production_status: ProductionStatus;
  assigned_to:       string | null;         // ref Users
  production_note:   string | null;
  started_at:        string | null;
  completed_at:      string | null;
  deleted_at:        string | null;
  created_at:        string;
  updated_at:        string;
  // populated (ดึงมาพร้อมกับ GET detail)
  assignee?: IUser;
  round?:    IPreorderRound;
  items?:    IProductionItem[];
}

// ─── Form payload (ส่งไป POST /api/production-orders) ──────────

export interface ICreateProductionOrderPayload {
  production_date:  string;          // ISO string
  source_type:      SourceType;
  round_id?:        string | null;
  assigned_to?:     string | null;
  production_note?: string | null;
  items: {
    product_id:    string;
    recipe_id:     string;
    planned_qty:   number;
    notes?:        string | null;
    round_item_id?:string | null;
  }[];
}

export interface IUpdateProductionOrderPayload {
  production_date?:  string;
  assigned_to?:      string | null;
  production_note?:  string | null;
  production_status?:ProductionStatus;
  started_at?:       string | null;
  completed_at?:     string | null;
}

export type UpdateProductionOrderBody = Partial<IUpdateProductionOrderPayload>;

// ─── UI config ─────────────────────────────────────────────────

export const PRODUCTION_STATUS_CONFIG: Record<
  ProductionStatus,
  { label: string; antColor: string; dotColor: string; bg: string; text: string }
> = {
  planned:     { label: "รอการดำเนินการ",  antColor: "default",    dotColor: "#94a3b8", bg: "#f1f5f9", text: "#64748b" },
  in_progress: { label: "กำลังผลิต",   antColor: "processing", dotColor: "#3b82f6", bg: "#dbeafe", text: "#1d4ed8" },
  done:        { label: "เสร็จแล้ว",   antColor: "success",    dotColor: "#22c55e", bg: "#dcfce7", text: "#15803d" },
  cancelled:   { label: "ยกเลิก",      antColor: "error",      dotColor: "#ef4444", bg: "#fee2e2", text: "#dc2626" },
};

export const ITEM_STATUS_CONFIG: Record<
  ProductionItemStatus,
  { label: string; antColor: string; dotColor: string }
> = {
  pending:     { label: "รอดำเนินการ", antColor: "warning",    dotColor: "#f59e0b" },
  in_progress: { label: "กำลังทำ",     antColor: "processing", dotColor: "#3b82f6" },
  done:        { label: "เสร็จแล้ว",   antColor: "success",    dotColor: "#22c55e" },
  cancelled:   { label: "ยกเลิก",      antColor: "error",      dotColor: "#ef4444" },
};

export const SOURCE_TYPE_CONFIG: Record<
  SourceType,
  { label: string; color: string; bg: string }
> = {
  manual:   { label: "สร้างเอง",       color: "#7c3aed", bg: "#ede9fe" },
  preorder: { label: "พรีออเดอร์", color: "#1d4ed8", bg: "#dbeafe" },
};

// ─── Helper functions ───────────────────────────────────────────

/** flow การเปลี่ยนสถานะปกติ (ไม่รวม cancelled) */
const STATUS_FLOW: ProductionStatus[] = ["planned", "in_progress", "done"];

export function getNextStatus(status: ProductionStatus): ProductionStatus | null {
  const idx = STATUS_FLOW.indexOf(status);
  if (idx === -1 || idx === STATUS_FLOW.length - 1) return null;
  return STATUS_FLOW[idx + 1];
}

export function isFinalStatus(status: ProductionStatus): boolean {
  return status === "done" || status === "cancelled";
}

export function fmtDateTH(iso: string | null | undefined, withTime = false): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric", month: "short", year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(new Date(iso));
}

export function calcTotalCost(items: Pick<IProductionItem, "planned_qty" | "recipe">[]): number {
  return items.reduce((sum, item) => {
    const cost = item.recipe?.estimated_cost_per_batch ?? 0;
    return sum + cost * item.planned_qty;
  }, 0);
}

// ─── Mock data ──────────────────────────────────────────────────

export const MOCK_UNITS: IUnit[] = [
  { _id: "u1", unit_name: "กรัม",        unit_abbr: "g",   unit_type: "IngredientWeight", usage_context: ["Ingredient"] },
  { _id: "u2", unit_name: "มิลลิลิตร",   unit_abbr: "ml",  unit_type: "IngredientVolume", usage_context: ["Ingredient"] },
  { _id: "u3", unit_name: "ฟอง",         unit_abbr: "ฟอง", unit_type: "Piece",            usage_context: ["Both"]       },
  { _id: "u4", unit_name: "ชิ้น",        unit_abbr: "ชิ้น",unit_type: "Piece",            usage_context: ["Product"]    },
  { _id: "u5", unit_name: "ก้อน",        unit_abbr: "ก้อน",unit_type: "Piece",            usage_context: ["Product"]    },
];

export const MOCK_PRODUCTS: IProduct[] = [
  { _id: "p1", product_name_th: "เค้กวันเกิด Custom",  product_name_eng: "Birthday Cake Custom",  category_id: "c1", product_price: 1200, product_type: "preorder", yield_per_batch: 1,  unit_id: "u4", product_stock_quantity: null, unit: MOCK_UNITS[3] },
  { _id: "p2", product_name_th: "ซาวโดว์ออริจินัล",    product_name_eng: "Sourdough Original",    category_id: "c2", product_price: 200,  product_type: "preorder", yield_per_batch: 1,  unit_id: "u5", product_stock_quantity: null, unit: MOCK_UNITS[4] },
  { _id: "p3", product_name_th: "เค้กช็อกโกแลตชั้น",   product_name_eng: "Chocolate Layer Cake",  category_id: "c1", product_price: 500,  product_type: "ready",    yield_per_batch: 1,  unit_id: "u4", product_stock_quantity: 3,    unit: MOCK_UNITS[3] },
  { _id: "p4", product_name_th: "คัพเค้กมัทฉะ",        product_name_eng: "Matcha Cupcake",        category_id: "c3", product_price: 100,  product_type: "ready",    yield_per_batch: 12, unit_id: "u4", product_stock_quantity: 24,   unit: MOCK_UNITS[3] },
  { _id: "p5", product_name_th: "เค้กปอนด์เลมอน",      product_name_eng: "Lemon Pound Cake",      category_id: "c1", product_price: 450,  product_type: "preorder", yield_per_batch: 1,  unit_id: "u5", product_stock_quantity: null, unit: MOCK_UNITS[4] },
];

export const MOCK_RECIPES: IRecipe[] = [
  {
    _id: "r1", recipe_name: "สูตรเค้กวันเกิด Custom", product_id: "p1",
    yield_qty: 1, yield_unit_id: "u4", estimated_cost_per_batch: 340,
    yield_unit: MOCK_UNITS[3],
    ingredients: [
      { ingredient_id: "i1", quantity: 200, unit_id: "u1", ingredient: { _id: "i1", ingredient_name: "แป้งสาลี",    current_stock: 2400 }, unit: MOCK_UNITS[0] },
      { ingredient_id: "i2", quantity: 3,   unit_id: "u3", ingredient: { _id: "i2", ingredient_name: "ไข่ไก่",       current_stock: 4    }, unit: MOCK_UNITS[2] },
      { ingredient_id: "i3", quantity: 100, unit_id: "u1", ingredient: { _id: "i3", ingredient_name: "เนยสด",        current_stock: 800  }, unit: MOCK_UNITS[0] },
      { ingredient_id: "i4", quantity: 80,  unit_id: "u2", ingredient: { _id: "i4", ingredient_name: "นมสด",         current_stock: 350  }, unit: MOCK_UNITS[1] },
      { ingredient_id: "i5", quantity: 150, unit_id: "u1", ingredient: { _id: "i5", ingredient_name: "น้ำตาลทราย",   current_stock: 3000 }, unit: MOCK_UNITS[0] },
    ],
    components: [],
    created_by: "usr1",
  },
  {
    _id: "r2", recipe_name: "สูตรซาวโดว์ออริจินัล", product_id: "p2",
    yield_qty: 1, yield_unit_id: "u5", estimated_cost_per_batch: 120,
    yield_unit: MOCK_UNITS[4],
    ingredients: [
      { ingredient_id: "i1", quantity: 350, unit_id: "u1", ingredient: { _id: "i1", ingredient_name: "แป้งสาลี",    current_stock: 2400 }, unit: MOCK_UNITS[0] },
      { ingredient_id: "i6", quantity: 1,   unit_id: "u1", ingredient: { _id: "i6", ingredient_name: "ยีสต์แห้ง",   current_stock: 80   }, unit: MOCK_UNITS[0] },
    ],
    components: [],
    created_by: "usr1",
  },
  {
    _id: "r3", recipe_name: "สูตรเค้กช็อกโกแลตชั้น", product_id: "p3",
    yield_qty: 1, yield_unit_id: "u4", estimated_cost_per_batch: 280,
    yield_unit: MOCK_UNITS[3],
    ingredients: [
      { ingredient_id: "i1", quantity: 180, unit_id: "u1", ingredient: { _id: "i1", ingredient_name: "แป้งสาลี",    current_stock: 2400 }, unit: MOCK_UNITS[0] },
      { ingredient_id: "i7", quantity: 40,  unit_id: "u1", ingredient: { _id: "i7", ingredient_name: "ผงโกโก้",     current_stock: 200  }, unit: MOCK_UNITS[0] },
      { ingredient_id: "i2", quantity: 3,   unit_id: "u3", ingredient: { _id: "i2", ingredient_name: "ไข่ไก่",       current_stock: 4    }, unit: MOCK_UNITS[2] },
      { ingredient_id: "i3", quantity: 90,  unit_id: "u1", ingredient: { _id: "i3", ingredient_name: "เนยสด",        current_stock: 800  }, unit: MOCK_UNITS[0] },
      { ingredient_id: "i5", quantity: 130, unit_id: "u1", ingredient: { _id: "i5", ingredient_name: "น้ำตาลทราย",   current_stock: 3000 }, unit: MOCK_UNITS[0] },
    ],
    components: [],
    created_by: "usr1",
  },
  {
    _id: "r4", recipe_name: "สูตรคัพเค้กมัทฉะ", product_id: "p4",
    yield_qty: 12, yield_unit_id: "u4", estimated_cost_per_batch: 240,
    yield_unit: MOCK_UNITS[3],
    ingredients: [
      { ingredient_id: "i1", quantity: 150, unit_id: "u1", ingredient: { _id: "i1", ingredient_name: "แป้งสาลี",    current_stock: 2400 }, unit: MOCK_UNITS[0] },
      { ingredient_id: "i8", quantity: 20,  unit_id: "u1", ingredient: { _id: "i8", ingredient_name: "ผงมัทฉะ",     current_stock: 150  }, unit: MOCK_UNITS[0] },
      { ingredient_id: "i2", quantity: 2,   unit_id: "u3", ingredient: { _id: "i2", ingredient_name: "ไข่ไก่",       current_stock: 4    }, unit: MOCK_UNITS[2] },
      { ingredient_id: "i3", quantity: 80,  unit_id: "u1", ingredient: { _id: "i3", ingredient_name: "เนยสด",        current_stock: 800  }, unit: MOCK_UNITS[0] },
    ],
    components: [],
    created_by: "usr1",
  },
];

export const MOCK_STAFF: IUser[] = [
  { _id: "usr2", user_fullname: "วิชัย แป้งหอม",  user_img: null, emp_status: true, employment_type: "full_time" },
  { _id: "usr3", user_fullname: "กานดา ครีมนุ่ม", user_img: null, emp_status: true, employment_type: "part_time" },
];

export const MOCK_ROUNDS: IPreorderRound[] = [
  { _id: "rnd1", round_name: "รอบมิถุนายน 2567",  open_date: "2024-06-01", close_date: "2024-06-14", pickup_date: "2024-06-19", round_status: "open"   },
  { _id: "rnd2", round_name: "รอบกรกฎาคม 2567",   open_date: "2024-07-01", close_date: "2024-07-14", pickup_date: "2024-07-19", round_status: "open"   },
  { _id: "rnd3", round_name: "รอบพฤษภาคม 2567",   open_date: "2024-05-01", close_date: "2024-05-14", pickup_date: "2024-05-19", round_status: "closed" },
];

export const MOCK_PRODUCTION_ORDERS: IProductionOrder[] = [
  {
    _id: "po1", production_no: "PO-240619-0021",
    production_date: "2024-06-19", source_type: "preorder",
    round_id: "rnd1", production_status: "in_progress",
    assigned_to: "usr2", production_note: 'ข้อความบนเค้ก "Happy Birthday Tom" ดอกไม้ชมพู',
    started_at: "2024-06-19T08:00:00.000Z", completed_at: null,
    deleted_at: null, created_at: "2024-06-18T14:30:00.000Z", updated_at: "2024-06-19T08:00:00.000Z",
    assignee: MOCK_STAFF[0],
    round:    MOCK_ROUNDS[0],
    items: [
      {
        _id: "pi1", production_order_id: "po1",
        product_id: "p1", recipe_id: "r1", round_item_id: "ri1",
        planned_qty: 1, actual_qty: null, item_status: "in_progress",
        stock_impact: [], stock_updated_at: null,
        notes: 'ตกแต่งพิเศษ — เขียน "Happy Birthday Tom"',
        deleted_at: null, created_at: "2024-06-18T14:30:00.000Z", updated_at: "2024-06-19T08:00:00.000Z",
        product: { ...MOCK_PRODUCTS[0] },
        recipe:  { ...MOCK_RECIPES[0] },
      },
    ],
  },
  {
    _id: "po2", production_no: "PO-240619-0022",
    production_date: "2024-06-20", source_type: "manual",
    round_id: null, production_status: "planned",
    assigned_to: "usr3", production_note: "ผลิตเพื่อเติมสต็อก",
    started_at: null, completed_at: null,
    deleted_at: null, created_at: "2024-06-19T09:00:00.000Z", updated_at: "2024-06-19T09:00:00.000Z",
    assignee: MOCK_STAFF[1],
    round:    undefined,
    items: [
      {
        _id: "pi2", production_order_id: "po2",
        product_id: "p3", recipe_id: "r3", round_item_id: null,
        planned_qty: 2, actual_qty: null, item_status: "pending",
        stock_impact: [], stock_updated_at: null, notes: null,
        deleted_at: null, created_at: "2024-06-19T09:00:00.000Z", updated_at: "2024-06-19T09:00:00.000Z",
        product: { ...MOCK_PRODUCTS[2] },
        recipe:  { ...MOCK_RECIPES[2] },
      },
      {
        _id: "pi3", production_order_id: "po2",
        product_id: "p4", recipe_id: "r4", round_item_id: null,
        planned_qty: 24, actual_qty: null, item_status: "pending",
        stock_impact: [], stock_updated_at: null, notes: null,
        deleted_at: null, created_at: "2024-06-19T09:00:00.000Z", updated_at: "2024-06-19T09:00:00.000Z",
        product: { ...MOCK_PRODUCTS[3] },
        recipe:  { ...MOCK_RECIPES[3] },
      },
    ],
  },
  {
    _id: "po3", production_no: "PO-240617-0020",
    production_date: "2024-06-17", source_type: "preorder",
    round_id: "rnd1", production_status: "done",
    assigned_to: "usr2", production_note: null,
    started_at: "2024-06-17T08:00:00.000Z", completed_at: "2024-06-17T14:30:00.000Z",
    deleted_at: null, created_at: "2024-06-16T15:00:00.000Z", updated_at: "2024-06-17T14:30:00.000Z",
    assignee: MOCK_STAFF[0],
    round:    MOCK_ROUNDS[0],
    items: [
      {
        _id: "pi4", production_order_id: "po3",
        product_id: "p2", recipe_id: "r2", round_item_id: "ri2",
        planned_qty: 2, actual_qty: 2, item_status: "done",
        stock_impact: [
          { ingredient_id: "i1", qty_consumed: 700, unit_id: "u1", ingredient: { ingredient_name: "แป้งสาลี" } },
          { ingredient_id: "i6", qty_consumed: 2,   unit_id: "u1", ingredient: { ingredient_name: "ยีสต์แห้ง" } },
        ],
        stock_updated_at: "2024-06-17T14:30:00.000Z", notes: null,
        deleted_at: null, created_at: "2024-06-16T15:00:00.000Z", updated_at: "2024-06-17T14:30:00.000Z",
        product: { ...MOCK_PRODUCTS[1] },
        recipe:  { ...MOCK_RECIPES[1] },
      },
    ],
  },
];

/** Product → Recipe mapping (ใช้ใน form dropdown) */
export const PRODUCT_RECIPE_MAP: Record<string, IRecipe> = {
  p1: MOCK_RECIPES[0],
  p2: MOCK_RECIPES[1],
  p3: MOCK_RECIPES[2],
  p4: MOCK_RECIPES[3],
};