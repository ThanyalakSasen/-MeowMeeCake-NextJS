"use client";

import { useState, useMemo, useEffect } from "react";
import { Select, DatePicker, Empty } from "antd";
import LoadingSpin from "@/app/components/LoadingSpin";
import dayjs, { Dayjs } from "dayjs";
import { RiseOutlined, FallOutlined } from "@ant-design/icons";
import { ProductStat, CATEGORY_COLORS, fmtBaht } from "@/types/salesTypes";
import { useSalesTransactions } from "../useSalesTransactions";

// ─── Types ───────────────────────────────────────
type Mode = "revenue" | "profit" | "qty";
type TimeRange = "day" | "week" | "month" | "quarter" | "year";
type SortDir = "desc" | "asc";
type CatFilter = "all" | string;

// ─── Config ──────────────────────────────────────
const MODE_OPTIONS: { value: Mode; label: string }[] = [
  { value: "revenue", label: "ยอดขาย" },
  { value: "profit", label: "กำไร" },
  { value: "qty", label: "จำนวน" },
];

const RANGE_OPTIONS: { value: TimeRange; label: string }[] = [
  { value: "day", label: "รายวัน" },
  { value: "week", label: "รายสัปดาห์" },
  { value: "month", label: "รายเดือน" },
  { value: "quarter", label: "รายไตรมาส" },
  { value: "year", label: "รายปี" },
];

const CAT_ALL = "all";

// ─── Helpers ─────────────────────────────────────
function getVal(p: ProductStat, mode: Mode): number {
  if (mode === "revenue") return p.revenue;
  if (mode === "profit") return p.profit;
  return p.qty;
}

function fmtVal(p: ProductStat | null | undefined, mode: Mode): string {
  if (!p) return "-";
  if (mode === "revenue") return fmtBaht(p.revenue ?? 0);
  if (mode === "profit") return fmtBaht(p.profit ?? 0);
  return (p.qty ?? 0).toLocaleString() + " ชิ้น";
}

function getSubText(p: ProductStat | null | undefined, mode: Mode): string {
  if (!p) return "";
  if (mode === "revenue") return `${fmtBaht(p.profit ?? 0)} กำไร`;
  if (mode === "profit") return `${fmtBaht(p.revenue ?? 0)} ยอดขาย`;
  return fmtBaht(p.revenue ?? 0);
}

// bar segments per mode: [{value, color}]
function getBarSegments(
  p: ProductStat,
  mode: Mode,
): { v: number; color: string }[] {
  const catColor = CATEGORY_COLORS[p.category ?? ""] ?? "#3b82f6";
  const revenue = p.revenue ?? 0;
  const profit = p.profit ?? 0;
  const qty = p.qty ?? 0;
  if (mode === "revenue")
    return [
      { v: revenue, color: catColor },
      { v: profit, color: "#22c55e" },
    ];
  if (mode === "profit") return [{ v: profit, color: "#22c55e" }];
  return [{ v: qty, color: catColor }];
}

function getLegendItems(
  mode: Mode,
  cats: string[],
): { color: string; label: string }[] {
  if (mode === "revenue")
    return [
      { color: "#3b82f6", label: "ยอดขาย (สีตามหมวด)" },
      { color: "#22c55e", label: "กำไร" },
    ];
  if (mode === "profit") return [{ color: "#22c55e", label: "กำไร" }];
  return cats.map((c) => ({
    color: CATEGORY_COLORS[c] ?? "#94a3b8",
    label: c,
  }));
}

// ─── Sub-components ───────────────────────────────

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <div
        className="w-2.5 h-2.5 rounded-sm flex-shrink-0"
        style={{ background: color }}
      />
      <span className="text-sm text-slate-500">{label}</span>
    </div>
  );
}

