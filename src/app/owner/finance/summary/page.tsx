"use client";

import { useEffect, useMemo, useState } from "react";
import dayjs, { type Dayjs } from "dayjs";
import quarterOfYear from "dayjs/plugin/quarterOfYear";

dayjs.extend(quarterOfYear);
import {
  DatePicker, Tag, Divider, Table, Statistic, Spin, Empty,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { InfoCircleOutlined } from "@ant-design/icons";
import {
  XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, Legend,
  ResponsiveContainer, BarChart, Bar, Rectangle, BarShapeProps,
} from "recharts";
import { fmtBaht } from "@/types/salesTypes";
import { useSalesTransactions } from "../../reports/useSalesTransactions";

// ==============================================
// สรุปกำไร-ขาดทุน — คำนวณจากธุรกรรมขายจริง (useSalesTransactions) + ค่าใช้จ่ายจริง (/api/expenses)
// COGS: ต้นทุนวัตถุดิบประมาณจากสูตร (estimated_cost_per_batch/yield_qty) + ค่าใช้จ่ายหมวด "วัตถุดิบ"/"บรรจุภัณฑ์" ที่บันทึกจริง
// OPEX: ค่าใช้จ่ายที่บันทึกจริงหมวดอื่นๆ ทั้งหมด (ค่าเช่า/ค่าจ้าง/สาธารณูปโภค/การตลาด/ซ่อมบำรุง/อื่นๆ)
// ==============================================

type PeriodType = "day" | "week" | "month" | "quarter" | "year";

interface RawExpense {
  _id: string; date: string; category: string; amount: number;
}

interface PnLRow {
  key: string; label: string; amount: number;
  type: "income" | "expense" | "subtotal" | "gross" | "net"; indent?: boolean;
}

const PERIOD_OPTIONS: { value: PeriodType; label: string }[] = [
  { value: "day", label: "รายวัน" },
  { value: "week", label: "รายสัปดาห์" },
  { value: "month", label: "รายเดือน" },
  { value: "quarter", label: "รายไตรมาส" },
  { value: "year", label: "รายปี" },
];

const COGS_EXPENSE_CATEGORIES = ["วัตถุดิบ", "บรรจุภัณฑ์"];

function fmt(n: number): string { return fmtBaht(Math.round(n)); }

function getRangeStartEnd(r: PeriodType, picker: Dayjs): [Dayjs, Dayjs] {
  if (r === "day") return [picker.startOf("day"), picker.endOf("day")];
  if (r === "week") return [picker.startOf("week"), picker.endOf("week")];
  if (r === "month") return [picker.startOf("month"), picker.endOf("month")];
  if (r === "quarter") return [picker.startOf("quarter"), picker.endOf("quarter")];
  return [picker.startOf("year"), picker.endOf("year")];
}

function HeroCard({
  label, value, sub, borderColor,
}: { label: string; value: string; sub: string; borderColor: string }) {
  return (
    <div className="bg-white border border-slate-100 rounded-xl px-5 py-4" style={{ borderLeftWidth: 3, borderLeftColor: borderColor }}>
      <p className="text-xs text-slate-400 mb-1">{label}</p>
      <p className="text-2xl font-bold" style={{ color: borderColor }}>{value}</p>
      <p className="text-xs text-slate-400 mt-1.5">{sub}</p>
    </div>
  );
}

function CustomTooltip({ active, payload, label }: {
  active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-100 rounded-lg px-3 py-2 shadow-md text-xs">
      <p className="font-medium text-slate-700 mb-1">{label}</p>
      {payload.map((p) => <p key={p.name} style={{ color: p.color }}>{p.name}: {fmt(p.value)}</p>)}
    </div>
  );
}

function ExpenseTooltip({ active, payload }: {
  active?: boolean; payload?: { payload: { category: string; amount: number; pct: number; color: string } }[];
}) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-white border border-slate-100 rounded-lg px-3 py-2 shadow-md text-xs">
      <p className="font-medium text-slate-700 mb-1">{d.category}</p>
      <p style={{ color: d.color }}>{fmt(d.amount)} · {d.pct}%</p>
    </div>
  );
}

// แต่ละแท่งสีตามหมวดหมู่ (identity) — ใช้ shape prop แทน Cell ที่เลิกใช้แล้วใน recharts 3.x
function ExpenseBar(props: BarShapeProps) {
  const { x, y, width, height, payload } = props;
  const color = (payload as { color?: string })?.color ?? "#94a3b8";
  return <Rectangle x={x} y={y} width={width} height={height} radius={[3, 3, 0, 0]} fill={color} />;
}

