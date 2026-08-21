// ==============================================
// Helper สำหรับแยกโปรโมชั่น "หน้าร้าน" (instore) กับ "ออนไลน์" (online)
// และคำนวณส่วนลดจริง — ใช้ร่วมกันระหว่างหน้าจัดการคูปองกับหน้าคำสั่งซื้อหน้าร้าน (POS)
// อ้างอิงจาก promotionModel.ts — field applicable_channels
// ==============================================

export type PromotionChannel = "online" | "instore";

export const CHANNEL_LABEL_TH: Record<PromotionChannel, string> = {
  online: "ออนไลน์",
  instore: "หน้าร้าน",
};

export function isInstoreChannel(channels: string[] | undefined | null): boolean {
  return (channels ?? []).includes("instore");
}

export function isOnlineChannel(channels: string[] | undefined | null): boolean {
  return (channels ?? []).includes("online");
}

export interface PromotionValidityInput {
  is_active?: boolean;
  start_date?: string | null;
  end_date?: string | null;
  usage_limit?: number | null;
  used_count?: number;
}

/** เช็คว่าโปรโมชั่นนี้ใช้ได้ ณ ตอนนี้หรือไม่ (เปิดใช้งาน + อยู่ในช่วงวันที่ + ยังไม่เต็มโควตา) */
export function isPromotionCurrentlyValid(promo: PromotionValidityInput): boolean {
  if (promo.is_active === false) return false;
  const now = new Date();
  if (promo.start_date && new Date(promo.start_date) > now) return false;
  if (promo.end_date && new Date(promo.end_date) < now) return false;
  if (promo.usage_limit != null && (promo.used_count ?? 0) >= promo.usage_limit) return false;
  return true;
}

export interface PromotionCalcInput {
  discount_type: "Percentage" | "Amount" | "FreeShipping";
  discount_value: number;
  min_order_amount?: number | null;
  max_discount_amount?: number | null;
}

/** คำนวณส่วนลดที่แท้จริงจากยอดขาย (บาท) — ไม่เกินยอดขาย ไม่ต่ำกว่า 0 */
export function calcPromotionDiscount(promo: PromotionCalcInput, subtotal: number): number {
  if (promo.min_order_amount && subtotal < promo.min_order_amount) return 0;
  if (promo.discount_type === "Percentage") {
    let d = subtotal * (promo.discount_value / 100);
    if (promo.max_discount_amount) d = Math.min(d, promo.max_discount_amount);
    return Math.min(Math.max(d, 0), subtotal);
  }
  if (promo.discount_type === "Amount") {
    return Math.min(Math.max(promo.discount_value, 0), subtotal);
  }
  return 0; // FreeShipping ไม่มีผลกับยอดสินค้าโดยตรง (หน้าร้านไม่มีค่าส่งอยู่แล้ว)
}
