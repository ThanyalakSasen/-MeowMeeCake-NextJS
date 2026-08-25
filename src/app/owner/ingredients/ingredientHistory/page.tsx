"use client";

import { useState, useMemo, useEffect } from "react";
import DataTable, { DataTableAction } from "@/app/components/table";
import {
  Button, Modal, Form, Input, InputNumber, Select,
  Tag, Progress, Divider, Empty,
} from "antd";
import { alert } from "@/lib/alert";
import { DownloadOutlined, PlusOutlined, SaveOutlined, EyeOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import "dayjs/locale/th";
import {
  StockTransaction, TransactionType, TRANSACTION_CONFIG, Ingredient,
} from "@/types/Ingredienttypes";
import { mapApiIngredient, RawIngredient } from "../page";
import { exportToCsv, forceText } from "@/lib/exportCsv";
import { usePermission } from "@/app/components/PermissionsContext";
import LoadingSpin from "@/app/components/LoadingSpin";

dayjs.locale("th");

// เดือนล่าสุด 6 เดือน (รวมเดือนปัจจุบัน) ให้เลือกดูย้อนหลัง
function buildMonthOptions(): { value: string; label: string }[] {
  return Array.from({ length: 6 }, (_, i) => {
    const d = dayjs().subtract(i, "month");
    return { value: d.format("YYYY-MM"), label: `${d.format("MMMM")} ${d.year() + 543}` };
  });
}

interface RawApiTransaction {
  _id: string;
  ingredient_id: string;
  type: TransactionType;
  qty: number;
  unit_id: string;
  note: string;
  po_ref: string | null;
  performed_by: string;
  created_at: string;
}

function mapApiTransaction(
  raw: RawApiTransaction,
  ingMap: Map<string, Ingredient>,
  userMap: Map<string, string>
): StockTransaction {
  const ing = ingMap.get(raw.ingredient_id);
  return {
    id: raw._id,
    ingredientId: raw.ingredient_id,
    ingredientName: ing?.name ?? "(ไม่พบวัตถุดิบ)",
    ingredientEmoji: ing?.emoji ?? "🫙",
    emojiColor: ing?.emojiColor ?? "#f1f5f9",
    type: raw.type,
    qty: raw.qty,
    unit: ing?.unit ?? "",
    note: raw.note ?? "",
    poRef: raw.po_ref,
    performedBy: userMap.get(raw.performed_by) ?? "—",
    createdAt: raw.created_at,
  };
}

// --- Stat Card ---
function StatCard({ label, value, sub, color, dotColor }: {
  label: string; value: number | string; sub: string; color?: string; dotColor?: string;
}) {
  return (
    <div className="bg-white border border-slate-100 rounded-xl px-4 py-3">
      <p className="text-xs text-slate-400 mb-1 flex items-center gap-1.5">
        {dotColor && <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: dotColor }} />}
        {label}
      </p>
      <p className="text-xl font-semibold" style={{ color: color ?? "#1e293b" }}>{value}</p>
      <p className="text-xs text-slate-400 mt-0.5">{sub}</p>
    </div>
  );
}

// --- Bar item ---
function BarItem({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="mb-2 last:mb-0">
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="text-slate-600">{label}</span>
        <span className="font-medium text-slate-700">{value}</span>
      </div>
      <Progress percent={pct} showInfo={false} size="small" strokeColor={color} railColor="#f1f5f9" />
    </div>
  );
}

// --- Month separator ---
function MonthSep({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 py-2 mb-1">
      <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{label}</span>
      <div className="flex-1 h-px bg-slate-100" />
    </div>
  );
}

// --- History list item ---
function HistoryItem({ tx, onClick }: { tx: StockTransaction; onClick: () => void }) {
  const cfg   = TRANSACTION_CONFIG[tx.type];
  const isNeg = tx.type === "use" || tx.type === "adjust";
  return (
    <div
      onClick={onClick}
      role="button"
      aria-label={tx.ingredientName}
      className="bg-white border border-slate-100 rounded-xl px-3.5 py-2.5 mb-2.5 last:mb-0 flex items-center gap-3 hover:border-slate-200 hover:shadow-sm transition-all cursor-pointer"
    >
      <div className="w-8 h-8 rounded-lg flex items-center justify-center text-base flex-shrink-0" style={{ background: tx.emojiColor }}>
        {tx.ingredientEmoji}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-brown-800">{tx.ingredientName}</p>
        <p className="text-xs text-slate-400 mt-0.5">
          {tx.poRef ? `${tx.poRef} · ` : ""}{tx.performedBy} · {dayjs(tx.createdAt).format("HH:mm น.")}
          {tx.note && ` · ${tx.note}`}
        </p>
      </div>
      <div className="text-right flex-shrink-0">
        <p className="text-sm font-bold" style={{ color: cfg.color }}>
          {cfg.sign}{tx.qty.toLocaleString()} {tx.unit}
        </p>
        <span className="text-xs font-semibold px-1.5 py-0.5 rounded-full" style={{ background: cfg.bg, color: cfg.color }}>
          {cfg.label}
        </span>
      </div>
    </div>
  );
}