export default function ProfitLossPage() {
  const { transactions, loading: txLoading } = useSalesTransactions();
  const [expenses, setExpenses] = useState<RawExpense[]>([]);
  const [expLoading, setExpLoading] = useState(true);
  const [period, setPeriod] = useState<PeriodType>("month");
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
  const [dateInit, setDateInit] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setExpLoading(true);
      try {
        const res = await fetch("/api/expenses?limit=500");
        const json = await res.json();
        if (!cancelled) setExpenses(json.data ?? []);
      } catch {
        // เงียบไว้
      } finally {
        if (!cancelled) setExpLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // default วันที่ = ธุรกรรมล่าสุดที่มีจริง (ครั้งแรกที่โหลดข้อมูลเสร็จเท่านั้น)
  useEffect(() => {
    if (dateInit || txLoading) return;
    if (transactions.length > 0) setSelectedDate(dayjs(transactions[0].date));
    setDateInit(true);
  }, [txLoading, transactions, dateInit]);

  const loading = txLoading || expLoading;

  const pickerType = period === "day" || period === "week" ? "date" : period === "month" ? "month" : period === "quarter" ? "quarter" : "year";

  const [rangeStart, rangeEnd] = useMemo(() => getRangeStartEnd(period, selectedDate), [period, selectedDate]);

  const txInRange = useMemo(
    () => transactions.filter((t) => {
      const d = dayjs(t.date);
      return !d.isBefore(rangeStart) && !d.isAfter(rangeEnd);
    }),
    [transactions, rangeStart, rangeEnd],
  );
  const expInRange = useMemo(
    () => expenses.filter((e) => {
      const d = dayjs(e.date);
      return !d.isBefore(rangeStart) && !d.isAfter(rangeEnd);
    }),
    [expenses, rangeStart, rangeEnd],
  );

  // --- P&L breakdown ---
  const readyIncome = txInRange.filter((t) => t.source === "order").reduce((s, t) => s + t.revenue, 0);
  const preorderIncome = txInRange.filter((t) => t.source === "preorder").reduce((s, t) => s + t.revenue, 0);
  const totalIncome = readyIncome + preorderIncome;

  const recipeIngredientCost = txInRange.reduce((s, t) => s + t.cost, 0);
  const expenseByCategory = useMemo(() => {
    const m = new Map<string, number>();
    expInRange.forEach((e) => m.set(e.category, (m.get(e.category) ?? 0) + e.amount));
    return m;
  }, [expInRange]);
  const recordedIngredientExpense = expenseByCategory.get("วัตถุดิบ") ?? 0;
  const packagingExpense = expenseByCategory.get("บรรจุภัณฑ์") ?? 0;
  const totalCogs = recipeIngredientCost + recordedIngredientExpense + packagingExpense;
  const grossProfit = totalIncome - totalCogs;

  const opexEntries = Array.from(expenseByCategory.entries()).filter(([cat]) => !COGS_EXPENSE_CATEGORIES.includes(cat));
  const totalOpex = opexEntries.reduce((s, [, v]) => s + v, 0);
  const netProfit = grossProfit - totalOpex;

  const pnlRows: PnLRow[] = [
    { key: "income_header", label: "รายรับ", amount: 0, type: "subtotal" },
    { key: "ready_sales", label: "ยอดขายสินค้าพร้อมขาย", amount: readyIncome, type: "income", indent: true },
    { key: "pre_sales", label: "ยอดขายพรีออเดอร์", amount: preorderIncome, type: "income", indent: true },
    { key: "total_income", label: "รายรับรวม", amount: totalIncome, type: "subtotal" },
    { key: "cogs_header", label: "ต้นทุนสินค้า (COGS)", amount: 0, type: "subtotal" },
    { key: "recipe_cost", label: "ต้นทุนวัตถุดิบ (ประมาณจากสูตร)", amount: recipeIngredientCost, type: "expense", indent: true },
    { key: "ingredient_exp", label: "ค่าใช้จ่ายวัตถุดิบ (บันทึกจริง)", amount: recordedIngredientExpense, type: "expense", indent: true },
    { key: "packaging", label: "บรรจุภัณฑ์", amount: packagingExpense, type: "expense", indent: true },
    { key: "total_cogs", label: "ต้นทุนรวม", amount: totalCogs, type: "subtotal" },
    { key: "gross_profit", label: `กำไรขั้นต้น${totalIncome > 0 ? ` (อัตรา ${(grossProfit / totalIncome * 100).toFixed(1)}%)` : ""}`, amount: grossProfit, type: "gross" },
    { key: "opex_header", label: "ค่าใช้จ่ายดำเนินงาน", amount: 0, type: "subtotal" },
    ...opexEntries.map(([cat, amt]) => ({ key: `opex_${cat}`, label: cat, amount: amt, type: "expense" as const, indent: true })),
    { key: "total_opex", label: "ค่าใช้จ่ายดำเนินงานรวม", amount: totalOpex, type: "subtotal" },
    { key: "net_profit", label: "กำไรสุทธิ (Net Profit)", amount: netProfit, type: "net" },
  ];

  // --- Top products ---
  const topProducts = useMemo(() => {
    const m = new Map<string, { name: string; emoji: string; category: string; revenue: number; qty: number; source: "order" | "preorder" }>();
    txInRange.forEach((t) => {
      const cur = m.get(t.productName) ?? { name: t.productName, emoji: t.productEmoji, category: t.category, revenue: 0, qty: 0, source: t.source };
      cur.revenue += t.revenue; cur.qty += t.qty;
      m.set(t.productName, cur);
    });
    return Array.from(m.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 5).map((p, i) => ({ ...p, rank: i + 1 }));
  }, [txInRange]);

  // --- Expense category breakdown (ทุกหมวดที่บันทึกจริงในช่วงนี้) ---
  const expenseBreakdown = useMemo(() => {
    const total = Array.from(expenseByCategory.values()).reduce((s, v) => s + v, 0);
    const palette = ["#f9a8d4", "#93c5fd", "#c4b5fd", "#fcd34d", "#fca5a5", "#fdba74", "#86efac"];
    return Array.from(expenseByCategory.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([category, amount], i) => ({ category, amount, pct: total > 0 ? Math.round((amount / total) * 100) : 0, color: palette[i % palette.length] }));
  }, [expenseByCategory]);

  // --- Monthly trend (6 เดือนล่าสุดที่มีข้อมูลจริง) ---
  const monthlyTrend = useMemo(() => {
    const months: { key: string; month: string; income: number; expense: number; profit: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const m = dayjs().subtract(i, "month");
      months.push({ key: m.format("YYYY-MM"), month: m.format("MMM"), income: 0, expense: 0, profit: 0 });
    }
    const byKey = new Map(months.map((m) => [m.key, m]));
    transactions.forEach((t) => {
      const key = dayjs(t.date).format("YYYY-MM");
      const m = byKey.get(key);
      if (m) { m.income += t.revenue; m.expense += t.cost; }
    });
    expenses.forEach((e) => {
      const key = dayjs(e.date).format("YYYY-MM");
      const m = byKey.get(key);
      if (m) m.expense += e.amount;
    });
    months.forEach((m) => { m.profit = m.income - m.expense; });
    return months;
  }, [transactions, expenses]);
  const monthlyComparison = monthlyTrend.slice(-5);

  // --- KPIs ---
  const daysInPeriod = Math.max(1, rangeEnd.diff(rangeStart, "day") + 1);
  const orderCount = new Set(txInRange.map((t) => t.orderId)).size;
  const kpis = [
    { label: "อัตรากำไรขั้นต้น", value: totalIncome > 0 ? `${(grossProfit / totalIncome * 100).toFixed(1)}%` : "—", color: "#16a34a" },
    { label: "อัตรากำไรสุทธิ", value: totalIncome > 0 ? `${(netProfit / totalIncome * 100).toFixed(1)}%` : "—", color: "#1d4ed8" },
    { label: "รายได้เฉลี่ย/วัน", value: fmt(totalIncome / daysInPeriod), color: "#1e293b" },
    { label: "ออเดอร์เฉลี่ย/วัน", value: `${(orderCount / daysInPeriod).toFixed(1)} รายการ`, color: "#1e293b" },
    { label: "มูลค่าเฉลี่ย/ออเดอร์", value: orderCount > 0 ? fmt(totalIncome / orderCount) : "—", color: "#1e293b" },
  ];

  const selectedLabel =
    period === "day" ? selectedDate.format("DD MMMM YYYY")
    : period === "week" ? `${rangeStart.format("DD MMM")} – ${rangeEnd.format("DD MMM YYYY")}`
    : period === "month" ? selectedDate.format("MMMM YYYY")
    : period === "quarter" ? `ไตรมาส ${selectedDate.quarter()} ${selectedDate.format("YYYY")}`
    : selectedDate.format("YYYY");

  const pnlColumns: ColumnsType<PnLRow> = [
    {
      title: "รายการ", dataIndex: "label", key: "label",
      render: (text: string, record: PnLRow) => {
        const isHeader = record.type === "subtotal" && record.amount === 0;
        const isNet = record.type === "net";
        const isGross = record.type === "gross";
        const isSubtot = record.type === "subtotal" && record.amount !== 0;
        return (
          <span className={
            isNet ? "text-sm font-bold text-blue-700" :
            isGross ? "text-xs font-semibold text-green-700" :
            isHeader ? "text-xs font-semibold text-slate-400 uppercase tracking-wider" :
            isSubtot ? "text-xs font-semibold text-slate-700" :
            record.indent ? "text-xs text-slate-600 pl-3" : "text-xs text-slate-700"
          }>{text}</span>
        );
      },
    },
    {
      title: "จำนวน (บาท)", dataIndex: "amount", key: "amount", align: "right" as const,
      render: (amount: number, record: PnLRow) => {
        if (amount === 0 && record.type === "subtotal") return null;
        const isNet = record.type === "net";
        const isGross = record.type === "gross";
        const isExpense = record.type === "expense" || (record.type === "subtotal" && (record.key.includes("cogs") || record.key.includes("opex")));
        const color = isNet ? "#1d4ed8" : isGross ? "#16a34a" : isExpense ? "#ef4444" : "#16a34a";
        return (
          <span className={isNet ? "text-sm font-bold" : "text-xs font-semibold"} style={{ color }}>
            {isExpense && record.type !== "subtotal" ? `-${fmt(amount)}` : fmt(amount)}
          </span>
        );
      },
    },
  ];

  const productColumns: ColumnsType<typeof topProducts[number]> = [
    { title: "#", dataIndex: "rank", key: "rank", width: 32, render: (v: number) => <span className="text-xs font-semibold text-slate-400">{v}</span> },
    {
      title: "สินค้า", key: "product", render: (_: unknown, r) => (
        <div className="flex items-center gap-2">
          <span className="text-lg" aria-hidden="true">{r.emoji}</span>
          <div><p className="text-xs font-medium text-slate-800">{r.name}</p><p className="text-xs text-slate-400">{r.category}</p></div>
        </div>
      ),
    },
    { title: "ประเภท", dataIndex: "source", key: "source", render: (v: string) => <Tag color={v === "preorder" ? "blue" : "green"} className="!text-xs !py-0 !leading-5">{v === "preorder" ? "พรีออเดอร์" : "พร้อมขาย"}</Tag> },
    { title: "รายได้", dataIndex: "revenue", key: "revenue", align: "right" as const, render: (v: number) => <span className="text-xs font-semibold text-slate-800">{fmt(v)}</span> },
    { title: "จำนวน", dataIndex: "qty", key: "qty", align: "right" as const, render: (v: number) => <span className="text-xs text-slate-500">{v} ชิ้น</span> },
  ];

  if (loading) {
    return <div className="py-16 text-center"><Spin /></div>;
  }

  return (
    <>
      {/* Header */}
      <div className="mb-6 flex items-center justify-between rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <div>
          <h1 className="text-base font-semibold text-slate-800">สรุปกำไร-ขาดทุน (P&L)</h1>
          <p className="text-xs text-slate-400 mt-0.5">คำนวณจากออเดอร์และค่าใช้จ่ายจริงในฐานข้อมูล</p>
        </div>
      </div>

      {/* Period selector */}
      <div className="flex items-center gap-3 mb-5 flex-wrap">
        <div className="flex bg-slate-50 border border-slate-200 rounded-lg p-0.5 gap-0.5">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.value} type="button" onClick={() => setPeriod(opt.value)}
              className={`px-3 py-1.5 text-xs rounded-md font-medium transition-all ${period === opt.value ? "bg-white text-slate-800 shadow-sm" : "text-slate-400 hover:text-slate-600"}`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <DatePicker
          picker={pickerType as "date" | "month" | "quarter" | "year"}
          value={selectedDate}
          onChange={(value) => value && setSelectedDate(value)}
          size="small"
          className="!w-40"
        />
      </div>

      {totalIncome === 0 && expInRange.length === 0 ? (
        <Empty description="ไม่มีข้อมูลรายรับ-รายจ่ายในช่วงเวลานี้" className="py-16" />
      ) : (
      <>
      {/* Hero cards */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        <HeroCard label="รายรับรวม" value={fmt(totalIncome)} sub={`${orderCount} ออเดอร์ · ${selectedLabel}`} borderColor="#16a34a" />
        <HeroCard label="รายจ่ายรวม" value={fmt(totalCogs + totalOpex)} sub={`COGS ${fmt(totalCogs)} + OPEX ${fmt(totalOpex)}`} borderColor="#ef4444" />
        <HeroCard label="กำไรสุทธิ" value={fmt(netProfit)} sub={totalIncome > 0 ? `อัตรากำไร ${(netProfit / totalIncome * 100).toFixed(1)}%` : "—"} borderColor="#1d4ed8" />
      </div>

      {/* Trend chart + P&L Statement */}
      <div className="grid gap-4 mb-4" style={{ gridTemplateColumns: "minmax(0,1fr) 320px" }}>
        <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100">
            <p className="text-sm font-semibold text-slate-800">แนวโน้มรายรับ-รายจ่าย</p>
            <p className="text-xs text-slate-400">6 เดือนล่าสุด</p>
          </div>
          <div className="p-4">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={monthlyTrend} margin={{ top: 5, right: 10, left: 0, bottom: 0 }} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`} tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} width={36} />
                <ReTooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="income" name="รายรับ" fill="#86efac" radius={[3, 3, 0, 0]} maxBarSize={28} />
                <Bar dataKey="expense" name="รายจ่าย" fill="#fca5a5" radius={[3, 3, 0, 0]} maxBarSize={28} />
                <Bar dataKey="profit" name="กำไร" fill="#93c5fd" radius={[3, 3, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
            <p className="text-sm font-semibold text-slate-800">งบกำไร-ขาดทุน</p>
            <span className="text-xs text-slate-400">{selectedLabel}</span>
          </div>
          <Table
            columns={pnlColumns} dataSource={pnlRows} pagination={false} size="small" showHeader={false}
            rowClassName={(r) => r.type === "net" ? "!bg-blue-50" : r.type === "gross" ? "!bg-green-50" : r.type === "subtotal" ? "!bg-slate-50" : ""}
          />
          <div className="mx-4 my-3 flex items-start gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
            <InfoCircleOutlined className="mt-0.5 flex-shrink-0" />
            <span>ต้นทุนวัตถุดิบประมาณจากสูตรที่ผูกไว้กับสินค้าเท่านั้น — สินค้าที่ยังไม่มีสูตรจะไม่ถูกนับต้นทุนในส่วนนี้</span>
          </div>
        </div>
      </div>

      {/* Monthly comparison + Top products */}
      <div className="grid gap-4 mb-4" style={{ gridTemplateColumns: "minmax(0,1fr) 320px" }}>
        <div className="flex flex-col gap-4">
          <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
              <p className="text-sm font-semibold text-slate-800">เปรียบเทียบรายเดือน</p>
            </div>
            <div className="p-4">
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={monthlyComparison} margin={{ top: 0, right: 10, left: 0, bottom: 0 }} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`} tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} width={36} />
                  <ReTooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="income" name="รายรับ" fill="#86efac" radius={[3, 3, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="expense" name="รายจ่าย" fill="#fca5a5" radius={[3, 3, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="profit" name="กำไร" fill="#93c5fd" radius={[3, 3, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100">
              <p className="text-sm font-semibold text-slate-800">สินค้าที่ทำรายได้สูงสุด</p>
              <p className="text-xs text-slate-400 mt-0.5">{selectedLabel}</p>
            </div>
            {topProducts.length === 0 ? (
              <Empty description="ยังไม่มียอดขายในช่วงนี้" className="py-8" />
            ) : (
              <Table columns={productColumns} dataSource={topProducts} rowKey="rank" pagination={false} size="small" />
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100">
              <p className="text-sm font-semibold text-slate-800">สัดส่วนค่าใช้จ่ายที่บันทึกไว้</p>
            </div>
            <div className="px-4 pt-3 pb-1">
              {expenseBreakdown.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">ยังไม่มีการบันทึกค่าใช้จ่ายในช่วงนี้</p>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={expenseBreakdown} margin={{ top: 4, right: 4, left: 0, bottom: 32 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis
                      dataKey="category" tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false}
                      interval={0} angle={-30} textAnchor="end" height={60}
                    />
                    <YAxis hide />
                    <ReTooltip content={<ExpenseTooltip />} cursor={{ fill: "#f8fafc" }} />
                    <Bar dataKey="amount" shape={ExpenseBar} maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100">
              <p className="text-sm font-semibold text-slate-800">ตัวชี้วัดสำคัญ (KPI)</p>
            </div>
            <div className="px-4 py-3 flex flex-col gap-3">
              {kpis.map((kpi, i) => (
                <div key={kpi.label}>
                  {i === 2 && <Divider className="!my-1" />}
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">{kpi.label}</span>
                    <Statistic value={kpi.value} valueStyle={{ fontSize: 16, fontWeight: 700, color: kpi.color, lineHeight: 1.2 }} className="!leading-none" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      </>
      )}
    </>
  );
}
