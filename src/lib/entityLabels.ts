// ==============================================
// ชื่อเรียกภาษาไทยของแต่ละ Mongoose model (ตรงกับ modelName จริง)
// ใช้ร่วมกันระหว่าง:
//  - server: createCrudController.ts (เขียนข้อความ action ของ audit log)
//  - client: employees/userLog/page.tsx (แสดงป้ายชื่อในตาราง/รายละเอียด)
// ==============================================

export const ENTITY_LABELS_TH: Record<string, string> = {
  Products: "สินค้า",
  ProductVariants: "ตัวเลือกสินค้า",
  ProductOptions: "ออปชันสินค้า",
  ProductCategories: "หมวดหมู่สินค้า",
  Orders: "คำสั่งซื้อ",
  OrderItems: "รายการคำสั่งซื้อ",
  Preorders: "พรีออเดอร์",
  PreorderItems: "รายการพรีออเดอร์",
  PreorderRounds: "รอบพรีออเดอร์",
  PreorderRoundItems: "รายการรอบพรีออเดอร์",
  Payments: "การชำระเงิน",
  Ingredients: "วัตถุดิบ",
  IngredientCategory: "หมวดหมู่วัตถุดิบ",
  IngredientTransactions: "รายการเบิก/รับวัตถุดิบ",
  Recipes: "สูตร",
  Components: "สูตรย่อย",
  ComponentCategory: "หมวดหมู่สูตรย่อย",
  ProductionOrders: "ใบสั่งผลิต",
  ProductionItems: "รายการใบสั่งผลิต",
  Users: "ผู้ใช้งาน/พนักงาน",
  Roles: "ตำแหน่ง (Role)",
  Permissions: "สิทธิ์การเข้าถึง",
  Promotions: "โปรโมชัน/คูปอง",
  PromotionUsages: "การใช้โปรโมชัน",
  Bundles: "แพ็กเกจสินค้า",
  Banners: "แบนเนอร์",
  Expenses: "ค่าใช้จ่าย",
  Notifications: "การแจ้งเตือน",
  Reviews: "รีวิวลูกค้า",
  Addresses: "ที่อยู่จัดส่ง",
  Carts: "ตะกร้าสินค้า",
  CartItems: "รายการในตะกร้า",
  Units: "หน่วยนับ",
  Aspects: "แง่มุม (วิเคราะห์รีวิว)",
  SemanticTerms: "คำศัพท์เชิงความหมาย",
  SentimentResults: "ผลวิเคราะห์ความรู้สึก",
};

export function entityLabelTh(entity: string | null | undefined): string {
  if (!entity) return "ข้อมูล";
  return ENTITY_LABELS_TH[entity] ?? entity;
}

export const ACTION_VERB_TH: Record<"CREATE" | "UPDATE" | "DELETE", string> = {
  CREATE: "เพิ่ม",
  UPDATE: "แก้ไข",
  DELETE: "ลบ",
};
