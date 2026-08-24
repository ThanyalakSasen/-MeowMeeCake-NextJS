// ─────────────────────────────────────────────────────────────
// src/app/api/reports/sales/route.ts
// รวม endpoint เดียวสำหรับ "ธุรกรรมขายจริง" — เดิมหน้ารายงานยอดขาย (reports/sales)
// และหน้าสรุปกำไร-ขาดทุน (finance/summary) ต้องยิง 8 เส้น (orders, preorders,
// order-items, preorder-items, users, products, product-categories, recipes)
// แล้วมา join/กรองกันเองฝั่ง client ทำให้โหลดช้า — ย้าย join ทั้งหมดมาทำที่นี่
// ครั้งเดียว ส่งกลับแค่ SaleTransaction[] ที่หน้าจอใช้จริง (ดู src/types/salesTypes.ts)
//
// นับเฉพาะออเดอร์ที่ order_status = "completed" (ยอดขายจริง) หรือ
// "cancelled" ที่ payment_status = "refunded" (คืนเงินแล้ว — เก็บสถานะไว้แต่ไม่รวมยอด)
// ต้นทุน: ใช้ estimated_cost_per_batch/yield_qty ของสูตรที่ผูกกับสินค้านั้น (ถ้ามี) ไม่งั้น = 0
// ช่องทาง: ประมาณจาก order_type — takeaway → หน้าร้าน, delivery → ออนไลน์
//
// หมายเหตุ: เดิม client ดึงผ่าน endpoint ทั่วไปที่จำกัด limit (200/500 รายการ) ทำให้ร้าน
// ที่มีออเดอร์เยอะข้อมูลอาจตกหล่นเงียบๆ — endpoint นี้ query ตรงไม่ผ่าน pagination จึงได้
// ข้อมูลครบทุกรายการที่ deleted_at เป็น null เสมอ
// ─────────────────────────────────────────────────────────────
import { NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import OrderModel from "@/models/orderModel";
import PreorderModel from "@/models/preorderModel";
import OrderItemModel from "@/models/orderItemModel";
import PreorderItemModel from "@/models/preorderItemModel";
import UserModel from "@/models/userModel";
import ProductModel from "@/models/productModel";
import ProductCategoryModel from "@/models/productCategoryModel";
import RecipeModel from "@/models/recipeModel";
import { SaleTransaction, Channel } from "@/types/salesTypes";

interface RawOrder {
  _id: unknown; order_no?: string; preorder_no?: string; user_id: unknown;
  order_type: "delivery" | "takeaway"; order_status: string; payment_status: string;
  created_at: Date;
}
interface RawItem {
  order_id?: unknown; preorder_id?: unknown; product_id: unknown;
  product_snapshot: { product_name_th: string };
  quantity: number; unit_price: number; total_price: number;
}

const EMOJI_POOL = ["🎂", "🧁", "🍰", "🍞", "🫓", "🍪", "🥐", "🍩"];
function hashStr(s: string): number {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Internal server error";
}

export async function GET() {
  try {
    await dbConnect();

    const [orders, preorders, orderItems, preorderItems, users, products, categories, recipes] =
      await Promise.all([
        OrderModel.find({ deleted_at: null })
          .select("order_no user_id order_type order_status payment_status created_at")
          .lean(),
        PreorderModel.find({ deleted_at: null })
          .select("preorder_no user_id order_type order_status payment_status created_at")
          .lean(),
        OrderItemModel.find({ deleted_at: null })
          .select("order_id product_id product_snapshot.product_name_th quantity unit_price total_price")
          .lean(),
        PreorderItemModel.find({ deleted_at: null })
          .select("preorder_id product_id product_snapshot.product_name_th quantity unit_price total_price")
          .lean(),
        UserModel.find({ deleted_at: null }).select("user_fullname").lean(),
        ProductModel.find({ deleted_at: null }).select("category_id").lean(),
        ProductCategoryModel.find({ deleted_at: null }).select("product_category_name").lean(),
        RecipeModel.find({ deleted_at: null }).select("product_id estimated_cost_per_batch yield_qty").lean(),
      ]);

    const allOrders: RawOrder[] = [...(orders as unknown as RawOrder[]), ...(preorders as unknown as RawOrder[])];
    const orderMap = new Map(allOrders.map((o) => [String(o._id), o]));

    const allItems: (RawItem & { source: "order" | "preorder" })[] = [
      ...(orderItems as unknown as RawItem[]).map((it) => ({ ...it, source: "order" as const })),
      ...(preorderItems as unknown as RawItem[]).map((it) => ({
        ...it, order_id: it.preorder_id, source: "preorder" as const,
      })),
    ];

    const userMap = new Map((users as unknown as { _id: unknown; user_fullname: string }[]).map(
      (u) => [String(u._id), u.user_fullname]
    ));

    const productCategoryMap = new Map((products as unknown as { _id: unknown; category_id: unknown }[]).map(
      (p) => [String(p._id), String(p.category_id)]
    ));

    const categoryNameMap = new Map((categories as unknown as { _id: unknown; product_category_name: string }[]).map(
      (c) => [String(c._id), c.product_category_name]
    ));

    const costPerUnitMap = new Map(
      (recipes as unknown as { product_id: unknown; estimated_cost_per_batch: number; yield_qty: number }[])
        .filter((r) => r.yield_qty > 0)
        .map((r) => [String(r.product_id), r.estimated_cost_per_batch / r.yield_qty])
    );

    const txs: SaleTransaction[] = [];
    allItems.forEach((it, idx) => {
      const order = orderMap.get(String(it.order_id));
      if (!order) return;
      const isCompleted = order.order_status === "completed";
      const isRefunded = order.order_status === "cancelled" && order.payment_status === "refunded";
      if (!isCompleted && !isRefunded) return; // ยังไม่ใช่ยอดขายที่เกิดขึ้นจริง — ไม่นับ

      const productId = String(it.product_id);
      const categoryId = productCategoryMap.get(productId);
      const category = categoryId ? (categoryNameMap.get(categoryId) ?? "ไม่ระบุหมวดหมู่") : "ไม่ระบุหมวดหมู่";
      const costPerUnit = costPerUnitMap.get(productId) ?? 0;
      const cost = Math.round(costPerUnit * it.quantity);
      const channel: Channel = order.order_type === "takeaway" ? "walkin" : "online";

      txs.push({
        id: `${order._id}-${idx}`,
        date: order.created_at.toISOString(),
        orderId: (order.order_no ?? order.preorder_no) as string,
        customerName: userMap.get(String(order.user_id)) ?? "ลูกค้า",
        productName: it.product_snapshot.product_name_th,
        productEmoji: EMOJI_POOL[hashStr(productId) % EMOJI_POOL.length],
        category,
        qty: it.quantity,
        unitPrice: it.unit_price,
        revenue: it.total_price,
        cost,
        profit: it.total_price - cost,
        channel,
        status: isCompleted ? "completed" : "refunded",
        source: it.source,
      });
    });

    txs.sort((a, b) => b.date.localeCompare(a.date));

    return NextResponse.json({ data: txs });
  } catch (err) {
    console.error("GET /api/reports/sales:", err);
    return NextResponse.json({ message: errorMessage(err) }, { status: 500 });
  }
}
