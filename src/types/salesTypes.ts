// ==============================================
// Shared types สำหรับหน้ารายงานยอดขาย
// ข้อมูลจริงถูกประกอบขึ้นโดย src/app/owner/reports/useSalesTransactions.ts
// จาก Orders/Preorders + OrderItems/PreorderItems ในฐานข้อมูลจริง
// ==============================================

export type Channel   = "online" | "walkin";
export type Period    = "day" | "week" | "month";
export type PeriodTab = "7days" | "30days" | "3months" | "custom";

export interface SaleTransaction {
  id:          string;
  date:        string;          // ISO string
  orderId:     string;
  customerName:string;
  productName: string;
  productEmoji:string;
  category:    string;
  qty:         number;
  unitPrice:   number;
  revenue:     number;
  cost:        number;          // มาจากต้นทุนสูตร (estimated_cost_per_batch/yield_qty) ถ้าสินค้านั้นมีสูตรผูกไว้ ไม่งั้น = 0
  profit:      number;
  channel:     Channel;         // ประมาณจาก order_type: takeaway → walkin, delivery → online
  status:      "completed" | "refunded";
  source:      "order" | "preorder";
}

export interface DailyStat {
  date:         string;         // "2024-06-19"
  revenue:      number;
  cost:         number;
  profit:       number;
  orders:       number;
  onlineRev:    number;
  walkinRev:    number;
}

export interface ProductStat {
  productId:   string;
  name:        string;
  emoji:       string;
  category:    string;
  qty:         number;
  revenue:     number;
  cost:        number;
  profit:      number;
  margin:      number;          // %
  onlineQty:   number;
  walkinQty:   number;
}

// --- Config ---
export const CHANNEL_CONFIG: Record<Channel, { label: string; color: string; bg: string }> = {
  online: { label: "ออนไลน์", color: "#1d4ed8", bg: "#dbeafe" },
  walkin: { label: "หน้าร้าน", color: "#7c3aed", bg: "#ede9fe" },
};

export const CATEGORY_COLORS: Record<string, string> = {
  "เค้กชิ้น":  "#f43f5e",
  "เค้กปอนด์": "#8b5cf6",
  "คัพเค้ก":   "#f59e0b",
  "ขนมปัง":    "#22c55e",
  "ซาวโดว์":   "#0ea5e9",
};

// --- Helpers ---
export function fmtBaht(n: number): string {
  return "฿" + n.toLocaleString("th-TH", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}
export function fmtPct(n: number): string { return n.toFixed(1) + "%"; }
export function marginColor(m: number): string {
  if (m >= 40) return "#15803d";
  if (m >= 20) return "#b45309";
  return "#dc2626";
}
