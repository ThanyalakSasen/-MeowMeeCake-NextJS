"use client";

import { useState, useMemo, useEffect } from "react";
import {
  Button, Input, Select, Modal, Form, InputNumber,
  DatePicker, Tag, Tooltip, Popconfirm,
  Progress, Empty, Divider, Switch, Checkbox,
} from "antd";
import { alert } from "@/lib/alert";
import { usePermission } from "@/app/components/PermissionsContext";
import LoadingSpin from "@/app/components/LoadingSpin";
import {
  PlusOutlined, CopyOutlined, EditOutlined,
  DeleteOutlined, SaveOutlined, PercentageOutlined,
  DollarOutlined, CarOutlined, ShopOutlined, GlobalOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import "dayjs/locale/th";
import { PromotionChannel, CHANNEL_LABEL_TH } from "@/lib/promotionChannel";

dayjs.locale("th");

// --- Types ---

type DiscountType  = "percent" | "baht" | "freeship";
type CouponScope   = "all" | "category" | "product";
type CustomerGroup = "all" | "new" | "vip";
type CouponStatus  = "active" | "scheduled" | "inactive" | "expired";
type TabFilter     = "all" | CouponStatus;

interface Coupon {
  id: string;
  code: string;
  name: string;
  discountType: DiscountType;
  discountValue: number;
  minOrder: number;
  scope: CouponScope;
  scopeLabel: string;
  customerGroup: CustomerGroup;
  startDate: string | null;
  endDate: string | null;
  usageLimit: number | null;
  usedCount: number;
  perCustomer: number;
  status: CouponStatus;
  isActive: boolean;
  channels: PromotionChannel[];
}

// --- Constants ---

const DISCOUNT_TYPE_CONFIG: Record<DiscountType, { label: string; icon: React.ReactNode; color: string }> = {
  percent:  { label: "ส่วนลด %",   icon: <PercentageOutlined />, color: "#16a34a" },
  baht:     { label: "ส่วนลดบาท", icon: <DollarOutlined />,     color: "#1d4ed8" },
  freeship: { label: "ส่งฟรี",     icon: <CarOutlined />,        color: "#7c3aed" },
};

const STATUS_CONFIG: Record<CouponStatus, { label: string; color: string; antColor: string; stripColor: string }> = {
  active:    { label: "Active",    color: "#15803d", antColor: "success",   stripColor: "#16a34a" },
  scheduled: { label: "Scheduled", color: "#b45309", antColor: "warning",   stripColor: "#f59e0b" },
  inactive:  { label: "Inactive",  color: "#94a3b8", antColor: "default",   stripColor: "#94a3b8" },
  expired:   { label: "หมดอายุ",   color: "#dc2626", antColor: "error",     stripColor: "#ef4444" },
};

const TABS: { value: TabFilter; label: string }[] = [
  { value: "all",       label: "ทั้งหมด"   },
  { value: "active",    label: "Active"    },
  { value: "scheduled", label: "Scheduled" },
  { value: "expired",   label: "หมดอายุ"   },
];

// --- API mapping ---
// backend: Promotion model — ไม่มี concept scope/customerGroup (ใช้ได้กับทุกสินค้า/ลูกค้าเสมอ)
// ฟิลด์ scope/customerGroup ในฟอร์มจึงเป็นแค่ label ฝั่ง frontend ยังไม่ผูกกับ logic จริง

interface RawApiPromotion {
  _id: string;
  promotion_code: string;
  promotion_name: string;
  discount_type: "Percentage" | "Amount" | "FreeShipping";
  discount_value: unknown;
  min_order_amount?: number;
  usage_limit?: number | null;
  used_count?: number;
  max_user_per_user?: number | null;
  start_date?: string | null;
  end_date?: string | null;
  is_active?: boolean;
  applicable_channels?: string[];
}

function toNumber(v: unknown): number {
  if (v === null || v === undefined) return 0;
  if (typeof v === "number") return v;
  if (typeof v === "string") return Number(v) || 0;
  if (typeof v === "object" && "$numberDecimal" in (v as Record<string, unknown>)) {
    return Number((v as { $numberDecimal: string }).$numberDecimal) || 0;
  }
  return 0;
}

function deriveCouponStatus(raw: RawApiPromotion): CouponStatus {
  if (raw.is_active === false) return "inactive";
  const now = dayjs();
  if (raw.end_date && dayjs(raw.end_date).isBefore(now, "day")) return "expired";
  if (raw.start_date && dayjs(raw.start_date).isAfter(now, "day")) return "scheduled";
  return "active";
}

function mapApiCoupon(raw: RawApiPromotion): Coupon {
  return {
    id: raw._id,
    code: raw.promotion_code,
    name: raw.promotion_name,
    discountType: raw.discount_type === "Percentage" ? "percent" : raw.discount_type === "Amount" ? "baht" : "freeship",
    discountValue: toNumber(raw.discount_value),
    minOrder: raw.min_order_amount ?? 0,
    scope: "all",
    scopeLabel: "ทุกสินค้า",
    customerGroup: "all",
    startDate: raw.start_date ? dayjs(raw.start_date).format("YYYY-MM-DD") : null,
    endDate: raw.end_date ? dayjs(raw.end_date).format("YYYY-MM-DD") : null,
    usageLimit: raw.usage_limit ?? null,
    usedCount: raw.used_count ?? 0,
    perCustomer: raw.max_user_per_user ?? 1,
    status: deriveCouponStatus(raw),
    isActive: raw.is_active ?? true,
    channels: (raw.applicable_channels?.length ? raw.applicable_channels : ["online", "instore"]) as PromotionChannel[],
  };
}

const CUSTOMER_GROUP_LABEL: Record<CustomerGroup, string> = {
  all: "ลูกค้าทั่วไป",
  new: "ลูกค้าใหม่เท่านั้น",
  vip: "สมาชิก VIP",
};

// --- Helpers ---

function discountLabel(c: Coupon): string {
  if (c.discountType === "percent")  return `${c.discountValue}% OFF`;
  if (c.discountType === "baht")     return `฿${c.discountValue} OFF`;
  return "ส่งฟรี";
}

function usagePct(c: Coupon): number {
  if (!c.usageLimit) return 0;
  return Math.round((c.usedCount / c.usageLimit) * 100);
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

// --- Coupon Card ---
function CouponCard({
  coupon, onEdit, onDelete, onToggle, onCopy,
}: {
  coupon: Coupon;
  onEdit:   (c: Coupon) => void;
  onDelete: (id: string) => void;
  onToggle: (id: string) => void;
  onCopy:   (code: string) => void;
}) {
  const { update: canUpdate, delete: canDelete } = usePermission("promotions");
  const statusCfg = STATUS_CONFIG[coupon.status];
  const typeCfg   = DISCOUNT_TYPE_CONFIG[coupon.discountType];
  const pct       = usagePct(coupon);
  const isExpired = coupon.status === "expired";

  return (
    <div className={`bg-white border border-slate-100 rounded-xl overflow-hidden hover:shadow-md hover:border-slate-200 transition-all ${isExpired ? "opacity-60" : ""}`}>
      <div className="flex">
        {/* Color strip */}
        <div className="w-1 flex-shrink-0" style={{ background: statusCfg.stripColor }} />

        <div className="flex-1 p-3.5">
          {/* Header */}
          <div className="flex items-start justify-between mb-2">
            <div>
              <p className="text-sm font-bold tracking-wider text-brown-800 font-mono">{coupon.code}</p>
              {coupon.name && <p className="text-xs text-slate-400 mt-0.5">{coupon.name}</p>}
            </div>
            <div className="flex items-center gap-1">
              <Tooltip title="คัดลอกโค้ด">
                <Button type="text" size="small" icon={<CopyOutlined />}
                  className="!text-slate-400 hover:!text-slate-700 !w-6 !h-6"
                  onClick={() => onCopy(coupon.code)} />
              </Tooltip>
              {!isExpired && canUpdate && (
                <Button type="text" size="small" icon={<EditOutlined />}
                  className="!text-slate-400 hover:!text-slate-700 !w-6 !h-6"
                  onClick={() => onEdit(coupon)} />
              )}
              {canDelete && (
                <Popconfirm title="ลบคูปองนี้?" description="คูปองจะถูกลบถาวร"
                  onConfirm={() => onDelete(coupon.id)} okText="ลบ" cancelText="ยกเลิก"
                  okButtonProps={{ danger: true }}>
                  <Button type="text" size="small" icon={<DeleteOutlined />}
                    className="!text-slate-400 hover:!text-red-500 !w-6 !h-6" />
                </Popconfirm>
              )}
            </div>
          </div>

          {/* Discount value */}
          <div className="mb-1">
            <p className="text-2xl font-bold" style={{ color: typeCfg.color }}>{discountLabel(coupon)}</p>
            <p className="text-xs text-slate-400">{typeCfg.label}</p>
          </div>

          {/* Usage progress */}
          {coupon.usageLimit ? (
            <div className="mb-2">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                <span>ใช้ไปแล้ว {coupon.usedCount}/{coupon.usageLimit} ครั้ง</span>
                <span>{pct}%</span>
              </div>
              <Progress percent={pct} showInfo={false} size="small"
                strokeColor={typeCfg.color} railColor="#f1f5f9" />
            </div>
          ) : (
            <p className="text-xs text-slate-400 mb-2">ใช้ไปแล้ว {coupon.usedCount} ครั้ง (ไม่จำกัด)</p>
          )}

          {/* Meta */}
          <div className="border-t border-slate-100 pt-2 flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              {coupon.startDate && coupon.endDate
                ? `${dayjs(coupon.startDate).format("D MMM")} – ${dayjs(coupon.endDate).format("D MMM YYYY")}`
                : coupon.endDate
                ? `ถึง ${dayjs(coupon.endDate).format("D MMM YYYY")}`
                : "ไม่มีวันหมดอายุ"}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/></svg>
              {coupon.minOrder > 0 ? `ขั้นต่ำ ฿${coupon.minOrder}` : "ไม่มีขั้นต่ำ"} · {coupon.scopeLabel}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
              {CUSTOMER_GROUP_LABEL[coupon.customerGroup]}
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between px-3.5 py-2 border-t border-slate-100 bg-slate-50">
        <div className="flex items-center gap-1">
          <Tag color={statusCfg.antColor} className="!text-xs !py-0 !leading-5 !m-0">
            {statusCfg.label}
          </Tag>
          {coupon.channels.includes("instore") && (
            <Tooltip title="ใช้ได้หน้าร้าน">
              <Tag icon={<ShopOutlined />} className="!text-xs !py-0 !leading-5 !m-0">หน้าร้าน</Tag>
            </Tooltip>
          )}
          {coupon.channels.includes("online") && (
            <Tooltip title="ใช้ได้ออนไลน์">
              <Tag icon={<GlobalOutlined />} className="!text-xs !py-0 !leading-5 !m-0">ออนไลน์</Tag>
            </Tooltip>
          )}
        </div>
        <Switch
          size="small"
          checked={coupon.isActive}
          disabled={isExpired || !canUpdate}
          onChange={() => onToggle(coupon.id)}
          className={coupon.isActive ? "!bg-brown-800" : ""}
          aria-label={`Toggle ${coupon.code}`}
        />
      </div>
    </div>
  );
}

// --- Coupon Form Modal ---
function CouponFormModal({
  open, editTarget, onClose, onSave,
}: {
  open: boolean;
  editTarget: Coupon | null;
  onClose: () => void;
  onSave: (values: Partial<Coupon>) => void;
}) {
  const [form] = Form.useForm();
  const isEdit = editTarget !== null;

  const handleOk = async () => {
    const values = await form.validateFields();
    const channels: PromotionChannel[] = [
      ...(values.chInstore ? (["instore"] as const) : []),
      ...(values.chOnline ? (["online"] as const) : []),
    ];
    onSave({
      code:          values.code?.toUpperCase().replace(/\s/g, ""),
      name:          values.name,
      discountType:  values.discountType,
      discountValue: values.discountValue ?? 0,
      minOrder:      values.minOrder ?? 0,
      scope:         values.scope ?? "all",
      customerGroup: values.customerGroup ?? "all",
      startDate:     values.dateRange?.[0]?.format("YYYY-MM-DD") ?? null,
      endDate:       values.dateRange?.[1]?.format("YYYY-MM-DD") ?? null,
      usageLimit:    values.usageLimit ?? null,
      perCustomer:   values.perCustomer ?? 1,
      channels:      channels.length > 0 ? channels : (["online", "instore"] as PromotionChannel[]),
    });
    form.resetFields();
    onClose();
  };

  return (
    <Modal
      title={isEdit ? `แก้ไขคูปอง ${editTarget?.code}` : "สร้างคูปองใหม่"}
      open={open}
      onCancel={() => { form.resetFields(); onClose(); }}
      onOk={handleOk}
      okText={isEdit ? "บันทึกการแก้ไข" : "สร้างคูปอง"}
      cancelText="ยกเลิก"
      okButtonProps={{ icon: <SaveOutlined />, className: "!bg-brown-800 !border-brown-800 hover:!bg-brown-900" }}
      width={480}
      destroyOnHidden
    >
      <Divider className="!my-3" />
      <Form
        form={form}
        layout="vertical"
        size="small"
        initialValues={{
          code:          editTarget?.code,
          name:          editTarget?.name,
          discountType:  editTarget?.discountType ?? "percent",
          discountValue: editTarget?.discountValue,
          minOrder:      editTarget?.minOrder,
          scope:         editTarget?.scope ?? "all",
          customerGroup: editTarget?.customerGroup ?? "all",
          usageLimit:    editTarget?.usageLimit,
          perCustomer:   editTarget?.perCustomer ?? 1,
          dateRange: editTarget?.startDate && editTarget?.endDate
            ? [dayjs(editTarget.startDate), dayjs(editTarget.endDate)]
            : undefined,
          chInstore: editTarget ? editTarget.channels.includes("instore") : true,
          chOnline:  editTarget ? editTarget.channels.includes("online") : true,
        }}
      >
        {/* Code + Name */}
        <div className="grid grid-cols-2 gap-3">
          <Form.Item name="code" label="รหัสคูปอง" rules={[{ required: true, message: "กรุณากรอกรหัส" }]}>
            <Input
              placeholder="เช่น SUMMER20"
              className="!uppercase !tracking-widest !font-mono"
              onChange={(e) => form.setFieldValue("code", e.target.value.toUpperCase().replace(/\s/g, ""))}
            />
          </Form.Item>
          <Form.Item name="name" label="ชื่อโปรโมชัน">
            <Input placeholder="เช่น โปรฤดูร้อน" />
          </Form.Item>
        </div>

        {/* Discount type */}
        <Form.Item name="discountType" label="ประเภทส่วนลด" rules={[{ required: true }]}>
          <Select options={[
            { value: "percent",  label: <span><PercentageOutlined className="mr-1.5" />ส่วนลด % (เช่น ลด 20%)</span> },
            { value: "baht",     label: <span><DollarOutlined className="mr-1.5" />ส่วนลดบาท (เช่น ลด ฿50)</span> },
            { value: "freeship", label: <span><CarOutlined className="mr-1.5" />จัดส่งฟรี</span> },
          ]} />
        </Form.Item>

        {/* Discount value + Min order */}
        <div className="grid grid-cols-2 gap-3">
          <Form.Item name="discountValue" label="มูลค่าส่วนลด">
            <InputNumber className="!w-full" min={0} placeholder="เช่น 20" />
          </Form.Item>
          <Form.Item name="minOrder" label="ยอดขั้นต่ำ (บาท)">
            <InputNumber className="!w-full" min={0} placeholder="0 = ไม่กำหนด" />
          </Form.Item>
        </div>

        {/* Scope + Customer group */}
        <div className="grid grid-cols-2 gap-3">
          <Form.Item name="scope" label="ขอบเขตการใช้">
            <Select options={[
              { value: "all",      label: "ทุกสินค้า"        },
              { value: "category", label: "เฉพาะหมวดหมู่"    },
              { value: "product",  label: "เฉพาะสินค้าที่เลือก" },
            ]} />
          </Form.Item>
          <Form.Item name="customerGroup" label="กลุ่มลูกค้า">
            <Select options={[
              { value: "all", label: "ลูกค้าทั่วไป"     },
              { value: "new", label: "ลูกค้าใหม่เท่านั้น" },
              { value: "vip", label: "สมาชิก VIP"        },
            ]} />
          </Form.Item>
        </div>

        {/* ช่องทางที่ใช้ได้ */}
        <Form.Item label="ใช้ได้กับช่องทาง" required>
          <div className="flex items-center gap-4">
            <Form.Item name="chInstore" valuePropName="checked" noStyle>
              <Checkbox><ShopOutlined className="mr-1" />หน้าร้าน (POS)</Checkbox>
            </Form.Item>
            <Form.Item name="chOnline" valuePropName="checked" noStyle>
              <Checkbox><GlobalOutlined className="mr-1" />ออนไลน์</Checkbox>
            </Form.Item>
          </div>
        </Form.Item>

        {/* Date range */}
        <Form.Item name="dateRange" label="ช่วงวันที่โปรโมชัน">
          <DatePicker.RangePicker className="!w-full" format="DD/MM/YYYY" placeholder={["วันเริ่ม", "วันสิ้นสุด"]} />
        </Form.Item>

        {/* Usage limit + Per customer */}
        <div className="grid grid-cols-2 gap-3">
          <Form.Item name="usageLimit" label="จำนวนสิทธิ์สูงสุด">
            <InputNumber className="!w-full" min={0} placeholder="0 = ไม่จำกัด" />
          </Form.Item>
          <Form.Item name="perCustomer" label="ใช้ได้ต่อลูกค้า (ครั้ง)">
            <InputNumber className="!w-full" min={1} placeholder="1" />
          </Form.Item>
        </div>
      </Form>
    </Modal>
  );
}

// --- Main Page ---
export default function CouponPage() {
  const { create: canCreate } = usePermission("promotions");
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [tab, setTab]         = useState<TabFilter>("all");
  const [search, setSearch]   = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [modalOpen, setModalOpen]   = useState(false);
  const [editTarget, setEditTarget] = useState<Coupon | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [promoRes, usersRes, rolesRes] = await Promise.all([
          fetch("/api/promotions?limit=200"),
          fetch("/api/users?limit=100"),
          fetch("/api/roles?limit=50"),
        ]);
        if (!promoRes.ok || !usersRes.ok || !rolesRes.ok) throw new Error();
        const [promoJson, usersJson, rolesJson] = await Promise.all([promoRes.json(), usersRes.json(), rolesRes.json()]);
        if (cancelled) return;
        setCoupons(promoJson.data.map(mapApiCoupon));
        const owner = usersJson.data.find((u: { _id: string; role_id: string }) =>
          rolesJson.data.find((r: { _id: string; role_type: string }) => r._id === u.role_id && r.role_type === "Owner")
        );
        setOwnerId(owner?._id ?? usersJson.data[0]?._id ?? null);
      } catch {
        if (!cancelled) alert.error("โหลดข้อมูลคูปองไม่สำเร็จ");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Filters ---
  const filtered = useMemo(() => coupons.filter((c) => {
    const matchTab    = tab === "all"   || c.status === tab;
    const matchSearch = c.code.toLowerCase().includes(search.toLowerCase()) ||
                        c.name?.toLowerCase().includes(search.toLowerCase());
    const matchType   = typeFilter === "all" || c.discountType === typeFilter;
    return matchTab && matchSearch && matchType;
  }), [coupons, tab, search, typeFilter]);

  const counts: Record<TabFilter, number> = {
    all:       coupons.length,
    active:    coupons.filter((c) => c.status === "active").length,
    scheduled: coupons.filter((c) => c.status === "scheduled").length,
    inactive:  coupons.filter((c) => c.status === "inactive").length,
    expired:   coupons.filter((c) => c.status === "expired").length,
  };

  const totalUsed     = coupons.reduce((s, c) => s + c.usedCount, 0);
  const activeCoupons = coupons.filter((c) => c.status === "active").length;

  // --- Handlers ---
  const openAdd  = () => { setEditTarget(null); setModalOpen(true); };
  const openEdit = (c: Coupon) => { setEditTarget(c); setModalOpen(true); };

  const handleSave = async (values: Partial<Coupon>) => {
    const payload = {
      promotion_code: values.code,
      promotion_name: values.name,
      discount_type: values.discountType === "percent" ? "Percentage" : values.discountType === "baht" ? "Amount" : "FreeShipping",
      discount_value: values.discountValue ?? 0,
      min_order_amount: values.minOrder ?? 0,
      usage_limit: values.usageLimit ?? null,
      max_user_per_user: values.perCustomer ?? 1,
      start_date: values.startDate ?? dayjs().format("YYYY-MM-DD"),
      end_date: values.endDate ?? dayjs().add(1, "year").format("YYYY-MM-DD"),
      applicable_channels: values.channels ?? ["online", "instore"],
      created_by: ownerId,
    };
    try {
      const res = editTarget
        ? await fetch(`/api/promotions/${editTarget.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
        : await fetch("/api/promotions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error();
      const json = await res.json();
      const saved = mapApiCoupon(json.data);
      setCoupons((prev) => editTarget ? prev.map((c) => c.id === editTarget.id ? saved : c) : [saved, ...prev]);
      alert.success(editTarget ? "แก้ไขคูปองเรียบร้อยแล้ว" : "สร้างคูปองเรียบร้อยแล้ว");
    } catch {
      alert.error("บันทึกคูปองไม่สำเร็จ");
    }
    setModalOpen(false);
  };

  const handleDelete = async (id: string) => {
    const prev = coupons;
    setCoupons((p) => p.filter((c) => c.id !== id));
    try {
      const res = await fetch(`/api/promotions/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      alert.success("ลบคูปองเรียบร้อยแล้ว");
    } catch {
      setCoupons(prev);
      alert.error("ลบคูปองไม่สำเร็จ");
    }
  };

  const handleToggle = async (id: string) => {
    const target = coupons.find((c) => c.id === id);
    if (!target) return;
    const nextActive = !target.isActive;
    const prev = coupons;
    setCoupons((p) => p.map((c) => c.id === id ? { ...c, isActive: nextActive } : c));
    try {
      const res = await fetch(`/api/promotions/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ is_active: nextActive }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setCoupons(prev);
      alert.error("อัปเดตสถานะไม่สำเร็จ");
    }
  };

  const handleCopy = (code: string) => {
    navigator.clipboard?.writeText(code);
    alert.success(`คัดลอกรหัส "${code}" แล้ว`);
  };

  return (
    <>

      {/* ===== Coupon Content ===== */}

      {/* Header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">คูปอง / ส่วนลด</h1>
          <p className="text-xs text-slate-400 mt-0.5">สร้างและจัดการคูปองโปรโมชันสำหรับลูกค้า</p>
        </div>
        {canCreate && (
          <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}
            className="!bg-brown-800 !border-brown-800 hover:!bg-brown-900 !text-xs !h-8">
            สร้างคูปองใหม่
          </Button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-3 mb-5">
        <StatCard label="คูปองทั้งหมด"      value={String(coupons.length)} sub="รายการ"          />
        <StatCard label="กำลังใช้งาน"       value={String(activeCoupons)} sub="Active"           color="#15803d" />
        <StatCard label="ใช้งานแล้วทั้งหมด" value={String(totalUsed)}     sub="ครั้ง"            />
        <StatCard label="ประเภทส่วนลด"      value="3 แบบ"                 sub="% / บาท / ส่งฟรี" />
      </div>

      {/* Tabs + Toolbar */}
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <div className="flex bg-white border border-slate-200 rounded-lg overflow-hidden" role="tablist">
          {TABS.map((t) => (
            <button key={t.value} role="tab" type="button" aria-selected={tab === t.value}
              onClick={() => setTab(t.value)}
              className={`px-3 py-1.5 text-xs whitespace-nowrap border-none transition-colors ${
                tab === t.value
                  ? "bg-slate-100 text-brown-800 font-medium"
                  : "bg-transparent text-slate-400 hover:bg-slate-50 hover:text-slate-600"
              }`}
            >
              {t.label} ({counts[t.value]})
            </button>
          ))}
        </div>

        <Input.Search
          placeholder="ค้นหารหัสคูปอง, ชื่อ..."
          size="small"
          className="!w-52"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          allowClear
        />

        <Select
          size="small"
          value={typeFilter}
          onChange={setTypeFilter}
          className="!w-40"
          options={[
            { value: "all",      label: "ประเภทส่วนลดทั้งหมด" },
            { value: "percent",  label: "ส่วนลด %"            },
            { value: "baht",     label: "ส่วนลดบาท"           },
            { value: "freeship", label: "ส่งฟรี"              },
          ]}
        />
      </div>

      {/* Coupon Grid */}
      {loading ? (
        <LoadingSpin />
      ) : filtered.length === 0 ? (
        <Empty description="ไม่พบคูปองที่ตรงกับเงื่อนไข" className="py-16" />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => (
            <CouponCard key={c.id} coupon={c}
              onEdit={openEdit} onDelete={handleDelete}
              onToggle={handleToggle} onCopy={handleCopy} />
          ))}

          {/* Add card */}
          {canCreate && (
          <button type="button" onClick={openAdd}
            className="border-2 border-dashed border-slate-200 rounded-xl flex items-center justify-center flex-col gap-2 min-h-[200px] hover:border-slate-400 hover:bg-slate-50 transition-all text-slate-400 hover:text-slate-600"
            aria-label="สร้างคูปองใหม่">
            <PlusOutlined className="text-2xl" />
            <span className="text-xs font-medium">สร้างคูปองใหม่</span>
            <span className="text-xs text-center px-4 leading-relaxed">กดเพื่อสร้างคูปองโปรโมชัน<br />สำหรับลูกค้าของคุณ</span>
          </button>
          )}
        </div>
      )}

      {/* Form Modal */}
      <CouponFormModal
        open={modalOpen}
        editTarget={editTarget}
        onClose={() => { setModalOpen(false); setEditTarget(null); }}
        onSave={handleSave}
      />

      {/* ===== End Coupon Content ===== */}
    </>
  );
}