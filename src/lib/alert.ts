// ─────────────────────────────────────────────────────────────
// src/lib/alert.ts
// Popup แจ้งเตือน/ยืนยัน กลาง — ใช้ sweetalert2 แทน antd message/Modal.confirm/
// window.confirm ทั่วทั้งโปรเจกต์ ให้หน้าตาเป็นแบบเดียวกันหมด (ดู formShared.tsx
// ที่เริ่มใช้ sweetalert2 ไว้ก่อนแล้วสำหรับหน้าสินค้า — ไฟล์นี้รวบเป็น API กลาง)
// ─────────────────────────────────────────────────────────────
import Swal from "sweetalert2";

type ToastIcon = "success" | "error" | "warning" | "info";

// แจ้งผลสั้นๆ มุมขวาบน หายเองอัตโนมัติ — แทนพฤติกรรมเดิมของ antd message.success/error/warning/info
function toast(icon: ToastIcon, text: string) {
  return Swal.fire({
    icon,
    text,
    toast: true,
    position: "top-end",
    showConfirmButton: false,
    timer: icon === "error" ? 3500 : 2500,
    timerProgressBar: true,
  });
}

/** แทน antd message.success/error/warning/info — เรียกใช้แบบเดิมได้เลย เช่น alert.success("บันทึกแล้ว") */
export const alert = {
  success: (text: string) => toast("success", text),
  error: (text: string) => toast("error", text),
  warning: (text: string) => toast("warning", text),
  info: (text: string) => toast("info", text),
};

/**
 * แทน window.confirm(...) / antd Modal.confirm(...) — popup ถามยืนยันกลางจอ
 * คืนค่า true เมื่อกดยืนยัน, false เมื่อกดยกเลิก/ปิดหน้าต่าง (ใช้ await ได้เลย)
 */
export async function confirmAlert(
  text: string,
  opts?: { title?: string; confirmText?: string; cancelText?: string; danger?: boolean }
): Promise<boolean> {
  const result = await Swal.fire({
    icon: "warning",
    title: opts?.title ?? "ยืนยันการทำรายการ",
    text,
    showCancelButton: true,
    confirmButtonText: opts?.confirmText ?? "ยืนยัน",
    cancelButtonText: opts?.cancelText ?? "ยกเลิก",
    confirmButtonColor: opts?.danger ? "#dc2626" : "#1e293b",
    reverseButtons: true,
  });
  return result.isConfirmed;
}
