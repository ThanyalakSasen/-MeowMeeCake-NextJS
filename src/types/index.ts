// ==============================================
// Shared Types — ใช้ร่วมกันทั้งโปรเจกต์
// วางไฟล์นี้ที่: src/types/index.ts หรือ types/index.ts
// แล้ว import ด้วย @/types
//
// หมายเหตุ (แก้ไข): เดิมไฟล์นี้เคยนิยาม Order, Ingredient,
// OrderStatus, ProductionStatus, TopProduct, Production ซ้ำกับ
// orderTypes.ts / Ingredienttypes.ts / productionTypes.ts
// โดยมี "shape" และค่าไม่ตรงกัน (เช่น OrderStatus ที่นี่มีแค่
// pending/shipping/done แต่ของจริงมี confirmed/producing/cancelled ด้วย)
// ถ้ามีที่ใด import ผิดไฟล์ (เช่น "@/types" แทน "@/types/orderTypes")
// จะได้ type ผิดโครงสร้างไปเงียบๆ โดย TypeScript ไม่เตือน
// จึงลบ type ที่ชนกันออก เหลือเฉพาะ type ที่ไม่ซ้ำกับไฟล์อื่น
// เพจใดต้องใช้ Order/Ingredient/ProductionStatus ให้ import จาก
// ไฟล์ types เฉพาะทางแทน (orderTypes.ts, Ingredienttypes.ts,
// productionTypes.ts) โดยตรง
// ==============================================

// --- Breadcrumb ---

export interface BreadcrumbItem {
  label: string;
  href?: string; // ไม่มี href = current page (ไม่ clickable)
}

// --- Notification ---

export interface NotificationItem {
  id: string;
  message: string;
  /** "warning" = วัตถุดิบ/ออเดอร์ค้าง, "info" = ทั่วไป */
  type: "warning" | "info";
  time: string;
  read: boolean;
}

// --- User / Employee ---

export type AuthProvider = "local" | "google";
export type EmploymentType = "full_time" | "part_time";

export interface Employee {
  _id: string;
  user_fullname: string;
  email: string;
  auth_provider: AuthProvider;
  role_id: string;
  user_birthdate?: string;
  user_phone?: string;
  user_img?: string;
  user_allergies: string[];
  start_working_date?: string;
  last_working_date?: string;
  employment_type?: EmploymentType;
  emp_salary?: number;
  part_time_hours?: number;
  emp_status: boolean;
  is_active: boolean;
  is_email_verified: boolean;
  created_at: string;
  updated_at: string;
}

// ==============================================
// ⚠️ ลบออกแล้ว (เคยอยู่ตรงนี้) — ใช้จากไฟล์เฉพาะทางแทน:
//
//   OrderStatus, Order      → import จาก "@/types/orderTypes"
//   Ingredient              → import จาก "@/types/Ingredienttypes"
//   ProductionStatus        → import จาก "@/types/productionTypes"
//   Production, TopProduct  → ไม่มีการใช้งานจริงที่ไหน (dead type),
//                             ถ้าต้องใช้ให้ประกาศ interface เฉพาะหน้า
//                             หรือย้ายไป productionTypes.ts/salesTypes.ts
// ==============================================