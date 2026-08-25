// ─────────────────────────────────────────────────────────────
// src/app/api/reports/order-in-store/route.ts
// รวม endpoint เดียวสำหรับหน้า "คำสั่งซื้อหน้าร้าน" (OrderInStore) — เดิมหน้านี้ยิง 9 เส้นแยก
// (products, product-categories, orders, order-items, payments, users, roles, promotions,
// bundles) พร้อมกันตอนโหลดหน้า ทำให้ต้องรอ round-trip 9 ครั้ง — ย้าย join/กรองทั้งหมดมาทำที่นี่
// ครั้งเดียว ส่งกลับเฉพาะรูปทรงข้อมูลที่หน้าจอใช้จริงเลย (ไม่ต้อง map ซ้ำฝั่ง client อีก)
//
// หมายเหตุสำคัญ: จงใจไม่ join product_img (base64 หนัก) เข้ามาด้วย — catalog ที่ส่งกลับมี
// imageUrl: null เสมอ แล้วให้หน้าเว็บโหลดรูปทีละชิ้นแบบ progressive ต่อหลังจากนี้เหมือนเดิม
// (ดู useEffect ที่ 2 ใน OrderInStore/page.tsx) กันไม่ให้ endpoint นี้กลับไปหนักเหมือนเดิม
// ─────────────────────────────────────────────────────────────
import { NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import Product from "@/models/productModel";
import ProductCategory from "@/models/productCategoryModel";
import Order from "@/models/orderModel";
import OrderItem from "@/models/orderItemModel";
import Payment from "@/models/paymentModel";
import User from "@/models/userModel";
import Role from "@/models/roleModel";
import Promotion from "@/models/promotionModel";
import Bundle from "@/models/bundleModel";
import { isPromotionCurrentlyValid } from "@/lib/promotionChannel";

// เลียนแบบ emoji/gradient สินค้าเหมือนที่เคยคำนวณฝั่ง client (ดู OrderInStore/page.tsx เดิม)
// — deterministic จาก id/หมวดหมู่ ไม่ได้เก็บใน DB จริง
const GRADIENTS: [string, string][] = [
  ["#fce7f3", "#f9a8d4"], ["#dbeafe", "#93c5fd"], ["#d1fae5", "#6ee7b7"],
  ["#fef9c3", "#fcd34d"], ["#fef3c7", "#fde68a"], ["#ede9fe", "#c4b5fd"],
];
function hashStr(s: string): number {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}
function emojiFor(category: string): string {
  if (category.includes("ขนมปัง") || category.includes("ซาวโดว์")) return "🍞";
  if (category.includes("คัพเค้ก")) return "🧁";
  if (category.includes("เค้ก")) return "🎂";
  return "🍰";
}

interface RawProduct {
  _id: unknown; product_name_th: string; category_id: unknown;
  product_price: number; product_stock_quantity: number | null;
}
interface RawOrder {
  _id: unknown; order_no: string; created_at: Date; order_status: string;
  subtotal: number; discount_amount: number; total_amount: number; user_id: unknown;
  delivery_address?: { recipient_name?: string } | null;
}
interface RawOrderItem {
  order_id: unknown; product_snapshot: { product_name_th: string };
  quantity: number; unit_price: number;
}
interface RawPayment { order_id: unknown; promptpay_ref: string | null }

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Internal server error";
}

