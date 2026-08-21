"use client";

import { useState, useMemo, useEffect } from "react";
import {
  Button, Modal, Form, InputNumber, Select, Input,
  Progress, Tag, Popconfirm, Alert, Divider, message, Empty, Checkbox,
} from "antd";
import { PlusOutlined, SaveOutlined, ToolOutlined, WarningOutlined, DownloadOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import {
  Ingredient, STATUS_CONFIG,
  getStatus, stockPct, progressColor, fmt,
} from "@/types/Ingredienttypes";
import { mapApiIngredient, RawIngredient } from "../page";

// ผู้ใช้ปัจจุบัน (ยังไม่มีระบบ auth session ฝั่ง client จึงอ้างอิง user คนแรกที่เป็นเจ้าของร้านไปก่อน)
async function getOwnerUserId(): Promise<string | null> {
  try {
    const [usersRes, rolesRes] = await Promise.all([
      fetch("/api/users?limit=50"),
      fetch("/api/roles?limit=50"),
    ]);
    const users = (await usersRes.json()).data as { _id: string; role_id: string }[];
    const roles = (await rolesRes.json()).data as { _id: string; role_type: string }[];
    const owner = users.find((u) => roles.find((r) => r._id === u.role_id && r.role_type === "Owner"));
    return owner?._id ?? users[0]?._id ?? null;
  } catch {
    return null;
  }
}

// --- Receive Stock Modal ---
function ReceiveModal({ ing, open, onClose, onSave }: {
  ing: Ingredient | null; open: boolean; onClose: () => void;
  onSave: (id: string, qty: number, note: string) => void;
}) {
  const [form] = Form.useForm();
  if (!ing) return null;
  const handleOk = async () => {
    const v = await form.validateFields();
    onSave(ing.id, v.qty, v.note ?? "");
    form.resetFields(); onClose();
  };
  return (
    <Modal title={`รับวัตถุดิบเข้าสต็อก — ${ing.name}`} open={open}
      onCancel={() => { form.resetFields(); onClose(); }} onOk={handleOk}
      okText="บันทึกการรับเข้า" cancelText="ยกเลิก"
      okButtonProps={{ icon: <SaveOutlined />, className: "!bg-slate-800 !border-slate-800 hover:!bg-slate-900" }}
      width={380} destroyOnHidden>
      <Divider className="!my-3" />
      <div className="flex items-center gap-3 mb-4 bg-slate-50 p-3 rounded-lg">
        <span className="text-2xl" aria-hidden="true">{ing.emoji}</span>
        <div>
          <p className="text-sm font-semibold text-slate-800">{ing.name}</p>
          <p className="text-xs text-slate-400">คงเหลือปัจจุบัน: <strong>{ing.currentQty.toLocaleString()} {ing.unit}</strong></p>
        </div>
      </div>
      <Form form={form} layout="vertical" size="small">
        <Form.Item name="qty" label={`จำนวนที่รับเข้า (${ing.unit})`} rules={[{ required: true, message: "กรุณากรอกจำนวน" }]}>
          <InputNumber className="!w-full" min={0.01} step={1} placeholder="0" />
        </Form.Item>
        <Form.Item name="note" label="หมายเหตุ">
          <Input placeholder="เช่น รับจากซัพพลายเออร์, ซื้อตลาด" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

// --- Adjust Stock Modal ---
function AdjustModal({ ing, open, onClose, onSave }: {
  ing: Ingredient | null; open: boolean; onClose: () => void;
  onSave: (id: string, newQty: number, note: string) => void;
}) {
  const [form] = Form.useForm();
  if (!ing) return null;
  const handleOk = async () => {
    const v = await form.validateFields();
    onSave(ing.id, v.newQty, v.note ?? "");
    form.resetFields(); onClose();
  };
  return (
    <Modal title={`ปรับสต็อก — ${ing.name}`} open={open}
      onCancel={() => { form.resetFields(); onClose(); }} onOk={handleOk}
      okText="บันทึกการปรับ" cancelText="ยกเลิก"
      okButtonProps={{ icon: <SaveOutlined />, className: "!bg-slate-800 !border-slate-800 hover:!bg-slate-900" }}
      width={380} destroyOnHidden>
      <Divider className="!my-3" />
      <Form form={form} layout="vertical" size="small" initialValues={{ newQty: ing.currentQty }}>
        <p className="text-xs text-slate-400 mb-3">ปัจจุบัน: <strong>{ing.currentQty} {ing.unit}</strong></p>
        <Form.Item name="newQty" label={`ปริมาณใหม่ (${ing.unit})`} rules={[{ required: true }]}>
          <InputNumber className="!w-full" min={0} />
        </Form.Item>
        <Form.Item name="note" label="เหตุผลการปรับ" rules={[{ required: true, message: "กรุณาระบุเหตุผล" }]}>
          <Input placeholder="เช่น นับสต็อกจริง, สินค้าเสีย" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

// --- Bulk Receive Modal (รับวัตถุดิบเข้าหลายรายการพร้อมกัน) ---
interface BulkReceiveRow {
  id: string;
  checked: boolean;
  qty: number;
}

function BulkReceiveModal({ items, open, onClose, onSave }: {
  items: Ingredient[]; open: boolean; onClose: () => void;
  onSave: (entries: { id: string; qty: number }[], note: string) => void;
}) {
  // หมายเหตุ: parent จะ remount component นี้ทุกครั้งที่เปิด (ผ่าน key)
  // จึงตั้งค่าเริ่มต้นของแถวตรงนี้ได้เลยโดยไม่ต้องใช้ useEffect
  const [rows, setRows] = useState<BulkReceiveRow[]>(() =>
    items.map((ing) => ({
      id: ing.id,
      checked: true,
      qty: Math.max(ing.maxQty - ing.currentQty, 0),
    }))
  );
  const [note, setNote] = useState("");

  const toggleAll = (checked: boolean) => setRows((prev) => prev.map((r) => ({ ...r, checked })));
  const updateRow = (id: string, patch: Partial<BulkReceiveRow>) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const selectedCount = rows.filter((r) => r.checked && r.qty > 0).length;

  const handleOk = () => {
    const entries = rows.filter((r) => r.checked && r.qty > 0).map((r) => ({ id: r.id, qty: r.qty }));
    if (entries.length === 0) return;
    onSave(entries, note);
  };

  return (
    <Modal
      title="รับวัตถุดิบเข้าหลายรายการ"
      open={open}
      onCancel={onClose}
      onOk={handleOk}
      okText={`บันทึกรับเข้า (${selectedCount})`}
      cancelText="ยกเลิก"
      okButtonProps={{
        icon: <SaveOutlined />,
        disabled: selectedCount === 0,
        className: "!bg-slate-800 !border-slate-800 hover:!bg-slate-900",
      }}
      width={480}
      destroyOnHidden
    >
      <Divider className="!my-3" />

      {items.length === 0 ? (
        <Empty description="ไม่มีวัตถุดิบที่ต่ำกว่าเกณฑ์ที่กำหนด" className="py-8" />
      ) : (
        <>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-slate-400">รายการที่ต่ำกว่าเกณฑ์ที่กำหนด ({items.length})</p>
            <div className="flex gap-3">
              <button type="button" className="text-xs text-slate-500 hover:text-slate-800 underline" onClick={() => toggleAll(true)}>เลือกทั้งหมด</button>
              <button type="button" className="text-xs text-slate-500 hover:text-slate-800 underline" onClick={() => toggleAll(false)}>ไม่เลือกเลย</button>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto pr-1">
            {items.map((ing) => {
              const row = rows.find((r) => r.id === ing.id);
              if (!row) return null;
              const cfg = STATUS_CONFIG[getStatus(ing)];
              return (
                <div
                  key={ing.id}
                  className={`flex items-center gap-2.5 border rounded-lg px-3 py-2 mb-2 last:mb-0 transition-colors ${
                    row.checked ? "border-slate-200 bg-white" : "border-slate-100 bg-slate-50 opacity-60"
                  }`}
                >
                  <Checkbox checked={row.checked} onChange={(e) => updateRow(ing.id, { checked: e.target.checked })} />
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center text-sm flex-shrink-0" style={{ background: ing.emojiColor }} aria-hidden="true">
                    {ing.emoji}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-medium text-slate-800 truncate">{ing.name}</p>
                      <Tag color={cfg.antColor} className="!text-xs !py-0 !leading-4 !m-0 flex-shrink-0">{cfg.label}</Tag>
                    </div>
                    <p className="text-xs text-slate-400">คงเหลือ {ing.currentQty} {ing.unit} · ขั้นต่ำ {ing.minQty}</p>
                  </div>
                  <InputNumber
                    size="small" className="!w-24" min={0} step={1}
                    disabled={!row.checked}
                    value={row.qty}
                    onChange={(v) => updateRow(ing.id, { qty: v ?? 0 })}
                  />
                </div>
              );
            })}
          </div>

          <Divider className="!my-3" />
          <Form layout="vertical" size="small">
            <Form.Item label="หมายเหตุ (ใช้กับทุกรายการที่เลือก)" className="!mb-0">
              <Input placeholder="เช่น รับจากซัพพลายเออร์รอบเช้า" value={note} onChange={(e) => setNote(e.target.value)} />
            </Form.Item>
          </Form>
        </>
      )}
    </Modal>
  );
}

// --- Stock Card ---
function StockCard({ ing, onReceive, onAdjust }: {
  ing: Ingredient; onReceive: (i: Ingredient) => void; onAdjust: (i: Ingredient) => void;
}) {
  const status = getStatus(ing);
  const pct    = stockPct(ing);
  const cfg    = STATUS_CONFIG[status];
  return (
    <div className={`bg-white border border-slate-100 rounded-xl overflow-hidden hover:shadow-md hover:border-slate-200 transition-all`}>
      <div className="px-3.5 py-2.5 border-b border-slate-100">
        <div className="flex items-start justify-between mb-0.5">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center text-sm flex-shrink-0 border border-slate-100" style={{ background: ing.emojiColor }}>
              {ing.emoji}
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-800">{ing.name}</p>
              <p className="text-xs text-slate-400">{ing.unit} · {ing.supplier}</p>
            </div>
          </div>
          <Tag color={cfg.antColor} className="!text-xs !py-0 !leading-4 !m-0">{cfg.label}</Tag>
        </div>
      </div>
      <div className="px-3.5 py-2.5">
        <p className="text-xl font-bold" style={{ color: cfg.text }}>{ing.currentQty.toLocaleString()}</p>
        <p className="text-xs text-slate-400 mb-2">คงเหลือ {ing.unit} · ขั้นต่ำ {ing.minQty.toLocaleString()}</p>
        <Progress percent={pct} showInfo={false} size="small" strokeColor={progressColor(status)} trailColor="#f1f5f9" />
      </div>
      <div className="flex items-center justify-between px-3.5 py-2 border-t border-slate-100">
        <span className="text-xs text-slate-400">อัปเดต {dayjs(ing.updatedAt).format("D MMM")}</span>
        <div className="flex gap-1.5">
          <Button size="small" className="!text-xs !h-6" icon={<ToolOutlined />} onClick={() => onAdjust(ing)}>ปรับ</Button>
          <Button size="small" type="primary" className="!text-xs !h-6 !bg-slate-800 !border-slate-800 hover:!bg-slate-900" icon={<PlusOutlined />} onClick={() => onReceive(ing)}>รับเข้า</Button>
        </div>
      </div>
    </div>
  );
}

// --- Main Page ---
export default function IngredientStockPage() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [receiveTarget, setReceiveTarget] = useState<Ingredient | null>(null);
  const [adjustTarget, setAdjustTarget]   = useState<Ingredient | null>(null);
  const [bulkReceiveOpen, setBulkReceiveOpen] = useState(false);
  const [bulkReceiveKey, setBulkReceiveKey]   = useState(0);
  const [messageApi, contextHolder] = message.useMessage();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [ingRes, catRes, unitRes, ownerUserId] = await Promise.all([
          fetch("/api/ingredients?limit=200"),
          fetch("/api/ingredient-categories?limit=100"),
          fetch("/api/units?limit=100"),
          getOwnerUserId(),
        ]);
        if (!ingRes.ok || !catRes.ok || !unitRes.ok) throw new Error();
        const [ingJson, catJson, unitJson] = await Promise.all([ingRes.json(), catRes.json(), unitRes.json()]);
        if (cancelled) return;
        const catMap = new Map<string, string>(
          catJson.data.map((c: { _id: string; ingredient_category_name: string }) => [c._id, c.ingredient_category_name])
        );
        const unitMap = new Map<string, string>(
          unitJson.data.map((u: { _id: string; unit_name: string }) => [u._id, u.unit_name])
        );
        setIngredients(ingJson.data.map((r: RawIngredient) => mapApiIngredient(r, catMap, unitMap)));
        setOwnerId(ownerUserId);
      } catch {
        if (!cancelled) messageApi.error("โหลดข้อมูลสต็อกวัตถุดิบไม่สำเร็จ");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const alertItems = useMemo(() => ingredients.filter((i) => getStatus(i) !== "ok"), [ingredients]);
  const urgent     = alertItems.filter((i) => getStatus(i) === "out");
  const low        = alertItems.filter((i) => getStatus(i) === "low");
  const normal     = ingredients.filter((i) => getStatus(i) === "ok");

  const totalValue = useMemo(() =>
    ingredients.reduce((s, i) => s + i.currentQty * i.costPerUnit, 0), [ingredients]);

  // อัปเดต current_stock จริงใน DB + บันทึก log การเคลื่อนไหวสต็อก (ingredient-transactions)
  async function persistStockChange(
    ing: Ingredient, newQty: number, type: "receive" | "adjust", qty: number, note: string
  ): Promise<boolean> {
    try {
      const res = await fetch(`/api/ingredients/${ing.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ current_stock: newQty }),
      });
      if (!res.ok) throw new Error();
      if (ownerId) {
        // หา unit_id จริงจาก state เดิม — mapApiIngredient เก็บแค่ชื่อหน่วยไว้ จึงต้อง refetch ทีละตัวไม่คุ้ม
        // ใช้วิธีดึง unit_id จาก ingredient document ตรงๆ อีกครั้งแทน
        const ingRes = await fetch(`/api/ingredients/${ing.id}`);
        const ingJson = await ingRes.json();
        await fetch("/api/ingredient-transactions", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ingredient_id: ing.id, type, qty, unit_id: ingJson.data.unit_id, note, performed_by: ownerId }),
        });
      }
      return true;
    } catch {
      return false;
    }
  }

  const handleReceive = async (id: string, qty: number, note: string) => {
    const target = ingredients.find((i) => i.id === id);
    if (!target) return;
    const newQty = target.currentQty + qty;
    const prev = ingredients;
    setIngredients((p) => p.map((i) => (i.id === id ? { ...i, currentQty: newQty, updatedAt: dayjs().format("YYYY-MM-DD") } : i)));
    const ok = await persistStockChange(target, newQty, "receive", qty, note);
    if (ok) messageApi.success(`รับวัตถุดิบเข้าสต็อก +${qty} ${target.unit}`);
    else { setIngredients(prev); messageApi.error("บันทึกการรับเข้าไม่สำเร็จ"); }
  };

  const handleAdjust = async (id: string, newQty: number, note: string) => {
    const target = ingredients.find((i) => i.id === id);
    if (!target) return;
    const prev = ingredients;
    setIngredients((p) => p.map((i) => (i.id === id ? { ...i, currentQty: newQty, updatedAt: dayjs().format("YYYY-MM-DD") } : i)));
    const ok = await persistStockChange(target, newQty, "adjust", Math.abs(newQty - target.currentQty), note);
    if (ok) messageApi.success("ปรับสต็อกเรียบร้อยแล้ว");
    else { setIngredients(prev); messageApi.error("ปรับสต็อกไม่สำเร็จ"); }
  };

  const handleBulkReceive = async (entries: { id: string; qty: number }[], note: string) => {
    const today = dayjs().format("YYYY-MM-DD");
    const prev = ingredients;
    setIngredients((p) => p.map((i) => {
      const entry = entries.find((e) => e.id === i.id);
      return entry ? { ...i, currentQty: i.currentQty + entry.qty, updatedAt: today } : i;
    }));
    setBulkReceiveOpen(false);
    try {
      await Promise.all(entries.map((e) => {
        const target = prev.find((i) => i.id === e.id);
        if (!target) return Promise.resolve();
        return persistStockChange(target, target.currentQty + e.qty, "receive", e.qty, note);
      }));
      messageApi.success(`รับวัตถุดิบเข้าสต็อก ${entries.length} รายการเรียบร้อยแล้ว${note ? ` · ${note}` : ""}`);
    } catch {
      setIngredients(prev);
      messageApi.error("บันทึกการรับเข้าบางรายการไม่สำเร็จ");
    }
  };

  const openBulkReceive = () => {
    setBulkReceiveKey((k) => k + 1); // บังคับให้ modal remount เพื่อรีเซ็ตค่าที่กรอกไว้รอบก่อน
    setBulkReceiveOpen(true);
  };

  // --- Export รายการสั่งซื้อ (CSV) สำหรับวัตถุดิบที่ใกล้หมด/หมดสต็อก ---
  const handleExportPurchaseList = () => {
    if (alertItems.length === 0) {
      messageApi.info("ไม่มีวัตถุดิบที่ต้องสั่งซื้อในขณะนี้");
      return;
    }

    const headers = [
      "SKU", "ชื่อวัตถุดิบ", "ซัพพลายเออร์", "สถานะ",
      "คงเหลือ", "ขั้นต่ำ", "หน่วย", "แนะนำสั่งซื้อ", "ต้นทุน/หน่วย", "มูลค่าประมาณ",
    ];
    const rows = alertItems.map((ing) => {
      const suggestedQty = Math.max(ing.maxQty - ing.currentQty, 0);
      const estCost = suggestedQty * ing.costPerUnit;
      return [
        ing.sku,
        ing.name,
        ing.supplier,
        STATUS_CONFIG[getStatus(ing)].label,
        ing.currentQty,
        ing.minQty,
        ing.unit,
        suggestedQty,
        ing.costPerUnit.toFixed(2),
        estCost.toFixed(2),
      ];
    });

    const csvContent = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\r\n");

    // เติม UTF-8 BOM เพื่อให้ Excel เปิดไฟล์แล้วอ่านภาษาไทยถูกต้อง
    const bom = String.fromCharCode(0xfeff);
    const blob = new Blob([bom + csvContent], { type: "text/csv;charset=utf-8;" });
    const url  = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `รายการสั่งซื้อวัตถุดิบ_${dayjs().format("YYYYMMDD")}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    messageApi.success(`Export รายการสั่งซื้อ ${alertItems.length} รายการเรียบร้อยแล้ว`);
  };

  return (
    <>
      {contextHolder}
      {/* ===== Stock Content ===== */}
      <div className="flex items-start justify-between mb-5">
        <div><h1 className="text-base font-semibold text-slate-800">สต็อกวัตถุดิบ</h1><p className="text-xs text-slate-400 mt-0.5">ติดตามปริมาณคงเหลือและรับแจ้งเตือนเมื่อใกล้หมด</p></div>
        <div className="flex gap-2 flex-shrink-0">
          {alertItems.length > 0 && (
            <Button icon={<DownloadOutlined />} className="!text-xs !h-8" onClick={handleExportPurchaseList}>
              Export รายการสั่งซื้อ ({alertItems.length})
            </Button>
          )}
          <Button type="primary" icon={<PlusOutlined />} onClick={openBulkReceive}
            className="!bg-slate-800 !border-slate-800 hover:!bg-slate-900 !text-xs !h-8">รับวัตถุดิบเข้า</Button>
        </div>
      </div>

      {loading && <div className="py-16 text-center text-sm text-slate-400">กำลังโหลดข้อมูลสต็อกวัตถุดิบ...</div>}

      {!loading && (
        <>
          {/* Stats */}
          <div className="grid grid-cols-4 gap-3 mb-5">
            {[
              { label: "สต็อกรวม",    value: ingredients.length,   sub: "รายการ",       color: undefined     },
              { label: "ใกล้หมด",     value: low.length,           sub: "ต้องสั่งซื้อ", color: "#b45309"     },
              { label: "หมดแล้ว",     value: urgent.length,        sub: "เร่งด่วน",     color: "#dc2626"     },
              { label: "มูลค่าสต็อก", value: fmt(totalValue),      sub: "ประมาณการ",    color: undefined     },
            ].map((s) => (
              <div key={s.label} className="bg-white border border-slate-100 rounded-xl px-4 py-3">
                <p className="text-xs text-slate-400 mb-1">{s.label}</p>
                <p className="text-xl font-semibold" style={{ color: s.color ?? "#1e293b" }}>{s.value}</p>
                <p className="text-xs text-slate-400 mt-0.5">{s.sub}</p>
              </div>
            ))}
          </div>

          {/* Urgent alerts */}
          {urgent.length > 0 && (
            <div className="mb-4">
              <p className="text-xs font-semibold text-red-600 mb-2 flex items-center gap-1.5">
                <WarningOutlined /> ต้องสั่งซื้อด่วน ({urgent.length})
              </p>
              <div className="flex flex-col gap-2">
                {urgent.map((ing) => (
                  <div key={ing.id} className="flex items-center gap-3 bg-white border-l-4 border-red-400 border border-slate-100 rounded-xl px-3.5 py-2.5">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center text-base flex-shrink-0" style={{ background: ing.emojiColor }}>{ing.emoji}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-slate-800">{ing.name}</p>
                      <p className="text-xs text-slate-400">เหลือ {ing.currentQty} {ing.unit} · ขั้นต่ำ {ing.minQty} · ขาด {Math.max(0, ing.minQty - ing.currentQty)} {ing.unit}</p>
                    </div>
                    <div className="text-right flex-shrink-0 mr-2">
                      <p className="text-sm font-bold text-red-600">{ing.currentQty} {ing.unit}</p>
                      <p className="text-xs text-slate-400">ต้องการ {ing.minQty}</p>
                    </div>
                    <Button size="small" type="primary" danger className="!text-xs !h-7 flex-shrink-0" onClick={() => setReceiveTarget(ing)}>สั่งซื้อ</Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Low stock */}
          {low.length > 0 && (
            <div className="mb-4">
              <p className="text-xs font-semibold text-amber-600 mb-2 flex items-center gap-1.5">
                <WarningOutlined /> ใกล้หมด ({low.length})
              </p>
              <div className="flex flex-col gap-2">
                {low.map((ing) => (
                  <div key={ing.id} className="flex items-center gap-3 bg-white border-l-4 border-amber-400 border border-slate-100 rounded-xl px-3.5 py-2.5">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center text-base flex-shrink-0" style={{ background: ing.emojiColor }}>{ing.emoji}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-slate-800">{ing.name}</p>
                      <p className="text-xs text-slate-400">เหลือ {ing.currentQty} {ing.unit} · ขั้นต่ำ {ing.minQty} {ing.unit}</p>
                    </div>
                    <div className="text-right flex-shrink-0 mr-2">
                      <p className="text-sm font-bold text-amber-600">{ing.currentQty} {ing.unit}</p>
                    </div>
                    <Button size="small" className="!text-xs !h-7 flex-shrink-0" onClick={() => setReceiveTarget(ing)}>สั่งซื้อ</Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Normal stock grid */}
          {normal.length > 0 && (
            <>
              <p className="text-xs font-semibold text-slate-500 mb-3">สต็อกปกติ ({normal.length})</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {normal.map((ing) => (
                  <StockCard key={ing.id} ing={ing}
                    onReceive={(i) => setReceiveTarget(i)}
                    onAdjust={(i) => setAdjustTarget(i)} />
                ))}
              </div>
            </>
          )}
        </>
      )}

      <ReceiveModal ing={receiveTarget} open={!!receiveTarget} onClose={() => setReceiveTarget(null)} onSave={handleReceive} />
      <AdjustModal  ing={adjustTarget}  open={!!adjustTarget}  onClose={() => setAdjustTarget(null)} onSave={handleAdjust}  />
      <BulkReceiveModal
        key={bulkReceiveKey}
        items={alertItems}
        open={bulkReceiveOpen}
        onClose={() => setBulkReceiveOpen(false)}
        onSave={handleBulkReceive}
      />
      {/* ===== End Stock Content ===== */}
    </>
  );
}