// ==============================================
// Export ตาราง/รายการเป็นไฟล์ CSV (เปิดด้วย Excel ได้ทันที) — ใช้ร่วมกันทุกหน้าที่มีปุ่ม Export
// อ้างอิงจาก implementation เดิมที่ src/app/owner/ingredients/ingredientStock/page.tsx
// ==============================================

export type ExportCell = string | number | null | undefined;

/**
 * บังคับให้ Excel มองค่านี้เป็น "ข้อความ" เสมอ ห้ามตีความเป็นวันที่/ตัวเลขแล้วแปลงเอง
 * ใช้กับคอลัมน์วันที่/เวลาที่ format มาเป็น string แบบ DD/MM/YYYY หรือ HH:mm อยู่แล้ว —
 * ปกติ Excel จะเดาว่าเป็นวันที่/เวลาแล้วแปลงเป็นเลข serial ให้เอง พอคอลัมน์แคบเกินก็โชว์เป็น "#####"
 * แทนที่จะโชว์ค่าจริง (แม้ข้อมูลจริงจะยังอยู่ครบ แค่จอแสดงผลไม่พอ) — ใส่ ="..." ให้ Excel/Sheets
 * ตีความเป็นสูตรที่คืนค่าข้อความตรงตัว ซึ่งจะไม่ถูกแปลงเป็นตัวเลขอีก จึงไม่มีปัญหา ##### อีกต่อไป
 */
export function forceText(value: string): string {
  return `="${value}"`;
}

/**
 * สร้างและดาวน์โหลดไฟล์ CSV จาก headers + rows ที่กำหนด
 * - ครอบทุกเซลล์ด้วย double quote และ escape quote ซ้อนให้ปลอดภัยกับข้อมูลที่มีจุลภาค/ขึ้นบรรทัดใหม่
 * - เติม UTF-8 BOM ไว้หน้าไฟล์ เพื่อให้ Excel เปิดแล้วอ่านภาษาไทยถูกต้อง (ไม่งั้นจะเพี้ยนเป็นอักขระมั่ว)
 */
export function exportToCsv(filename: string, headers: string[], rows: ExportCell[][]): void {
  const escapeCell = (cell: ExportCell) => `"${String(cell ?? "").replace(/"/g, '""')}"`;
  const csvContent = [headers, ...rows]
    .map((row) => row.map(escapeCell).join(","))
    .join("\r\n");

  const bom = String.fromCharCode(0xfeff);
  const blob = new Blob([bom + csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.toLowerCase().endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
