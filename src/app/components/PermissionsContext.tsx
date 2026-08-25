"use client";

// ─────────────────────────────────────────────────────────────
// src/app/components/PermissionsContext.tsx
// ให้ทุกหน้าใน /owner/* รู้ว่า role ที่ login อยู่ตอนนี้ ทำอะไรได้บ้าง (view/create/update/delete/
// approve) ต่อ menu_key — ใช้ซ่อนปุ่มเพิ่ม/แก้ไข/ลบที่ role ไม่มีสิทธิ์ (เช่น role ที่มีแค่ can_view
// จะไม่เห็นปุ่ม "แก้ไข"/"ลบ" เลย) ข้อมูลมาจาก /api/auth/me ครั้งเดียวที่ owner/layout.tsx แล้วแชร์
// ผ่าน context นี้ ไม่ต้องยิง fetch ซ้ำทุกหน้า
//
// หมายเหตุ: นี่คือ UX เท่านั้น (ซ่อนปุ่มให้ดูสะอาดตา) ไม่ใช่ตัวกันจริง — ตัวกันจริงอยู่ที่ proxy.ts
// (การเข้าหน้า) และ createCrudController (การยิง API create/update/delete) ต่อให้ปุ่มหลุดมาแสดง
// หรือมีคนยิง API ตรงๆ เอง ฝั่ง server ก็ยัง 401/403 อยู่ดี
// ─────────────────────────────────────────────────────────────
import { createContext, useContext, useEffect } from "react";
import { useRouter } from "next/navigation";
import { FULL_MENU_ACCESS, NO_MENU_ACCESS, type MenuKey, type MenuPermissionSet } from "@/lib/menuKeys";

export type { MenuPermissionSet } from "@/lib/menuKeys";

type MenuAccessMap = Record<MenuKey, MenuPermissionSet> | null;

const PermissionsContext = createContext<MenuAccessMap>(null);

export function PermissionsProvider({
  value,
  children,
}: {
  value: MenuAccessMap;
  children: React.ReactNode;
}) {
  return <PermissionsContext.Provider value={value}>{children}</PermissionsContext.Provider>;
}

/**
 * สิทธิ์ (view/create/update/delete/approve) ของ menu_key นี้ สำหรับผู้ใช้งานที่ login อยู่ตอนนี้
 * - ไม่ส่ง menuKey (undefined/null) = หน้า/ทรัพยากรนี้ไม่ผูก menu_key ใดๆ → ไม่ถูกจำกัดสิทธิ์เลย
 *   (เหมือนพฤติกรรมของ proxy.ts/createCrudController เวลาไม่ได้ตั้ง menuKey ไว้)
 * - ยังโหลด /api/auth/me ไม่เสร็จ (context ยังเป็น null) = ปิดทั้งหมดไปก่อน กันปุ่มกระพริบให้เห็น
 *   แวบเดียวแล้วหายไปตอนสิทธิ์จริงโหลดเสร็จ
 */
export function usePermission(menuKey: MenuKey | null | undefined): MenuPermissionSet {
  const map = useContext(PermissionsContext);
  if (!menuKey) return FULL_MENU_ACCESS;
  if (!map) return NO_MENU_ACCESS;
  return map[menuKey] ?? NO_MENU_ACCESS;
}

/**
 * ชั้นป้องกันสำรองสำหรับหน้าที่ทำหน้าที่เดียว เช่น "เพิ่มสินค้า"/"แก้ไขพนักงาน" (ต่างจากปุ่มในหน้ารายการ
 * ที่ซ่อนด้วย usePermission ตรงๆ) — ถ้า role ไม่มีสิทธิ์ action นี้จะเด้งไป /owner/access-denied ทันที
 * ที่โหลดสิทธิ์เสร็จ ระหว่างที่ยังโหลดไม่เสร็จจะยังไม่ทำอะไร (กันเด้งผิดพลาดก่อนข้อมูลสิทธิ์มาถึง)
 * หมายเหตุ: เป็นแค่ UX กันหลงเข้ามาเห็นฟอร์มเปล่าๆ — ตัวกันจริงคือ createCrudController ฝั่ง API
 */
export function useRequirePermission(menuKey: MenuKey, action: keyof MenuPermissionSet): void {
  const map = useContext(PermissionsContext);
  const router = useRouter();
  useEffect(() => {
    if (!map) return;
    if (!map[menuKey]?.[action]) router.replace("/owner/access-denied");
  }, [map, menuKey, action, router]);
}
