import dayjs from "dayjs";

// ==============================================
// ป้ายชื่อภาษาไทยของฟิลด์ทั่วไปในระบบ + ตัวช่วยแปลง before/after ของ audit log
// ให้อ่านง่าย (ใช้ในหน้า "บันทึกการทำงานของพนักงาน")
// ==============================================

export const FIELD_LABELS_TH: Record<string, string> = {
  // ทั่วไป
  name: "ชื่อ", note: "หมายเหตุ", description: "คำอธิบาย", is_active: "เปิดใช้งาน",
  is_visible: "แสดงผล", sort_order: "ลำดับการแสดง", supplier: "ผู้จำหน่าย",

  // สินค้า
  product_name_th: "ชื่อสินค้า (ไทย)", product_name_eng: "ชื่อสินค้า (อังกฤษ)",
  category_id: "หมวดหมู่", unit_id: "หน่วยนับ", product_price: "ราคาสินค้า",
  sale_price: "ราคาโปรโมชัน", product_img: "รูปภาพสินค้า", product_description: "คำอธิบายสินค้า",
  preparation_heating: "วิธีเตรียม/อุ่น", yield_per_batch: "ผลผลิตต่อ Batch",
  product_type: "ประเภทสินค้า", product_stock_quantity: "จำนวนสต็อก",
  avg_rating: "คะแนนเฉลี่ย", review_count: "จำนวนรีวิว", preorder_config: "การตั้งค่าพรีออเดอร์",

  // วัตถุดิบ
  ingredient_name: "ชื่อวัตถุดิบ", ingredient_category_id: "หมวดหมู่วัตถุดิบ",
  current_stock: "สต็อกปัจจุบัน", cost_per_unit: "ต้นทุนต่อหน่วย", reorder_point: "จุดสั่งซื้อ",
  max_stock: "สต็อกสูงสุด",

  // สูตร
  recipe_name: "ชื่อสูตร", component_name: "ชื่อสูตรย่อย", product_id: "สินค้าที่ผูก",
  yield_qty: "ผลผลิต (จำนวน)", yield_unit_id: "หน่วย Yield", estimated_cost_per_batch: "ต้นทุนประมาณ/Batch",
  duration_minutes: "เวลาที่ใช้ (นาที)", steps_content: "ขั้นตอนการทำ", ingredients: "รายการวัตถุดิบ",
  components: "รายการสูตรย่อย", componentcategory_id: "หมวดหมู่สูตรย่อย",

  // ออเดอร์ / พรีออเดอร์
  order_no: "เลขที่ออเดอร์", preorder_no: "เลขที่พรีออเดอร์", user_id: "ลูกค้า/ผู้ใช้",
  order_type: "ประเภทออเดอร์", order_status: "สถานะออเดอร์", payment_status: "สถานะการชำระเงิน",
  delivery_address: "ที่อยู่จัดส่ง", subtotal: "ยอดรวมสินค้า", discount_amount: "ส่วนลด",
  delivery_fee: "ค่าจัดส่ง", total_amount: "ยอดรวมสุทธิ", promotion_id: "โปรโมชันที่ใช้",
  payment_id: "การชำระเงิน", delivery_status: "สถานะจัดส่ง", tracking_no: "เลขพัสดุ",
  shipped_at: "เวลาจัดส่ง", delivered_note: "หมายเหตุการส่ง", delivered_at: "เวลาส่งถึง",
  cancelled_by: "ผู้ยกเลิก", cancelled_reason: "เหตุผลที่ยกเลิก", cancelled_at: "เวลาที่ยกเลิก",
  round_id: "รอบพรีออเดอร์", quantity: "จำนวน", unit_price: "ราคาต่อหน่วย", total_price: "ราคารวม",
  pickup_date: "วันที่รับสินค้า", special_request: "คำขอพิเศษ",

  // การชำระเงิน
  order_id: "ออเดอร์ที่เกี่ยวข้อง", preorder_id: "พรีออเดอร์ที่เกี่ยวข้อง", amount: "จำนวนเงิน",
  status: "สถานะ", promptpay_ref: "รหัสอ้างอิงพร้อมเพย์", slip_image_url: "สลิปโอนเงิน",
  verified_by: "ผู้ตรวจสอบ", verified_at: "เวลาที่ตรวจสอบ",

  // ผู้ใช้ / พนักงาน
  user_fullname: "ชื่อ-นามสกุล", email: "อีเมล", user_phone: "เบอร์โทร", user_img: "รูปโปรไฟล์",
  user_birthdate: "วันเกิด", role_id: "ตำแหน่ง (Role)", is_email_verified: "ยืนยันอีเมลแล้ว",
  emp_position_id: "ตำแหน่งงาน", employment_type: "ประเภทการจ้าง", emp_salary: "เงินเดือน",
  part_time_hours: "ชั่วโมงพาร์ทไทม์", emp_status: "สถานะพนักงาน",
  start_working_date: "วันเริ่มงาน", last_working_date: "วันสุดท้ายที่ทำงาน",
  user_allergies: "สิ่งที่แพ้", last_login_at: "เข้าสู่ระบบล่าสุด",

  // Role / Permission
  role_name: "ชื่อตำแหน่ง", role_type: "ประเภทตำแหน่ง", menu_key: "เมนู",
  can_view: "ดูได้", can_create: "เพิ่มได้", can_update: "แก้ไขได้", can_delete: "ลบได้",
  can_approve: "อนุมัติได้", granted_by: "ผู้ให้สิทธิ์", expires_at: "หมดอายุเมื่อ",

  // โปรโมชัน
  discount_type: "ประเภทส่วนลด", discount_value: "มูลค่าส่วนลด", promo_code: "โค้ดโปรโมชัน",
  min_order_amount: "ยอดขั้นต่ำ", max_discount_amount: "ส่วนลดสูงสุด", usage_limit: "จำนวนครั้งที่ใช้ได้",
  start_date: "วันที่เริ่ม", end_date: "วันที่สิ้นสุด",

  // แบนเนอร์
  banner_name: "ชื่อแบนเนอร์", banner_img: "รูปแบนเนอร์", banner_link: "ลิงก์ปลายทาง",

  // ค่าใช้จ่าย
  date: "วันที่", category: "หมวดหมู่", payment_method: "วิธีชำระเงิน", vendor: "ผู้ขาย/ร้านค้า",
  receipt_url: "ใบเสร็จ", is_recurring: "รายจ่ายประจำ",

  // หน่วยนับ
  unit_name: "ชื่อหน่วย", unit_abbr: "ตัวย่อหน่วย", unit_type: "ประเภทหน่วย", usage_context: "ใช้กับ",

  // การแจ้งเตือน
  title: "หัวข้อ", message: "ข้อความ", type: "ประเภท", module: "โมดูล", is_read: "อ่านแล้ว", link: "ลิงก์",

  // รีวิว
  rating: "คะแนน", review_text: "ข้อความรีวิว", is_analyzed: "วิเคราะห์แล้ว",

  // แพ็กเกจ
  bundle_name: "ชื่อแพ็กเกจ", bundle_price: "ราคาแพ็กเกจ", items: "รายการสินค้าในแพ็กเกจ",

  // วัตถุดิบ transaction
  ingredient_id: "วัตถุดิบ", transaction_type: "ประเภทรายการ", qty_change: "จำนวนที่เปลี่ยน",
  reason: "เหตุผล", reference_id: "อ้างอิงถึง",
};

