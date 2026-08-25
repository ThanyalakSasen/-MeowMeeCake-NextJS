"use client";

import { useState, useMemo, useEffect } from "react";
import DataTable, { DataTableAction } from "@/app/components/table";
import { usePermission } from "@/app/components/PermissionsContext";
import {
  Button,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Tag,
  Tooltip,
  Popconfirm,
  Progress,
  Divider,
} from "antd";
import { alert } from "@/lib/alert";
import {
  PlusOutlined,
  EditOutlined,
  EyeOutlined,
  DeleteOutlined,
  SaveOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import {
  Ingredient,
  StockStatus,
  STATUS_CONFIG,
  getStatus,
  stockPct,
  progressColor,
  fmt,
} from "@/types/Ingredienttypes";
import { isIngredientUnit } from "@/lib/unitContext";

// --- API mapping ---
// ฐานข้อมูลไม่มี emoji/สี ตกแต่งไว้ให้ — สร้างจากชื่อหมวดหมู่แทน

const EMOJI_COLORS = ["#fef3c7", "#dbeafe", "#fef9c3", "#fce7f3", "#d1fae5", "#ede9fe"];

function hashStr(s: string): number {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

function emojiFor(category: string): string {
  if (category.includes("แป้ง") || category.includes("ธัญพืช")) return "🌾";
  if (category.includes("นม") || category.includes("เนย")) return "🥛";
  if (category.includes("ไข่")) return "🥚";
  if (category.includes("ผลไม้") || category.includes("ท็อปปิ้ง")) return "🍓";
  if (category.includes("ช็อกโกแลต")) return "🍫";
  if (category.includes("บรรจุภัณฑ์")) return "📦";
  return "🫙";
}

export interface RawIngredient {
  _id: string;
  ingredient_name: string;
  ingredient_category_id: string;
  unit_id: string;
  current_stock: number;
  cost_per_unit: number;
  reorder_point: number;
  max_stock?: number | null;
  supplier?: string;
  updated_at?: string;
}

export function mapApiIngredient(
  raw: RawIngredient,
  catMap: Map<string, string>,
  unitMap: Map<string, string>
): Ingredient {
  const category = catMap.get(raw.ingredient_category_id) ?? "ไม่ระบุหมวดหมู่";
  return {
    id: raw._id,
    sku: `ING-${raw._id.slice(-6).toUpperCase()}`,
    name: raw.ingredient_name,
    emoji: emojiFor(category),
    emojiColor: EMOJI_COLORS[hashStr(raw._id) % EMOJI_COLORS.length],
    category,
    unit: unitMap.get(raw.unit_id) ?? "",
    currentQty: raw.current_stock,
    minQty: raw.reorder_point,
    maxQty: raw.max_stock ?? Math.max(raw.reorder_point * 4, raw.current_stock, 100),
    costPerUnit: raw.cost_per_unit,
    supplier: raw.supplier ?? "",
    updatedAt: raw.updated_at ? dayjs(raw.updated_at).format("YYYY-MM-DD") : "",
  };
}

// --- Stat Card ---
function StatCard({
  label,
  value,
  dotColor,
  selected,
  onClick,
  sub,
}: {
  label: string;
  value: number | string;
  dotColor?: string;
  selected?: boolean;
  onClick?: () => void;
  sub?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left bg-white border rounded-xl px-3 py-2.5 transition-all ${selected ? "border-slate-700" : "border-slate-100 hover:border-slate-300"}`}
    >
      <p className="text-xs text-slate-400 mb-1 flex items-center gap-1.5">
        {dotColor && (
          <span
            className="w-1.5 h-1.5 rounded-full inline-block flex-shrink-0"
            style={{ background: dotColor }}
          />
        )}
        {label}
      </p>
      <p className="text-xl font-semibold text-brown-800">{value}</p>
      {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
    </button>
  );
}

// --- Ingredient Form Modal ---
function IngredientFormModal({
  open,
  editTarget,
  categoryOptions,
  unitOptions,
  onClose,
  onSave,
}: {
  open: boolean;
  editTarget: Ingredient | null;
  categoryOptions: string[];
  unitOptions: string[];
  onClose: () => void;
  onSave: (values: Partial<Ingredient>) => void;
}) {
  const [form] = Form.useForm();
  const isEdit = editTarget !== null;
  const handleOk = async () => {
    const v = await form.validateFields();
    onSave(v);
    form.resetFields();
    onClose();
  };
  return (
    <Modal
      title={isEdit ? `แก้ไข — ${editTarget?.name}` : "เพิ่มวัตถุดิบใหม่"}
      open={open}
      onCancel={() => {
        form.resetFields();
        onClose();
      }}
      onOk={handleOk}
      okText={isEdit ? "บันทึก" : "เพิ่มวัตถุดิบ"}
      cancelText="ยกเลิก"
      okButtonProps={{
        icon: <SaveOutlined />,
        className: "!bg-brown-800 !border-brown-800 hover:!bg-brown-900",
      }}
      width={480}
      destroyOnHidden
    >
      <Divider className="!my-3" />
      <Form
        form={form}
        layout="vertical"
        size="small"
        initialValues={
          editTarget
            ? {
                name: editTarget.name,
                // emoji: editTarget.emoji,
                category: editTarget.category,
                unit: editTarget.unit,
                minQty: editTarget.minQty,
                maxQty: editTarget.maxQty,
                costPerUnit: editTarget.costPerUnit,
                supplier: editTarget.supplier,
                currentQty: editTarget.currentQty,
              }
            : {}
        }
      >
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
          ข้อมูลพื้นฐาน
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Form.Item
            name="name"
            label="ชื่อวัตถุดิบ"
            rules={[{ required: true, message: "กรุณากรอกชื่อ" }]}
          >
            <Input placeholder="เช่น แป้งสาลี, ไข่ไก่" />
          </Form.Item>
          {/* <Form.Item name="emoji" label="Emoji">
            <Input placeholder="เช่น 🌾 🥚 🧈" />
          </Form.Item> */}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Form.Item
            name="category"
            label="หมวดหมู่"
            rules={[{ required: true }]}
          >
            <Select
              placeholder="เลือกหมวดหมู่"
              options={categoryOptions.map((c) => ({ value: c, label: c }))}
            />
          </Form.Item>
          <Form.Item name="unit" label="หน่วย" rules={[{ required: true }]}>
            <Select
              placeholder="เลือกหน่วย"
              options={unitOptions.map((u) => ({ value: u, label: u }))}
            />
          </Form.Item>
        </div>
        <Divider className="!my-3" />
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
          ปริมาณ & ราคา
        </p>
        <div className="grid grid-cols-3 gap-3">
          <Form.Item name="currentQty" label="ปริมาณปัจจุบัน">
            <InputNumber className="!w-full" min={0} placeholder="0" />
          </Form.Item>
          <Form.Item
            name="minQty"
            label="ขั้นต่ำ (แจ้งเตือน)"
            rules={[{ required: true }]}
          >
            <InputNumber className="!w-full" min={0} placeholder="0" />
          </Form.Item>
          <Form.Item name="maxQty" label="ปริมาณสูงสุด">
            <InputNumber className="!w-full" min={0} placeholder="0" />
          </Form.Item>
        </div>
        <Form.Item name="costPerUnit" label="ราคาต่อหน่วย (บาท)">
          <InputNumber
            className="!w-full"
            min={0}
            step={0.01}
            placeholder="0.00"
          />
        </Form.Item>
        <Form.Item name="supplier" label="ซัพพลายเออร์">
          <Input placeholder="เช่น ตลาดสด A, ซีพี" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

// --- Main Page ---
export default function IngredientManagePage() {
  const { create: canCreate, update: canUpdate, delete: canDelete } = usePermission("ingredients");
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [units, setUnits] = useState<{ id: string; name: string; usageContext: string[] }[]>([]);
  const [statusFilter, setStatusFilter] = useState<StockStatus | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Ingredient | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [ingRes, catRes, unitRes] = await Promise.all([
          fetch("/api/ingredients?limit=200"),
          fetch("/api/ingredient-categories?limit=100"),
          fetch("/api/units?limit=100"),
        ]);
        if (!ingRes.ok || !catRes.ok || !unitRes.ok) throw new Error("โหลดข้อมูลวัตถุดิบไม่สำเร็จ");
        const [ingJson, catJson, unitJson] = await Promise.all([ingRes.json(), catRes.json(), unitRes.json()]);
        if (cancelled) return;
        const catMap = new Map<string, string>(
          catJson.data.map((c: { _id: string; ingredient_category_name: string }) => [c._id, c.ingredient_category_name])
        );
        const unitMap = new Map<string, string>(
          unitJson.data.map((u: { _id: string; unit_name: string }) => [u._id, u.unit_name])
        );
        setCategories(catJson.data.map((c: { _id: string; ingredient_category_name: string }) => ({ id: c._id, name: c.ingredient_category_name })));
        setUnits(unitJson.data.map((u: { _id: string; unit_name: string; usage_context?: string[] }) => ({ id: u._id, name: u.unit_name, usageContext: u.usage_context ?? [] })));
        setIngredients(ingJson.data.map((r: RawIngredient) => mapApiIngredient(r, catMap, unitMap)));
      } catch (e) {
        if (!cancelled) alert.error(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categoryOptions = useMemo(() => categories.map((c) => c.name), [categories]);
  // เฉพาะหน่วยที่ตั้งค่าไว้ว่าใช้กับ "วัตถุดิบ" เท่านั้น (จัดการได้ที่หน้าจัดการหน่วยนับ)
  const unitOptions = useMemo(
    () => units.filter((u) => isIngredientUnit(u.usageContext)).map((u) => u.name),
    [units],
  );

  const filtered = useMemo(
    () =>
      ingredients.filter((i) => {
        const status = getStatus(i);
        const ms = statusFilter === "all" || status === statusFilter;
        const mc = categoryFilter === "all" || i.category === categoryFilter;
        return ms && mc;
      }),
    [ingredients, statusFilter, categoryFilter],
  );

  const counts = useMemo(
    () => ({
      all: ingredients.length,
      ok: ingredients.filter((i) => getStatus(i) === "ok").length,
      low: ingredients.filter((i) => getStatus(i) === "low").length,
      out: ingredients.filter((i) => getStatus(i) === "out").length,
    }),
    [ingredients],
  );

  const handleSave = async (values: Partial<Ingredient>) => {
    const categoryId = categories.find((c) => c.name === values.category)?.id;
    const unitId = units.find((u) => u.name === values.unit)?.id;
    if (!categoryId || !unitId) {
      alert.error("ไม่พบหมวดหมู่หรือหน่วยที่เลือก");
      return;
    }
    const payload = {
      ingredient_name: values.name,
      ingredient_category_id: categoryId,
      unit_id: unitId,
      current_stock: values.currentQty ?? 0,
      cost_per_unit: values.costPerUnit ?? 0,
      reorder_point: values.minQty ?? 0,
      max_stock: values.maxQty ?? null,
      supplier: values.supplier ?? "",
    };
    try {
      const res = editTarget
        ? await fetch(`/api/ingredients/${editTarget.id}`, {
            method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
          })
        : await fetch("/api/ingredients", {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
          });
      if (!res.ok) throw new Error();
      const json = await res.json();
      const catMap = new Map(categories.map((c) => [c.id, c.name]));
      const unitMap = new Map(units.map((u) => [u.id, u.name]));
      const saved = mapApiIngredient(json.data, catMap, unitMap);
      setIngredients((prev) =>
        editTarget ? prev.map((i) => (i.id === editTarget.id ? saved : i)) : [saved, ...prev]
      );
      alert.success(editTarget ? "แก้ไขเรียบร้อยแล้ว" : "เพิ่มวัตถุดิบเรียบร้อยแล้ว");
    } catch {
      alert.error("บันทึกไม่สำเร็จ");
    }
    setFormOpen(false);
  };

  const handleDelete = async (id: string) => {
    const prev = ingredients;
    setIngredients((p) => p.filter((i) => i.id !== id));
    try {
      const res = await fetch(`/api/ingredients/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      alert.success("ลบวัตถุดิบเรียบร้อยแล้ว");
    } catch {
      setIngredients(prev);
      alert.error("ลบวัตถุดิบไม่สำเร็จ");
    }
  };

  const columns: ColumnsType<Ingredient> = [
    {
      title: "วัตถุดิบ",
      key: "name",
      render: (_, r) => (
        <div className="flex items-center gap-2">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center text-sm flex-shrink-0 border border-slate-100"
            style={{ background: r.emojiColor }}
          >
            {r.emoji}
          </div>
          <div>
            <p className="text-xs font-medium text-brown-800">{r.name}</p>
            <p className="text-xs text-slate-400">{r.sku}</p>
          </div>
        </div>
      ),
    },
    {
      title: "หมวดหมู่",
      dataIndex: "category",
      key: "category",
      width: 130,
      render: (v: string) => (
        <Tag color="blue" className="!text-xs !py-0 !leading-5">
          {v}
        </Tag>
      ),
    },
    {
      title: "คงเหลือ",
      key: "qty",
      width: 140,
      render: (_, r) => {
        const status = getStatus(r);
        const pct = stockPct(r);
        return (
          <div>
            <p
              className="text-xs font-semibold"
              style={{ color: STATUS_CONFIG[status].text }}
            >
              {r.currentQty.toLocaleString()}{" "}
              <span className="text-xs font-normal text-slate-400">
                {r.unit}
              </span>
            </p>
            <Progress
              percent={pct}
              showInfo={false}
              size="small"
              strokeColor={progressColor(status)}
              railColor="#f1f5f9"
            />
          </div>
        );
      },
    },
    {
      title: "ขั้นต่ำ",
      key: "minQty",
      width: 80,
      render: (_, r) => (
        <span className="text-xs text-slate-500">
          {r.minQty.toLocaleString()} {r.unit}
        </span>
      ),
    },
    {
      title: "ราคา/หน่วย",
      dataIndex: "costPerUnit",
      key: "cost",
      width: 90,
      render: (v: number) => (
        <span className="text-xs text-slate-500">฿{v.toFixed(2)}</span>
      ),
    },
    {
      title: "ซัพพลายเออร์",
      dataIndex: "supplier",
      key: "supplier",
      width: 100,
      render: (v: string) => (
        <span className="text-xs text-slate-500">{v || "—"}</span>
      ),
    },
    {
      title: "อัปเดต",
      dataIndex: "updatedAt",
      key: "updatedAt",
      width: 90,
      render: (v: string) => (
        <span className="text-xs text-slate-400">
          {v ? dayjs(v).format("D MMM") : "—"}
        </span>
      ),
    },
    {
      title: "สถานะ",
      key: "status",
      width: 100,
      render: (_, r) => {
        const s = getStatus(r);
        const cfg = STATUS_CONFIG[s];
        return (
          <Tag color={cfg.antColor} className="!text-xs !py-0 !leading-5">
            {cfg.label}
          </Tag>
        );
      },
    },
  ];

  const rowActions: DataTableAction<Ingredient>[] = [
    ...(canUpdate ? [{
      key: "edit",
      icon: <EditOutlined />,
      tooltip: "แก้ไข",
      onClick: (r: Ingredient) => {
        setEditTarget(r);
        setFormOpen(true);
      },
    }] : []),
    ...(canDelete ? [{
      key: "delete",
      icon: <DeleteOutlined />,
      tooltip: "ลบ",
      danger: true,
      onClick: (r: Ingredient) => handleDelete(r.id),
    }] : []),
  ];

  return (
    <>
      {/* ===== Ingredient Manage Content ===== */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">
            จัดการวัตถุดิบ
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            รายการวัตถุดิบทั้งหมด {ingredients.length} รายการ
          </p>
        </div>
        {canCreate && (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setEditTarget(null);
              setFormOpen(true);
            }}
            className="!bg-brown-800 !border-brown-800 hover:!bg-brown-900 !text-xs !h-8"
          >
            เพิ่มวัตถุดิบ
          </Button>
        )}
      </div>
      <div className="grid grid-cols-5 gap-2 mb-5">
        {(
          [
            { key: "all", label: "ทั้งหมด", dot: undefined },
            { key: "ok", label: "ปกติ", dot: STATUS_CONFIG.ok.dotColor },
            { key: "low", label: "ใกล้หมด", dot: STATUS_CONFIG.low.dotColor },
            { key: "out", label: "หมดสต็อก", dot: STATUS_CONFIG.out.dotColor },
            { key: "_cat", label: "หมวดหมู่", dot: undefined },
          ] as {
            key: StockStatus | "all" | "_cat";
            label: string;
            dot?: string;
          }[]
        ).map((s) =>
          s.key === "_cat" ? (
            <div
              key="_cat"
              className="bg-white border border-slate-100 rounded-xl px-3 py-2.5 text-left"
            >
              <p className="text-xs text-slate-400 mb-1">หมวดหมู่</p>
              <p className="text-xl font-semibold text-brown-800">
                {categories.length}
              </p>
            </div>
          ) : (
            <StatCard
              key={s.key}
              label={s.label}
              value={counts[s.key as keyof typeof counts]}
              dotColor={s.dot}
              selected={statusFilter === s.key}
              onClick={() => setStatusFilter(s.key as StockStatus | "all")}
            />
          ),
        )}
      </div>
      <DataTable<Ingredient>
        data={filtered}
        columns={columns}
        loading={loading}
        searchFields={["name", "sku", "supplier"]}
        searchPlaceholder="ค้นหาวัตถุดิบ, SKU, ซัพพลายเออร์..."
        rowActions={rowActions}
        selectable
        scrollX={780}
        toolbarExtra={
          <Select
            size="small"
            value={categoryFilter}
            onChange={setCategoryFilter}
            className="!w-44"
            options={[
              { value: "all", label: "หมวดหมู่ทั้งหมด" },
              ...categoryOptions.map((c) => ({ value: c, label: c })),
            ]}
          />
        }
      />
      <IngredientFormModal
        open={formOpen}
        editTarget={editTarget}
        categoryOptions={categoryOptions}
        unitOptions={unitOptions}
        onClose={() => {
          setFormOpen(false);
          setEditTarget(null);
        }}
        onSave={handleSave}
      />
      {/* ===== End Ingredient Manage Content ===== */}
    </>
  );
}
