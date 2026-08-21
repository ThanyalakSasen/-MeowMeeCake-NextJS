// ==============================================
// Helper ตรวจสอบว่าหน่วยนับ (Unit) ใช้กับ "วัตถุดิบ" หรือ "สินค้า" ได้หรือไม่
// อ้างอิงจาก unitModel.ts — field usage_context (["Ingredient"|"Product"|"Both"])
// ทนทานต่อค่าเก่าที่หลงเหลือจากก่อนแก้ schema (เช่น ["ingredients"] ตัวเล็ก/พหูพจน์)
// ==============================================

export function isIngredientUnit(usageContext: string[] | undefined | null): boolean {
  return (usageContext ?? []).some((c) => /ingredient|both/i.test(c));
}

export function isProductUnit(usageContext: string[] | undefined | null): boolean {
  return (usageContext ?? []).some((c) => /product|both/i.test(c));
}

export const UNIT_TYPE_LABELS: Record<string, string> = {
  IngredientWeight: "น้ำหนักวัตถุดิบ",
  IngredientVolume: "ปริมาตรวัตถุดิบ",
  ProductWeight: "น้ำหนักสินค้า",
  ProductVolume: "ปริมาตรสินค้า",
  ProductCount: "จำนวนชิ้นสินค้า",
  Package: "หน่วยบรรจุ (กล่อง/ถุง/แพ็ค)",
  Sheet: "แผ่น",
  Tray: "ถาด",
  Slice: "ชิ้นที่ตัดแบ่ง",
  Piece: "ชิ้นทั่วไป",
  Custom: "หน่วยเฉพาะกิจ",
};

export const UNIT_TYPE_OPTIONS = Object.entries(UNIT_TYPE_LABELS).map(([value, label]) => ({ value, label }));
