"use client";

import { useEffect, useState } from "react";
import { SaleTransaction, Channel } from "@/types/salesTypes";

// ==============================================
// ประกอบ "ธุรกรรมขาย" จริงจาก Orders/Preorders + OrderItems/PreorderItems
// นับเฉพาะออเดอร์ที่ order_status = "completed" (ยอดขายจริง) หรือ
// "cancelled" ที่ payment_status = "refunded" (คืนเงินแล้ว — เก็บสถานะไว้แต่ไม่รวมยอด)
// ต้นทุน: ใช้ estimated_cost_per_batch/yield_qty ของสูตรที่ผูกกับสินค้านั้น (ถ้ามี) ไม่งั้น = 0
// ช่องทาง: ประมาณจาก order_type — takeaway → หน้าร้าน, delivery → ออนไลน์
// ==============================================

interface RawOrder {
  _id: string; order_no: string; user_id: string; order_type: "delivery" | "takeaway";
  order_status: string; payment_status: string; created_at: string;
}
interface RawItem {
  order_id?: string; preorder_id?: string; product_id: string;
  product_snapshot: { product_name_th: string };
  quantity: number; unit_price: number; total_price: number;
}
interface RawUser { _id: string; user_fullname: string }
interface RawProduct { _id: string; category_id: string }
interface RawCategory { _id: string; product_category_name: string }
interface RawRecipe { product_id: string; estimated_cost_per_batch: number; yield_qty: number }

const EMOJI_POOL = ["🎂", "🧁", "🍰", "🍞", "🫓", "🍪", "🥐", "🍩"];
function hashStr(s: string): number {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

export function useSalesTransactions() {
  const [transactions, setTransactions] = useState<SaleTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [orderRes, preorderRes, orderItemRes, preorderItemRes, userRes, productRes, categoryRes, recipeRes] =
          await Promise.all([
            fetch("/api/orders?limit=200"),
            fetch("/api/preorders?limit=200"),
            fetch("/api/order-items?limit=500"),
            fetch("/api/preorder-items?limit=500"),
            fetch("/api/users?limit=200"),
            fetch("/api/products?limit=200"),
            fetch("/api/product-categories?limit=100"),
            fetch("/api/recipes?limit=200"),
          ]);
        const [orderJson, preorderJson, orderItemJson, preorderItemJson, userJson, productJson, categoryJson, recipeJson] =
          await Promise.all([
            orderRes.json(), preorderRes.json(), orderItemRes.json(), preorderItemRes.json(),
            userRes.json(), productRes.json(), categoryRes.json(), recipeRes.json(),
          ]);
        if (cancelled) return;

        const orders: RawOrder[] = orderJson.data ?? [];
        const preorders: RawOrder[] = preorderJson.data ?? [];
        const allOrders = [...orders, ...preorders];
        const orderMap = new Map(allOrders.map((o) => [o._id, o]));

        const orderItems: (RawItem & { source: "order" })[] =
          (orderItemJson.data ?? []).map((it: RawItem) => ({ ...it, source: "order" as const }));
        const preorderItems: (RawItem & { source: "preorder" })[] = (preorderItemJson.data ?? []).map(
          (it: RawItem & { preorder_id: string }) => ({ ...it, order_id: it.preorder_id, source: "preorder" as const }),
        );
        const allItems = [...orderItems, ...preorderItems];

        const users: RawUser[] = userJson.data ?? [];
        const userMap = new Map(users.map((u) => [u._id, u.user_fullname]));

        const products: RawProduct[] = productJson.data ?? [];
        const productCategoryMap = new Map(products.map((p) => [p._id, p.category_id]));

        const categories: RawCategory[] = categoryJson.data ?? [];
        const categoryNameMap = new Map(categories.map((c) => [c._id, c.product_category_name]));

        const recipes: RawRecipe[] = recipeJson.data ?? [];
        const costPerUnitMap = new Map(
          recipes.filter((r) => r.yield_qty > 0).map((r) => [r.product_id, r.estimated_cost_per_batch / r.yield_qty]),
        );

        const txs: SaleTransaction[] = [];
        allItems.forEach((it, idx) => {
          const order = orderMap.get(it.order_id!);
          if (!order) return;
          const isCompleted = order.order_status === "completed";
          const isRefunded = order.order_status === "cancelled" && order.payment_status === "refunded";
          if (!isCompleted && !isRefunded) return; // ยังไม่ใช่ยอดขายที่เกิดขึ้นจริง — ไม่นับ

          const categoryId = productCategoryMap.get(it.product_id);
          const category = categoryId ? (categoryNameMap.get(categoryId) ?? "ไม่ระบุหมวดหมู่") : "ไม่ระบุหมวดหมู่";
          const costPerUnit = costPerUnitMap.get(it.product_id) ?? 0;
          const cost = Math.round(costPerUnit * it.quantity);
          const channel: Channel = order.order_type === "takeaway" ? "walkin" : "online";

          txs.push({
            id: `${order._id}-${idx}`,
            date: order.created_at,
            orderId: order.order_no,
            customerName: userMap.get(order.user_id) ?? "ลูกค้า",
            productName: it.product_snapshot.product_name_th,
            productEmoji: EMOJI_POOL[hashStr(it.product_id) % EMOJI_POOL.length],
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
        setTransactions(txs);
      } catch {
        // เงียบไว้ — หน้ารายงานแสดง state ว่างได้โดยไม่บล็อกการใช้งาน
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return { transactions, loading };
}
