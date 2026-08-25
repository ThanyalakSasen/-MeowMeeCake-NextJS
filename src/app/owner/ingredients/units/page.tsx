"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Button, Modal, Form, Input, Select, Checkbox,
  Popconfirm, Empty, Tag,
} from "antd";
import { alert } from "@/lib/alert";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import { isIngredientUnit, isProductUnit, UNIT_TYPE_LABELS, UNIT_TYPE_OPTIONS } from "@/lib/unitContext";
import { usePermission } from "@/app/components/PermissionsContext";
import LoadingSpin from "@/app/components/LoadingSpin";

// ==============================================
// จัดการหน่วยนับ — แยกให้ชัดเจนระหว่าง "หน่วยวัตถุดิบ/สูตร" กับ "หน่วยสินค้า"
// อ้างอิงจาก unitModel.ts: unit_name, unit_abbr, unit_type (enum), usage_context (["Ingredient"|"Product"|"Both"])
// ==============================================

interface RawUnit {
  _id: string;
  unit_name: string;
  unit_abbr: string;
  unit_type: string;
  usage_context: string[];
}

interface UnitRow {
  id: string;
  name: string;
  abbr: string;
  type: string;
  usageContext: string[];
}

function mapUnit(raw: RawUnit): UnitRow {
  return { id: raw._id, name: raw.unit_name, abbr: raw.unit_abbr, type: raw.unit_type, usageContext: raw.usage_context ?? [] };
}

// --- Unit list card (ใช้ร่วมกันทั้ง 2 คอลัมน์) ---