function CategoryPill({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-2.5 py-1 font-medium rounded-full border transition-all ${
        active
          ? "border-slate-700 text-brown-800 bg-slate-50 font-medium"
          : "border-slate-200 text-slate-400 hover:text-slate-600 hover:border-slate-300"
      }`}
    >
      {label}
    </button>
  );
}

function HorizontalBar({
  segments,
  maxVal,
  mode,
}: {
  segments: { v: number; color: string }[];
  maxVal: number;
  mode: Mode;
}) {
  return (
    <div className="flex flex-col gap-1">
      {segments.map((seg, i) => {
        const pct = maxVal > 0 ? Math.max((seg.v / maxVal) * 100, 1.5) : 0;
        const isShort = pct < 20;
        const labelText =
          mode === "qty" ? seg.v.toLocaleString() + " ชิ้น" : fmtBaht(seg.v);
        return (
          <div
            key={i}
            className="relative h-[14px] bg-slate-100 rounded overflow-visible"
          >
            <div
              className="absolute left-0 top-0 h-full rounded transition-all duration-500"
              style={{ width: `${pct}%`, background: seg.color }}
            />
            {isShort ? (
              <span
                className="absolute top-1/2 -translate-y-1/2 text font-medium text-slate-400 whitespace-nowrap"
                style={{ left: `calc(${pct}% + 5px)` }}
              >
                {labelText}
              </span>
            ) : (
              <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-xs text-white/90 font-medium whitespace-nowrap">
                {labelText}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: string;
  sub?: string;
  color?: string;
}) {
  return (
    <div className="bg-white border border-slate-100 rounded-xl px-4 py-3">
      <p className="text-xs text-slate-400 mb-1">{label}</p>
      <p
        className="text-xl font-semibold"
        style={{ color: color ?? "#1e293b" }}
      >
        {value}
      </p>
      {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
    </div>
  );
}

// ─── Main Component ──────────────────────────────

export default function ProductHorizontalBar() {
  const { transactions, loading } = useSalesTransactions();
  const [mode, setMode] = useState<Mode>("revenue");
  const [cat, setCat] = useState<CatFilter>(CAT_ALL);
  const [sort, setSort] = useState<SortDir>("desc");
  const [range, setRange] = useState<TimeRange>("month");
  const [pickerValue, setPickerValue] = useState<Dayjs | null>(null);

  // ค่าเริ่มต้นของ picker = วันที่ล่าสุดที่มีธุรกรรมจริง ไม่งั้นใช้วันนี้
  const latestDateStr = transactions.length
    ? transactions[0].date.slice(0, 10)
    : dayjs().format("YYYY-MM-DD");

  // unique categories from data
  const categories = useMemo(
    () => Array.from(new Set(transactions.map((p) => p.category))),
    [transactions],
  );

  // compute date range start/end based on selected range and pickerValue
  function getRangeStartEnd(
    r: TimeRange,
    picker: Dayjs | null,
  ): [string, string] {
    const endDay = picker ? picker : dayjs(latestDateStr);
    if (r === "day") {
      const d = endDay.startOf("day");
      return [d.format("YYYY-MM-DD"), d.endOf("day").format("YYYY-MM-DD")];
    }
    if (r === "week") {
      const end = endDay.endOf("day");
      const start = endDay.startOf("day").subtract(6, "day");
      return [start.format("YYYY-MM-DD"), end.format("YYYY-MM-DD")];
    }
    if (r === "month") {
      const start = picker
        ? picker.startOf("month")
        : dayjs(latestDateStr).startOf("month");
      const end = picker
        ? picker.endOf("month")
        : dayjs(latestDateStr).endOf("month");
      return [start.format("YYYY-MM-DD"), end.format("YYYY-MM-DD")];
    }
    if (r === "quarter") {
      const p = picker ? picker : dayjs(latestDateStr);
      const month = p.month();
      const q = Math.floor(month / 3);
      const start = dayjs(new Date(p.year(), q * 3, 1)).startOf("day");
      const end = dayjs(new Date(p.year(), q * 3 + 3, 0)).endOf("day");
      return [start.format("YYYY-MM-DD"), end.format("YYYY-MM-DD")];
    }
    // year
    const start = picker
      ? picker.startOf("year")
      : dayjs(latestDateStr).startOf("year");
    const end = picker
      ? picker.endOf("year")
      : dayjs(latestDateStr).endOf("year");
    return [start.format("YYYY-MM-DD"), end.format("YYYY-MM-DD")];
  }

  // aggregate transactions into product stats for the selected range
  const rows = useMemo(() => {
    const [startISO, endISO] = getRangeStartEnd(range, pickerValue);
    const start = new Date(startISO + "T00:00:00");
    const end = new Date(endISO + "T23:59:59");

    const map = new Map<
      string,
      ProductStat & { onlineQty: number; walkinQty: number }
    >();
    transactions.forEach((tx) => {
      const t = new Date(tx.date);
      if (t < start || t > end) return;
      if (tx.status !== "completed") return;
      const id = tx.productName + "|" + tx.productEmoji; // fallback key
      const key = tx.productName + "::" + tx.category;
      const existing = map.get(key);
      if (existing) {
        existing.qty += tx.qty;
        existing.revenue += tx.revenue;
        existing.cost += tx.cost;
        existing.profit += tx.profit;
        if (tx.channel === "online") existing.onlineQty += tx.qty;
        else existing.walkinQty += tx.qty;
      } else {
        map.set(key, {
          productId: key,
          name: tx.productName,
          emoji: tx.productEmoji,
          category: tx.category,
          qty: tx.qty,
          revenue: tx.revenue,
          cost: tx.cost,
          profit: tx.profit,
          margin: tx.revenue > 0 ? (tx.profit / tx.revenue) * 100 : 0,
          onlineQty: tx.channel === "online" ? tx.qty : 0,
          walkinQty: tx.channel === "walkin" ? tx.qty : 0,
        });
      }
    });

    const arr: ProductStat[] = Array.from(map.values()).map((v) => ({
      productId: v.productId,
      name: v.name,
      emoji: v.emoji,
      category: v.category,
      qty: v.qty,
      revenue: v.revenue,
      cost: v.cost,
      profit: v.profit,
      margin: v.revenue > 0 ? (v.profit / v.revenue) * 100 : 0,
      onlineQty: v.onlineQty,
      walkinQty: v.walkinQty,
    }));

    const filtered =
      cat === CAT_ALL ? arr : arr.filter((p) => p.category === cat);
    return filtered.sort((a, b) =>
      sort === "desc"
        ? getVal(b, mode) - getVal(a, mode)
        : getVal(a, mode) - getVal(b, mode),
    );
  }, [transactions, mode, cat, sort, range, pickerValue]);

  // max value across all visible segments
  const maxVal = useMemo(
    () =>
      Math.max(
        ...rows.flatMap((p) => getBarSegments(p, mode).map((s) => s.v)),
        1,
      ),
    [rows, mode],
  );

  // summary
  const totalRevenue = rows.reduce((s, p) => s + p.revenue, 0);
  const totalProfit = rows.reduce((s, p) => s + p.profit, 0);
  const topProduct = rows.length > 0 ? rows[0] : null;

  const legend = getLegendItems(mode, categories);

  return (
    <>
      {/* Header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">
            เปรียบเทียบสินค้า
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Horizontal bar · เรียงตามค่าที่เลือก
          </p>
        </div>
      </div>

      {/* Summary row */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        <SummaryCard
          label="ยอดขายรวม"
          value={fmtBaht(totalRevenue)}
          sub={`${rows.length} สินค้า`}
        />
        <SummaryCard
          label="กำไรรวม"
          value={fmtBaht(totalProfit)}
          color="#15803d"
        />
        <SummaryCard
          label="อันดับ 1"
          value={
            topProduct
              ? `${topProduct.emoji ?? ""} ${(topProduct.name ?? "").slice(0, 10)}`
              : "-"
          }
          sub={topProduct ? fmtVal(topProduct, mode) : ""}
          color="#1d4ed8"
        />
      </div>

      {loading ? (
        <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
          <LoadingSpin />
        </div>
      ) : (
        <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
          <div className="p-4">
            {/* Controls row */}
            <div className="flex items-center gap-2 mb-4 flex-wrap">
              {/* Category filter */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <CategoryPill
                  label="ทั้งหมด"
                  active={cat === CAT_ALL}
                  onClick={() => setCat(CAT_ALL)}
                />
                {categories.map((c) => (
                  <CategoryPill
                    key={c}
                    label={c}
                    active={cat === c}
                    onClick={() => setCat(c)}
                  />
                ))}
              </div>

              <div className="flex-1" />

              {/* Sort */}
              <Select
                size="small"
                value={sort}
                onChange={(v) => setSort(v as SortDir)}
                className="!w-32"
                options={[
                  { value: "desc", label: "มาก → น้อย" },
                  { value: "asc", label: "น้อย → มาก" },
                ]}
              />
            </div>
            <div className="flex items-center align-items-center gap-2 mb-4 flex-wrap justify-between">
              <div className="flex items-center gap-2 flex-wrap">
                {/* Time range segment */}
                <div className="flex bg-slate-50 border border-slate-200 rounded-lg p-0.5 gap-0.5">
                  {RANGE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setRange(opt.value)}
                      className={`px-3 py-1.5 text-xs rounded-md font-medium transition-all ${
                        range === opt.value
                          ? "bg-white text-brown-800 shadow-sm"
                          : "text-slate-400 hover:text-slate-600"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {/* Date/Month/Quarter/Year picker */}
                <div>
                  {(() => {
                    const pickerType =
                      range === "day" || range === "week"
                        ? "date"
                        : range === "month"
                          ? "month"
                          : range === "quarter"
                            ? "quarter"
                            : "year";
                    return (
                      <DatePicker
                        picker={pickerType}
                        value={pickerValue}
                        onChange={(v) => setPickerValue(v as Dayjs | null)}
                        size="small"
                        className="!w-40"
                      />
                    );
                  })()}
                </div>
              </div>

              {/* Mode segment */}
              <div className="flex bg-slate-50 border border-slate-200 rounded-lg p-0.5 gap-0.5">
                {MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMode(opt.value)}
                    className={`px-3 py-1.5 text-xs rounded-md font-medium transition-all ${
                      mode === opt.value
                        ? "bg-white text-brown-800 shadow-sm"
                        : "text-slate-400 hover:text-slate-600"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Legend */}
            <div className="flex items-center gap-4 mb-3 flex-wrap">
              {legend.map((item) => (
                <LegendItem
                  key={item.label}
                  color={item.color}
                  label={item.label}
                />
              ))}
            </div>

            {/* Bar rows */}
            {rows.length === 0 ? (
              <Empty description="ไม่พบยอดขายในช่วงเวลานี้" className="py-10" />
            ) : (
              <div className="flex flex-col divide-y divide-slate-50">
                {rows.map((p, idx) => (
                  <div
                    key={p.productId}
                    className="grid items-center gap-2.5 py-2.5"
                    style={{ gridTemplateColumns: "32px 160px 1fr 100px" }}
                  >
                    {/* Rank */}
                    <span className="text-sm text-slate-300 font-medium text-right pr-1">
                      {idx + 1}
                    </span>

                    {/* Product label */}
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="text-base flex-shrink-0"
                        aria-hidden="true"
                      >
                        {p.emoji}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-brown-800 truncate">
                          {p.name}
                        </p>
                        <p className="text-sm text-slate-400">{p.category}</p>
                      </div>
                    </div>

                    {/* Bar */}
                    <HorizontalBar
                      segments={getBarSegments(p, mode)}
                      maxVal={maxVal}
                      mode={mode}
                    />

                    {/* Value + sub */}
                    <div className="text-right">
                      <p className="text-sm font-semibold text-brown-800">
                        {fmtVal(p, mode)}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {getSubText(p, mode)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
