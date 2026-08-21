// ==============================================
// Shared types และ status flow — ใช้ร่วมกันระหว่างหน้าจัดการคำสั่งซื้อ
// อ้างอิงตรงตาม src/models/orderModel.ts และ src/models/preorderModel.ts
// (ออเดอร์พร้อมขาย → collection Orders, พรีออเดอร์ → collection Preorders
//  ทั้งสอง collection ใช้ enum เดียวกันทั้ง order_status และ payment_status)
// ==============================================

export type OrderType = "ready" | "preorder";

// --- Status flow ---
// pending → confirmed → preparing → ready → completed (ยกเลิกได้ทุกจุดก่อนถึง completed)
// ใช้ flow เดียวกันทั้งออเดอร์พร้อมขายและพรีออเดอร์ ตรงตาม order_status enum จริง

export type OrderStatus = "pending" | "confirmed" | "preparing" | "ready" | "completed" | "cancelled";

export const STATUS_FLOW: OrderStatus[] = ["pending", "confirmed", "preparing", "ready", "completed"];

export const STATUS_CONFIG: Record<OrderStatus, { label: string; color: string; antColor: string }> = {
  pending:    { label: "รอยืนยัน",     color: "#b45309", antColor: "warning"    },
  confirmed:  { label: "ยืนยันแล้ว",   color: "#1d4ed8", antColor: "processing" },
  preparing:  { label: "กำลังเตรียม",  color: "#7c3aed", antColor: "purple"     },
  ready:      { label: "พร้อมส่งมอบ",  color: "#c2410c", antColor: "orange"     },
  completed:  { label: "สำเร็จ",       color: "#15803d", antColor: "success"    },
  cancelled:  { label: "ยกเลิก",       color: "#dc2626", antColor: "error"      },
};

// --- สถานะการชำระเงิน ---
// สำคัญมากสำหรับพรีออเดอร์ เพราะปกติต้องให้ลูกค้าชำระเงิน (มัดจำ/เต็มจำนวน) ก่อนถึงจะเริ่มผลิตได้
// ตรงกับ payment_status ใน src/models/orderModel.ts และ preorderModel.ts

export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";

export const PAYMENT_STATUS_CONFIG: Record<PaymentStatus, { label: string; color: string; antColor: string }> = {
  pending:  { label: "รอชำระเงิน",     color: "#b45309", antColor: "warning" },
  paid:     { label: "ชำระแล้ว",       color: "#15803d", antColor: "success" },
  failed:   { label: "ชำระไม่สำเร็จ",   color: "#dc2626", antColor: "error"   },
  refunded: { label: "คืนเงินแล้ว",     color: "#475569", antColor: "default" },
};

// --- Order interface (ใช้แสดงผลทั้ง 2 แท็บ — พร้อมขาย/พรีออเดอร์) ---

export interface OrderItem {
  name: string;
  qty: number;
}

export interface Order {
  id: string;
  orderNo: string;
  createdAt: string;
  /** _id ของผู้ใช้ที่สั่ง — เก็บไว้ใช้สร้าง payment record ใหม่เมื่อยังไม่มี */
  userId: string;
  customerName: string;
  customerPhone: string;
  items: OrderItem[];
  type: OrderType;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentId?: string | null;
  /** ลิงก์/data URI ของสลิปโอนเงินที่ลูกค้าแนบมา — null/undefined = ยังไม่ได้แนบ */
  paymentSlipUrl?: string | null;
  /** เวลาที่เจ้าของร้านตรวจสอบสลิปแล้ว — null/undefined = ยังไม่ได้ตรวจสอบ */
  paymentVerifiedAt?: string | null;
  dueDate: string;
  /** เฉพาะพรีออเดอร์ — จำนวนวันจากวันสั่งถึงวันนัดรับของรอบพรีออเดอร์ */
  leadTimeDays?: number;
}

// --- Helpers ---

export function getStatusFlow(_type: OrderType): OrderStatus[] {
  return STATUS_FLOW;
}

export function getNextStatus(order: Order): OrderStatus | null {
  const idx = STATUS_FLOW.indexOf(order.status as never);
  if (idx === -1 || idx === STATUS_FLOW.length - 1) return null;
  return STATUS_FLOW[idx + 1];
}

export function isFinalStatus(status: OrderStatus): boolean {
  return status === "completed" || status === "cancelled";
}

export function formatCurrency(n: number): string {
  return `฿${n.toLocaleString()}`;
}
