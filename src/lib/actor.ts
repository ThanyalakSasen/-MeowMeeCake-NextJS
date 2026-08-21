"use client";

// ==============================================
// ระบบยังไม่มี session/auth จริง (หน้า /login เป็นแค่ placeholder)
// จึงใช้ cookie นี้แทน "ผู้ใช้งานที่กำลังใช้งานอยู่ตอนนี้" — ตั้งค่าผ่าน
// ActorSwitcher บน Navbar แล้ว browser จะแนบ cookie นี้ไปกับทุก request
// โดยอัตโนมัติ (รวมถึงหน้าเก่าที่เขียนไว้ก่อนหน้านี้ทั้งหมด ไม่ต้องแก้ทีละหน้า)
// ฝั่ง server (createCrudController) อ่าน cookie นี้เพื่อบันทึก audit log
// ==============================================

export const ACTOR_COOKIE = "mmc_actor_id";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function getActorId(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${ACTOR_COOKIE}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function setActorId(id: string): void {
  if (typeof document === "undefined") return;
  document.cookie = `${ACTOR_COOKIE}=${encodeURIComponent(id)}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
}
