"use client";

import { useEffect, useState } from "react";

export interface StaffRole {
  _id: string;
  role_name: string;
  role_type: "admin" | "staff" | "customer";
}

/**
 * โหลดรายการ role จาก /api/roles แล้วกรองเอาเฉพาะที่ไม่ใช่ role_type "customer"
 * ใช้ร่วมกันระหว่างหน้าเพิ่ม/แก้ไขพนักงาน และหน้ารายชื่อพนักงาน (สำหรับ dropdown ตำแหน่ง / lookup ชื่อตำแหน่ง)
 */
export function useStaffRoles() {
  const [roles, setRoles] = useState<StaffRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/roles?limit=100");
        const json = await res.json();
        if (!res.ok) throw new Error(json.message ?? "โหลดตำแหน่งไม่สำเร็จ");
        const staffRoles: StaffRole[] = (json.data ?? []).filter(
          (r: StaffRole) => r.role_type !== "customer",
        );
        if (!cancelled) setRoles(staffRoles);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "โหลดตำแหน่งไม่สำเร็จ");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { roles, rolesLoading: loading, rolesError: error };
}