const NOISE_FIELDS = new Set(["_id", "__v", "created_at", "updated_at"]);

function prettifyFieldName(key: string): string {
  return key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function fieldLabelTh(key: string): string {
  return FIELD_LABELS_TH[key] ?? prettifyFieldName(key);
}

function isImageLike(v: string): boolean {
  return v.startsWith("data:image") || /\.(png|jpe?g|webp|gif|svg)(\?|$)/i.test(v);
}

function isIsoDateString(v: string): boolean {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v);
}

/** แปลงค่า field เดี่ยว ๆ ให้อ่านง่าย — ตัดรูปภาพ/ข้อมูลยาวเกินไป, จัดรูปแบบวันที่/ตัวเลข/บูลีน */
export function formatFieldValue(v: unknown): string {
  if (v === undefined) return "—";
  if (v === null) return "ไม่มีข้อมูล";
  if (typeof v === "boolean") return v ? "ใช่" : "ไม่ใช่";
  if (typeof v === "number") return v.toLocaleString("th-TH");

  if (typeof v === "string") {
    if (v === "") return "(ว่าง)";
    if (isImageLike(v)) return "[รูปภาพ]";
    if (isIsoDateString(v)) return dayjs(v).format("D MMM YYYY HH:mm");
    return v.length > 100 ? `${v.slice(0, 100)}…` : v;
  }

  if (Array.isArray(v)) {
    if (v.length === 0) return "(ว่าง)";
    if (v.every((x) => typeof x === "string" && isImageLike(x))) return `[รูปภาพ ${v.length} รูป]`;
    const parts = v.map((x) => (typeof x === "object" && x !== null ? "{…}" : formatFieldValue(x)));
    const joined = parts.join(", ");
    return joined.length > 100 ? `${joined.slice(0, 100)}… (${v.length} รายการ)` : joined;
  }

  if (typeof v === "object") {
    const obj = v as Record<string, unknown>;
    // BSON extended-JSON ที่หลุดมาบางจุด (Decimal128 / เวลาแบบ timestamp)
    if (typeof obj.$numberDecimal === "string") return obj.$numberDecimal;
    if (obj.$timestamp !== undefined) return String(obj.$timestamp);
    const s = JSON.stringify(v);
    return s.length > 100 ? `${s.slice(0, 100)}…` : s;
  }

  return String(v);
}

export interface FieldDiff {
  key: string;
  label: string;
  before: string;
  after: string;
  isCreateOnly: boolean;
  isDeleteOnly: boolean;
}

/** เทียบ before/after ของเอกสารทีละ field แล้วคืนเฉพาะ field ที่เปลี่ยนจริง พร้อมป้ายชื่อไทยและค่าที่จัดรูปแบบแล้ว */
export function computeFieldDiff(before: unknown, after: unknown): FieldDiff[] {
  const beforeObj = before && typeof before === "object" ? (before as Record<string, unknown>) : null;
  const afterObj = after && typeof after === "object" ? (after as Record<string, unknown>) : null;
  const isCreateOnly = beforeObj === null && afterObj !== null;
  const isDeleteOnly = afterObj === null && beforeObj !== null;

  const keys = new Set<string>([
    ...(beforeObj ? Object.keys(beforeObj) : []),
    ...(afterObj ? Object.keys(afterObj) : []),
  ]);

  const diffs: FieldDiff[] = [];
  for (const key of keys) {
    if (NOISE_FIELDS.has(key)) continue;
    const b = beforeObj?.[key];
    const a = afterObj?.[key];
    if (JSON.stringify(b) === JSON.stringify(a)) continue; // ไม่เปลี่ยน → ข้าม
    diffs.push({
      key,
      label: fieldLabelTh(key),
      before: formatFieldValue(b),
      after: formatFieldValue(a),
      isCreateOnly,
      isDeleteOnly,
    });
  }
  return diffs;
}
