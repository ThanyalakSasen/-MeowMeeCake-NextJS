"use client";

import { useState, useMemo, useEffect } from "react";
import DataTable, { DataTableAction } from "@/app/components/table";
import {
  Button, Modal, Form, Input, InputNumber, Select,
  Tag, Tooltip, Popconfirm, Drawer, Steps, Divider,
  Empty, Alert,
} from "antd";
import { alert } from "@/lib/alert";
import { usePermission } from "@/app/components/PermissionsContext";
import LoadingSpin from "@/app/components/LoadingSpin";
import type { ColumnsType } from "antd/es/table";
import {
  PlusOutlined, EditOutlined, EyeOutlined,
  DeleteOutlined, SaveOutlined, LinkOutlined,
  ExperimentOutlined, MinusOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import "dayjs/locale/th";
import {
  MainRecipe, SubRecipe, RecipeIngredient, RecipeSubRef, RecipeStep,
  RecipeCategory, SUB_CATEGORY_COLORS, SUB_RECIPE_CATEGORIES,
} from "@/types/recipetypes";
import { isIngredientUnit, isProductUnit } from "@/lib/unitContext";

dayjs.locale("th");

// --- API mapping ---
// backend: Recipe model = สูตรหลัก, Component model = sub-recipe
// ขั้นตอนการทำ (steps) เก็บเป็น JSON string ใน steps_content เพราะโครงสร้างยืดหยุ่นตามฝั่ง frontend

interface RawApiIngredient { _id: string; ingredient_name: string; ingredient_category_id: string; unit_id: string }
interface RawApiUnit { _id: string; unit_name: string; usage_context?: string[] }
interface RawApiProduct { _id: string; product_name_th: string; category_id: string; product_type: "ready" | "preorder" }
interface RawApiComponentCategory { _id: string; component_category_name: string }
interface RawIngredientLine { ingredient_id: string; quantity: number; unit_id: string }
interface RawComponentLine { component_id: string; quantity: number; unit_id: string }
interface RawApiComponent {
  _id: string; component_name: string; componentcategory_id: string;
  yield_qty: number; yield_unit_id: string; estimated_cost_per_batch: number;
  steps_content?: string | null; note?: string; ingredients: RawIngredientLine[];
  updated_at: string;
}
interface RawApiRecipe {
  _id: string; recipe_name: string; product_id: string;
  yield_qty: number; yield_unit_id: string; estimated_cost_per_batch: number;
  duration_minutes?: number; steps_content?: string | null; note?: string;
  ingredients: RawIngredientLine[]; components: RawComponentLine[];
  updated_at: string;
}

const GRADIENTS: [string, string][] = [
  ["#fce7f3", "#f9a8d4"], ["#dbeafe", "#93c5fd"], ["#d1fae5", "#6ee7b7"],
  ["#fef9c3", "#fcd34d"], ["#fef3c7", "#fde68a"], ["#ede9fe", "#c4b5fd"],
];
function hashStr(s: string): number { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
function emojiForIngredient(name: string): string {
  if (name.includes("แป้ง")) return "🌾";
  if (name.includes("นม") || name.includes("เนย") || name.includes("ครีม")) return "🥛";
  if (name.includes("ไข่")) return "🥚";
  if (name.includes("น้ำตาล")) return "🍬";
  if (name.includes("โกโก้") || name.includes("ช็อกโกแลต")) return "🍫";
  return "🫙";
}
function parseSteps(json: string | null | undefined): RecipeStep[] {
  if (!json) return [];
  try { const s = JSON.parse(json); return Array.isArray(s) ? s : []; } catch { return []; }
}

function mapIngredientLines(
  lines: RawIngredientLine[], ingMap: Map<string, RawApiIngredient>, unitMap: Map<string, string>
): RecipeIngredient[] {
  return lines.map((l) => {
    const ing = ingMap.get(l.ingredient_id);
    return {
      ingredientId: l.ingredient_id,
      name: ing?.ingredient_name ?? "(ไม่พบวัตถุดิบ)",
      emoji: emojiForIngredient(ing?.ingredient_name ?? ""),
      qty: l.quantity,
      unit: unitMap.get(l.unit_id) ?? "",
    };
  });
}

function mapApiComponent(
  raw: RawApiComponent, catMap: Map<string, string>, unitMap: Map<string, string>, ingMap: Map<string, RawApiIngredient>,
  usedInRecipeIds: string[]
): SubRecipe {
  return {
    id: raw._id,
    sku: `SUB-${raw._id.slice(-6).toUpperCase()}`,
    name: raw.component_name,
    category: (catMap.get(raw.componentcategory_id) ?? "อื่นๆ") as RecipeCategory,
    ingredients: mapIngredientLines(raw.ingredients, ingMap, unitMap),
    steps: parseSteps(raw.steps_content),
    yieldQty: raw.yield_qty,
    yieldUnit: unitMap.get(raw.yield_unit_id) ?? "",
    costPerBatch: raw.estimated_cost_per_batch,
    usedInRecipeIds,
    updatedAt: raw.updated_at ? dayjs(raw.updated_at).format("YYYY-MM-DD") : "",
    note: raw.note ?? "",
  };
}

function mapApiRecipe(
  raw: RawApiRecipe, prodMap: Map<string, RawApiProduct>, compMap: Map<string, RawApiComponent>,
  unitMap: Map<string, string>, ingMap: Map<string, RawApiIngredient>
): MainRecipe {
  const prod = prodMap.get(raw.product_id);
  const palette = GRADIENTS[hashStr(raw._id) % GRADIENTS.length];
  return {
    id: raw._id,
    name: raw.recipe_name,
    productId: raw.product_id,
    productName: prod?.product_name_th ?? "(ไม่พบสินค้า)",
    productEmoji: "🎂",
    productType: prod?.product_type ?? "ready",
    gradientFrom: palette[0],
    gradientTo: palette[1],
    subRecipeRefs: raw.components.map((c) => ({
      subRecipeId: c.component_id,
      name: compMap.get(c.component_id)?.component_name ?? "(ไม่พบสูตรส่วนประกอบ)",
      qty: c.quantity,
      unit: unitMap.get(c.unit_id) ?? "batch",
    })),
    ingredients: mapIngredientLines(raw.ingredients, ingMap, unitMap),
    steps: parseSteps(raw.steps_content),
    yieldQty: raw.yield_qty,
    yieldUnit: unitMap.get(raw.yield_unit_id) ?? "",
    costPerBatch: raw.estimated_cost_per_batch,
    durationMinutes: raw.duration_minutes ?? 0,
    updatedAt: raw.updated_at ? dayjs(raw.updated_at).format("YYYY-MM-DD") : "",
    note: raw.note ?? "",
  };
}

// ============================================================
// SHARED COMPONENTS
// ============================================================

function StatCard({ label, value, sub, color }: { label: string; value: string | number; sub: string; color?: string }) {
  return (
    <div className="bg-white border border-slate-100 rounded-xl px-4 py-3">
      <p className="text-xs text-slate-400 mb-1">{label}</p>
      <p className="text-xl font-semibold" style={{ color: color ?? "#1e293b" }}>{value}</p>
      <p className="text-xs text-slate-400 mt-1">{sub}</p>
    </div>
  );
}

// Ingredient row editor (ใช้ทั้ง Main & Sub form)
function IngredientEditor({
  ingredients, options, unitOptions, onChange,
}: {
  ingredients: RecipeIngredient[];
  options: { id: string; name: string; emoji: string; unit: string }[];
  unitOptions: { value: string; label: string }[];
  onChange: (list: RecipeIngredient[]) => void;
}) {
  const add = () => onChange([...ingredients, { ingredientId: "", name: "", emoji: "🫙", qty: 0, unit: unitOptions[0]?.value ?? "" }]);
  const remove = (i: number) => onChange(ingredients.filter((_, idx) => idx !== i));
  const update = (i: number, field: keyof RecipeIngredient, val: string | number) => {
    const next = ingredients.map((row, idx) => {
      if (idx !== i) return row;
      if (field === "ingredientId") {
        const opt = options.find((o) => o.id === val);
        return opt ? { ...row, ingredientId: opt.id, name: opt.name, emoji: opt.emoji, unit: opt.unit } : { ...row, ingredientId: String(val) };
      }
      return { ...row, [field]: val };
    });
    onChange(next);
  };
  return (
    <div>
      {ingredients.map((row, i) => (
        <div key={i} className="flex items-center gap-2 mb-2">
          <Select
            size="small" className="!w-44" value={row.ingredientId || undefined}
            placeholder="เลือกวัตถุดิบ"
            onChange={(v) => update(i, "ingredientId", v)}
            options={options.map((o) => ({ value: o.id, label: `${o.emoji} ${o.name}` }))}
          />
          <InputNumber size="small" className="!w-20" min={0} value={row.qty} onChange={(v) => update(i, "qty", v ?? 0)} placeholder="0" />
          <Select size="small" className="!w-20" value={row.unit} onChange={(v) => update(i, "unit", v)}
            options={unitOptions} />
          <Button type="text" size="small" danger icon={<MinusOutlined />} onClick={() => remove(i)} aria-label="ลบ" />
        </div>
      ))}
      <Button size="small" icon={<PlusOutlined />} onClick={add} className="mt-1">เพิ่มวัตถุดิบ</Button>
    </div>
  );
}

// Step editor
function StepEditor({ steps, onChange }: { steps: RecipeStep[]; onChange: (s: RecipeStep[]) => void }) {
  const add = () => onChange([...steps, { order: steps.length + 1, title: "", description: "", durationMinutes: undefined }]);
  const remove = (i: number) => onChange(steps.filter((_, idx) => idx !== i).map((s, idx) => ({ ...s, order: idx + 1 })));
  const update = (i: number, field: keyof RecipeStep, val: string | number | undefined) =>
    onChange(steps.map((s, idx) => idx === i ? { ...s, [field]: val } : s));
  return (
    <div>
      {steps.map((step, i) => (
        <div key={i} className="flex gap-2 mb-3">
          <div className="w-6 h-6 rounded-full bg-brown-800 text-white flex items-center justify-center text-xs font-bold flex-shrink-0 mt-1">{step.order}</div>
          <div className="flex-1 flex flex-col gap-1.5">
            <Input size="small" value={step.title} onChange={(e) => update(i, "title", e.target.value)} placeholder="ชื่อขั้นตอน เช่น ตีเนย" />
            <Input.TextArea size="small" rows={2} value={step.description} onChange={(e) => update(i, "description", e.target.value)} placeholder="รายละเอียด..." />
            <div className="flex items-center gap-2">
              <InputNumber size="small" className="!w-28" min={0} value={step.durationMinutes} onChange={(v) => update(i, "durationMinutes", v ?? undefined)} placeholder="เวลา (นาที)" />
              <span className="text-xs text-slate-400">นาที (ไม่บังคับ)</span>
            </div>
          </div>
          <Button type="text" size="small" danger icon={<MinusOutlined />} onClick={() => remove(i)} aria-label="ลบขั้นตอน" />
        </div>
      ))}
      <Button size="small" icon={<PlusOutlined />} onClick={add} className="mt-1">เพิ่มขั้นตอน</Button>
    </div>
  );
}

// ============================================================
// MAIN RECIPE TAB
// ============================================================

// --- Detail Drawer ---
function MainRecipeDrawer({ recipe, subMap, open, onClose }: {
  recipe: MainRecipe | null; subMap: Map<string, SubRecipe>; open: boolean; onClose: () => void;
}) {
  if (!recipe) return null;
  const totalMinutes = recipe.durationMinutes;
  const hours = Math.floor(totalMinutes / 60);
  const mins  = totalMinutes % 60;
  return (
    <Drawer
      title={<div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center text-lg border border-slate-100" style={{ background: `linear-gradient(135deg,${recipe.gradientFrom},${recipe.gradientTo})` }}>{recipe.productEmoji}</div>
        <div>
          <p className="text-sm font-semibold">{recipe.name}</p>
          <p className="text-xs text-slate-400 font-normal flex items-center gap-1"><LinkOutlined /> {recipe.productName}</p>
        </div>
      </div>}
      open={open} onClose={onClose} size={480}
    >
      <div className="flex gap-3 mb-4">
        {[
          { label: "Yield",     value: `${recipe.yieldQty} ${recipe.yieldUnit}` },
          { label: "ต้นทุน",   value: `฿${recipe.costPerBatch}/batch` },
          { label: "เวลา",     value: `${hours > 0 ? hours + " ชม. " : ""}${mins > 0 ? mins + " นาที" : ""}` },
        ].map((m) => (
          <div key={m.label} className="flex-1 bg-slate-50 rounded-lg p-2.5 text-center">
            <p className="text-xs text-slate-400">{m.label}</p>
            <p className="text-xs font-semibold text-brown-800 mt-0.5">{m.value}</p>
          </div>
        ))}
      </div>

      {recipe.note && <Alert title={recipe.note} type="info" showIcon className="mb-3 !text-xs" />}

      <Divider className="!my-3"><span className="text-xs text-slate-400">ส่วนประกอบ</span></Divider>

      {/* Sub-recipe refs */}
      {recipe.subRecipeRefs.map((ref) => {
        const sub = subMap.get(ref.subRecipeId);
        return (
          <div key={ref.subRecipeId} className="flex items-center gap-2.5 bg-violet-50 border border-violet-100 rounded-lg px-3 py-2 mb-2">
            <ExperimentOutlined className="text-violet-600 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-xs font-medium text-violet-700">{ref.name}</p>
              <p className="text-xs text-violet-400">สูตรส่วนประกอบ · {sub?.yieldQty} {sub?.yieldUnit}</p>
            </div>
            <span className="text-xs font-semibold text-violet-600">× {ref.qty}</span>
          </div>
        );
      })}

      {/* Direct ingredients */}
      {recipe.ingredients.map((ing) => (
        <div key={ing.ingredientId} className="flex items-center gap-2.5 border border-slate-100 rounded-lg px-3 py-2 mb-2">
          <span className="text-base" aria-hidden="true">{ing.emoji}</span>
          <span className="text-xs text-slate-700 flex-1">{ing.name}</span>
          <span className="text-xs text-slate-500 font-medium">{ing.qty} {ing.unit}</span>
        </div>
      ))}

      <Divider className="!my-3"><span className="text-xs text-slate-400">ขั้นตอนการทำ</span></Divider>

      <Steps
        orientation="vertical"
        size="small"
        current={recipe.steps.length}
        items={recipe.steps.map((s) => ({
          title: <span className="text-xs font-medium">{s.title}</span>,
          content: <span className="text-xs text-slate-400">{s.description}{s.durationMinutes ? ` · ${s.durationMinutes} นาที` : ""}</span>,
        }))}
      />
    </Drawer>
  );
}

// --- Main Recipe Form Modal ---
function MainRecipeModal({ open, editTarget, subRecipes, products, ingredientOptions, unitOptions, yieldUnitOptions, onClose, onSave }: {
  open: boolean; editTarget: MainRecipe | null; subRecipes: SubRecipe[];
  products: { id: string; name: string; emoji: string; productType: "ready" | "preorder" }[];
  ingredientOptions: { id: string; name: string; emoji: string; unit: string }[];
  unitOptions: { value: string; label: string }[];
  yieldUnitOptions: { value: string; label: string }[];
  onClose: () => void; onSave: (values: Partial<MainRecipe>) => void;
}) {
  const [form]        = Form.useForm();
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>(editTarget?.ingredients ?? []);
  const [subRefs, setSubRefs]         = useState<RecipeSubRef[]>(editTarget?.subRecipeRefs ?? []);
  const [steps, setSteps]             = useState<RecipeStep[]>(editTarget?.steps ?? []);

  const addSubRef = () => setSubRefs((p) => [...p, { subRecipeId:"", name:"", qty:1, unit:"batch" }]);
  const removeSubRef = (i: number) => setSubRefs((p) => p.filter((_, idx) => idx !== i));
  const updateSubRef = (i: number, field: keyof RecipeSubRef, val: string | number) =>
    setSubRefs((p) => p.map((r, idx) => {
      if (idx !== i) return r;
      if (field === "subRecipeId") {
        const sub = subRecipes.find((s) => s.id === val);
        return sub ? { ...r, subRecipeId: sub.id, name: sub.name, unit: "batch" } : { ...r, subRecipeId: String(val) };
      }
      return { ...r, [field]: val };
    }));

  const handleOk = async () => {
    const v = await form.validateFields();
    const prod = products.find((p) => p.id === v.productId);
    onSave({
      name: v.name, productId: v.productId, productName: prod?.name ?? "", productEmoji: prod?.emoji ?? "🎂",
      productType: prod?.productType ?? "ready",
      gradientFrom: "#fce7f3", gradientTo: "#f9a8d4",
      subRecipeRefs: subRefs, ingredients, steps,
      yieldQty: v.yieldQty ?? 1, yieldUnit: v.yieldUnit ?? "ชิ้น",
      costPerBatch: v.costPerBatch ?? 0, durationMinutes: v.durationMinutes ?? 0,
      note: v.note ?? "", updatedAt: dayjs().format("YYYY-MM-DD"),
    });
    form.resetFields(); setIngredients([]); setSubRefs([]); setSteps([]); onClose();
  };

  return (
    <Modal
      title={editTarget ? `แก้ไขสูตร — ${editTarget.name}` : "สร้างสูตรหลักใหม่"}
      open={open} onCancel={() => { form.resetFields(); setIngredients([]); setSubRefs([]); setSteps([]); onClose(); }}
      onOk={handleOk} okText={editTarget ? "บันทึก" : "สร้างสูตร"} cancelText="ยกเลิก"
      okButtonProps={{ icon:<SaveOutlined />, className:"!bg-brown-800 !border-brown-800 hover:!bg-brown-900" }}
      width={600} destroyOnHidden
    >
      <Divider className="!my-3" />
      <Form form={form} layout="vertical" size="small"
        initialValues={editTarget ? { name:editTarget.name, productId:editTarget.productId, yieldQty:editTarget.yieldQty, yieldUnit:editTarget.yieldUnit, costPerBatch:editTarget.costPerBatch, durationMinutes:editTarget.durationMinutes, note:editTarget.note } : {}}>
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">ข้อมูลพื้นฐาน</p>
        <div className="grid grid-cols-2 gap-3">
          <Form.Item name="name" label="ชื่อสูตร" rules={[{ required:true, message:"กรุณากรอกชื่อ" }]}>
            <Input placeholder="เช่น สูตรเค้กช็อกโกแลต" />
          </Form.Item>
          <Form.Item name="productId" label="ผูกกับสินค้า" rules={[{ required:true }]}>
            <Select placeholder="เลือกสินค้า" options={products.map((p) => ({ value:p.id, label:`${p.emoji} ${p.name}` }))} />
          </Form.Item>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Form.Item name="yieldQty"       label="Yield (จำนวน)"><InputNumber className="!w-full" min={0} /></Form.Item>
          <Form.Item name="yieldUnit"      label="หน่วย Yield"><Select className="!w-full" options={yieldUnitOptions} /></Form.Item>
          <Form.Item name="durationMinutes"label="เวลารวม (นาที)"><InputNumber className="!w-full" min={0} /></Form.Item>
        </div>
        <Form.Item name="costPerBatch" label="ต้นทุนประมาณ (฿/batch)">
          <InputNumber className="!w-full" min={0} step={0.01} />
        </Form.Item>

        <Divider className="!my-3" />
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">สูตรส่วนประกอบที่ใช้</p>
        {subRefs.map((ref, i) => (
          <div key={i} className="flex items-center gap-2 mb-2">
            <Select size="small" className="!flex-1" value={ref.subRecipeId || undefined} placeholder="เลือกสูตรส่วนประกอบ"
              onChange={(v) => updateSubRef(i, "subRecipeId", v)}
              options={subRecipes.map((s) => ({ value:s.id, label:s.name }))} />
            <InputNumber size="small" className="!w-16" min={1} value={ref.qty} onChange={(v) => updateSubRef(i, "qty", v ?? 1)} />
            <span className="text-xs text-slate-400">batch</span>
            <Button type="text" size="small" danger icon={<MinusOutlined />} onClick={() => removeSubRef(i)} />
          </div>
        ))}
        <Button size="small" icon={<PlusOutlined />} onClick={addSubRef} className="mb-1">เพิ่มสูตรส่วนประกอบ</Button>

        <Divider className="!my-3" />
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">วัตถุดิบเพิ่มเติม (ที่ไม่ผ่านสูตรส่วนประกอบ)</p>
        <IngredientEditor ingredients={ingredients} options={ingredientOptions} unitOptions={unitOptions} onChange={setIngredients} />

        <Divider className="!my-3" />
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">ขั้นตอนการทำ</p>
        <StepEditor steps={steps} onChange={setSteps} />

        <Divider className="!my-3" />
        <Form.Item name="note" label="หมายเหตุ">
          <Input.TextArea rows={2} placeholder="รายละเอียดเพิ่มเติม..." />
        </Form.Item>
      </Form>
    </Modal>
  );
}

// --- Main Recipe Card ---
function MainRecipeCard({ recipe, onView, onEdit, onDelete }: {
  recipe: MainRecipe; onView:(r:MainRecipe)=>void; onEdit:(r:MainRecipe)=>void; onDelete:(id:string)=>void;
}) {
  const { update: canUpdate, delete: canDelete } = usePermission("recipes");
  const hours = Math.floor(recipe.durationMinutes / 60);
  const mins  = recipe.durationMinutes % 60;
  return (
    <div className="bg-white border border-slate-100 rounded-xl overflow-hidden hover:shadow-md hover:border-slate-200 transition-all">
      <div className="px-3.5 py-3 border-b border-slate-100">
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center text-xl border border-slate-100 flex-shrink-0" style={{ background:`linear-gradient(135deg,${recipe.gradientFrom},${recipe.gradientTo})` }}>
              {recipe.productEmoji}
            </div>
            <div>
              <p className="text-xs font-semibold text-brown-800">{recipe.name}</p>
              <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                <LinkOutlined className="text-xs" />{recipe.productName}
              </p>
            </div>
          </div>
          <Tag color={recipe.productType === "ready" ? "success" : "processing"} className="!text-xs !py-0 !leading-4 !m-0">
            {recipe.productType === "ready" ? "หน้าร้าน" : "พรีออเดอร์"}
          </Tag>
        </div>
      </div>
      <div className="px-3.5 py-2.5">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">ส่วนประกอบ</p>
        {recipe.subRecipeRefs.map((ref) => (
          <div key={ref.subRecipeId} className="flex items-center gap-1.5 bg-violet-50 rounded px-2 py-1 mb-1 text-xs text-violet-700">
            <ExperimentOutlined className="text-xs" />
            <span className="font-medium">{ref.name}</span>
            <span className="ml-auto">× {ref.qty}</span>
          </div>
        ))}
        {recipe.ingredients.slice(0, 3).map((ing) => (
          <div key={ing.ingredientId} className="flex items-center gap-1.5 text-xs text-slate-500 mb-0.5">
            <span className="w-1 h-1 rounded-full bg-slate-300 flex-shrink-0" />
            <span className="flex-1">{ing.name}</span>
            <span className="text-slate-400">{ing.qty} {ing.unit}</span>
          </div>
        ))}
        {recipe.ingredients.length > 3 && (
          <p className="text-xs text-slate-400">+ {recipe.ingredients.length - 3} รายการอื่น</p>
        )}
      </div>
      <div className="flex items-center gap-3 px-3.5 py-1.5 border-t border-b border-slate-100 bg-slate-50 text-xs text-slate-400">
        <span className="flex items-center gap-1">💰 ฿{recipe.costPerBatch}/batch</span>
        <span className="flex items-center gap-1">📦 {recipe.yieldQty} {recipe.yieldUnit}</span>
        <span className="flex items-center gap-1">⏱ {hours > 0 ? `${hours} ชม. ` : ""}{mins > 0 ? `${mins} นาที` : ""}</span>
      </div>
      <div className="flex items-center justify-between px-3.5 py-2">
        <span className="text-xs text-slate-400">อัปเดต {dayjs(recipe.updatedAt).format("D MMM")}</span>
        <div className="flex gap-1">
          <Tooltip title="ดูรายละเอียด">
            <Button type="text" size="small" icon={<EyeOutlined />} onClick={() => onView(recipe)} className="!text-slate-400 hover:!text-slate-700 !w-6 !h-6" />
          </Tooltip>
          {canUpdate && (
            <Tooltip title="แก้ไข">
              <Button type="text" size="small" icon={<EditOutlined />} onClick={() => onEdit(recipe)} className="!text-slate-400 hover:!text-slate-700 !w-6 !h-6" />
            </Tooltip>
          )}
          {canDelete && (
            <Popconfirm title="ลบสูตรนี้?" onConfirm={() => onDelete(recipe.id)} okText="ลบ" cancelText="ยกเลิก" okButtonProps={{ danger:true }}>
              <Button type="text" size="small" icon={<DeleteOutlined />} className="!text-slate-400 hover:!text-red-500 !w-6 !h-6" />
            </Popconfirm>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// SUB-RECIPE TAB
// ============================================================

function SubRecipeModal({ open, editTarget, ingredientOptions, unitOptions, yieldUnitOptions, onClose, onSave }: {
  open: boolean; editTarget: SubRecipe | null;
  ingredientOptions: { id: string; name: string; emoji: string; unit: string }[];
  unitOptions: { value: string; label: string }[];
  yieldUnitOptions: { value: string; label: string }[];
  onClose: () => void; onSave: (values: Partial<SubRecipe>) => void;
}) {
  const [form]        = Form.useForm();
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>(editTarget?.ingredients ?? []);
  const [steps, setSteps]             = useState<RecipeStep[]>(editTarget?.steps ?? []);

  const handleOk = async () => {
    const v = await form.validateFields();
    onSave({
      name: v.name, category: v.category, yieldQty: v.yieldQty ?? 1, yieldUnit: v.yieldUnit ?? "batch",
      costPerBatch: v.costPerBatch ?? 0, ingredients, steps,
      note: v.note ?? "", updatedAt: dayjs().format("YYYY-MM-DD"),
      usedInRecipeIds: editTarget?.usedInRecipeIds ?? [],
    });
    form.resetFields(); setIngredients([]); setSteps([]); onClose();
  };

  return (
    <Modal
      title={editTarget ? `แก้ไขสูตรส่วนประกอบ — ${editTarget.name}` : "สร้างสูตรส่วนประกอบใหม่"}
      open={open} onCancel={() => { form.resetFields(); setIngredients([]); setSteps([]); onClose(); }}
      onOk={handleOk} okText={editTarget ? "บันทึก" : "สร้างสูตรส่วนประกอบ"} cancelText="ยกเลิก"
      okButtonProps={{ icon:<SaveOutlined />, className:"!bg-brown-800 !border-brown-800 hover:!bg-brown-900" }}
      width={560} destroyOnHidden
    >
      <Divider className="!my-3" />
      <Form form={form} layout="vertical" size="small"
        initialValues={editTarget ? { name:editTarget.name, category:editTarget.category, yieldQty:editTarget.yieldQty, yieldUnit:editTarget.yieldUnit, costPerBatch:editTarget.costPerBatch, note:editTarget.note } : {}}>
        <div className="grid grid-cols-2 gap-3">
          <Form.Item name="name" label="ชื่อสูตรส่วนประกอบ" rules={[{ required:true }]}>
            <Input placeholder="เช่น เนื้อเค้กช็อกโกแลต" />
          </Form.Item>
          <Form.Item name="category" label="หมวดหมู่" rules={[{ required:true }]}>
            <Select placeholder="เลือกหมวดหมู่" options={SUB_RECIPE_CATEGORIES.map((c) => ({ value:c, label:c }))} />
          </Form.Item>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Form.Item name="yieldQty"   label="Yield (จำนวน)"><InputNumber className="!w-full" min={0} /></Form.Item>
          <Form.Item name="yieldUnit"  label="หน่วย"><Select className="!w-full" options={yieldUnitOptions} /></Form.Item>
          <Form.Item name="costPerBatch" label="ต้นทุน (฿)"><InputNumber className="!w-full" min={0} step={0.01} /></Form.Item>
        </div>
        <Divider className="!my-3" />
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">วัตถุดิบ</p>
        <IngredientEditor ingredients={ingredients} options={ingredientOptions} unitOptions={unitOptions} onChange={setIngredients} />
        <Divider className="!my-3" />
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">ขั้นตอน</p>
        <StepEditor steps={steps} onChange={setSteps} />
        <Divider className="!my-3" />
        <Form.Item name="note" label="หมายเหตุ">
          <Input.TextArea rows={2} placeholder="เช่น ต้อง refresh ทุก 24 ชม." />
        </Form.Item>
      </Form>
    </Modal>
  );
}

// ============================================================
// MAIN PAGE
// ============================================================

export default function RecipePage() {
  const { create: canCreate, update: canUpdate, delete: canDelete } = usePermission("recipes");
  const [mainRecipes, setMainRecipes] = useState<MainRecipe[]>([]);
  const [subRecipes,  setSubRecipes]  = useState<SubRecipe[]>([]);
  const [products, setProducts] = useState<{ id: string; name: string; categoryId: string; emoji: string; productType: "ready" | "preorder" }[]>([]);
  const [ingredientOptions, setIngredientOptions] = useState<{ id: string; name: string; emoji: string; unit: string }[]>([]);
  const [units, setUnits] = useState<{ id: string; name: string; usageContext: string[] }[]>([]);
  const [componentCategories, setComponentCategories] = useState<{ id: string; name: string }[]>([]);
  const [productCategories, setProductCategories] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [activeTab, setActiveTab]     = useState("main");

  // Main Recipe state
  const [mainFormOpen, setMainFormOpen]   = useState(false);
  const [mainEditTarget, setMainEditTarget] = useState<MainRecipe | null>(null);
  const [detailRecipe, setDetailRecipe]   = useState<MainRecipe | null>(null);
  const [drawerOpen, setDrawerOpen]       = useState(false);
  const [mainSearch, setMainSearch]       = useState("");
  const [mainCategoryFilter, setMainCategoryFilter] = useState("all");

  // Sub Recipe state
  const [subFormOpen, setSubFormOpen]   = useState(false);
  const [subEditTarget, setSubEditTarget] = useState<SubRecipe | null>(null);
  const [subSearch, setSubSearch]         = useState("");
  const [subCatFilter, setSubCatFilter]   = useState("all");


  async function loadAll() {
    setLoading(true);
    try {
      const [prodRes, ingRes, unitRes, catRes, productCatRes, compRes, recipeRes, usersRes, rolesRes] = await Promise.all([
        fetch("/api/products?limit=200"),
        fetch("/api/ingredients?limit=200"),
        fetch("/api/units?limit=100"),
        fetch("/api/component-categories?limit=100"),
        fetch("/api/product-categories?limit=100"),
        fetch("/api/components?limit=200"),
        fetch("/api/recipes?limit=200"),
        fetch("/api/users?limit=100"),
        fetch("/api/roles?limit=50"),
      ]);
      if (![prodRes, ingRes, unitRes, catRes, productCatRes, compRes, recipeRes, usersRes, rolesRes].every((r) => r.ok)) throw new Error();
      const [prodJson, ingJson, unitJson, catJson, productCatJson, compJson, recipeJson, usersJson, rolesJson] = await Promise.all([
        prodRes.json(), ingRes.json(), unitRes.json(), catRes.json(), productCatRes.json(), compRes.json(), recipeRes.json(), usersRes.json(), rolesRes.json(),
      ]);

      const unitMap = new Map<string, string>(unitJson.data.map((u: RawApiUnit) => [u._id, u.unit_name]));
      const catMap = new Map<string, string>(catJson.data.map((c: RawApiComponentCategory) => [c._id, c.component_category_name]));
      const ingMap = new Map<string, RawApiIngredient>(ingJson.data.map((i: RawApiIngredient) => [i._id, i]));
      const prodMap = new Map<string, RawApiProduct>(prodJson.data.map((p: RawApiProduct) => [p._id, p]));
      const compRawMap = new Map<string, RawApiComponent>(compJson.data.map((c: RawApiComponent) => [c._id, c]));

      // usedInRecipeIds: สแกนจาก recipe.components ของทุกสูตรหลัก
      const usedInMap = new Map<string, string[]>();
      for (const r of recipeJson.data as RawApiRecipe[]) {
        for (const c of r.components) {
          usedInMap.set(c.component_id, [...(usedInMap.get(c.component_id) ?? []), r._id]);
        }
      }

      setSubRecipes(compJson.data.map((c: RawApiComponent) =>
        mapApiComponent(c, catMap, unitMap, ingMap, usedInMap.get(c._id) ?? [])
      ));
      setMainRecipes(recipeJson.data.map((r: RawApiRecipe) =>
        mapApiRecipe(r, prodMap, compRawMap, unitMap, ingMap)
      ));
      setProducts(prodJson.data.map((p: RawApiProduct) => ({ id: p._id, name: p.product_name_th, categoryId: p.category_id, emoji: "🎂", productType: p.product_type })));
      setIngredientOptions(ingJson.data.map((i: RawApiIngredient) => ({
        id: i._id, name: i.ingredient_name, emoji: emojiForIngredient(i.ingredient_name), unit: unitMap.get(i.unit_id) ?? "",
      })));
      setUnits(unitJson.data.map((u: RawApiUnit) => ({ id: u._id, name: u.unit_name, usageContext: u.usage_context ?? [] })));
      setComponentCategories(catJson.data.map((c: RawApiComponentCategory) => ({ id: c._id, name: c.component_category_name })));
      setProductCategories(productCatJson.data.map((c: { _id: string; product_category_name: string }) => ({ id: c._id, name: c.product_category_name })));

      const owner = usersJson.data.find((u: { _id: string; role_id: string }) =>
        rolesJson.data.find((r: { _id: string; role_type: string }) => r._id === u.role_id && r.role_type === "Owner")
      );
      setOwnerId(owner?._id ?? usersJson.data[0]?._id ?? null);
    } catch {
      alert.error("โหลดข้อมูลสูตรไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAll();
    }, 0);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // สินค้าที่ยังไม่มีสูตรหลักผูกอยู่
  const productsWithoutRecipe = useMemo(
    () => products.filter((p) => !mainRecipes.some((r) => r.productId === p.id)),
    [products, mainRecipes]
  );

  // Sub-recipe map for quick lookup
  const subMap = useMemo(() => new Map(subRecipes.map((s) => [s.id, s])), [subRecipes]);

  // หน่วยสำหรับ "ปริมาณวัตถุดิบในสูตร" (เช่น กรัม/ลิตร/ฟอง) กับ "Yield ของสูตร" (เช่น ชิ้น/ก้อน/โหล)
  // แยกกันชัดเจนตามที่ตั้งค่าไว้ที่หน้าจัดการหน่วยนับ — ป้องกันการเลือกหน่วยที่ไม่มีอยู่จริงในระบบ
  const ingredientUnitOptions = useMemo(
    () => units.filter((u) => isIngredientUnit(u.usageContext)).map((u) => ({ value: u.name, label: u.name })),
    [units],
  );
  const yieldUnitOptions = useMemo(
    () => units.filter((u) => isProductUnit(u.usageContext)).map((u) => ({ value: u.name, label: u.name })),
    [units],
  );

  // --- Main Recipe handlers ---
  const unitIdByName = (name: string) => units.find((u) => u.name === name)?.id;

  const handleMainSave = async (values: Partial<MainRecipe>) => {
    const payload = {
      recipe_name: values.name,
      product_id: values.productId,
      yield_qty: values.yieldQty ?? 1,
      yield_unit_id: unitIdByName(values.yieldUnit ?? ""),
      estimated_cost_per_batch: values.costPerBatch ?? 0,
      duration_minutes: values.durationMinutes ?? 0,
      steps_content: JSON.stringify(values.steps ?? []),
      note: values.note ?? "",
      ingredients: (values.ingredients ?? []).map((ing) => ({
        ingredient_id: ing.ingredientId, quantity: ing.qty, unit_id: unitIdByName(ing.unit),
      })),
      components: (values.subRecipeRefs ?? []).map((ref) => {
        const sub = subRecipes.find((s) => s.id === ref.subRecipeId);
        return { component_id: ref.subRecipeId, quantity: ref.qty, unit_id: unitIdByName(sub?.yieldUnit ?? "") };
      }),
      created_by: ownerId,
    };
    try {
      const res = mainEditTarget
        ? await fetch(`/api/recipes/${mainEditTarget.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
        : await fetch("/api/recipes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error();
      await loadAll();
      alert.success(mainEditTarget ? "แก้ไขสูตรหลักเรียบร้อยแล้ว" : "สร้างสูตรหลักเรียบร้อยแล้ว");
    } catch {
      alert.error("บันทึกสูตรไม่สำเร็จ");
    }
    setMainFormOpen(false);
  };
  const handleMainDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/recipes/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setMainRecipes((p) => p.filter((r) => r.id !== id));
      alert.success("ลบสูตรเรียบร้อยแล้ว");
    } catch {
      alert.error("ลบสูตรไม่สำเร็จ");
    }
  };

  // --- Sub Recipe handlers ---
  const handleSubSave = async (values: Partial<SubRecipe>) => {
    const payload = {
      component_name: values.name,
      componentcategory_id: componentCategories.find((c) => c.name === values.category)?.id,
      yield_qty: values.yieldQty ?? 1,
      yield_unit_id: unitIdByName(values.yieldUnit ?? ""),
      estimated_cost_per_batch: values.costPerBatch ?? 0,
      steps_content: JSON.stringify(values.steps ?? []),
      note: values.note ?? "",
      ingredients: (values.ingredients ?? []).map((ing) => ({
        ingredient_id: ing.ingredientId, quantity: ing.qty, unit_id: unitIdByName(ing.unit),
      })),
      created_by: ownerId,
    };
    try {
      const res = subEditTarget
        ? await fetch(`/api/components/${subEditTarget.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
        : await fetch("/api/components", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error();
      await loadAll();
      alert.success(subEditTarget ? "แก้ไขสูตรส่วนประกอบเรียบร้อยแล้ว" : "สร้างสูตรส่วนประกอบเรียบร้อยแล้ว");
    } catch {
      alert.error("บันทึกสูตรส่วนประกอบไม่สำเร็จ");
    }
    setSubFormOpen(false);
  };
  const handleSubDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/components/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setSubRecipes((p) => p.filter((s) => s.id !== id));
      alert.success("ลบสูตรส่วนประกอบเรียบร้อยแล้ว");
    } catch {
      alert.error("ลบสูตรส่วนประกอบไม่สำเร็จ (อาจมีสูตรหลักใช้อยู่)");
    }
  };

  // Filtered main recipes
  const filteredMain = useMemo(() => mainRecipes.filter((r) => {
    const ms = r.name.toLowerCase().includes(mainSearch.toLowerCase()) || r.productName.toLowerCase().includes(mainSearch.toLowerCase());
    const product = products.find((p) => p.id === r.productId);
    const mc = mainCategoryFilter === "all" || product?.categoryId === mainCategoryFilter;
    return ms && mc;
  }), [mainRecipes, products, mainSearch, mainCategoryFilter]);

  // Sub-recipe columns
  const subColumns: ColumnsType<SubRecipe> = [
    {
      title: "ชื่อสูตรส่วนประกอบ", key:"name",
      render: (_,r) => (<div><p className="text-xs font-medium text-brown-800">{r.name}</p><p className="text-xs text-slate-400 font-mono">{r.sku}</p></div>),
    },
    {
      title: "หมวดหมู่", dataIndex:"category", key:"category", width:100,
      render: (v:RecipeCategory) => { const c = SUB_CATEGORY_COLORS[v]; return <Tag className="!text-xs !py-0 !leading-5" style={{ background:c.bg, color:c.text, borderColor:"transparent" }}>{v}</Tag>; },
    },
    { title: "วัตถุดิบ", key:"ingredients", width:80, render:(_,r) => <span className="text-xs text-slate-500">{r.ingredients.length} รายการ</span> },
    { title: "Yield", key:"yield", width:90, render:(_,r) => <span className="text-xs text-slate-500">{r.yieldQty} {r.yieldUnit}</span> },
    { title: "ต้นทุน", dataIndex:"costPerBatch", key:"cost", width:80, render:(v:number) => <span className="text-xs font-semibold text-brown-800">฿{v}</span> },
    {
      title: "ใช้ในสูตรหลัก", key:"usedIn", width:180,
      render: (_,r) => (
        <div className="flex flex-wrap gap-1">
          {r.usedInRecipeIds.map((id) => {
            const recipe = mainRecipes.find((mr) => mr.id === id);
            return recipe ? (
              <span key={id} className="text-xs font-medium px-1.5 py-0.5 rounded" style={{ background:"#fce7f3", color:"#be185d" }}>
                {recipe.productName.slice(0, 6)}...
              </span>
            ) : null;
          })}
          {r.usedInRecipeIds.length === 0 && <span className="text-xs text-slate-400">ยังไม่ได้ใช้</span>}
        </div>
      ),
    },
    { title: "อัปเดต", dataIndex:"updatedAt", key:"updatedAt", width:80, render:(v:string) => <span className="text-xs text-slate-400">{dayjs(v).format("D MMM")}</span> },
  ];

  const subRowActions: DataTableAction<SubRecipe>[] = [
    ...(canUpdate ? [{ key:"edit",   icon:<EditOutlined />,   tooltip:"แก้ไข", onClick:(r: SubRecipe) => { setSubEditTarget(r); setSubFormOpen(true); } }] : []),
    ...(canDelete ? [{ key:"delete", icon:<DeleteOutlined />, tooltip:"ลบ",    danger:true, onClick:(r: SubRecipe) => handleSubDelete(r.id) }] : []),
  ];

  const filteredSub = useMemo(() => subRecipes.filter((s) => {
    const ms = s.name.toLowerCase().includes(subSearch.toLowerCase());
    const mc = subCatFilter === "all" || s.category === subCatFilter;
    return ms && mc;
  }), [subRecipes, subSearch, subCatFilter]);

  return (
    <>

      {/* ===== Recipe Content ===== */}

      <div className="flex items-start justify-between mb-5">
        <div><h1 className="text-base font-semibold text-brown-800">จัดการสูตร</h1><p className="text-xs text-slate-400 mt-0.5">สูตรหลักผูกกับสินค้า และสูตรส่วนประกอบที่นำไปใช้ซ้ำ</p></div>
        {canCreate && (
          <Button type="primary" icon={<PlusOutlined />}
            onClick={() => activeTab === "main" ? (setMainEditTarget(null), setMainFormOpen(true)) : (setSubEditTarget(null), setSubFormOpen(true))}
            className="!bg-brown-800 !border-brown-800 hover:!bg-brown-900 !text-xs !h-8">
            {activeTab === "main" ? "สร้างสูตรหลัก" : "สร้างสูตรส่วนประกอบ"}
          </Button>
        )}
      </div>

      {/* Tab bar */}
      <div className="flex bg-white border border-slate-200 rounded-lg overflow-hidden w-fit mb-5" role="tablist">
        {[
          { key: "main", label: `สูตรหลัก (${mainRecipes.length})` },
          { key: "sub",  label: `สูตรส่วนประกอบ (${subRecipes.length})` },
        ].map((t) => (
          <button
            key={t.key}
            role="tab"
            type="button"
            aria-selected={activeTab === t.key}
            onClick={() => setActiveTab(t.key)}
            className={`px-3 py-1.5 text-xs whitespace-nowrap border-none transition-colors ${
              activeTab === t.key
                ? "bg-slate-100 text-brown-800 font-medium"
                : "bg-transparent text-slate-400 hover:bg-slate-50 hover:text-slate-600"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ==================== TAB 1: MAIN RECIPE ==================== */}
      {activeTab === "main" && (
        <div>
          {/* Stats */}
          <div className="grid grid-cols-5 gap-2 mb-5">
            <StatCard label="สูตรหลักทั้งหมด" value={mainRecipes.length}                                           sub="สูตร" />
            <StatCard label="ผูกสินค้าแล้ว"    value={mainRecipes.length}                                           sub={`จาก ${products.length} สินค้า`} color="#15803d" />
            <StatCard label="ใช้สูตรส่วนประกอบ"    value={mainRecipes.filter((r) => r.subRecipeRefs.length > 0).length} sub="สูตร"        color="#7c3aed" />
            <StatCard label="ต้นทุนเฉลี่ย"     value={mainRecipes.length > 0 ? `฿${Math.round(mainRecipes.reduce((s,r) => s+r.costPerBatch,0) / mainRecipes.length)}` : "—"} sub="/batch" />
            <StatCard label="ยังไม่มีสูตร"     value={productsWithoutRecipe.length}                          sub="สินค้า"      color="#b45309" />
          </div>

          {loading && <LoadingSpin />}

          {/* Products without recipe alert */}
          {productsWithoutRecipe.length > 0 && (
            <Alert
              type="warning" showIcon className="mb-4"
              title={<span className="text-xs">สินค้าที่ยังไม่มีสูตร: {productsWithoutRecipe.map((p) => `${p.emoji} ${p.name}`).join(", ")}</span>}
            />
          )}

          {/* Toolbar */}
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            <input
              type="text" value={mainSearch} onChange={(e) => setMainSearch(e.target.value)}
              placeholder="ค้นหาสูตร, สินค้า..."
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-700 outline-none placeholder:text-slate-400 focus:border-slate-400 max-w-[220px]"
            />
            <Select size="small" value={mainCategoryFilter} onChange={setMainCategoryFilter} className="!w-36"
              options={[{ value:"all", label:"ทุกหมวดหมู่สินค้า" }, ...productCategories.map((c) => ({ value:c.id, label:c.name }))]} />
          </div>

          {/* Recipe Grid */}
          {filteredMain.length === 0 ? (
            <Empty description="ไม่พบสูตร" className="py-16" />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredMain.map((recipe) => (
                <MainRecipeCard key={recipe.id} recipe={recipe}
                  onView={(r) => { setDetailRecipe(r); setDrawerOpen(true); }}
                  onEdit={(r) => { setMainEditTarget(r); setMainFormOpen(true); }}
                  onDelete={handleMainDelete} />
              ))}
              {/* Add card */}
              {canCreate && (
                <button type="button" onClick={() => { setMainEditTarget(null); setMainFormOpen(true); }}
                  className="border-2 border-dashed border-slate-200 rounded-xl flex items-center justify-center flex-col gap-2 min-h-[200px] hover:border-slate-400 hover:bg-slate-50 transition-all text-slate-400 hover:text-slate-600">
                  <PlusOutlined className="text-2xl" />
                  <span className="text-xs font-medium">สร้างสูตรหลักใหม่</span>
                  <span className="text-xs text-center px-4 leading-relaxed">ผูกสูตรกับสินค้า<br />เพื่อตัดสต็อกอัตโนมัติ</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: SUB-RECIPE ==================== */}
      {activeTab === "sub" && (
        <div>
          {/* Stats */}
          <div className="grid grid-cols-4 gap-2 mb-5">
            <StatCard label="สูตรส่วนประกอบทั้งหมด" value={subRecipes.length}                                                  sub="สูตร" />
            <StatCard label="นำไปใช้แล้ว"         value={subRecipes.filter((s) => s.usedInRecipeIds.length > 0).length}     sub={`จาก ${subRecipes.length}`}      color="#7c3aed" />
            <StatCard label="ต้นทุนเฉลี่ย"        value={`฿${Math.round(subRecipes.reduce((s,r)=>s+r.costPerBatch,0)/subRecipes.length)}`} sub="/batch" />
            {/* <StatCard label="วัตถุดิบที่ใช้"       value={new Set(subRecipes.flatMap((s) => s.ingredients.map((i} sub="รายการ" /> */}
          </div>

          <DataTable<SubRecipe>
            data={filteredSub}
            columns={subColumns}
            searchFields={["name", "sku"]}
            searchPlaceholder="ค้นหาสูตรส่วนประกอบ..."
            rowActions={subRowActions}
            selectable
            scrollX={720}
            toolbarExtra={
              <Select size="small" value={subCatFilter} onChange={setSubCatFilter} className="!w-36"
                options={[{ value:"all", label:"ทุกหมวดหมู่" }, ...SUB_RECIPE_CATEGORIES.map((c) => ({ value:c, label:c }))]} />
            }
          />
        </div>
      )}

      {/* Modals & Drawer */}
      <MainRecipeDrawer recipe={detailRecipe} subMap={subMap} open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <MainRecipeModal key={mainEditTarget?.id ?? "new"} open={mainFormOpen} editTarget={mainEditTarget} subRecipes={subRecipes}
        products={products} ingredientOptions={ingredientOptions}
        unitOptions={ingredientUnitOptions} yieldUnitOptions={yieldUnitOptions}
        onClose={() => { setMainFormOpen(false); setMainEditTarget(null); }} onSave={handleMainSave} />
      <SubRecipeModal key={subEditTarget?.id ?? "new"} open={subFormOpen} editTarget={subEditTarget} ingredientOptions={ingredientOptions}
        unitOptions={ingredientUnitOptions} yieldUnitOptions={yieldUnitOptions}
        onClose={() => { setSubFormOpen(false); setSubEditTarget(null); }} onSave={handleSubSave} />

      {/* ===== End Recipe Content ===== */}
    </>
  );
}