export async function GET() {
  try {
    await dbConnect();

    const [products, categories, orders, promotions, bundles, customerRole] = await Promise.all([
      Product.find({ deleted_at: null, product_type: "ready" })
        .select("product_name_th category_id product_price product_stock_quantity")
        .lean<RawProduct[]>(),
      ProductCategory.find({ deleted_at: null }).select("product_category_name").lean<
        { _id: unknown; product_category_name: string }[]
      >(),
      Order.find({ deleted_at: null, order_type: "takeaway" })
        .select("order_no created_at order_status subtotal discount_amount total_amount user_id delivery_address")
        .sort({ created_at: -1 })
        .lean<RawOrder[]>(),
      Promotion.find({ deleted_at: null, is_active: true, applicable_channels: "instore" })
        .select("promotion_code promotion_name discount_type discount_value min_order_amount max_discount_amount start_date end_date usage_limit used_count")
        .lean(),
      Bundle.find({ deleted_at: null, is_active: true })
        .select("name tagline items original_price bundle_price end_date sold_count gradient_from gradient_to")
        .lean(),
      Role.findOne({ role_type: { $regex: /^customer$/i } }).select("_id").lean<{ _id: unknown } | null>(),
    ]);

    const orderIds = orders.map((o) => o._id);
    const userIds = [...new Set(orders.map((o) => String(o.user_id)))];

    const [orderItems, payments, users, walkInCustomer, fallbackUser] = await Promise.all([
      OrderItem.find({ deleted_at: null, order_id: { $in: orderIds } })
        .select("order_id product_snapshot.product_name_th quantity unit_price")
        .lean<RawOrderItem[]>(),
      Payment.find({ deleted_at: null, order_id: { $in: orderIds } })
        .select("order_id promptpay_ref")
        .lean<RawPayment[]>(),
      User.find({ _id: { $in: userIds } }).select("email").lean<{ _id: unknown; email?: string }[]>(),
      customerRole
        ? User.findOne({ role_id: customerRole._id, deleted_at: null, is_active: true }).select("_id").lean<{ _id: unknown } | null>()
        : Promise.resolve(null),
      User.findOne({ deleted_at: null, is_active: true }).select("_id").lean<{ _id: unknown } | null>(),
    ]);

    // --- catalog: สินค้าพร้อมขาย + หมวดหมู่ (ไม่รวมรูป — โหลดทีหลังแบบ progressive) ---
    const catMap = new Map(categories.map((c) => [String(c._id), c.product_category_name]));
    const catalog = products.map((p) => {
      const category = catMap.get(String(p.category_id)) ?? "อื่นๆ";
      return {
        id: String(p._id),
        name: p.product_name_th,
        category,
        price: p.product_price,
        unit: "ชิ้น",
        emoji: emojiFor(category),
        gradient: GRADIENTS[hashStr(String(p._id)) % GRADIENTS.length],
        stock: p.product_stock_quantity ?? 0,
        imageUrl: null as string | null,
      };
    });

    // --- ประวัติคำสั่งซื้อหน้าร้าน (order_type: takeaway) ---
    const userMap = new Map(users.map((u) => [String(u._id), u.email]));
    const paymentByOrder = new Map(payments.map((p) => [String(p.order_id), p]));
    const itemsByOrder = new Map<string, { name: string; qty: number; unit: string; price: number }[]>();
    for (const it of orderItems) {
      const key = String(it.order_id);
      itemsByOrder.set(key, [
        ...(itemsByOrder.get(key) ?? []),
        { name: it.product_snapshot.product_name_th, qty: it.quantity, unit: "ชิ้น", price: it.unit_price },
      ]);
    }
    const ordersOut = orders.map((o) => {
      const payment = paymentByOrder.get(String(o._id));
      return {
        id: String(o._id),
        orderNo: o.order_no,
        createdAt: o.created_at.toISOString(),
        customerName: o.delivery_address?.recipient_name ?? userMap.get(String(o.user_id)) ?? "ลูกค้าหน้าร้าน",
        items: itemsByOrder.get(String(o._id)) ?? [],
        subtotal: o.subtotal,
        discount: o.discount_amount,
        totalAmount: o.total_amount,
        // Payment model ไม่มี field แยกเก็บวิธีชำระ — ใช้ promptpay_ref เป็นตัวบ่งชี้ว่าจ่ายผ่าน QR
        paymentMethod: payment?.promptpay_ref ? "qr" : "cash",
        status: o.order_status === "cancelled" ? "cancelled" : "completed",
        cashier: "พนักงานขาย",
      };
    });

    // --- โปรโมชัน/แพ็กเกจที่ใช้ได้ตอนนี้ ---
    const promotionsOut = (promotions as unknown as {
      _id: unknown; promotion_code: string; promotion_name: string;
      discount_type: "Percentage" | "Amount" | "FreeShipping"; discount_value: number;
      min_order_amount?: number | null; max_discount_amount?: number | null;
      start_date?: Date | null; end_date?: Date | null; usage_limit?: number | null; used_count?: number;
    }[])
      .filter((p) => isPromotionCurrentlyValid({
        is_active: true,
        start_date: p.start_date?.toISOString() ?? null,
        end_date: p.end_date?.toISOString() ?? null,
        usage_limit: p.usage_limit,
        used_count: p.used_count,
      }))
      .map((p) => ({
        id: String(p._id), code: p.promotion_code, name: p.promotion_name,
        discount_type: p.discount_type, discount_value: p.discount_value,
        min_order_amount: p.min_order_amount ?? null, max_discount_amount: p.max_discount_amount ?? null,
        used_count: p.used_count ?? 0,
      }));

    const bundlesOut = (bundles as unknown as {
      _id: unknown; name: string; tagline?: string;
      items: { product_id: unknown; name: string; unit_price: number; qty: number }[];
      original_price: number; bundle_price: number; end_date?: Date | null;
      sold_count?: number; gradient_from?: string; gradient_to?: string;
    }[])
      .filter((b) => (!b.end_date || b.end_date > new Date()) && b.items.length > 0)
      .map((b) => ({
        id: String(b._id), name: b.name, tagline: b.tagline ?? "",
        items: b.items.map((it) => ({ productId: String(it.product_id), name: it.name, unitPrice: it.unit_price, qty: it.qty })),
        originalPrice: b.original_price, bundlePrice: b.bundle_price,
        gradientFrom: b.gradient_from ?? "#f9a8d4", gradientTo: b.gradient_to ?? "#c084fc",
        soldCount: b.sold_count ?? 0,
      }));

    const walkInUserId = String((walkInCustomer ?? fallbackUser)?._id ?? "") || null;

    return NextResponse.json({
      data: { catalog, orders: ordersOut, promotions: promotionsOut, bundles: bundlesOut, walkInUserId },
    });
  } catch (err) {
    console.error("GET /api/reports/order-in-store:", err);
    return NextResponse.json({ message: errorMessage(err) }, { status: 500 });
  }
}
