"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { alert } from "@/lib/alert";

const inputCls =
  "w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-brown-800 bg-white outline-none placeholder:text-slate-400 focus:border-brown-400 focus:ring-2 focus:ring-brown-100 transition-all";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(json?.message ?? "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่");
        return;
      }
      await alert.success("เข้าสู่ระบบสำเร็จ");
      const next = searchParams.get("next");
      router.replace(next && next.startsWith("/owner") ? next : "/owner/dashboard");
      router.refresh();
    } catch {
      setErrorMsg("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-brown-50 px-4">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-6">
          <div className="w-20 h-20 rounded-full overflow-hidden shadow-sm">
            <Image
              src="/pictures/logoMoewMeeCake.png"
              alt="MeowMee Cake Logo"
              width={80}
              height={80}
              className="w-full h-full object-cover"
            />
          </div>
          <p className="mt-3 text-lg font-semibold text-brown-900">MeowMee Cake</p>
          <p className="text-xs text-slate-400">ระบบจัดการร้าน — เข้าสู่ระบบ</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-xl bg-white border border-slate-100 shadow-sm p-5 flex flex-col gap-3.5"
        >
          <div className="flex flex-col gap-1">
            <label htmlFor="login-email" className="text-xs font-medium text-slate-700">
              อีเมล
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="username"
              className={inputCls}
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="login-password" className="text-xs font-medium text-slate-700">
              รหัสผ่าน
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              className={inputCls}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {errorMsg && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 w-full px-4 py-2 text-sm font-medium text-white bg-brown-800 rounded-lg hover:bg-brown-900 disabled:opacity-60 transition-all"
          >
            {submitting ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
