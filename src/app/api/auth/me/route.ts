// ─────────────────────────────────────────────────────────────
// src/app/api/auth/me/route.ts
// GET /api/auth/me — ให้ client-side อ่านได้ว่าตอนนี้ login เป็นใคร
// (session cookie เป็น httpOnly เจตนาให้ JS ฝั่ง client อ่านตรงๆ ไม่ได้ ต้องผ่าน route นี้)
// ─────────────────────────────────────────────────────────────
import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";
import dbConnect from "@/lib/dbConnect";
import Role from "@/models/roleModel";
import { getFullMenuAccessMap } from "@/lib/menuAccess";

export async function GET(req: NextRequest) {
  const session = verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ data: null }, { status: 401 });
  }

  let roleName = "";
  try {
    await dbConnect();
    const role = await Role.findById(session.roleId).lean<{ role_name?: string } | null>();
    roleName = role?.role_name ?? "";
  } catch {
    // เงียบไว้ — ชื่อ role ไม่ใช่ข้อมูลสำคัญขั้นบล็อกการแสดงผล ยังไงก็ยัง login อยู่
  }

  // ใช้ filter เมนู/ปุ่ม sidebar ฝั่ง client เท่านั้น (UX) — ตัวเช็คสิทธิ์จริงที่บล็อกหน้า/API อยู่ที่
  // proxy.ts (view) และ createCrudController (create/update/delete)
  const menuAccess = await getFullMenuAccessMap(session.roleId, session.roleType);

  return NextResponse.json({
    data: {
      id: session.userId,
      email: session.email,
      fullname: session.fullname,
      roleId: session.roleId,
      roleName,
      menuAccess,
    },
  });
}