// --- Log Transaction Modal ---
function LogTransactionModal({ open, ingredients, staff, onClose, onSave }: {
  open: boolean;
  ingredients: Ingredient[];
  staff: { id: string; label: string }[];
  onClose: () => void;
  onSave: (values: { ingredientId: string; type: TransactionType; qty: number; note: string; poRef: string | null; performedBy: string }) => void;
}) {
  const [form] = Form.useForm();
  const handleOk = async () => {
    const v = await form.validateFields();
    onSave({
      ingredientId: v.ingredientId,
      type: v.type,
      qty: v.qty,
      note: v.note ?? "",
      poRef: v.poRef ?? null,
      performedBy: v.performedBy,
    });
    form.resetFields(); onClose();
  };
  return (
    <Modal
      title="บันทึกรายการเบิก/รับวัตถุดิบ"
      open={open}
      onCancel={() => { form.resetFields(); onClose(); }}
      onOk={handleOk}
      okText="บันทึกรายการ"
      cancelText="ยกเลิก"
      okButtonProps={{ icon: <SaveOutlined />, className: "!bg-brown-800 !border-brown-800 hover:!bg-brown-900" }}
      width={420} destroyOnHidden
    >
      <Divider className="!my-3" />
      <Form form={form} layout="vertical" size="small" initialValues={{ type: "use" }}>
        <Form.Item name="ingredientId" label="วัตถุดิบ" rules={[{ required: true, message: "กรุณาเลือกวัตถุดิบ" }]}>
          <Select placeholder="เลือกวัตถุดิบ" options={ingredients.map((i) => ({ value: i.id, label: `${i.emoji} ${i.name}` }))} />
        </Form.Item>
        <div className="grid grid-cols-2 gap-3">
          <Form.Item name="type" label="ประเภทรายการ" rules={[{ required: true }]}>
            <Select options={[
              { value: "use",     label: "เบิกใช้" },
              { value: "receive", label: "รับเข้า" },
              { value: "adjust",  label: "ปรับแก้" },
            ]} />
          </Form.Item>
          <Form.Item name="qty" label="จำนวน" rules={[{ required: true, message: "กรุณากรอกจำนวน" }]}>
            <InputNumber className="!w-full" min={0.01} step={1} placeholder="0" />
          </Form.Item>
        </div>
        <Form.Item name="poRef" label="อ้างอิงใบสั่งผลิต (ถ้ามี)">
          <Input placeholder="เช่น PO-2024-021" />
        </Form.Item>
        <Form.Item name="performedBy" label="ผู้ดำเนินการ" rules={[{ required: true, message: "กรุณาเลือกผู้ดำเนินการ" }]}>
          <Select placeholder="เลือกพนักงาน" options={staff.map((s) => ({ value: s.id, label: s.label }))} />
        </Form.Item>
        <Form.Item name="note" label="หมายเหตุ">
          <Input placeholder="รายละเอียดเพิ่มเติม" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

// --- Main Page ---
export default function IngredientHistoryPage() {
  const { create: canCreate } = usePermission("stock");
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [staff, setStaff] = useState<{ id: string; label: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const monthOptions = useMemo(buildMonthOptions, []);
  const [selectedMonth, setSelectedMonth] = useState(monthOptions[0].value);
  const [typeFilter, setTypeFilter]       = useState<TransactionType | "all">("all");
  const [ingredientFilter, setIngredientFilter] = useState("all");
  const [logOpen, setLogOpen]   = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [ingRes, catRes, unitRes, txnRes, usersRes] = await Promise.all([
          fetch("/api/ingredients?limit=200"),
          fetch("/api/ingredient-categories?limit=100"),
          fetch("/api/units?limit=100"),
          fetch("/api/ingredient-transactions?limit=200"),
          fetch("/api/users?limit=100"),
        ]);
        if (!ingRes.ok || !catRes.ok || !unitRes.ok || !txnRes.ok || !usersRes.ok) throw new Error();
        const [ingJson, catJson, unitJson, txnJson, usersJson] = await Promise.all([
          ingRes.json(), catRes.json(), unitRes.json(), txnRes.json(), usersRes.json(),
        ]);
        if (cancelled) return;
        const catMap = new Map<string, string>(
          catJson.data.map((c: { _id: string; ingredient_category_name: string }) => [c._id, c.ingredient_category_name])
        );
        const unitMap = new Map<string, string>(
          unitJson.data.map((u: { _id: string; unit_name: string }) => [u._id, u.unit_name])
        );
        const mappedIngredients: Ingredient[] = ingJson.data.map((r: RawIngredient) => mapApiIngredient(r, catMap, unitMap));
        const ingMap = new Map(mappedIngredients.map((i) => [i.id, i]));
        const userLabelMap = new Map<string, string>(
          usersJson.data.map((u: { _id: string; email?: string }) => [u._id, u.email ?? "(ไม่ทราบชื่อ)"])
        );
        setIngredients(mappedIngredients);
        setStaff(usersJson.data.map((u: { _id: string; email?: string }) => ({ id: u._id, label: u.email ?? "(ไม่ทราบชื่อ)" })));
        setTransactions(txnJson.data.map((t: RawApiTransaction) => mapApiTransaction(t, ingMap, userLabelMap)));
      } catch {
        if (!cancelled) alert.error("โหลดข้อมูลประวัติวัตถุดิบไม่สำเร็จ");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Filters ---
  const filtered = useMemo(() => transactions.filter((t) => {
    const matchMonth = t.createdAt.startsWith(selectedMonth);
    const matchType  = typeFilter === "all" || t.type === typeFilter;
    const matchIng   = ingredientFilter === "all" || t.ingredientId === ingredientFilter;
    return matchMonth && matchType && matchIng;
  }), [transactions, selectedMonth, typeFilter, ingredientFilter]);

  // Group by date
  const grouped = useMemo(() => {
    const map = new Map<string, StockTransaction[]>();
    filtered.forEach((t) => {
      const day = t.createdAt.slice(0, 10);
      if (!map.has(day)) map.set(day, []);
      map.get(day)!.push(t);
    });
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  // Stats
  const allMonth    = transactions.filter((t) => t.createdAt.startsWith(selectedMonth));
  const useCount    = allMonth.filter((t) => t.type === "use").length;
  const receiveCount= allMonth.filter((t) => t.type === "receive").length;
  const adjustCount = allMonth.filter((t) => t.type === "adjust").length;

  // Ingredient usage breakdown
  const usageMap = allMonth
    .filter((t) => t.type === "use")
    .reduce<Record<string, number>>((acc, t) => { acc[t.ingredientName] = (acc[t.ingredientName] ?? 0) + t.qty; return acc; }, {});
  const usageSorted = Object.entries(usageMap).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxUsage    = usageSorted[0]?.[1] ?? 1;

  const BAR_COLORS = ["#fcd34d", "#f9a8d4", "#93c5fd", "#6ee7b7", "#c4b5fd"];

  const handleSave = async (values: { ingredientId: string; type: TransactionType; qty: number; note: string; poRef: string | null; performedBy: string }) => {
    const ing = ingredients.find((i) => i.id === values.ingredientId);
    if (!ing) return;
    try {
      // หา unit_id จริงของวัตถุดิบตัวนี้จาก DB (mapApiIngredient เก็บแค่ชื่อหน่วยไว้)
      const ingRes = await fetch(`/api/ingredients/${values.ingredientId}`);
      const ingJson = await ingRes.json();

      const res = await fetch("/api/ingredient-transactions", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ingredient_id: values.ingredientId, type: values.type, qty: values.qty,
          unit_id: ingJson.data.unit_id, note: values.note, po_ref: values.poRef, performed_by: values.performedBy,
        }),
      });
      if (!res.ok) throw new Error();
      const json = await res.json();
      const userMap = new Map(staff.map((s) => [s.id, s.label]));
      const ingMap = new Map(ingredients.map((i) => [i.id, i]));
      setTransactions((prev) => [mapApiTransaction(json.data, ingMap, userMap), ...prev]);

      // ปรับ current_stock ของวัตถุดิบตามประเภทรายการ (เบิกใช้/ปรับแก้ = ลด, รับเข้า = เพิ่ม)
      const delta = values.type === "receive" ? values.qty : -values.qty;
      const newStock = Math.max(ing.currentQty + delta, 0);
      await fetch(`/api/ingredients/${values.ingredientId}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ current_stock: newStock }),
      });
      setIngredients((prev) => prev.map((i) => (i.id === ing.id ? { ...i, currentQty: newStock } : i)));

      alert.success("บันทึกรายการเรียบร้อยแล้ว");
    } catch {
      alert.error("บันทึกรายการไม่สำเร็จ");
    }
  };

  // --- Export ประวัติการเบิกใช้ (CSV) ตามตัวกรองที่แสดงอยู่บนหน้าจอ ---
  const handleExport = () => {
    if (filtered.length === 0) {
      alert.info("ไม่มีข้อมูลให้ Export ในตัวกรองนี้");
      return;
    }
    const headers = ["วันที่", "เวลา", "วัตถุดิบ", "ประเภท", "จำนวน", "หน่วย", "อ้างอิง (PO)", "ผู้ดำเนินการ", "หมายเหตุ"];
    const rows = filtered.map((t) => {
      const cfg = TRANSACTION_CONFIG[t.type];
      return [
        forceText(dayjs(t.createdAt).format("DD/MM/YYYY")),
        forceText(dayjs(t.createdAt).format("HH:mm")),
        t.ingredientName,
        cfg.label,
        `${cfg.sign}${t.qty}`,
        t.unit,
        t.poRef ?? "",
        t.performedBy,
        t.note,
      ];
    });
    exportToCsv(`ประวัติการเบิกใช้วัตถุดิบ_${selectedMonth}`, headers, rows);
    alert.success(`Export ประวัติการเบิกใช้ ${filtered.length} รายการเรียบร้อยแล้ว`);
  };

  // Table columns
  const columns: ColumnsType<StockTransaction> = [
    {
      title: "วัตถุดิบ", key: "ingredient",
      render: (_, r) => (
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center text-sm border border-slate-100 flex-shrink-0" style={{ background: r.emojiColor }}>{r.ingredientEmoji}</div>
          <p className="text-xs font-medium text-brown-800">{r.ingredientName}</p>
        </div>
      ),
    },
    {
      title: "ประเภท", key: "type", width: 90,
      render: (_, r) => { const cfg = TRANSACTION_CONFIG[r.type]; return <Tag className="!text-xs !py-0 !leading-5" style={{ background: cfg.bg, color: cfg.color, borderColor: "transparent" }}>{cfg.label}</Tag>; },
    },
    {
      title: "จำนวน", key: "qty", width: 100,
      render: (_, r) => { const cfg = TRANSACTION_CONFIG[r.type]; return <span className="text-xs font-semibold" style={{ color: cfg.color }}>{cfg.sign}{r.qty.toLocaleString()} {r.unit}</span>; },
    },
    {
      title: "อ้างอิง", dataIndex: "poRef", key: "poRef", width: 110,
      render: (v: string | null) => <span className="text-xs text-slate-400 font-mono">{v ?? "—"}</span>,
    },
    {
      title: "ผู้ดำเนินการ", dataIndex: "performedBy", key: "by", width: 100,
      render: (v: string) => <span className="text-xs text-slate-500">{v}</span>,
    },
    {
      title: "เวลา", key: "createdAt", width: 130,
      render: (_, r) => <span className="text-xs text-slate-400">{dayjs(r.createdAt).format("D MMM HH:mm")}</span>,
    },
    {
      title: "หมายเหตุ", dataIndex: "note", key: "note",
      render: (v: string) => <span className="text-xs text-slate-400">{v || "—"}</span>,
    },
  ];

  const rowActions: DataTableAction<StockTransaction>[] = [
    { key: "view", icon: <EyeOutlined />, tooltip: "ดูรายละเอียด", onClick: (r) => alert.info(`${r.ingredientName} · ${TRANSACTION_CONFIG[r.type].label} ${r.qty} ${r.unit}`) },
  ];

  return (
    <>
      {/* ===== History Content ===== */}
      <div className="flex items-start justify-between mb-5">
        <div><h1 className="text-base font-semibold text-brown-800">ประวัติการเบิกใช้</h1><p className="text-xs text-slate-400 mt-0.5">บันทึกการเบิก-รับ-ปรับปริมาณวัตถุดิบ</p></div>
        <div className="flex gap-2 flex-shrink-0">
          <Button type="primary" icon={<DownloadOutlined />} className="!bg-brown-800 !border-brown-800 hover:!bg-brown-900 !text-xs !h-8" onClick={handleExport}>Export</Button>
          {canCreate && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setLogOpen(true)}
              className="!bg-brown-800 !border-brown-800 hover:!bg-brown-900 !text-xs !h-8">บันทึกรายการ</Button>
          )}
        </div>
      </div>

      {loading && <LoadingSpin />}

      {/* Stats */}
      <div className="grid grid-cols-4 gap-3 mb-5">
        <StatCard label="รายการเดือนนี้" value={allMonth.length}  sub="รายการ" />
        <StatCard label="เบิกใช้"         value={useCount}          sub="ครั้ง"   color="#be185d" dotColor="#ec4899" />
        <StatCard label="รับเข้า"         value={receiveCount}       sub="ครั้ง"   color="#15803d" dotColor="#22c55e" />
        <StatCard label="ปรับแก้"         value={adjustCount}        sub="ครั้ง"   color="#b45309" dotColor="#f59e0b" />
      </div>

      <div className="grid gap-4" style={{ gridTemplateColumns: "minmax(0,1fr) 220px" }}>

        {/* Left: list + table */}
        <div>
          {/* Filters */}
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            <Select size="small" value={selectedMonth} onChange={setSelectedMonth} className="!w-44" options={monthOptions} />
            <Select size="small" value={typeFilter} onChange={(v) => setTypeFilter(v as TransactionType | "all")} className="!w-32"
              options={[{ value:"all", label:"ทุกประเภท" }, { value:"use", label:"เบิกใช้" }, { value:"receive", label:"รับเข้า" }, { value:"adjust", label:"ปรับแก้" }]} />
            <Select size="small" value={ingredientFilter} onChange={setIngredientFilter} className="!w-44"
              options={[{ value:"all", label:"วัตถุดิบทั้งหมด" }, ...ingredients.map((i) => ({ value: i.id, label: `${i.emoji} ${i.name}` }))]} />
          </div>

          {/* Timeline list */}
          {grouped.length === 0 ? (
            <Empty description="ไม่พบรายการในช่วงเวลานี้" className="py-12" />
          ) : (
            grouped.map(([day, txs]) => (
              <div key={day}>
                <MonthSep label={dayjs(day).format("D MMMM YYYY")} />
                {txs.map((tx) => (
                  <HistoryItem key={tx.id} tx={tx} onClick={() => alert.info(`${tx.ingredientName}: ${TRANSACTION_CONFIG[tx.type].label} ${tx.qty} ${tx.unit}`)} />
                ))}
              </div>
            ))
          )}
        </div>

        {/* Right panel */}
        <div className="flex flex-col gap-3">
          {/* Bar chart */}
          <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100"><p className="text-sm font-semibold text-brown-800">วัตถุดิบที่ใช้มากสุด</p></div>
            <div className="px-4 py-3">
              {usageSorted.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">ยังไม่มีข้อมูล</p>
              ) : usageSorted.map(([name, qty], i) => (
                <BarItem key={name} label={name.split("อ")[0].slice(0, 6)} value={qty} max={maxUsage} color={BAR_COLORS[i % BAR_COLORS.length]} />
              ))}
            </div>
          </div>

          {/* Summary */}
          <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100"><p className="text-sm font-semibold text-brown-800">สรุป{monthOptions.find((m) => m.value === selectedMonth)?.label}</p></div>
            <div className="px-4 py-3 flex flex-col gap-2">
              {[
                { label: "รับเข้าทั้งหมด",  value: String(receiveCount) + " ครั้ง", color: "#15803d" },
                { label: "เบิกใช้ทั้งหมด",  value: String(useCount) + " ครั้ง",    color: "#be185d" },
                { label: "ปรับแก้",          value: String(adjustCount) + " ครั้ง", color: "#b45309" },
                { label: "รายการทั้งหมด",    value: String(allMonth.length) + " รายการ" },
              ].map(({ label, value, color }) => (
                <div key={label} className="flex items-center justify-between border-b border-slate-50 last:border-0 py-1.5">
                  <span className="text-xs text-slate-400">{label}</span>
                  <span className="text-xs font-semibold" style={{ color: color ?? "#1e293b" }}>{value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Full table */}
      <div className="mt-4">
        <p className="text-sm font-semibold text-brown-800 mb-3">ตารางรายการทั้งหมด</p>
        <DataTable<StockTransaction>
          data={transactions}
          columns={columns}
          searchFields={["ingredientName", "poRef", "performedBy"]}
          searchPlaceholder="ค้นหาวัตถุดิบ, ใบสั่งผลิต, พนักงาน..."
          rowActions={rowActions}
          scrollX={700}
          emptyText="ยังไม่มีบันทึกรายการ"
        />
      </div>

      <LogTransactionModal open={logOpen} ingredients={ingredients} staff={staff} onClose={() => setLogOpen(false)} onSave={handleSave} />
      {/* ===== End History Content ===== */}
    </>
  );
}