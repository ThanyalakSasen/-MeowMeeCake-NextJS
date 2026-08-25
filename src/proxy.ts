// ─────────────────────────────────────────────────────────────
// src/proxy.ts
// กันหน้า /owner/* ทั้งหมด — ต้อง login จริง (มี session cookie ที่ verify ผ่าน)
// ก่อนถึงจะเข้าได้ ไม่งั้นเด้งไปหน้า /login เสมอ (แทน ActorSwitcher เดิมที่เข้าได้เลย
// โดยไม่ต้องยืนยันตัวตนอะไร) — Next.js เวอร์ชันนี้ตั้งชื่อไฟล์นี้ว่า proxy (เดิมคือ middleware)
// และรันด้วย Node.js runtime เป็นค่าเริ่มต้น jsonwebtoken/mongoose จึงใช้ได้ตรงนี้เลย
//
// ขั้นที่ 2 (ต่อจากแค่เช็ค login): เช็คสิทธิ์ can_view ของแต่ละหน้าเทียบกับ Permissions ของ
// role ผู้ใช้งานด้วย (ดู src/lib/menuAccess.ts) — เจ้าของร้าน/แอดมินข้ามการเช็คนี้เสมอ
// ─────────────────────────────────────────────────────────────
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";
import { resolveMenuKey, isUnrestrictedRole, canViewMenu } from "@/lib/menuAccess";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = verifySession(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname.startsWith("/owner")) {
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    // /owner/access-denied เองต้องไม่ถูกเช็คซ้ำ ไม่งั้นคนที่ไม่มีสิทธิ์จะเด้งวนไม่รู้จบ
    if (pathname !== "/owner/access-denied" && !isUnrestrictedRole(session.roleType)) {
      const menuKey = resolveMenuKey(pathname);
      if (menuKey) {
        const allowed = await canViewMenu(session.roleId, menuKey);
        if (!allowed) {
          return NextResponse.redirect(new URL("/owner/access-denied", request.url));
        }
      }
    }

    return NextResponse.next();
  }

  // login อยู่แล้ว แต่ดันเปิดหน้า /login ซ้ำ — พาไปหน้าแรกของระบบเลย ไม่ต้อง login ซ้ำ
  if (pathname === "/login" && session) {
    return NextResponse.redirect(new URL("/owner/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/owner/:path*", "/login"],
};
