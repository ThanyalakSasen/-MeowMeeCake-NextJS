"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Select, Tag, Progress, Empty, Spin } from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";

import DataTable, { DataTableAction } from "@/app/components/table";
import { EyeOutlined } from "@ant-design/icons";
import { useProductionData } from "../useProductionData";
import {
  IProductionOrder, fmtDateTH,
} from "@/types/productionTypes";

type DoneOrderRow = IProductionOrder & { id: string };

// เดือนล่าสุด 6 เดือน (รวมเดือนปัจจุบัน) ให้เลือกดูย้อนหลัง
function buildMonthOptions(): { value: string; label: string }[] {
  return Array.from({ length: 6 }, (_, i) => {
    const d = dayjs().subtract(i, "month");
    return { value: d.format("YYYY-MM"), label: `${d.format("MMMM")} ${d.year() + 543}` };
  });
}

function durationHours(order: IProductionOrder): number | null {
  if (!order.started_at || !order.completed_at) return null;
  const ms = new Date(order.completed_at).getTime() - new Date(order.started_at).getTime();
  return Math.round((ms / 3_600_000) * 10) / 10;
}

// --- Bar chart item ---
function BarItem({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="mb-2.5 last:mb-0">
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="text-slate-600">{label}</span>
        <span className="font-medium text-slate-700">{value}</span>
      </div>
      <Progress percent={pct} showInfo={false} size="small" strokeColor={color} trailColor="#f1f5f9" />
    </div>
  );
}

