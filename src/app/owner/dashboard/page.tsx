"use client";

import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { Spin } from "antd";
import { STATUS_CONFIG, OrderStatus, formatCurrency } from "@/types/orderTypes";

// ==============================================
// Dashboard ภาพรวมร้าน — คำนวณจากข้อมูลจริงใน DB ทั้งหมด
// (Orders/Preorders + OrderItems/PreorderItems + Ingredients + ProductionOrders)
// ==============================================

// --- Raw API types ---

interface RawOrder {
  _id: string;
  order_no: string;
  user_id: string;
  order_status: OrderStatus;
  payment_status: string;
  total_amount: number;
  created_at: string;
}

interface RawItem {
  order_id?: string;
  preorder_id?: string;
  product_id: string;
  product_snapshot: { product_name_th: string };
  quantity: number;
  total_price: number;
}

interface RawUser { _id: string; user_fullname: string }
interface RawIngredient {
  _id: string; ingredient_name: string; unit_id: string;
  current_stock: number; reorder_point: number;
}
interface RawUnit { _id: string; unit_name: string }
interface RawProduct { _id: string; product_name_th: string }
interface RawProductionOrder {
  _id: string; production_no: string; production_date: string;
  production_status: "planned" | "in_progress" | "done" | "cancelled";
}
interface RawProductionItem {
  production_order_id: string; product_id: string; planned_qty: number;
}

// --- Display types ---

interface RecentOrderRow {
  id: string; orderNo: string; customer: string; items: string;
  total: number; status: OrderStatus;
}
interface LowStockRow { name: string; remaining: number; unit: string; threshold: number }
interface TopProductRow { name: string; sold: number; revenue: number; percent: number }
interface ProductionRow { name: string; productionNo: string; status: string; due: string }

