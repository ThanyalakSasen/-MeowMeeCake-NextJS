// ─────────────────────────────────────────────────────────────
// src/app/api/auth/login/route.ts
// POST /api/auth/login — ตรวจอีเมล/รหัสผ่านจริงกับ Users แล้วออก session cookie
// (แทน ActorSwitcher เดิมที่แค่ "เลือกสวมบทบาท" โดยไม่ตรวจอะไรเลย)
// ─────────────────────────────────────────────────────────────
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import dbConnect from "@/lib/dbConnect";
import User from "@/models/userModel";
import Role from "@/models/roleModel";
import { signSession, setSessionCookie } from "@/lib/session";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;
const GENERIC_ERROR = "อีเมลหรือรหัสผ่านไม่ถูกต้อง"; // ข้อความเดียวกันทุกกรณี กันเดาว่าอีเมลมีอยู่จริงไหม

interface UserDoc {
  _id: string;
  email: string;
  password: string | null;
  user_fullname: string;
  auth_provider: "local" | "google";
  role_id: string;
  is_active: boolean;
  deleted_at: string | null;
  failed_login_attempts: number;
  lockout_until: string | null;
}

export async function POST(req: NextRequest) {
  try {
    await dbConnect();
    const { email, password } = await req.json();
    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
      return NextResponse.json({ message: "กรุณากรอกอีเมลและรหัสผ่าน" }, { status: 400 });
    }

    const user = (await User.findOne({
      email: email.trim().toLowerCase(),
      deleted_at: null,
    })) as unknown as (UserDoc & { save: () => Promise<unknown> }) | null;

    if (!user || user.auth_provider !== "local" || !user.password) {
      return NextResponse.json({ message: GENERIC_ERROR }, { status: 401 });
    }
    if (!user.is_active) {
      return NextResponse.json({ message: "บัญชีนี้ถูกปิดใช้งาน กรุณาติดต่อเจ้าของร้าน" }, { status: 403 });
    }
    if (user.lockout_until && new Date(user.lockout_until) > new Date()) {
      const mins = Math.ceil((new Date(user.lockout_until).getTime() - Date.now()) / 60000);
      return NextResponse.json(
        { message: `เข้าสู่ระบบผิดหลายครั้งเกินไป กรุณารออีก ${mins} นาทีแล้วลองใหม่` },
        { status: 429 }
      );
    }

    const isHashed = /^\$2[aby]\$/.test(user.password);
    const passwordOk = isHashed
      ? await bcrypt.compare(password, user.password)
      : password === user.password; // ผู้ใช้เก่าที่ยังไม่เคย login ผ่าน hook ใหม่ (plaintext ค้างจากก่อนหน้านี้)

    if (!passwordOk) {
      const attempts = (user.failed_login_attempts ?? 0) + 1;
      await User.updateOne(
        { _id: user._id },
        {
          failed_login_attempts: attempts,
          lockout_until: attempts >= MAX_FAILED_ATTEMPTS
            ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000)
            : null,
        }
      );
      return NextResponse.json({ message: GENERIC_ERROR }, { status: 401 });
    }

    // เฉพาะบัญชีที่ไม่ใช่ลูกค้าเท่านั้นที่เข้าระบบจัดการร้านฝั่งนี้ได้
    const role = await Role.findById(user.role_id).lean<{ role_type?: string } | null>();
    if (role?.role_type?.toLowerCase() === "customer") {
      return NextResponse.json({ message: "บัญชีนี้ไม่มีสิทธิ์เข้าระบบจัดการร้าน" }, { status: 403 });
    }

    // ผ่านแล้ว — รีเซ็ตตัวนับ + อัปเกรด password เดิมที่ยังเป็น plaintext ให้เป็น bcrypt hash แบบเนียนๆ
    user.failed_login_attempts = 0;
    (user as unknown as { lockout_until: Date | null }).lockout_until = null;
    (user as unknown as { last_login_at: Date }).last_login_at = new Date();
    if (!isHashed) (user as unknown as { password: string }).password = password; // pre("save") hook จะ hash ให้เอง
    await user.save();

    const token = signSession({
      userId: String(user._id),
      roleId: String(user.role_id),
      roleType: role?.role_type ?? "",
      email: user.email,
      fullname: user.user_fullname,
    });

    const res = NextResponse.json({
      data: { id: user._id, email: user.email, fullname: user.user_fullname, roleId: user.role_id },
    });
    setSessionCookie(res, token);
    return res;
  } catch (err) {
    console.error("POST /api/auth/login:", err);
    return NextResponse.json({ message: "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่" }, { status: 500 });
  }
}