export default function ProductionHistoryPage() {
  const router = useRouter();
  const { orders: allOrders, loading } = useProductionData();
  const monthOptions = useMemo(buildMonthOptions, []);
  const [selectedMonth, setSelectedMonth] = useState(monthOptions[0].value);

  const doneOrders = useMemo(
    () => allOrders.filter((o) => o.production_status === "done"),
    [allOrders],
  );

  const filtered = useMemo(
    () => doneOrders.filter((o) => o.completed_at?.startsWith(selectedMonth)),
    [doneOrders, selectedMonth],
  );

  const totalOrders = doneOrders.length;
  const totalQty = doneOrders.reduce(
    (s, o) => s + (o.items ?? []).reduce((si, it) => si + it.planned_qty, 0), 0,
  );
  const durations = doneOrders.map(durationHours).filter((d): d is number => d !== null);
  const avgDuration = durations.length > 0
    ? durations.reduce((s, d) => s + d, 0) / durations.length
    : 0;

  // Product breakdown across items of done orders
  const productBreakdown = doneOrders.reduce<Record<string, number>>((acc, o) => {
    (o.items ?? []).forEach((it) => {
      const name = it.product?.product_name_th ?? "ไม่ทราบสินค้า";
      acc[name] = (acc[name] ?? 0) + it.planned_qty;
    });
    return acc;
  }, {});
  const productEntries = Object.entries(productBreakdown).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxProductVal = Math.max(...productEntries.map(([, v]) => v), 1);

  // Assignee stats
  const assigneeStats = doneOrders.reduce<Record<string, number>>((acc, o) => {
    const name = o.assignee?.user_fullname;
    if (name) acc[name] = (acc[name] ?? 0) + 1;
    return acc;
  }, {});
  const assigneeEntries = Object.entries(assigneeStats).sort((a, b) => b[1] - a[1]);
  const maxAssigneeVal = Math.max(...assigneeEntries.map(([, v]) => v), 1);

  const columns: ColumnsType<DoneOrderRow> = [
    {
      title: "เลขที่ใบสั่งผลิต", key: "production_no", width: 150,
      render: (_, r) => <span className="text-xs font-semibold text-slate-800 font-mono">{r.production_no}</span>,
    },
    {
      title: "สินค้า", key: "product", render: (_, r) => (
        <span className="text-xs text-slate-600">
          {(r.items ?? []).map((it) => it.product?.product_name_th ?? "—").join(", ")}
        </span>
      ),
    },
    {
      title: "เสร็จเมื่อ", key: "completedAt", width: 150,
      render: (_, r) => <span className="text-xs text-slate-500">{r.completed_at ? fmtDateTH(r.completed_at, true) : "—"}</span>,
    },
    {
      title: "เวลาที่ใช้", key: "duration", width: 100,
      render: (_, r) => {
        const d = durationHours(r);
        return <span className="text-xs text-slate-500">{d !== null ? `${d} ชม.` : "—"}</span>;
      },
    },
    {
      title: "มอบหมาย", key: "assignee", width: 120,
      render: (_, r) => <span className="text-xs text-slate-500">{r.assignee?.user_fullname ?? "—"}</span>,
    },
    {
      title: "สถานะ", key: "status", width: 90,
      render: () => <Tag color="success" className="!text-xs !py-0 !leading-5">เสร็จแล้ว</Tag>,
    },
  ];

  const rowActions: DataTableAction<DoneOrderRow>[] = [
    { key: "view", icon: <EyeOutlined />, tooltip: "ดูรายละเอียด", onClick: (r) => router.push(`/owner/production/planOrPurchaseOrder/${r._id}`) },
  ];

  return (
    <>
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-slate-800">ประวัติการผลิต</h1>
          <p className="text-xs text-slate-400 mt-0.5">บันทึกการผลิตที่เสร็จสมบูรณ์ทั้งหมด {doneOrders.length} รายการ</p>
        </div>
      </div>

      {loading && <div className="py-16 text-center text-sm text-slate-400">กำลังโหลดข้อมูล...</div>}

      {/* Stat cards */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        {[
          { label: "ผลิตทั้งหมด", value: String(totalOrders), sub: "ใบสั่งผลิต" },
          { label: "รายการที่ผลิต", value: String(totalQty), sub: "ชิ้น/ก้อน" },
          { label: "เวลาเฉลี่ย", value: `${avgDuration.toFixed(1)} ชม.`, sub: "ต่อใบสั่งผลิต" },
        ].map((s) => (
          <div key={s.label} className="bg-white border border-slate-100 rounded-xl px-4 py-3">
            <p className="text-xs text-slate-400 mb-1">{s.label}</p>
            <p className="text-xl font-semibold text-slate-800">{s.value}</p>
            <p className="text-xs text-slate-400 mt-1">{s.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4" style={{ gridTemplateColumns: "minmax(0,1fr) 232px" }}>
        <div>
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            <Select size="small" value={selectedMonth} onChange={setSelectedMonth} className="!w-44" options={monthOptions} />
          </div>

          {filtered.length === 0 ? (
            <Empty description="ไม่พบบันทึกการผลิตในช่วงเวลานี้" className="py-16" />
          ) : (
            <DataTable<DoneOrderRow>
              data={filtered.map((o) => ({ ...o, id: o._id }))}
              columns={columns}
              searchFields={["production_no"]}
              searchPlaceholder="ค้นหาเลขที่ใบสั่งผลิต..."
              rowActions={rowActions}
              scrollX={700}
              emptyText="ยังไม่มีบันทึกการผลิต"
            />
          )}
        </div>

        <div className="flex flex-col gap-3">
          <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100">
              <p className="text-sm font-semibold text-slate-800">สินค้าที่ผลิตมากสุด</p>
            </div>
            <div className="px-4 py-3">
              {productEntries.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">ยังไม่มีข้อมูล</p>
              ) : productEntries.map(([name, qty], i) => (
                <BarItem key={name} label={name} value={qty} max={maxProductVal} color={["#fcd34d", "#f9a8d4", "#93c5fd", "#6ee7b7", "#c4b5fd"][i % 5]} />
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100">
              <p className="text-sm font-semibold text-slate-800">ประสิทธิภาพทีม</p>
            </div>
            <div className="px-4 py-3">
              {assigneeEntries.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">ยังไม่มีข้อมูล</p>
              ) : assigneeEntries.map(([name, count]) => (
                <BarItem key={name} label={name.split(" ")[0]} value={count} max={maxAssigneeVal} color="#3b82f6" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
