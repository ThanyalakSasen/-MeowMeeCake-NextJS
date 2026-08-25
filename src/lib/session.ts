// ─────────────────────────────────────────────────────────────
// src/lib/session.ts
// ระบบ session แทน ActorSwitcher เดิม (ซึ่งแค่ cookie ธรรมดาที่ browser
// แก้เองได้ ไม่มีการยืนยันตัวตนจริง) — ใช้ JWT เซ็นด้วย JWT_SECRET แล้วเก็บ
// ใน httpOnly cookie เพื่อให้ client-side JS อ่าน/แก้ไขค่าไม่ได้เลย
// (ต่างจาก mmc_actor_id เดิมที่ document.cookie เขียนทับได้ตรงๆ)
// ─────────────────────────────────────────────────────────────
import jwt from "jsonwebtoken";
import type { NextResponse } from "next/server";

export const SESSION_COOKIE = "mmc_session";

const JWT_SECRET = process.env.JWT_SECRET ?? "dev-only-insecure-secret-change-me";
const JWT_EXPIRE = process.env.JWT_EXPIRE ?? "7d";
const COOKIE_MAX_AGE_SECONDS = (Number(process.env.JWT_COOKIE_EXPIRE) || 7) * 24 * 60 * 60;

export interface SessionPayload {
  userId: string;
  roleId: string;
  roleType: string; // เก็บไว้ตรงนี้เพื่อเช็ค "เจ้าของร้าน/แอดมิน" ใน proxy.ts ได้โดยไม่ต้อง query Role ซ้ำทุก request
  email: string;
  fullname: string;
}

/** เซ็น session token จากข้อมูลผู้ใช้ — ใช้ตอน login สำเร็จ */
export function signSession(payload: SessionPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRE as jwt.SignOptions["expiresIn"] });
}

/** ตรวจ token ที่ได้จาก cookie — คืน payload ถ้ายังไม่หมดอายุ/ไม่ถูกแก้ไข ไม่งั้นคืน null (ไม่ throw) */
export function verifySession(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  try {
    return jwt.verify(token, JWT_SECRET) as SessionPayload;
  } catch {
    return null;
  }
}

/** ตั้ง session cookie ลงใน response — httpOnly กัน client-side JS อ่าน/ปลอมค่า, secure ตอน production */
export function setSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE_SECONDS,
  });
}

/** ลบ session cookie — ใช้ตอน logout */
export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}
