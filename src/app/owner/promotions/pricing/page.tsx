"use client";

import { useState, useMemo, useEffect } from "react";

import Table from "@/app/components/table";
import {
  Button,
  Input,
  Select,
  Modal,
  Form,
  InputNumber,
  DatePicker,
  Switch,
  Tag,
  Tooltip,
  Divider,
  Space,
} from "antd";
import { alert } from "@/lib/alert";
import { usePermission } from "@/app/components/PermissionsContext";
import {
  SaveOutlined,
  TagOutlined,
  PercentageOutlined,
  DollarOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";

// --- Types ---

type ProductType     = "ready" | "preorder";
type DiscountType    = "percent" | "baht";
type CategoryKey     = string; // ชื่อหมวดหมู่จริงจากฐานข้อมูล

interface Discount {
  type: DiscountType;
  value: number;
  startDate?: string;
  endDate?: string;
  note?: string;
}

interface PricingProduct {
  id: string;
  sku: string;
  name: string;
  emoji: string;
  gradientFrom: string;
  gradientTo: string;
  category: CategoryKey;
  productType: ProductType;
  basePrice: number;
  salePrice: number | null;
  discount: Discount | null;
  isVisible: boolean;
  isDirty: boolean;
}

// --- API mapping ---
// backend: Product model มีแค่ product_price/sale_price/is_visible — ไม่มี concept "discount campaign"
// (type/มูลค่า/ช่วงวันที่/หมายเหตุ) แยกต่างหาก จึงคำนวณ discount label จากผลต่างราคาปกติ/ราคาลดแทน

const GRADIENTS: [string, string][] = [
  ["#fce7f3", "#f9a8d4"], ["#dbeafe", "#93c5fd"], ["#d1fae5", "#6ee7b7"],
  ["#fef9c3", "#fcd34d"], ["#fef3c7", "#fde68a"], ["#ede9fe", "#c4b5fd"],
];
function hashStr(s: string): number { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
function emojiFor(category: string): string {
  if (category.includes("ขนมปัง") || category.includes("bread") || category.includes("sourdough") || category.includes("ซาวโดว์")) return "🍞";
  if (category.includes("คัพเค้ก") || category.includes("cupcake")) return "🧁";
  if (category.includes("เค้ก") || category.includes("cake")) return "🎂";
  return "🍰";
}
const CATEGORY_COLORS: [string, string][] = [
  ["#dbeafe", "#1d4ed8"], ["#ede9fe", "#7c3aed"], ["#d1fae5", "#15803d"],
  ["#fef9c3", "#b45309"], ["#fef3c7", "#b45309"],
];
function categoryColor(category: string): { bg: string; text: string } {
  const [bg, text] = CATEGORY_COLORS[hashStr(category) % CATEGORY_COLORS.length];
  return { bg, text };
}

interface RawApiProduct {
  _id: string;
  product_name_th: string;
  category_id: string;
  product_type: ProductType;
  product_price: number;
  sale_price: number | null;
  is_visible?: boolean;
}

function mapApiPricingProduct(raw: RawApiProduct, catMap: Map<string, string>): PricingProduct {
  const category = catMap.get(raw.category_id) ?? "ไม่ระบุหมวดหมู่";
  const salePrice = raw.sale_price ?? null;
  const discount = discountFromSalePrice(raw.product_price, salePrice);
  return {
    id: raw._id,
    sku: `SKU-${raw._id.slice(-6).toUpperCase()}`,
    name: raw.product_name_th,
    emoji: emojiFor(category),
    gradientFrom: GRADIENTS[hashStr(raw._id) % GRADIENTS.length][0],
    gradientTo: GRADIENTS[hashStr(raw._id) % GRADIENTS.length][1],
    category,
    productType: raw.product_type,
    basePrice: raw.product_price,
    salePrice,
    discount,
    isVisible: raw.is_visible ?? true,
    isDirty: false,
  };
}

// --- Helpers ---

function fmt(n: number) { return `฿${n.toLocaleString()}`; }

function calcSalePrice(base: number, disc: Discount): number {
  if (disc.type === "percent") return Math.round(base * (1 - disc.value / 100));
  return Math.max(0, base - disc.value);
}

// ย้อนกลับจากราคาลด (บาท) เป็นส่วนลดแบบ % — ใช้ทั้งตอนโหลดข้อมูลจริงจาก DB และตอนแก้ "ราคาลด" ตรง ๆ
// ในตาราง เพื่อให้ช่อง "ส่วนลด" แสดงค่าที่สอดคล้องกับราคาลดเสมอ ไม่ว่าจะแก้จากช่องไหนก็ตาม
function discountFromSalePrice(base: number, salePrice: number | null): Discount | null {
  if (salePrice === null || base <= 0 || salePrice >= base) return null;
  return { type: "percent", value: Math.round(((base - salePrice) / base) * 100) };
}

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

// --- Discount Modal ---

interface DiscountModalProps {
  open: boolean;
  targets: PricingProduct[];        // 1 รายการ = รายเดียว / หลายรายการ = bulk
  onClose: () => void;
  onSave: (ids: string[], disc: Discount | null) => void;
}

function DiscountModal({ open, targets, onClose, onSave }: DiscountModalProps) {
  const [form] = Form.useForm();
  const isBulk = targets.length > 1;

  const handleOk = async () => {
    const values = await form.validateFields();
    const disc: Discount = {
      type:      values.discType,
      value:     values.discValue,
      startDate: values.dateRange?.[0]?.format("YYYY-MM-DD"),
      endDate:   values.dateRange?.[1]?.format("YYYY-MM-DD"),
      note:      values.note,
    };
    onSave(targets.map((t) => t.id), disc);
    form.resetFields();
    onClose();
  };

  const handleRemove = () => {
    onSave(targets.map((t) => t.id), null);
    form.resetFields();
    onClose();
  };

  return (
    <Modal
      title={isBulk ? `ตั้งส่วนลด ${targets.length} รายการ` : `ตั้งส่วนลด — ${targets[0]?.name}`}
      open={open}
      onCancel={() => { form.resetFields(); onClose(); }}
      footer={
        <div className="flex items-center justify-between">
          <Button danger onClick={handleRemove} disabled={!targets.some((t) => t.discount)}>
            ลบส่วนลด
          </Button>
          <div className="flex gap-2">
            <Button onClick={() => { form.resetFields(); onClose(); }}>ยกเลิก</Button>
            <Button type="primary" icon={<SaveOutlined />} onClick={handleOk}
              className="!bg-brown-800 !border-brown-800 hover:!bg-brown-900">
              บันทึกส่วนลด
            </Button>
          </div>
        </div>
      }
      width={400}
      destroyOnHidden
    >
      <Divider className="!my-3" />
      <Form form={form} layout="vertical" size="small"
        initialValues={{ discType: targets[0]?.discount?.type ?? "percent", discValue: targets[0]?.discount?.value, note: targets[0]?.discount?.note }}>

        <Form.Item name="discType" label="ประเภทส่วนลด" rules={[{ required: true }]}>
          <Select options={[
            { value: "percent", label: <span><PercentageOutlined className="mr-1" />ส่วนลด % (เช่น ลด 20%)</span> },
            { value: "baht",    label: <span><DollarOutlined className="mr-1" />ส่วนลดบาท (เช่น ลด ฿50)</span> },
          ]} />
        </Form.Item>

        <Form.Item name="discValue" label="มูลค่าส่วนลด" rules={[{ required: true, message: "กรุณากรอกมูลค่า" }]}>
          <InputNumber className="!w-full" min={0} placeholder="เช่น 20" />
        </Form.Item>

        <Form.Item name="dateRange" label="ช่วงวันที่โปรโมชัน">
          <DatePicker.RangePicker className="!w-full" format="DD/MM/YYYY" placeholder={["วันเริ่ม", "วันสิ้นสุด"]} />
        </Form.Item>

        <Form.Item name="note" label="หมายเหตุ (ไม่บังคับ)">
          <Input placeholder="เช่น โปรโมชันเดือนมิถุนายน" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

// --- Price Cell (Inline editable) ---

function PriceCell({ value, onChange, highlight }: { value: number | null; onChange: (v: number | null) => void; highlight?: boolean }) {
  return (
    <InputNumber
      value={value}
      onChange={onChange}
      min={0}
      prefix="฿"
      placeholder="—"
      size="small"
      className={`!w-28 ${highlight ? "!border-blue-400 !bg-blue-50" : ""}`}
      formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
      parser={(v) => v?.replace(/,/g, "") as unknown as number}
    />
  );
}

// --- Discount Cell (Inline editable) ---
// เลือกประเภท % หรือ บาท ได้ในช่องเดียวกันเลย ไม่ต้องเปิด modal — เปลี่ยนค่าปุ๊บคำนวณราคาลดให้ทันที
// และรวมอยู่ในแถวที่ "แก้ไขแล้ว" เหมือนช่องราคาอื่น ๆ กด "บันทึกทั้งหมด" ทีเดียวจบ

function DiscountCell({
  discount, highlight, onChange,
}: {
  discount: Discount | null;
  highlight?: boolean;
  onChange: (disc: Discount | null) => void;
}) {
  const type = discount?.type ?? "percent";
  return (
    <Space.Compact className={highlight ? "[&_.ant-select-selector]:!border-blue-400 [&_.ant-input-number]:!border-blue-400" : ""}>
      <Select
        value={type}
        size="small"
        className="!w-[60px]"
        popupMatchSelectWidth={false}
        onChange={(nextType: DiscountType) => {
          if (discount) onChange({ ...discount, type: nextType });
          else onChange(null); // ยังไม่มีมูลค่า — แค่เปลี่ยนประเภทเฉย ๆ ไม่ต้องสร้างส่วนลดเปล่า
        }}
        options={[
          { value: "percent", label: "%" },
          { value: "baht",    label: "฿" },
        ]}
      />
      <InputNumber
        size="small"
        min={0}
        max={type === "percent" ? 100 : undefined}
        value={discount?.value ?? null}
        placeholder="ไม่มี"
        className={`!w-16 ${highlight ? "!bg-blue-50" : ""}`}
        onChange={(v) => onChange(v ? { type, value: v } : null)}
      />
    </Space.Compact>
  );
}

// --- Main Page ---

export default function ProductPricingPage() {
  // หน้านี้แก้ราคา/ส่วนลดสินค้าโดยยิง PATCH /api/products ตรงๆ (ไม่มี API ของ "promotions" แยก)
  // จึงเช็คสิทธิ์แก้ไขจาก "products" ให้ตรงกับ API จริง แม้ตัวหน้าเองจะผูก menu_key "promotions" ไว้
  const { update: canUpdateProducts } = usePermission("products");
  const [products, setProducts] = useState<PricingProduct[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter]         = useState<string>("all");
  const [discFilter, setDiscFilter]         = useState<string>("all");
  const [selectedIds, setSelectedIds]       = useState<string[]>([]);
  const [discModalOpen, setDiscModalOpen]   = useState(false);
  const [discTargetIds, setDiscTargetIds]   = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [prodRes, catRes] = await Promise.all([
          fetch("/api/products?limit=200"),
          fetch("/api/product-categories?limit=100"),
        ]);
        if (!prodRes.ok || !catRes.ok) throw new Error();
        const [prodJson, catJson] = await Promise.all([prodRes.json(), catRes.json()]);
        if (cancelled) return;
        const catMap = new Map<string, string>(
          catJson.data.map((c: { _id: string; product_category_name: string }) => [c._id, c.product_category_name])
        );
        const mapped: PricingProduct[] = prodJson.data.map((p: RawApiProduct) => mapApiPricingProduct(p, catMap));
        setProducts(mapped);
        setCategories(Array.from(new Set(mapped.map((p) => p.category))).sort());
      } catch {
        if (!cancelled) alert.error("โหลดข้อมูลราคาสินค้าไม่สำเร็จ");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Derived ---

  const filtered = useMemo(() => products.filter((p) => {
    if (categoryFilter !== "all" && p.category !== categoryFilter) return false;
    if (typeFilter     !== "all" && p.productType !== typeFilter)   return false;
    if (discFilter === "has"  && !p.discount)  return false;
    if (discFilter === "none" &&  p.discount)  return false;
    return true;
  }), [products, categoryFilter, typeFilter, discFilter]);

  const discountCount = products.filter((p) => p.discount).length;
  const avgPrice      = products.length > 0 ? Math.round(products.reduce((s, p) => s + p.basePrice, 0) / products.length) : 0;
  const maxPrice      = products.length > 0 ? Math.max(...products.map((p) => p.basePrice)) : 0;
  const dirtyCount    = products.filter((p) => p.isDirty).length;

  // --- Handlers ---

  // ราคาปกติ/ราคาลด/ส่วนลด (%,บาท) ทั้ง 3 ช่องผูกกันไว้ ให้แก้จากช่องไหนก็ได้แล้วอีก 2 ช่องตามให้เอง
  const updatePrice = (id: string, field: "basePrice" | "salePrice", value: number | null) => {
    setProducts((prev) => prev.map((p) => {
      if (p.id !== id) return p;
      if (field === "salePrice") {
        // แก้ราคาลดตรง ๆ — ย้อนคำนวณกลับเป็น % ให้ช่องส่วนลดโชว์ค่าที่สอดคล้องกันเสมอ
        return { ...p, salePrice: value, discount: discountFromSalePrice(p.basePrice, value), isDirty: true };
      }
      // แก้ราคาปกติ — ถ้ามีส่วนลดตั้งไว้อยู่แล้ว คำนวณราคาลดใหม่ตามส่วนลดเดิม ไม่ให้ราคาลดค้างผิด
      const basePrice = value ?? 0;
      const salePrice = p.discount ? calcSalePrice(basePrice, p.discount) : p.salePrice;
      return { ...p, basePrice, salePrice, isDirty: true };
    }));
  };

  const updateDiscount = (id: string, disc: Discount | null) => {
    setProducts((prev) => prev.map((p) => {
      if (p.id !== id) return p;
      const salePrice = disc ? calcSalePrice(p.basePrice, disc) : null;
      return { ...p, discount: disc, salePrice, isDirty: true };
    }));
  };

  const toggleVisible = (id: string) => {
    setProducts((prev) => prev.map((p) =>
      p.id !== id ? p : { ...p, isVisible: !p.isVisible, isDirty: true }
    ));
  };

  const openDiscModal = (ids: string[]) => { setDiscTargetIds(ids); setDiscModalOpen(true); };

  const handleSaveDiscount = async (ids: string[], disc: Discount | null) => {
    const targets = products.filter((p) => ids.includes(p.id));
    try {
      await Promise.all(targets.map((p) => {
        const salePrice = disc ? calcSalePrice(p.basePrice, disc) : null;
        return fetch(`/api/products/${p.id}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sale_price: salePrice }),
        });
      }));
      setProducts((prev) => prev.map((p) => {
        if (!ids.includes(p.id)) return p;
        const salePrice = disc ? calcSalePrice(p.basePrice, disc) : null;
        return { ...p, discount: disc, salePrice };
      }));
      alert.success(disc ? "บันทึกส่วนลดแล้ว" : "ลบส่วนลดแล้ว");
    } catch {
      alert.error("บันทึกส่วนลดไม่สำเร็จ");
    }
  };

  const saveAll = async () => {
    const dirty = products.filter((p) => p.isDirty);
    try {
      await Promise.all(dirty.map((p) =>
        fetch(`/api/products/${p.id}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ product_price: p.basePrice, sale_price: p.salePrice, is_visible: p.isVisible }),
        })
      ));
      setProducts((prev) => prev.map((p) => ({ ...p, isDirty: false })));
      alert.success(`บันทึกราคา ${dirty.length} รายการเรียบร้อยแล้ว`);
    } catch {
      alert.error("บันทึกราคาบางรายการไม่สำเร็จ");
    }
  };

  // --- DataTable columns ---

  const columns: ColumnsType<PricingProduct> = [
    {
      title: "สินค้า",
      key: "product",
      render: (_: unknown, r: PricingProduct) => (
        <div className="flex items-center gap-2.5">
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center text-lg flex-shrink-0 border border-slate-100"
            style={{ background: `linear-gradient(135deg,${r.gradientFrom},${r.gradientTo})` }}
            aria-hidden="true"
          >
            {r.emoji}
          </div>
          <div>
            <p className="text-xs font-medium text-brown-800 flex items-center gap-1.5">
              {r.name}
              {r.isDirty && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 inline-block" title="มีการเปลี่ยนแปลง" />}
            </p>
            <p className="text-xs text-slate-400">{r.sku}</p>
          </div>
        </div>
      ),
    },
    {
      title: "หมวดหมู่",
      dataIndex: "category",
      key: "category",
      render: (v: CategoryKey) => {
        const c = categoryColor(v);
        return <Tag className="!text-xs !py-0 !leading-5" style={{ background: c.bg, color: c.text, borderColor: "transparent" }}>{v}</Tag>;
      },
    },
    {
      title: "ประเภท",
      dataIndex: "productType",
      key: "productType",
      render: (v: ProductType) => (
        <Tag color={v === "ready" ? "success" : "processing"} className="!text-xs !py-0 !leading-5">
          {v === "ready" ? "พร้อมขาย" : "พรีออเดอร์"}
        </Tag>
      ),
    },
    {
      title: "ราคาปกติ",
      key: "basePrice",
      render: (_: unknown, r: PricingProduct) => (
        <PriceCell
          value={r.basePrice}
          onChange={(v) => updatePrice(r.id, "basePrice", v)}
          highlight={r.isDirty}
        />
      ),
    },
    {
      title: "ราคาลด",
      key: "salePrice",
      render: (_: unknown, r: PricingProduct) => (
        <PriceCell
          value={r.salePrice}
          onChange={(v) => updatePrice(r.id, "salePrice", v)}
          highlight={r.isDirty && r.salePrice !== null}
        />
      ),
    },
    {
      title: "ส่วนลด",
      key: "discount",
      render: (_: unknown, r: PricingProduct) => (
        <DiscountCell
          discount={r.discount}
          highlight={r.isDirty && r.discount !== null}
          onChange={(disc) => updateDiscount(r.id, disc)}
        />
      ),
    },
    {
      title: "แสดงสินค้า",
      key: "isVisible",
      render: (_: unknown, r: PricingProduct) => (
        <Switch
          size="small"
          checked={r.isVisible}
          onChange={() => toggleVisible(r.id)}
          className={r.isVisible ? "!bg-brown-800" : ""}
          aria-label={`Toggle visibility for ${r.name}`}
        />
      ),
    },
  ];

  // --- Discount modal targets --- (ใช้เฉพาะตอนเลือกหลายรายการพร้อมกัน — แก้เดี่ยวใช้ช่อง "ส่วนลด" ในตารางได้เลย)

  const discTargets = products.filter((p) => discTargetIds.includes(p.id));

  return (
    <>

      {/* ===== Product Pricing Content ===== */}

      {/* Header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">ตั้งราคาสินค้า</h1>
          <p className="text-xs text-slate-400 mt-0.5">แก้ไขราคาและส่วนลดของสินค้าแต่ละรายการ</p>
        </div>
        {canUpdateProducts && (
          <div className="flex gap-2 flex-shrink-0">
            {selectedIds.length > 0 && (
              <Button
                icon={<TagOutlined />}
                onClick={() => openDiscModal(selectedIds)}
                className="!text-xs !h-8"
              >
                ตั้งส่วนลด ({selectedIds.length})
              </Button>
            )}
            <Tooltip title={dirtyCount === 0 ? "ไม่มีรายการที่เปลี่ยนแปลง" : `บันทึก ${dirtyCount} รายการ`}>
              <Button
                type="primary"
                icon={<SaveOutlined />}
                disabled={dirtyCount === 0}
                onClick={saveAll}
                className="!bg-brown-800 !border-brown-800 hover:!bg-brown-900 !text-xs !h-8"
              >
                บันทึกทั้งหมด {dirtyCount > 0 && `(${dirtyCount})`}
              </Button>
            </Tooltip>
          </div>
        )}
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-4 gap-3 mb-5">
        <StatCard label="สินค้าทั้งหมด" value={String(products.length)}   sub="รายการ"          />
        <StatCard label="มีส่วนลดอยู่"  value={String(discountCount)}      sub="รายการ"          color="#15803d" />
        <StatCard label="ราคาเฉลี่ย"    value={fmt(avgPrice)}              sub="ต่อรายการ"        />
        <StatCard label="ราคาสูงสุด"    value={fmt(maxPrice)}              sub={products.find((p) => p.basePrice === maxPrice)?.name ?? ""} />
      </div>

      {/* DataTable with inline editing */}
      <Table<PricingProduct>
        data={filtered}
        columns={columns}
        loading={loading}
        searchFields={["name", "sku"]}
        searchPlaceholder="ค้นหาชื่อสินค้า, SKU..."
        selectable
        onSelectionChange={(keys) => setSelectedIds(keys as string[])}
        scrollX={860}
        toolbarExtra={
          <div className="flex items-center gap-2">
            <Select
              size="small"
              value={categoryFilter}
              onChange={setCategoryFilter}
              className="!w-36"
              options={[
                { value: "all", label: "หมวดหมู่ทั้งหมด" },
                ...categories.map((c) => ({ value: c, label: c })),
              ]}
            />
            <Select
              size="small"
              value={typeFilter}
              onChange={setTypeFilter}
              className="!w-32"
              options={[
                { value: "all",      label: "ทุกประเภท"   },
                { value: "ready",    label: "พร้อมขาย"    },
                { value: "preorder", label: "พรีออเดอร์"  },
              ]}
            />
            <Select
              size="small"
              value={discFilter}
              onChange={setDiscFilter}
              className="!w-36"
              options={[
                { value: "all",  label: "ทุกสถานะราคา"  },
                { value: "has",  label: "มีส่วนลด"      },
                { value: "none", label: "ไม่มีส่วนลด"   },
              ]}
            />
          </div>
        }
      />

      {/* Discount Modal */}
      {discModalOpen && (
        <DiscountModal
          open={discModalOpen}
          targets={discTargets}
          onClose={() => setDiscModalOpen(false)}
          onSave={handleSaveDiscount}
        />
      )}

    </>
  );
}