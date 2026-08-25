"use client";

// =================================================================
// ProductionOrderForm.tsx
// ฟอร์มสร้าง/แก้ไขใบสั่งผลิต — ใช้ mock data ยังไม่ดึง DB
// ใช้จาก: app/owner/production/planOrPurchaseOrder/page.tsx (create)
//         app/owner/production/planOrPurchaseOrder/[id]/page.tsx (edit)
// =================================================================

import { useState, useMemo, useCallback } from "react";
import {
  Form, Input, InputNumber, Select, DatePicker,
  Button, Divider, Tag, Popconfirm, Alert,
} from "antd";
import { alert } from "@/lib/alert";
import { usePermission } from "@/app/components/PermissionsContext";
import {
  PlusOutlined, MinusOutlined, SaveOutlined,
  PrinterOutlined, ExclamationCircleOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import "dayjs/locale/th";

import {
  IProductionOrder, IProduct, IRecipe, IUser, IPreorderRound,
  SourceType,
  PRODUCTION_STATUS_CONFIG, SOURCE_TYPE_CONFIG,
  getNextStatus, isFinalStatus, fmtDateTH,
} from "@/types/productionTypes"

dayjs.locale("th");

// ─── Row type (ใช้ใน form ก่อน submit) ────────────────────────

interface IItemRow {
  key:         string;
  product_id:  string;
  recipe_id:   string;
  planned_qty: number;
  notes:       string;
  // derived จาก product + recipe
  product?:    IProduct;
  recipe?:     IRecipe;
}

function emptyRow(): IItemRow {
  return {
    key:        crypto.randomUUID(),
    product_id: "", recipe_id: "",
    planned_qty: 1, notes: "",
  };
}

// ─── Props ─────────────────────────────────────────────────────

interface Props {
  /** ถ้ามี = edit mode, ไม่มี = create mode */
  order?:      IProductionOrder;
  products:    IProduct[];
  productRecipeMap: Record<string, IRecipe>;
  staff:       IUser[];
  rounds:      IPreorderRound[];
  onSuccess?: (order: IProductionOrder) => void;
  onCancel?:  () => void;
  onPrint?:   (order: IProductionOrder) => void;
}

// ─── Stock status badge ────────────────────────────────────────

function StockBadge({ current, required }: { current: number; required: number }) {
  if (current <= 0)              return <span className="text-xs font-semibold text-red-600 bg-red-50 px-1.5 py-0.5 rounded">หมดสต็อก</span>;
  if (current < required)        return <span className="text-xs font-semibold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded">ขาด {required - current}</span>;
  return                                <span className="text-xs font-semibold text-green-700 bg-green-50 px-1.5 py-0.5 rounded">มีพอ</span>;
}

// ─── Main Component ────────────────────────────────────────────

export default function ProductionOrderForm({ order, products, productRecipeMap, staff, rounds, onSuccess, onCancel, onPrint }: Props) {
  const { create: canCreate, update: canUpdate } = usePermission("production");
  const isEdit   = !!order;
  const canSubmit = isEdit ? canUpdate : canCreate;
  const isFinal  = isEdit && isFinalStatus(order!.production_status);
  const [form]   = Form.useForm();
  const [rows, setRows]           = useState<IItemRow[]>(
    isEdit && order?.items
      ? order.items.map((it) => ({
          key:        it._id,
          product_id: it.product_id,
          recipe_id:  it.recipe_id,
          planned_qty:it.planned_qty,
          notes:      it.notes ?? "",
          product:    it.product,
          recipe:     it.recipe,
        }))
      : [emptyRow()]
  );
  const [sourceType, setSourceType] = useState<SourceType>(order?.source_type ?? "manual");
  const [submitting, setSubmitting] = useState(false);

  // ─── Derived ──────────────────────────────────────────────────

  /** รายการวัตถุดิบที่ขาด (ตรวจจาก current_stock) */
  const missingIngredients = useMemo(() => {
    const missing: { name: string; short: number; unit: string }[] = [];
    rows.forEach((row) => {
      if (!row.recipe) return;
      row.recipe.ingredients.forEach((ing) => {
        const stock    = ing.ingredient?.current_stock ?? 0;
        const required = ing.quantity * row.planned_qty;
        if (stock < required) {
          missing.push({
            name:  ing.ingredient?.ingredient_name ?? "—",
            short: required - stock,
            unit:  ing.unit?.unit_abbr ?? "",
          });
        }
      });
    });
    return missing;
  }, [rows]);

  const totalCost = useMemo(() =>
    rows.reduce((s, r) => s + (r.recipe?.estimated_cost_per_batch ?? 0) * r.planned_qty, 0),
  [rows]);

  // ─── Row helpers ──────────────────────────────────────────────

  const updateRow = useCallback((key: string, patch: Partial<IItemRow>) =>
    setRows((prev) => prev.map((r) => r.key === key ? { ...r, ...patch } : r)),
  []);

  const handleProductChange = useCallback((key: string, productId: string) => {
    const product = products.find((p) => p._id === productId);
    const recipe  = productId ? productRecipeMap[productId] : undefined;
    updateRow(key, { product_id: productId, recipe_id: recipe?._id ?? "", product, recipe });
  }, [updateRow]);

  // ─── Submit (mock — จะเปลี่ยนเป็น fetch จริงทีหลัง) ────────

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const validRows = rows.filter((r) => r.product_id && r.recipe_id);
      if (validRows.length === 0) {
        alert.error("กรุณาเพิ่มสินค้าอย่างน้อย 1 รายการ");
        return;
      }
      setSubmitting(true);

      if (isEdit) {
        // แก้ไขได้เฉพาะข้อมูลหลัก (รายการสินค้าคงที่หลังสร้างแล้ว — ตรงกับ schema จริงที่ item ผูกกับ order คงที่)
        const res = await fetch(`/api/production-orders/${order!._id}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            production_date: values.production_date?.toISOString(),
            assigned_to: values.assigned_to ?? null,
            production_note: values.production_note ?? null,
          }),
        });
        if (!res.ok) throw new Error();
        alert.success("แก้ไขใบสั่งผลิตเรียบร้อย");
        onSuccess?.(order!);
        return;
      }

      const productionNo = `PO-${dayjs().format("YYMMDD")}-${Math.floor(Math.random() * 9000 + 1000)}`;
      const poRes = await fetch("/api/production-orders", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          production_no: productionNo,
          production_date: values.production_date?.toISOString() ?? new Date().toISOString(),
          source_type: sourceType,
          round_id: sourceType === "preorder" ? (values.round_id ?? null) : null,
          assigned_to: values.assigned_to ?? null,
          production_note: values.production_note ?? null,
        }),
      });
      if (!poRes.ok) throw new Error();
      const poJson = await poRes.json();
      const orderId = poJson.data._id;

      const items = await Promise.all(validRows.map(async (r) => {
        const itemRes = await fetch("/api/production-items", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            production_order_id: orderId, product_id: r.product_id, recipe_id: r.recipe_id,
            planned_qty: r.planned_qty, notes: r.notes || null,
          }),
        });
        const itemJson = await itemRes.json();
        return {
          _id: itemJson.data._id, production_order_id: orderId, product_id: r.product_id, recipe_id: r.recipe_id,
          round_item_id: null, planned_qty: r.planned_qty, actual_qty: null, item_status: "pending" as const,
          stock_impact: [], stock_updated_at: null, notes: r.notes || null,
          deleted_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
          product: r.product, recipe: r.recipe,
        };
      }));

      const result: IProductionOrder = {
        _id: orderId, production_no: productionNo,
        production_date: values.production_date?.toISOString() ?? new Date().toISOString(),
        source_type: sourceType,
        round_id: sourceType === "preorder" ? (values.round_id ?? null) : null,
        production_status: "planned",
        assigned_to: values.assigned_to ?? null,
        production_note: values.production_note ?? null,
        started_at: null, completed_at: null, deleted_at: null,
        created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
        assignee: staff.find((s) => s._id === values.assigned_to),
        round: rounds.find((r) => r._id === values.round_id),
        items,
      };

      alert.success("สร้างใบสั่งผลิตเรียบร้อย");
      onSuccess?.(result);
    } catch {
      alert.error("บันทึกใบสั่งผลิตไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdvanceStatus = async () => {
    if (!isEdit || !order) return;
    const next = getNextStatus(order.production_status);
    if (!next) return;
    try {
      const res = await fetch(`/api/production-orders/${order._id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          production_status: next,
          ...(next === "in_progress" ? { started_at: dayjs().format() } : {}),
          ...(next === "done" ? { completed_at: dayjs().format() } : {}),
        }),
      });
      if (!res.ok) throw new Error();
      alert.success(`อัปเดตสถานะเป็น "${PRODUCTION_STATUS_CONFIG[next].label}" แล้ว`);
      onSuccess?.(order);
    } catch {
      alert.error("อัปเดตสถานะไม่สำเร็จ");
    }
  };

  // ─── Render ───────────────────────────────────────────────────

  const statusCfg = isEdit ? PRODUCTION_STATUS_CONFIG[order!.production_status] : null;
  const nextSt    = isEdit ? getNextStatus(order!.production_status) : null;

  return (
    <div>

      {/* ── Header ── */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">
            {isEdit ? `แก้ไขใบสั่งผลิต — ${order!.production_no}` : "สร้างใบสั่งผลิต"}
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {isEdit ? `วันที่ผลิต: ${fmtDateTH(order!.production_date)}` : "เลขที่ใบสั่งผลิตจะถูกสร้างอัตโนมัติ"}
          </p>
        </div>
        {statusCfg && (
          <div className="flex items-center gap-2">
            <Tag color={statusCfg.antColor} className="!text-xs !py-0.5 !px-2">{statusCfg.label}</Tag>
            {isEdit && onPrint && !isFinal && (
              <Button size="small" icon={<PrinterOutlined />} onClick={() => onPrint(order!)}>พิมพ์</Button>
            )}
          </div>
        )}
      </div>

      {/* ── Missing ingredients alert ── */}
      {missingIngredients.length > 0 && (
        <Alert
          type="warning"
          showIcon
          icon={<ExclamationCircleOutlined />}
          className="mb-4"
          title="วัตถุดิบไม่เพียงพอ"
          description={
            <ul className="text-xs mt-1 space-y-0.5">
              {missingIngredients.map((m, i) => (
                <li key={i}>• {m.name} ขาดอีก {m.short} {m.unit}</li>
              ))}
            </ul>
          }
        />
      )}

      <Form
        form={form}
        layout="vertical"
        size="small"
        initialValues={{
          production_date: order ? dayjs(order.production_date) : dayjs(),
          assigned_to:     order?.assigned_to    ?? undefined,
          production_note: order?.production_note ?? "",
          round_id:        order?.round_id        ?? undefined,
        }}
      >
        {/* ── Section 1: ข้อมูลหลัก ── */}
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">ข้อมูลหลัก</p>

        <div className="grid grid-cols-2 gap-3">
          <Form.Item
            name="production_date"
            label="วันที่ผลิต"
            rules={[{ required: true, message: "กรุณาเลือกวันที่" }]}
          >
            <DatePicker
              className="!w-full"
              format="DD/MM/YYYY"
              placeholder="เลือกวันที่"
              disabled={isFinal}
            />
          </Form.Item>

          <Form.Item label="ประเภทการผลิต">
            <div className="flex gap-2">
              {(["manual", "preorder"] as SourceType[]).map((t) => {
                const cfg = SOURCE_TYPE_CONFIG[t];
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => !isEdit && setSourceType(t)}
                    disabled={isEdit}
                    className={`flex-1 py-1.5 text-xs rounded-lg border font-medium transition-all
                      ${sourceType === t
                        ? "text-white border-transparent"
                        : "bg-white text-slate-400 border-slate-200 hover:border-slate-400"}
                      ${isEdit ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                    style={sourceType === t ? { background: cfg.color, borderColor: cfg.color } : {}}
                  >
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          </Form.Item>
        </div>

        {sourceType === "preorder" && (
          <Form.Item name="round_id" label="รอบพรีออเดอร์">
            <Select
              placeholder="เลือกรอบพรีออเดอร์"
              allowClear
              disabled={isEdit}
              options={rounds.filter((r) => r.round_status === "open").map((r) => ({
                value: r._id,
                label: `${r.round_name} (รับ ${fmtDateTH(r.pickup_date)})`,
              }))}
            />
          </Form.Item>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Form.Item name="assigned_to" label="มอบหมายให้">
            <Select
              placeholder="ยังไม่มอบหมาย"
              allowClear
              disabled={isFinal}
              options={staff.filter((s) => s.emp_status).map((s) => ({
                value: s._id,
                label: `${s.user_fullname} (${s.employment_type === "full_time" ? "ประจำ" : "พาร์ทไทม์"})`,
              }))}
            />
          </Form.Item>
          <Form.Item name="production_note" label="หมายเหตุ">
            <Input.TextArea rows={2} placeholder="ระบุรายละเอียด เช่น ข้อความบนเค้ก..." disabled={isFinal} />
          </Form.Item>
        </div>

        <Divider className="!my-4" />

        {/* ── Section 2: รายการสินค้า ── */}
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            รายการสินค้าที่ผลิต ({rows.length})
          </p>
          {!isEdit && (
            <Button size="small" icon={<PlusOutlined />} onClick={() => setRows((p) => [...p, emptyRow()])}>
              เพิ่มสินค้า
            </Button>
          )}
        </div>

        {/* Col headers */}
        <div
          className="grid text-xs font-medium text-slate-400 uppercase tracking-wider px-1 mb-1"
          style={{ gridTemplateColumns: "1fr 1fr 90px 90px 22px" }}
        >
          <span>สินค้า</span>
          <span>สูตร (auto)</span>
          <span>จำนวน</span>
          <span>หมายเหตุ</span>
          <span />
        </div>

        {rows.map((row) => (
          <div key={row.key} className="grid gap-2 mb-2 items-start"
            style={{ gridTemplateColumns: "1fr 1fr 90px 90px 22px" }}>

            {/* สินค้า */}
            <Select
              size="small"
              value={row.product_id || undefined}
              placeholder="เลือกสินค้า"
              onChange={(v) => handleProductChange(row.key, v)}
              disabled={isEdit || isFinal}
              showSearch={{
                filterOption: (q, opt) =>
                  String(opt?.label ?? "").toLowerCase().includes(q.toLowerCase()),
              }}
              options={products.map((p) => ({
                value: p._id,
                label: p.product_name_th,
                // disable ถ้า product นั้นถูกเลือกในแถวอื่นแล้ว
                disabled: rows.some((r) => r.key !== row.key && r.product_id === p._id),
              }))}
            />

            {/* สูตร (read-only) */}
            <div className="flex items-center h-6 px-2 bg-slate-50 border border-slate-200 rounded text-xs text-slate-600 truncate">
              {row.recipe?.recipe_name ?? <span className="text-slate-300 italic">—</span>}
            </div>

            {/* จำนวน + หน่วย */}
            <InputNumber
              size="small"
              className="!w-full"
              min={1}
              value={row.planned_qty}
              onChange={(v) => updateRow(row.key, { planned_qty: v ?? 1 })}
              disabled={isFinal}
              suffix={<span className="text-xs text-slate-400">{row.product?.unit?.unit_abbr ?? ""}</span>}
            />

            {/* หมายเหตุ */}
            <Input
              size="small"
              value={row.notes}
              onChange={(e) => updateRow(row.key, { notes: e.target.value })}
              placeholder="หมายเหตุ..."
              disabled={isFinal}
            />

            {/* ลบ */}
            {!isEdit && (
              <Popconfirm
                title="ลบรายการนี้?"
                onConfirm={() => setRows((p) => p.filter((r) => r.key !== row.key))}
                okText="ลบ" cancelText="ยกเลิก" okButtonProps={{ danger: true }}
                disabled={rows.length === 1}
              >
                <Button
                  size="small" type="text" danger
                  icon={<MinusOutlined />}
                  disabled={rows.length === 1}
                  className="!w-6 !h-6 !p-0"
                  aria-label="ลบแถว"
                />
              </Popconfirm>
            )}

            {/* Sub-row: วัตถุดิบที่ขาด */}
            {row.recipe && (
              <div className="col-span-5 flex flex-wrap gap-1 -mt-1 pl-1">
                {row.recipe.ingredients.map((ing, i) => {
                  const stock    = ing.ingredient?.current_stock ?? 0;
                  const required = ing.quantity * row.planned_qty;
                  return (
                    <div key={i} className="flex items-center gap-1 text-xs text-slate-500">
                      <span>{ing.ingredient?.ingredient_name}</span>
                      <span className="text-slate-300">·</span>
                      <span>{required} {ing.unit?.unit_abbr}</span>
                      <StockBadge current={stock} required={required} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}

        {/* ต้นทุนรวม */}
        {rows.some((r) => r.recipe) && (
          <div className="flex items-center justify-between bg-slate-50 rounded-xl px-4 py-2.5 mt-3 border border-slate-100">
            <div>
              <p className="text-xs text-slate-400">ต้นทุนประมาณรวม</p>
              <p className="text-xs text-slate-400">(จาก estimated_cost_per_batch × จำนวน)</p>
            </div>
            <p className="text-sm font-bold text-brown-800">
              ฿{totalCost.toLocaleString("th-TH", { maximumFractionDigits: 0 })}
            </p>
          </div>
        )}

        <Divider className="!my-4" />

        {/* ── Footer actions ── */}
        <div className="flex items-center justify-between">
          <div className="flex gap-2">
            {onCancel && (
              <Button onClick={onCancel} className="!text-xs !h-8">ยกเลิก</Button>
            )}
          </div>

          <div className="flex gap-2">
            {/* เลื่อนสถานะ */}
            {isEdit && nextSt && !isFinal && canUpdate && (
              <Button className="!text-xs !h-8" onClick={handleAdvanceStatus}>
                → {PRODUCTION_STATUS_CONFIG[nextSt].label}
              </Button>
            )}

            {/* บันทึก */}
            {!isFinal && canSubmit && (
              <Button
                type="primary"
                icon={<SaveOutlined />}
                loading={submitting}
                onClick={handleSubmit}
                className="!bg-brown-800 !border-brown-800 hover:!bg-brown-900 !text-xs !h-8"
              >
                {isEdit ? "บันทึกการแก้ไข" : "สร้างใบสั่งผลิต"}
              </Button>
            )}
          </div>
        </div>
      </Form>
    </div>
  );
}