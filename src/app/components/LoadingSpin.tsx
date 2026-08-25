"use client";

// ─────────────────────────────────────────────────────────────
// src/app/components/LoadingSpin.tsx
// ตัวแสดงสถานะ "กำลังโหลดข้อมูล..." กลาง — ใช้แทนข้อความ loading เปล่าๆ ที่กระจาย
// อยู่ทั่วทุกหน้า /owner/* ให้เป็นแบบเดียวกันหมด (ไอคอนหมุน + ข้อความ)
// ─────────────────────────────────────────────────────────────
import { Spin } from "antd";

export default function LoadingSpin({
  text = "กำลังโหลดข้อมูล...",
  className = "py-16",
}: {
  text?: string;
  className?: string;
}) {
  return (
    <div className={`${className} flex flex-col items-center justify-center gap-2.5 text-sm text-slate-400`}>
      <Spin size="large" />
      <span>{text}</span>
    </div>
  );
}