const PRODUCTION_STATUS_LABEL: Record<string, { label: string; className: string }> = {
  planned:     { label: "รอผลิต",     className: "bg-amber-50 text-amber-600" },
  in_progress: { label: "กำลังผลิต",  className: "bg-blue-50 text-blue-600" },
  done:        { label: "เสร็จแล้ว",  className: "bg-green-50 text-green-600" },
  cancelled:   { label: "ยกเลิก",     className: "bg-slate-100 text-slate-500" },
};

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [recentOrders, setRecentOrders] = useState<RecentOrderRow[]>([]);
  const [todayRevenue, setTodayRevenue] = useState(0);
  const [todayOrderCount, setTodayOrderCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [lowStock, setLowStock] = useState<LowStockRow[]>([]);
  const [topProducts, setTopProducts] = useState<TopProductRow[]>([]);
  const [productions, setProductions] = useState<ProductionRow[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [
          orderRes, preorderRes, orderItemRes, preorderItemRes, userRes,
          ingredientRes, unitRes, productRes, prodOrderRes, prodItemRes,
        ] = await Promise.all([
          fetch("/api/orders?limit=200"),
          fetch("/api/preorders?limit=200"),
          fetch("/api/order-items?limit=500"),
          fetch("/api/preorder-items?limit=500"),
          fetch("/api/users?limit=200"),
          fetch("/api/ingredients?limit=200"),
          fetch("/api/units?limit=100"),
          fetch("/api/products?limit=200"),
          fetch("/api/production-orders?limit=100"),
          fetch("/api/production-items?limit=200"),
        ]);
        const [
          orderJson, preorderJson, orderItemJson, preorderItemJson, userJson,
          ingredientJson, unitJson, productJson, prodOrderJson, prodItemJson,
        ] = await Promise.all([
          orderRes.json(), preorderRes.json(), orderItemRes.json(), preorderItemRes.json(), userRes.json(),
          ingredientRes.json(), unitRes.json(), productRes.json(), prodOrderRes.json(), prodItemRes.json(),
        ]);
        if (cancelled) return;

        const orders: RawOrder[] = orderJson.data ?? [];
        const preorders: RawOrder[] = preorderJson.data ?? [];
        const orderItems: RawItem[] = orderItemJson.data ?? [];
        const preorderItems: RawItem[] = (preorderItemJson.data ?? []).map((it: RawItem & { preorder_id: string }) => ({ ...it, order_id: it.preorder_id }));
        const allItems = [...orderItems, ...preorderItems];
        const users: RawUser[] = userJson.data ?? [];
        const ingredients: RawIngredient[] = ingredientJson.data ?? [];
        const units: RawUnit[] = unitJson.data ?? [];
        const products: RawProduct[] = productJson.data ?? [];
        const prodOrders: RawProductionOrder[] = prodOrderJson.data ?? [];
        const prodItems: RawProductionItem[] = prodItemJson.data ?? [];

        const userMap = new Map(users.map((u) => [u._id, u.user_fullname]));
        const unitMap = new Map(units.map((u) => [u._id, u.unit_name]));
        const productMap = new Map(products.map((p) => [p._id, p.product_name_th]));
        const itemsByOrder = new Map<string, RawItem[]>();
        allItems.forEach((it) => {
          const key = it.order_id!;
          if (!itemsByOrder.has(key)) itemsByOrder.set(key, []);
          itemsByOrder.get(key)!.push(it);
        });

        const allOrders = [...orders, ...preorders].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        );

        // --- Recent orders ---
        setRecentOrders(
          allOrders.slice(0, 5).map((o) => {
            const items = itemsByOrder.get(o._id) ?? [];
            const summary = items.map((it) => `${it.product_snapshot.product_name_th} × ${it.quantity}`).join(", ");
            return {
              id: o._id, orderNo: o.order_no,
              customer: userMap.get(o.user_id) ?? "ลูกค้า",
              items: summary || "—",
              total: o.total_amount, status: o.order_status,
            };
          }),
        );

        // --- Today stats ---
        const today = dayjs();
        const isToday = (d: string) => dayjs(d).isSame(today, "day");
        const todaysOrders = allOrders.filter((o) => isToday(o.created_at));
        setTodayOrderCount(todaysOrders.length);
        setTodayRevenue(
          todaysOrders.filter((o) => o.payment_status === "paid").reduce((s, o) => s + o.total_amount, 0),
        );
        setPendingCount(
          allOrders.filter((o) => ["pending", "confirmed", "preparing"].includes(o.order_status)).length,
        );

        // --- Low stock ingredients ---
        const low = ingredients
          .filter((i) => i.current_stock <= i.reorder_point)
          .sort((a, b) => (a.current_stock / Math.max(a.reorder_point, 1)) - (b.current_stock / Math.max(b.reorder_point, 1)))
          .slice(0, 4)
          .map((i) => ({
            name: i.ingredient_name, remaining: i.current_stock,
            unit: unitMap.get(i.unit_id) ?? "", threshold: i.reorder_point,
          }));
        setLowStock(low);

        // --- Top selling products (จากทุกออเดอร์ที่ไม่ถูกยกเลิก) ---
        const cancelledOrderIds = new Set(allOrders.filter((o) => o.order_status === "cancelled").map((o) => o._id));
        const revByProduct = new Map<string, { name: string; sold: number; revenue: number }>();
        allItems.forEach((it) => {
          if (cancelledOrderIds.has(it.order_id!)) return;
          const name = productMap.get(it.product_id) ?? it.product_snapshot.product_name_th;
          const cur = revByProduct.get(it.product_id) ?? { name, sold: 0, revenue: 0 };
          cur.sold += it.quantity;
          cur.revenue += it.total_price;
          revByProduct.set(it.product_id, cur);
        });
        const topArr = Array.from(revByProduct.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 4);
        const maxRev = Math.max(...topArr.map((p) => p.revenue), 1);
        setTopProducts(topArr.map((p) => ({ ...p, percent: Math.round((p.revenue / maxRev) * 100) })));

        // --- Production status (รายการที่ยังไม่เสร็จ) ---
        const itemsByProdOrder = new Map<string, RawProductionItem[]>();
        prodItems.forEach((it) => {
          if (!itemsByProdOrder.has(it.production_order_id)) itemsByProdOrder.set(it.production_order_id, []);
          itemsByProdOrder.get(it.production_order_id)!.push(it);
        });
        const activeProd = prodOrders
          .filter((po) => po.production_status === "planned" || po.production_status === "in_progress")
          .sort((a, b) => new Date(a.production_date).getTime() - new Date(b.production_date).getTime())
          .slice(0, 3)
          .map((po) => {
            const items = itemsByProdOrder.get(po._id) ?? [];
            const names = items.map((it) => productMap.get(it.product_id) ?? "—").join(", ");
            return {
              name: names || "—", productionNo: po.production_no,
              status: po.production_status, due: dayjs(po.production_date).format("D MMM"),
            };
          });
        setProductions(activeProd);
      } catch {
        // เงียบไว้ — dashboard ไม่ควรบล็อกการใช้งานถ้าบาง endpoint ล้มเหลว
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const stats = useMemo(() => [
    { label: "ยอดขายวันนี้ (ชำระแล้ว)", value: formatCurrency(todayRevenue), sub: `${todayOrderCount} ออเดอร์วันนี้`, color: "text-green-500" },
    { label: "ออเดอร์วันนี้", value: String(todayOrderCount), sub: "รวมพรีออเดอร์", color: "text-blue-500" },
    { label: "รอดำเนินการ", value: String(pendingCount), sub: "ต้องจัดการ", color: "text-amber-500" },
    { label: "วัตถุดิบใกล้หมด", value: String(lowStock.length), sub: "ควรสั่งซื้อเพิ่ม", color: "text-red-500" },
  ], [todayRevenue, todayOrderCount, pendingCount, lowStock.length]);

  if (loading) {
    return <div className="py-16 text-center"><Spin /></div>;
  }

  return (
    <>
      {/* Header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">ภาพรวมร้าน</h1>
          <p className="text-xs text-slate-400 mt-0.5">ข้อมูล ณ วันที่ {dayjs().format("D MMMM YYYY")}</p>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 mb-5 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="bg-white border border-slate-100 rounded-xl px-4 py-3">
            <p className="text-xs text-slate-400 mb-1">{s.label}</p>
            <p className="text-xl font-semibold" style={{ color: "#1e293b" }}>{s.value}</p>
            <p className={`text-xs mt-1 ${s.color}`}>{s.sub}</p>
          </div>
        ))}
      </div>

      {/* Row 2 — Orders + Low stock */}
      <div className="grid grid-cols-1 gap-4 mb-4 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl bg-white border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h2 className="text-base font-medium text-brown-900">ออเดอร์ล่าสุด</h2>
            <a href="/owner/orders/manageOrders" className="text-base text-blue-500 hover:text-blue-600 transition-colors">
              ดูทั้งหมด →
            </a>
          </div>
          {recentOrders.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-gray-400">ยังไม่มีออเดอร์</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-50">
                    {["ออเดอร์", "ลูกค้า", "รายการ", "ราคา", "สถานะ"].map((h) => (
                      <th key={h} className="px-5 py-3 text-left text-base font-medium text-gray-400">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((o) => {
                    const cfg = STATUS_CONFIG[o.status];
                    return (
                      <tr key={o.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50 transition-colors">
                        <td className="px-5 py-3 text-base font-medium text-gray-700 font-mono">{o.orderNo}</td>
                        <td className="px-5 py-3 text-base text-gray-600">{o.customer}</td>
                        <td className="px-5 py-3 text-base text-gray-600 max-w-[220px] truncate">{o.items}</td>
                        <td className="px-5 py-3 text-base text-gray-700">{formatCurrency(o.total)}</td>
                        <td className="px-5 py-3">
                          <span className="inline-flex rounded-full px-2.5 py-0.5 text-sm font-medium" style={{ background: `${cfg.color}1a`, color: cfg.color }}>
                            {cfg.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Low stock */}
        <div className="rounded-xl bg-white border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h2 className="text-base font-medium text-brown-900">วัตถุดิบใกล้หมด</h2>
            <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-sm font-medium text-red-500">{lowStock.length} รายการ</span>
          </div>
          {lowStock.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-gray-400">วัตถุดิบยังเพียงพอทุกรายการ</p>
          ) : (
            <ul className="divide-y divide-gray-50">
              {lowStock.map((ing) => (
                <li key={ing.name} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="text-base font-medium text-brown-800">{ing.name}</p>
                    <p className="text-base text-gray-400">ขั้นต่ำ {ing.threshold} {ing.unit}</p>
                  </div>
                  <span className="text-base font-semibold text-red-500">{ing.remaining} {ing.unit}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="px-5 py-3 border-t border-gray-100">
            <a href="/owner/ingredients/ingredientStock" className="text-base text-blue-500 hover:text-blue-600 transition-colors">
              จัดการสต็อกวัตถุดิบ →
            </a>
          </div>
        </div>
      </div>

      {/* Row 3 — Top products + Production status */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl bg-white border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h2 className="text-base font-medium text-brown-900">สินค้าขายดี</h2>
          </div>
          {topProducts.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-gray-400">ยังไม่มีข้อมูลยอดขาย</p>
          ) : (
            <ul className="divide-y divide-gray-50">
              {topProducts.map((p, i) => (
                <li key={p.name} className="px-5 py-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-400 w-4">{i + 1}</span>
                      <span className="text-base text-brown-800">{p.name}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-base font-medium text-gray-700">{formatCurrency(p.revenue)}</span>
                      <span className="ml-2 text-sm text-gray-400">{p.sold} ชิ้น</span>
                    </div>
                  </div>
                  <div className="ml-6 h-1.5 w-full rounded-full bg-gray-100">
                    <div className="h-1.5 rounded-full bg-pink-300 transition-all" style={{ width: `${p.percent}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl bg-white border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h2 className="text-base font-medium text-brown-900">สถานะการผลิต</h2>
            <a href="/owner/production/productionstatus" className="text-base text-blue-500 hover:text-blue-600 transition-colors">
              ดูทั้งหมด →
            </a>
          </div>
          {productions.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-gray-400">ไม่มีใบสั่งผลิตที่รอดำเนินการ</p>
          ) : (
            <ul className="divide-y divide-gray-50">
              {productions.map((p) => {
                const cfg = PRODUCTION_STATUS_LABEL[p.status];
                return (
                  <li key={p.productionNo} className="flex items-start justify-between px-5 py-3">
                    <div>
                      <p className="text-base font-medium text-brown-800">{p.name}</p>
                      <p className="text-sm text-gray-400 mt-0.5">{p.productionNo} · กำหนด {p.due}</p>
                    </div>
                    <span className={`ml-3 mt-0.5 flex-shrink-0 inline-flex rounded-full px-2.5 py-0.5 text-sm font-medium ${cfg.className}`}>
                      {cfg.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
