"use client";

import { useState, useMemo, useEffect } from "react";
import {
  Button, Input, InputNumber, Select, DatePicker, AutoComplete,
  Switch, Modal, Form, Tooltip, Popconfirm,
  Tag, Empty, Divider,
} from "antd";
import { alert } from "@/lib/alert";
import { usePermission } from "@/app/components/PermissionsContext";
import LoadingSpin from "@/app/components/LoadingSpin";
import {
  PlusOutlined, EditOutlined, DeleteOutlined,
  SaveOutlined, MinusOutlined, SearchOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import "dayjs/locale/th";

dayjs.locale("th");

// --- Types ---

type BundleStatus = "active" | "inactive";

interface BundleItem {
  productId: string;
  name: string;
  emoji: string;
  unitPrice: number;
  qty: number;
}

interface Bundle {
  id: string;
  name: string;
  tagline: string;
  items: BundleItem[];
  originalPrice: number;
  bundlePrice: number;
  endDate: string | null;
  soldCount: number;
  status: BundleStatus;
  isActive: boolean;
  gradientFrom: string;
  gradientTo: string;
}

// --- Constants ---

const GRADIENT_OPTIONS = [
  { from: "#f9a8d4", to: "#c084fc", label: "ชมพู-ม่วง"  },
  { from: "#6ee7b7", to: "#34d399", label: "เขียว"       },
  { from: "#93c5fd", to: "#60a5fa", label: "ฟ้า"         },
  { from: "#fcd34d", to: "#f59e0b", label: "เหลือง"      },
  { from: "#fca5a5", to: "#f87171", label: "แดง"         },
  { from: "#a5b4fc", to: "#818cf8", label: "ม่วงน้ำเงิน" },
];

// --- API mapping ---

interface RawApiBundleItem { product_id: string; name: string; emoji: string; unit_price: number; qty: number }
interface RawApiBundle {
  _id: string; name: string; tagline: string; items: RawApiBundleItem[];
  original_price: number; bundle_price: number; end_date?: string | null;
  sold_count: number; is_active: boolean; gradient_from: string; gradient_to: string;
}

function deriveBundleStatus(raw: RawApiBundle): BundleStatus {
  if (!raw.is_active) return "inactive";
  if (raw.end_date && dayjs(raw.end_date).isBefore(dayjs(), "day")) return "inactive";
  return "active";
}

function mapApiBundle(raw: RawApiBundle): Bundle {
  return {
    id: raw._id,
    name: raw.name,
    tagline: raw.tagline ?? "",
    items: raw.items.map((it) => ({ productId: it.product_id, name: it.name, emoji: it.emoji, unitPrice: it.unit_price, qty: it.qty })),
    originalPrice: raw.original_price,
    bundlePrice: raw.bundle_price,
    endDate: raw.end_date ? dayjs(raw.end_date).format("YYYY-MM-DD") : null,
    soldCount: raw.sold_count,
    status: deriveBundleStatus(raw),
    isActive: raw.is_active,
    gradientFrom: raw.gradient_from,
    gradientTo: raw.gradient_to,
  };
}

// --- Helpers ---

function discountPct(original: number, bundle: number) {
  return Math.round(((original - bundle) / original) * 100);
}

function fmt(n: number) { return `฿${n.toLocaleString()}`; }

// --- Stat Card ---

function StatCard({ label, value, sub, color }: { label: string; value: string; sub: string; color?: string }) {
  return (
    <div className="bg-white border border-slate-100 rounded-xl px-4 py-3">
      <p className="text-xs text-slate-400 mb-1">{label}</p>
      <p className="text-xl font-semibold" style={{ color: color ?? "#1e293b" }}>{value}</p>
      <p className="text-xs text-slate-400 mt-1">{sub}</p>
    </div>
  );
}

// --- Bundle Card ---

function BundleCard({
  bundle, onEdit, onDelete, onToggle,
}: {
  bundle: Bundle;
  onEdit:   (b: Bundle) => void;
  onDelete: (id: string) => void;
  onToggle: (id: string) => void;
}) {
  const { update: canUpdate, delete: canDelete } = usePermission("promotions");
  const pct       = discountPct(bundle.originalPrice, bundle.bundlePrice);
  const saving    = bundle.originalPrice - bundle.bundlePrice;
  const isInactive = bundle.status === "inactive";

  return (
    <div className={`bg-white border border-slate-100 rounded-xl overflow-hidden hover:shadow-md hover:border-slate-200 transition-all ${isInactive ? "opacity-60" : ""}`}>

      {/* Gradient Header */}
      <div
        className="px-4 py-3 relative"
        style={{ background: `linear-gradient(135deg, ${bundle.gradientFrom}, ${bundle.gradientTo})` }}
      >
        <p className="text-sm font-semibold text-white">{bundle.name}</p>
        <p className="text-xs text-white/80 mt-0.5">{bundle.tagline}</p>
        <span className="absolute top-2.5 right-3 text-xs font-semibold px-2 py-0.5 rounded-full bg-white/20 border border-white/30 text-white backdrop-blur-sm">
          ประหยัด {pct}%
        </span>
      </div>

      {/* Products */}
      <div className="px-3.5 py-2.5 border-b border-slate-100">
        <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-2">สินค้าในแพ็กเกจ</p>
        <div className="flex flex-col gap-1.5">
          {bundle.items.map((item) => (
            <div key={item.productId} className="flex items-center gap-2">
              <span className="text-sm w-5 text-center flex-shrink-0" aria-hidden="true">{item.emoji}</span>
              <span className="text-xs text-slate-700 flex-1 truncate">{item.name}</span>
              <span className="text-xs text-slate-400 flex-shrink-0">x{item.qty}</span>
              <span className="text-xs font-medium text-slate-500 flex-shrink-0 w-14 text-right">
                {fmt(item.unitPrice * item.qty)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Pricing */}
      <div className="px-3.5 py-2.5 border-b border-slate-100">
        <div className="flex items-center justify-between text-xs mb-1">
          <span className="text-slate-400">ราคาปกติรวม</span>
          <span className="line-through text-slate-400">{fmt(bundle.originalPrice)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-400">ราคาแพ็กเกจ</span>
          <span className="text-base font-bold text-brown-800">{fmt(bundle.bundlePrice)}</span>
        </div>
        <div className="flex items-center justify-between mt-0.5">
          <span className="text-xs text-slate-400">ลูกค้าประหยัด</span>
          <span className="text-xs font-semibold text-green-600">{fmt(saving)}</span>
        </div>
      </div>

      {/* Meta */}
      <div className="px-3.5 py-2 border-b border-slate-100 flex flex-col gap-1">
        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
          </svg>
          ขายไปแล้ว {bundle.soldCount} แพ็กเกจ
        </div>
        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/>
            <line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
          {bundle.endDate ? `ถึง ${dayjs(bundle.endDate).format("D MMM YYYY")}` : "ไม่มีวันหมดอายุ"}
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between px-3.5 py-2">
        <Tag
          color={bundle.status === "active" ? "success" : "default"}
          className="!text-xs !py-0 !leading-5 !m-0"
        >
          {bundle.status === "active" ? "● Active" : "Inactive"}
        </Tag>
        <div className="flex items-center gap-1.5">
          {canUpdate && (
            <Tooltip title="แก้ไข">
              <Button type="text" size="small" icon={<EditOutlined />}
                className="!text-slate-400 hover:!text-slate-700 !w-6 !h-6"
                onClick={() => onEdit(bundle)} />
            </Tooltip>
          )}
          {canDelete && (
            <Popconfirm
              title="ลบแพ็กเกจนี้?"
              description="แพ็กเกจจะถูกลบถาวร"
              onConfirm={() => onDelete(bundle.id)}
              okText="ลบ" cancelText="ยกเลิก"
              okButtonProps={{ danger: true }}
            >
              <Button type="text" size="small" icon={<DeleteOutlined />}
                className="!text-slate-400 hover:!text-red-500 !w-6 !h-6" />
            </Popconfirm>
          )}
          <Switch
            size="small"
            checked={bundle.isActive}
            disabled={!canUpdate}
            onChange={() => onToggle(bundle.id)}
            className={bundle.isActive ? "!bg-brown-800" : ""}
            aria-label={`Toggle ${bundle.name}`}
          />
        </div>
      </div>
    </div>
  );
}

// --- Bundle Form Modal ---

function BundleFormModal({
  open, editTarget, availableProducts, onClose, onSave,
}: {
  open: boolean;
  editTarget: Bundle | null;
  availableProducts: Omit<BundleItem, "qty">[];
  onClose: () => void;
  onSave: (values: Omit<Bundle, "id" | "soldCount" | "status" | "isActive">) => void;
}) {
  const [form] = Form.useForm();
  const isEdit = editTarget !== null;

  const [selectedGradient, setSelectedGradient] = useState(
    editTarget
      ? GRADIENT_OPTIONS.find((g) => g.from === editTarget.gradientFrom) ?? GRADIENT_OPTIONS[0]
      : GRADIENT_OPTIONS[0]
  );

  const [pickedItems, setPickedItems] = useState<BundleItem[]>(
    editTarget?.items ?? []
  );

  // ช่องค้นหาสินค้าแบบ AutoComplete — เลือกจากรายการที่กรองแล้ว แทนการเลื่อนหาทีละแถวในลิสต์ยาวๆ
  const [productSearch, setProductSearch] = useState("");

  const originalPrice = useMemo(
    () => pickedItems.reduce((sum, it) => sum + it.unitPrice * it.qty, 0),
    [pickedItems]
  );

  const updateQty = (productId: string, delta: number) => {
    setPickedItems((prev) => {
      const existing = prev.find((i) => i.productId === productId);
      if (!existing) {
        if (delta <= 0) return prev;
        const prod = availableProducts.find((p) => p.productId === productId);
        if (!prod) return prev;
        return [...prev, { ...prod, qty: 1 }];
      }
      const newQty = existing.qty + delta;
      if (newQty <= 0) return prev.filter((i) => i.productId !== productId);
      return prev.map((i) => i.productId === productId ? { ...i, qty: newQty } : i);
    });
  };

  const handleOk = async () => {
    const values = await form.validateFields();
    if (pickedItems.length === 0) {
      alert.error("กรุณาเลือกสินค้าอย่างน้อย 1 รายการ");
      return;
    }
    onSave({
      name:          values.name,
      tagline:       values.tagline ?? "",
      items:         pickedItems,
      originalPrice,
      bundlePrice:   values.bundlePrice,
      endDate:       values.endDate?.format("YYYY-MM-DD") ?? null,
      gradientFrom:  selectedGradient.from,
      gradientTo:    selectedGradient.to,
    });
    form.resetFields();
    setPickedItems([]);
    setProductSearch("");
    onClose();
  };

  const bundlePrice = Form.useWatch("bundlePrice", form) ?? 0;
  const saving      = originalPrice - bundlePrice;
  const pct         = originalPrice > 0 ? Math.round((saving / originalPrice) * 100) : 0;

  return (
    <Modal
      title={isEdit ? `แก้ไขแพ็กเกจ — ${editTarget?.name}` : "สร้างแพ็กเกจใหม่"}
      open={open}
      onCancel={() => { form.resetFields(); setPickedItems([]); setProductSearch(""); onClose(); }}
      onOk={handleOk}
      okText={isEdit ? "บันทึกการแก้ไข" : "สร้างแพ็กเกจ"}
      cancelText="ยกเลิก"
      okButtonProps={{ icon: <SaveOutlined />, className: "!bg-brown-800 !border-brown-800 hover:!bg-brown-900" }}
      width={520}
      destroyOnHidden
    >
      <Divider className="!my-3" />
      <Form
        form={form}
        layout="vertical"
        size="small"
        initialValues={{
          name:        editTarget?.name,
          tagline:     editTarget?.tagline,
          bundlePrice: editTarget?.bundlePrice,
          endDate:     editTarget?.endDate ? dayjs(editTarget.endDate) : undefined,
        }}
      >
        {/* Section: ข้อมูลทั่วไป */}
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">ข้อมูลทั่วไป</p>

        <Form.Item name="name" label="ชื่อแพ็กเกจ" rules={[{ required: true, message: "กรุณากรอกชื่อ" }]}>
          <Input placeholder="เช่น Birthday Celebration Set" />
        </Form.Item>

        <Form.Item name="tagline" label="คำอธิบายสั้น">
          <Input placeholder="เช่น เซ็ตฉลองวันเกิดสุดพิเศษ" />
        </Form.Item>

        {/* Gradient picker */}
        <Form.Item label="สีพื้นหลังการ์ด">
          <div className="flex gap-2 flex-wrap">
            {GRADIENT_OPTIONS.map((g) => (
              <Tooltip key={g.from} title={g.label}>
                <button
                  type="button"
                  onClick={() => setSelectedGradient(g)}
                  aria-label={g.label}
                  className={`w-8 h-8 rounded-lg border-2 transition-all ${
                    selectedGradient.from === g.from ? "border-brown-800 scale-110" : "border-transparent"
                  }`}
                  style={{ background: `linear-gradient(135deg,${g.from},${g.to})` }}
                />
              </Tooltip>
            ))}
          </div>
        </Form.Item>

        <Divider className="!my-3" />

        {/* Section: สินค้า */}
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">สินค้าในแพ็กเกจ</p>

        <AutoComplete
          value={productSearch}
          showSearch={{ onSearch: setProductSearch, filterOption: false }}
          onSelect={(productId: string) => { updateQty(productId, 1); setProductSearch(""); }}
          options={availableProducts
            .filter((p) => !productSearch || p.name.toLowerCase().includes(productSearch.toLowerCase()))
            .slice(0, 30)
            .map((p) => ({
              value: p.productId,
              label: (
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate">{p.emoji} {p.name}</span>
                  <span className="text-xs text-slate-400 flex-shrink-0">{fmt(p.unitPrice)}</span>
                </div>
              ),
            }))}
          className="!w-full mb-2"
        >
          <Input size="small" placeholder="ค้นหาสินค้าเพื่อเพิ่มลงแพ็กเกจ..." prefix={<SearchOutlined className="text-slate-300" />} allowClear />
        </AutoComplete>

        <div className="border border-slate-200 rounded-lg overflow-hidden mb-3">
          <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">เลือกสินค้าและจำนวน</span>
            <span className="text-xs text-slate-400">{pickedItems.length} รายการที่เลือก</span>
          </div>
          <div className="max-h-52 overflow-y-auto">
            {availableProducts
              .filter((p) => !productSearch || p.name.toLowerCase().includes(productSearch.toLowerCase()))
              .map((prod) => {
                const picked = pickedItems.find((i) => i.productId === prod.productId);
                const qty    = picked?.qty ?? 0;
                return (
                  <div
                    key={prod.productId}
                    className={`flex items-center gap-2.5 px-3 py-2 border-b border-slate-50 last:border-0 transition-colors ${qty > 0 ? "bg-blue-50/40" : "hover:bg-slate-50"}`}
                  >
                    <span className="text-sm w-5 text-center flex-shrink-0" aria-hidden="true">{prod.emoji}</span>
                    <span className="text-xs text-slate-700 flex-1">{prod.name}</span>
                    <span className="text-xs text-slate-400 flex-shrink-0">{fmt(prod.unitPrice)}</span>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => updateQty(prod.productId, -1)}
                        disabled={qty === 0}
                        aria-label="ลดจำนวน"
                        className="w-5 h-5 border border-slate-200 rounded flex items-center justify-center text-slate-500 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      >
                        <MinusOutlined style={{ fontSize: 16 }} />
                      </button>
                      <span className={`text-xs font-medium w-4 text-center ${qty > 0 ? "text-blue-600" : "text-slate-400"}`}>
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(prod.productId, 1)}
                        aria-label="เพิ่มจำนวน"
                        className="w-5 h-5 border border-slate-200 rounded flex items-center justify-center text-slate-500 hover:bg-slate-100 transition-colors"
                      >
                        <PlusOutlined style={{ fontSize: 16 }} />
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>

        <Divider className="!my-3" />

        {/* Section: ราคา */}
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">การตั้งราคา</p>

        <div className="grid grid-cols-2 gap-3">
          <Form.Item name="bundlePrice" label="ราคาแพ็กเกจ (บาท)" rules={[{ required: true, message: "กรุณากรอกราคา" }]}>
            <InputNumber<number>
              className="!w-full"
              min={0}
              placeholder="กรอกราคาแพ็กเกจ"
              formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
              parser={(v) => Number(v?.replace(/,/g, "") ?? 0)}
            />
          </Form.Item>
          <Form.Item name="endDate" label="วันหมดอายุ">
            <DatePicker className="!w-full" format="DD/MM/YYYY" placeholder="ไม่มีวันหมดอายุ" />
          </Form.Item>
        </div>

        {/* Price preview */}
        {originalPrice > 0 && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 mt-1">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-400">ราคาปกติรวมทั้งหมด</span>
              <span className="line-through text-slate-400">{fmt(originalPrice)}</span>
            </div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-500">ราคาแพ็กเกจ</span>
              <span className="text-base font-bold text-brown-800">{bundlePrice > 0 ? fmt(bundlePrice) : "—"}</span>
            </div>
            {saving > 0 && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">ลูกค้าประหยัด</span>
                <span className="font-semibold text-green-600">{fmt(saving)} ({pct}%)</span>
              </div>
            )}
          </div>
        )}
      </Form>
    </Modal>
  );
}

// --- Main Page ---

export default function BundlePage() {
  const { create: canCreate } = usePermission("promotions");
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [availableProducts, setAvailableProducts] = useState<Omit<BundleItem, "qty">[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [modalOpen, setModalOpen]   = useState(false);
  const [editTarget, setEditTarget] = useState<Bundle | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [bundleRes, prodRes] = await Promise.all([
          fetch("/api/bundles?limit=200"),
          fetch("/api/products?limit=200"),
        ]);
        if (!bundleRes.ok || !prodRes.ok) throw new Error();
        const [bundleJson, prodJson] = await Promise.all([bundleRes.json(), prodRes.json()]);
        if (cancelled) return;
        setBundles(bundleJson.data.map(mapApiBundle));
        setAvailableProducts(prodJson.data.map((p: { _id: string; product_name_th: string; product_price: number }) => ({
          productId: p._id, name: p.product_name_th, emoji: "🎂", unitPrice: p.product_price,
        })));
      } catch {
        if (!cancelled) alert.error("โหลดข้อมูลแพ็กเกจไม่สำเร็จ");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => bundles.filter((b) => {
    const matchSearch = b.name.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || b.status === statusFilter;
    return matchSearch && matchStatus;
  }), [bundles, search, statusFilter]);

  const activeCount = bundles.filter((b) => b.status === "active").length;
  const totalSold   = bundles.reduce((s, b) => s + b.soldCount, 0);
  const totalSaving = bundles
    .filter((b) => b.status === "active")
    .reduce((s, b) => s + (b.originalPrice - b.bundlePrice) * b.soldCount, 0);

  const openAdd  = () => { setEditTarget(null); setModalOpen(true); };
  const openEdit = (b: Bundle) => { setEditTarget(b); setModalOpen(true); };

  const handleSave = async (values: Omit<Bundle, "id" | "soldCount" | "status" | "isActive">) => {
    const payload = {
      name: values.name,
      tagline: values.tagline,
      items: values.items.map((it) => ({ product_id: it.productId, name: it.name, emoji: it.emoji, unit_price: it.unitPrice, qty: it.qty })),
      original_price: values.originalPrice,
      bundle_price: values.bundlePrice,
      end_date: values.endDate,
      gradient_from: values.gradientFrom,
      gradient_to: values.gradientTo,
    };
    try {
      const res = editTarget
        ? await fetch(`/api/bundles/${editTarget.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
        : await fetch("/api/bundles", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error();
      const json = await res.json();
      const saved = mapApiBundle(json.data);
      setBundles((prev) => editTarget ? prev.map((b) => b.id === editTarget.id ? saved : b) : [saved, ...prev]);
      alert.success(editTarget ? "แก้ไขแพ็กเกจเรียบร้อยแล้ว" : "สร้างแพ็กเกจเรียบร้อยแล้ว");
    } catch {
      alert.error("บันทึกแพ็กเกจไม่สำเร็จ");
    }
    setModalOpen(false);
  };

  const handleDelete = async (id: string) => {
    const prev = bundles;
    setBundles((p) => p.filter((b) => b.id !== id));
    try {
      const res = await fetch(`/api/bundles/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      alert.success("ลบแพ็กเกจเรียบร้อยแล้ว");
    } catch {
      setBundles(prev);
      alert.error("ลบแพ็กเกจไม่สำเร็จ");
    }
  };

  const handleToggle = async (id: string) => {
    const target = bundles.find((b) => b.id === id);
    if (!target) return;
    const nextActive = !target.isActive;
    const prev = bundles;
    setBundles((p) => p.map((b) => b.id === id ? { ...b, isActive: nextActive, status: nextActive ? "active" : "inactive" } : b));
    try {
      const res = await fetch(`/api/bundles/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ is_active: nextActive }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setBundles(prev);
      alert.error("อัปเดตสถานะไม่สำเร็จ");
    }
  };

  return (
    <>

      {/* ===== Bundle Content ===== */}

      {/* Header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">แพ็กเกจพิเศษ</h1>
          <p className="text-xs text-slate-400 mt-0.5">สร้าง Bundle สินค้าหลายชิ้นในราคาพิเศษ</p>
        </div>
        {canCreate && (
          <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}
            className="!bg-brown-800 !border-brown-800 hover:!bg-brown-900 !text-xs !h-8">
            สร้างแพ็กเกจใหม่
          </Button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-3 mb-5">
        <StatCard label="แพ็กเกจทั้งหมด" value={String(bundles.length)} sub="รายการ"        />
        <StatCard label="กำลังใช้งาน"     value={String(activeCount)}    sub="Active"        color="#15803d" />
        <StatCard label="ขายได้ทั้งหมด"   value={String(totalSold)}      sub="แพ็กเกจ"       />
        <StatCard label="ประหยัดให้ลูกค้า" value={`฿${totalSaving.toLocaleString()}`} sub="สะสมทั้งหมด" color="#16a34a" />
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <Input.Search
          placeholder="ค้นหาชื่อแพ็กเกจ..."
          size="small"
          className="!w-52"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          allowClear
        />
        <Select
          size="small"
          value={statusFilter}
          onChange={setStatusFilter}
          className="!w-32"
          options={[
            { value: "all",      label: "ทุกสถานะ" },
            { value: "active",   label: "Active"   },
            { value: "inactive", label: "Inactive" },
          ]}
        />
      </div>

      {/* Bundle Grid */}
      {loading ? (
        <LoadingSpin />
      ) : filtered.length === 0 ? (
        <Empty description="ไม่พบแพ็กเกจที่ตรงกับเงื่อนไข" className="py-16" />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((b) => (
            <BundleCard key={b.id} bundle={b}
              onEdit={openEdit} onDelete={handleDelete} onToggle={handleToggle} />
          ))}

          {/* Add card */}
          <button type="button" onClick={openAdd}
            className="border-2 border-dashed border-slate-200 rounded-xl flex items-center justify-center flex-col gap-2 min-h-[260px] hover:border-slate-400 hover:bg-slate-50 transition-all text-slate-400 hover:text-slate-600"
            aria-label="สร้างแพ็กเกจใหม่">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M16.5 9.4l-9-5.19M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
              <polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>
            </svg>
            <span className="text-xs font-medium">สร้างแพ็กเกจใหม่</span>
            <span className="text-xs text-center px-4 leading-relaxed">
              รวมสินค้าหลายชิ้น<br />ในราคาพิเศษสำหรับลูกค้า
            </span>
          </button>
        </div>
      )}

      {/* Form Modal */}
      <BundleFormModal
        open={modalOpen}
        editTarget={editTarget}
        availableProducts={availableProducts}
        onClose={() => { setModalOpen(false); setEditTarget(null); }}
        onSave={handleSave}
      />

      {/* ===== End Bundle Content ===== */}
    </>
  );
}