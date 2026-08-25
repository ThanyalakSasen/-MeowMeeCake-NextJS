import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

// พนักงาน (Employee) กับเจ้าของร้าน (Owner) ใช้แอป /owner/* ร่วมกันแอปเดียว — ไม่ได้แยก
// เป็น /employee/* อีกชุด เพราะระบบสิทธิ์ (Permissions ต่อ role: can_view/create/update/delete)
// ทำหน้าที่กรองเมนู/ปุ่มให้เหมาะกับแต่ละ role อยู่แล้ว (ดู src/lib/menuKeys.ts, src/proxy.ts)
// เก็บ branch เดิมไว้เป็น comment เผื่ออนาคตอยากแยกเป็นแอปพนักงานจริงๆ (UI/ฟีเจอร์ต่างจาก
// owner ไปเลย ไม่ใช่แค่ซ่อนปุ่มตามสิทธิ์) — ตอนนั้นต้องสร้างหน้าใน src/app/employee/ ใหม่ทั้งชุดด้วย
//
//   if (session.roleType?.toLowerCase() === "employee") redirect("/employee/dashboard");
//
export default async function Home() {
  const cookieStore = await cookies();
  const session = verifySession(cookieStore.get(SESSION_COOKIE)?.value);

  redirect(session ? "/owner/dashboard" : "/login");
}
