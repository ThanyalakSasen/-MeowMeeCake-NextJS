// ─────────────────────────────────────────────────────────────
// src/lib/menuKeys.ts
// ค่าคงที่/ฟังก์ชันล้วน (pure) เกี่ยวกับ menu_key — แยกจาก src/lib/menuAccess.ts
// เพื่อให้ import ได้ทั้งฝั่ง client (เช่น sidebar.tsx กรองเมนู) และฝั่ง server
// (proxy.ts, API routes) โดยไม่ลาก mongoose/dbConnect ติดไปกับ client bundle
// ─────────────────────────────────────────────────────────────

export type MenuKey =
  | "orders" | "payments" | "products" | "ingredients" | "stock"
  | "recipes" | "production" | "employees" | "dashboard" | "promotions" | "reports";

export const ALL_MENU_KEYS: MenuKey[] = [
  "dashboard", "products", "orders", "payments", "ingredients",
  "stock", "recipes", "production", "employees", "promotions", "reports",
];

/** สิทธิ์ทั้ง 5 อย่างของ menu_key เดียว ตรงกับ can_view/create/update/delete/approve ใน permissionModel.ts
 *  ใช้ทั้งฝั่ง client (ซ่อนปุ่ม/เมนูตามสิทธิ์) และฝั่ง server (ผลลัพธ์จาก getFullMenuAccessMap) */
export interface MenuPermissionSet {
  view: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
  approve: boolean;
}

export const FULL_MENU_ACCESS: MenuPermissionSet = { view: true, create: true, update: true, delete: true, approve: true };
export const NO_MENU_ACCESS: MenuPermissionSet = { view: false, create: false, update: false, delete: false, approve: false };

// แม็ป path ของหน้า → menu_key เรียงจาก prefix ที่เจาะจงกว่าไว้ก่อน (จับคู่แบบ longest-prefix)
// path ที่ไม่ได้แม็ปไว้ตรงนี้ (เช่น /owner/dashboard, /owner/store-design, /owner/notificationsHistory)
// จะไม่ถูกเช็ค can_view เพิ่มเติม — ต้อง login อยู่ก็พอเข้าได้ (กันไม่ให้ผู้ใช้ที่เพิ่งสร้าง role ใหม่
// ยังไม่ได้ตั้งสิทธิ์อะไรเลยแล้วเข้าหน้า dashboard ซึ่งเป็นหน้าลงจอดหลังล็อกอินไม่ได้)
const ROUTE_MENU_MAP: { prefix: string; menuKey: MenuKey }[] = [
  { prefix: "/owner/ingredients/ingredientStock", menuKey: "stock" },
  { prefix: "/owner/ingredients/ingredientHistory", menuKey: "stock" },
  { prefix: "/owner/ingredients", menuKey: "ingredients" },
  { prefix: "/owner/products", menuKey: "products" },
  { prefix: "/owner/orders", menuKey: "orders" },
  { prefix: "/owner/promotions", menuKey: "promotions" },
  { prefix: "/owner/production", menuKey: "production" },
  { prefix: "/owner/recipes", menuKey: "recipes" },
  { prefix: "/owner/employees", menuKey: "employees" },
  { prefix: "/owner/reports", menuKey: "reports" },
  { prefix: "/owner/finance", menuKey: "reports" }, // อยู่ในหมวด "รายงานยอดขาย/การเงิน" เดียวกัน
];

export function resolveMenuKey(pathname: string): MenuKey | null {
  let best: { prefix: string; menuKey: MenuKey } | null = null;
  for (const entry of ROUTE_MENU_MAP) {
    if (pathname.startsWith(entry.prefix) && (!best || entry.prefix.length > best.prefix.length)) {
      best = entry;
    }
  }
  return best?.menuKey ?? null;
}

// role_type ที่ถือเป็นเจ้าของร้าน/ผู้ดูแลระบบ — ข้าม Permissions ทั้งหมด เข้าได้ทุกหน้าเสมอ
// เทียบแบบ lowercase เพราะข้อมูลจริงในระบบใช้ "Owner"/"Employee" ปนกับ enum "admin"/"staff" ที่ไม่ตรงตัวพิมพ์
export function isUnrestrictedRole(roleType: string | undefined | null): boolean {
  const t = (roleType ?? "").toLowerCase();
  return t === "admin" || t === "owner";
}
