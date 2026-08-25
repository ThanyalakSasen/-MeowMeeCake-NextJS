// ─────────────────────────────────────────────────────────────
// src/lib/menuAccess.ts
// เช็คสิทธิ์ can_view ของแต่ละหน้าใน /owner/* เทียบกับ Permissions ของ role ผู้ใช้งาน
// (menu_key ต้องตรงกับ enum ใน src/models/permissionModel.ts) — ไฟล์นี้แตะ mongoose/dbConnect
// ตรงๆ จึงใช้ได้เฉพาะฝั่ง server (proxy.ts, API routes) เท่านั้น ค่าคงที่/ฟังก์ชันล้วนที่ต้อง
// ใช้ฝั่ง client ด้วย (เช่น sidebar.tsx) ย้ายไปอยู่ src/lib/menuKeys.ts แทน
// ─────────────────────────────────────────────────────────────
import dbConnect from "@/lib/dbConnect";
import Permission from "@/models/permissionModel";
import {
  ALL_MENU_KEYS,
  isUnrestrictedRole,
  FULL_MENU_ACCESS,
  NO_MENU_ACCESS,
  type MenuKey,
  type MenuPermissionSet,
} from "@/lib/menuKeys";

export type { MenuKey, MenuPermissionSet } from "@/lib/menuKeys";
export { resolveMenuKey, isUnrestrictedRole, ALL_MENU_KEYS } from "@/lib/menuKeys";

export type PermAction = "view" | "create" | "update" | "delete" | "approve";

const ACTION_FIELD: Record<PermAction, string> = {
  view: "can_view",
  create: "can_create",
  update: "can_update",
  delete: "can_delete",
  approve: "can_approve",
};

/** เช็คว่า role นี้เปิดสิทธิ์ (view/create/update/delete/approve) ของ menu_key นี้ไว้หรือไม่ —
 *  ไม่มี record หรือหมดอายุ (expires_at) ถือว่าไม่ผ่าน — ใช้ทั้งใน proxy.ts (view) และ
 *  createCrudController (create/update/delete ผ่าน options.menuKey) */
export async function hasMenuPermission(roleId: string, menuKey: MenuKey, action: PermAction): Promise<boolean> {
  const field = ACTION_FIELD[action];
  try {
    await dbConnect();
    const perm = await Permission.findOne({ role_id: roleId, menu_key: menuKey })
      .select(`${field} expires_at`)
      .lean<Record<string, unknown> | null>();
    if (!perm || !perm[field]) return false;
    const expiresAt = perm.expires_at as Date | string | null;
    if (expiresAt && new Date(expiresAt) < new Date()) return false;
    return true;
  } catch (err) {
    console.error("hasMenuPermission:", err);
    return false; // ต่อ DB ไม่ได้ → กันไว้ก่อน (deny by default) ปลอดภัยกว่าปล่อยผ่าน
  }
}

/** เช็คว่า role นี้เปิด can_view ของ menu_key นี้ไว้หรือไม่ — ใช้ใน proxy.ts */
export function canViewMenu(roleId: string, menuKey: MenuKey): Promise<boolean> {
  return hasMenuPermission(roleId, menuKey, "view");
}

/** คืนสิทธิ์ทั้ง 5 อย่าง (view/create/update/delete/approve) ของทุก menu_key สำหรับ role นี้ในครั้งเดียว —
 *  ใช้ตอนกรองเมนู sidebar และซ่อนปุ่มเพิ่ม/แก้ไข/ลบตามสิทธิ์จริงฝั่ง client (ดู PermissionsContext.tsx)
 *  หมายเหตุ: นี่เป็นแค่ UX (ซ่อน/แสดงปุ่ม) — ตัวเช็คสิทธิ์จริงที่บล็อกการทำรายการอยู่ที่ proxy.ts (view)
 *  และ createCrudController (create/update/delete) ทั้งสองจุดคือ source of truth ไม่ใช่ map นี้ */
export async function getFullMenuAccessMap(roleId: string, roleType: string): Promise<Record<MenuKey, MenuPermissionSet>> {
  const map = Object.fromEntries(ALL_MENU_KEYS.map((k) => [k, { ...NO_MENU_ACCESS }])) as Record<MenuKey, MenuPermissionSet>;
  if (isUnrestrictedRole(roleType)) {
    for (const k of ALL_MENU_KEYS) map[k] = { ...FULL_MENU_ACCESS };
    return map;
  }
  try {
    await dbConnect();
    const perms = await Permission.find({ role_id: roleId })
      .select("menu_key can_view can_create can_update can_delete can_approve expires_at")
      .lean<
        {
          menu_key: MenuKey;
          can_view: boolean; can_create: boolean; can_update: boolean; can_delete: boolean; can_approve: boolean;
          expires_at: Date | string | null;
        }[]
      >();
    const now = new Date();
    for (const p of perms) {
      if (p.expires_at && new Date(p.expires_at) < now) continue; // หมดอายุ = ปิดทั้งหมด (ค่าเริ่มต้น NO_MENU_ACCESS อยู่แล้ว)
      map[p.menu_key] = {
        view: !!p.can_view,
        create: !!p.can_create,
        update: !!p.can_update,
        delete: !!p.can_delete,
        approve: !!p.can_approve,
      };
    }
  } catch (err) {
    console.error("getFullMenuAccessMap:", err);
    // เงียบไว้ — คืน map ที่ปิดทั้งหมด (fail closed) แค่ทำให้ UI ซ่อนเมนู/ปุ่มไปก่อน ไม่กระทบการเช็คจริง
  }
  return map;
}