function UnitListCard({
  title, description, units, onAdd, onEdit, onDelete,
}: {
  title: string; description: string; units: UnitRow[];
  onAdd: () => void; onEdit: (u: UnitRow) => void; onDelete: (u: UnitRow) => void;
}) {
  const { create: canCreate, update: canUpdate, delete: canDelete } = usePermission("ingredients");
  return (
    <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
        <div>
          <p className="text-sm font-semibold text-brown-800">{title}</p>
          <p className="text-xs text-slate-400 mt-0.5">{description}</p>
        </div>
        {canCreate && (
          <Button size="small" icon={<PlusOutlined />} onClick={onAdd} className="!text-xs !h-8">เพิ่มหน่วย</Button>
        )}
      </div>
      {units.length === 0 ? (
        <Empty description="ยังไม่มีหน่วยในกลุ่มนี้" className="py-10" />
      ) : (
        <ul className="divide-y divide-slate-50">
          {units.map((u) => (
            <li key={u.id} className="flex items-center justify-between px-4 py-2.5">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-xs font-semibold text-brown-800">{u.name}</p>
                  <span className="text-xs text-slate-400 font-mono">({u.abbr})</span>
                  {u.usageContext.length > 1 && (
                    <Tag color="purple" className="!text-xs !py-0 !leading-4 !m-0">ใช้ได้ทั้งสองแบบ</Tag>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">{UNIT_TYPE_LABELS[u.type] ?? u.type}</p>
              </div>
              {(canUpdate || canDelete) && (
                <div className="flex items-center gap-1 flex-shrink-0">
                  {canUpdate && (
                    <Button type="text" size="small" icon={<EditOutlined />} onClick={() => onEdit(u)} className="!text-slate-400 hover:!text-slate-700 !w-7 !h-7" aria-label={`แก้ไข ${u.name}`} />
                  )}
                  {canDelete && (
                    <Popconfirm title="ลบหน่วยนี้?" description="รายการที่เคยใช้หน่วยนี้จะยังอยู่ แต่จะไม่แสดงชื่อหน่วยอีกต่อไป" onConfirm={() => onDelete(u)} okText="ลบ" cancelText="ยกเลิก" okButtonProps={{ danger: true }}>
                      <Button type="text" size="small" danger icon={<DeleteOutlined />} className="!w-7 !h-7" aria-label={`ลบ ${u.name}`} />
                    </Popconfirm>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// --- Add/Edit modal ---

type Context = "ingredient" | "product";

function UnitFormModal({
  open, editTarget, defaultContext, onClose, onSubmit,
}: {
  open: boolean; editTarget: UnitRow | null; defaultContext: Context;
  onClose: () => void;
  onSubmit: (values: { unit_name: string; unit_abbr: string; unit_type: string; usage_context: string[] }) => void;
}) {
  const [form] = Form.useForm();

  useEffect(() => {
    if (!open) return;
    if (editTarget) {
      form.setFieldsValue({
        unit_name: editTarget.name,
        unit_abbr: editTarget.abbr,
        unit_type: editTarget.type,
        forIngredient: isIngredientUnit(editTarget.usageContext),
        forProduct: isProductUnit(editTarget.usageContext),
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        forIngredient: defaultContext === "ingredient",
        forProduct: defaultContext === "product",
      });
    }
  }, [open, editTarget, defaultContext, form]);

  const handleOk = async () => {
    const v = await form.validateFields();
    const usage_context: string[] = [];
    if (v.forIngredient) usage_context.push("Ingredient");
    if (v.forProduct) usage_context.push("Product");
    onSubmit({ unit_name: v.unit_name, unit_abbr: v.unit_abbr, unit_type: v.unit_type, usage_context });
  };

  return (
    <Modal
      title={editTarget ? `แก้ไขหน่วย — ${editTarget.name}` : "เพิ่มหน่วยนับใหม่"}
      open={open}
      onCancel={onClose}
      onOk={handleOk}
      okText={editTarget ? "บันทึก" : "เพิ่มหน่วย"}
      cancelText="ยกเลิก"
      okButtonProps={{ className: "!bg-brown-800 !border-brown-800 hover:!bg-brown-900" }}
      width={420}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" size="small" className="!mt-4">
        <div className="grid grid-cols-2 gap-3">
          <Form.Item name="unit_name" label="ชื่อหน่วย" rules={[{ required: true, message: "กรุณากรอกชื่อหน่วย" }]}>
            <Input placeholder="เช่น กรัม" />
          </Form.Item>
          <Form.Item name="unit_abbr" label="ตัวย่อ" rules={[{ required: true, message: "กรุณากรอกตัวย่อ" }]}>
            <Input placeholder="เช่น g" />
          </Form.Item>
        </div>
        <Form.Item name="unit_type" label="ประเภทหน่วย" rules={[{ required: true, message: "กรุณาเลือกประเภท" }]}>
          <Select options={UNIT_TYPE_OPTIONS} placeholder="เลือกประเภทหน่วย" />
        </Form.Item>
        <Form.Item label="ใช้กับ" required>
          <div className="flex flex-col gap-1.5">
            <Form.Item name="forIngredient" valuePropName="checked" noStyle>
              <Checkbox>วัตถุดิบ / สูตร</Checkbox>
            </Form.Item>
            <Form.Item name="forProduct" valuePropName="checked" noStyle>
              <Checkbox>สินค้า</Checkbox>
            </Form.Item>
          </div>
        </Form.Item>
      </Form>
    </Modal>
  );
}

// --- Main Page ---

export default function UnitsPage() {
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<UnitRow | null>(null);
  const [modalContext, setModalContext] = useState<Context>("ingredient");

  const loadUnits = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/units?limit=100");
      if (!res.ok) throw new Error();
      const json = await res.json();
      setUnits((json.data as RawUnit[]).map(mapUnit));
    } catch {
      alert.error("โหลดข้อมูลหน่วยนับไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUnits();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ingredientUnits = useMemo(() => units.filter((u) => isIngredientUnit(u.usageContext)), [units]);
  const productUnits = useMemo(() => units.filter((u) => isProductUnit(u.usageContext)), [units]);

  const openAdd = (ctx: Context) => { setEditTarget(null); setModalContext(ctx); setModalOpen(true); };
  const openEdit = (u: UnitRow) => { setEditTarget(u); setModalContext(isIngredientUnit(u.usageContext) ? "ingredient" : "product"); setModalOpen(true); };

  const handleSubmit = async (values: { unit_name: string; unit_abbr: string; unit_type: string; usage_context: string[] }) => {
    if (values.usage_context.length === 0) {
      alert.error("กรุณาเลือกอย่างน้อย 1 อย่างว่าหน่วยนี้ใช้กับวัตถุดิบหรือสินค้า");
      return;
    }
    try {
      const res = editTarget
        ? await fetch(`/api/units/${editTarget.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) })
        : await fetch("/api/units", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.message);
      }
      alert.success(editTarget ? "แก้ไขหน่วยนับเรียบร้อยแล้ว" : "เพิ่มหน่วยนับเรียบร้อยแล้ว");
      setModalOpen(false);
      await loadUnits();
    } catch (err) {
      alert.error(err instanceof Error && err.message ? err.message : "บันทึกไม่สำเร็จ");
    }
  };

  const handleDelete = async (u: UnitRow) => {
    const prev = units;
    setUnits((p) => p.filter((x) => x.id !== u.id));
    try {
      const res = await fetch(`/api/units/${u.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      alert.success("ลบหน่วยนับเรียบร้อยแล้ว");
    } catch {
      setUnits(prev);
      alert.error("ลบไม่สำเร็จ");
    }
  };

  if (loading) {
    return <LoadingSpin />;
  }

  return (
    <>

      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">จัดการหน่วยนับ</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            แยกหน่วยที่ใช้กับ &quot;วัตถุดิบ/สูตร&quot; ออกจาก &quot;สินค้า&quot; อย่างชัดเจน — ป้องกันการเลือกหน่วยผิดประเภทตอนกรอกข้อมูล
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <UnitListCard
          title="หน่วยวัตถุดิบ & สูตร"
          description="ใช้ตอนกรอกสต็อกวัตถุดิบ และปริมาณส่วนผสมในสูตร"
          units={ingredientUnits}
          onAdd={() => openAdd("ingredient")}
          onEdit={openEdit}
          onDelete={handleDelete}
        />
        <UnitListCard
          title="หน่วยสินค้า"
          description="ใช้ตอนกำหนดหน่วยขายของสินค้า และ Yield ของสูตร"
          units={productUnits}
          onAdd={() => openAdd("product")}
          onEdit={openEdit}
          onDelete={handleDelete}
        />
      </div>

      <UnitFormModal
        open={modalOpen}
        editTarget={editTarget}
        defaultContext={modalContext}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
      />
    </>
  );
}
