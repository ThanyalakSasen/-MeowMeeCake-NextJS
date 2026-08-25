"use client";

import Link from "next/link";

export default function AccessDeniedPage() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="w-full max-w-sm text-center">
        <div className="w-16 h-16 mx-auto rounded-full bg-red-50 flex items-center justify-center mb-4">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-red-500" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <line x1="4.9" y1="4.9" x2="19.1" y2="19.1" />
          </svg>
        </div>
        <h1 className="text-base font-semibold text-brown-800">ไม่มีสิทธิ์เข้าถึงหน้านี้</h1>
        <p className="text-xs text-slate-400 mt-1.5">
          บัญชีของคุณยังไม่ได้รับสิทธิ์เข้าถึงเมนูนี้ กรุณาติดต่อเจ้าของร้านหรือผู้ดูแลระบบ
          เพื่อขอสิทธิ์ที่หน้า &quot;จัดการสิทธิ์การเข้าถึง&quot;
        </p>
        <Link
          href="/owner/dashboard"
          className="inline-block mt-5 px-4 py-2 text-xs font-medium text-white bg-brown-800 rounded-lg hover:bg-brown-900 transition-all"
        >
          กลับหน้าแดชบอร์ด
        </Link>
      </div>
    </div>
  );
}
