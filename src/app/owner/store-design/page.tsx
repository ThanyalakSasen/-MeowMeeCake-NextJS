"use client";

import { useEffect, useState } from "react";
import {
  Button,
  Modal,
  Form,
  Input,
  Select,
  DatePicker,
  Switch,
  Upload,
  Tag,
  Tooltip,
  Popconfirm,
  message,
  Empty,
  InputNumber,
  Divider,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  CopyOutlined,
  EyeOutlined,
  UploadOutlined,
  SaveOutlined,
} from "@ant-design/icons";
import type { UploadFile } from "antd/es/upload/interface";
import dayjs from "dayjs";

// --- Types ---

type BannerStatus = "active" | "scheduled" | "inactive";

interface Banner {
  id: string;
  name: string;
  imageUrl: string | null;
  linkUrl: string;
  order: number;
  status: BannerStatus;
  startDate: string;
  endDate: string;
  gradientFrom: string;
  gradientTo: string;
  textColor: string;
}

type TabFilter = "all" | BannerStatus;

// --- Constants ---

const STATUS_CONFIG: Record<BannerStatus, { label: string; color: string; antColor: string }> = {
  active:    { label: "Active",    color: "bg-green-100/90 text-green-700",  antColor: "success"  },
  scheduled: { label: "Scheduled", color: "bg-amber-100/90 text-amber-700",  antColor: "warning"  },
  inactive:  { label: "Inactive",  color: "bg-slate-100/90 text-slate-500",  antColor: "default"  },
};

const TABS: { value: TabFilter; label: string }[] = [
  { value: "all",       label: "ทั้งหมด"   },
  { value: "active",    label: "Active"    },
  { value: "scheduled", label: "Scheduled" },
  { value: "inactive",  label: "Inactive"  },
];

const GRADIENTS: { from: string; to: string; text: string }[] = [
  { from: "#fce7f3", to: "#f9a8d4", text: "#db2777" },
  { from: "#dbeafe", to: "#93c5fd", text: "#1d4ed8" },
  { from: "#fef3c7", to: "#fcd34d", text: "#b45309" },
  { from: "#d1fae5", to: "#6ee7b7", text: "#15803d" },
  { from: "#ede9fe", to: "#c4b5fd", text: "#6d28d9" },
];

function hashStr(s: string): number {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

// --- API mapping ---
// หน้านี้ใช้ข้อมูลแบนเนอร์ชุดเดียวกับ "จัดการแบนเนอร์" (/owner/banner) — ฐานข้อมูลเก็บแค่ is_active (boolean)
// สถานะ "scheduled" คำนวณจาก start_date ที่ยังไม่ถึงฝั่ง frontend

interface RawApiBanner {
  _id: string;
  banner_name?: string;
  banner_img: string;
  banner_link?: string;
  sort_order: number;
  is_active: boolean;
  start_date?: string | null;
  end_date?: string | null;
}

function deriveStatus(isActive: boolean, startDate: string, endDate: string): BannerStatus {
  if (!isActive) return "inactive";
  if (startDate && dayjs(startDate).isAfter(dayjs())) return "scheduled";
  return "active";
}

function mapApiBanner(raw: RawApiBanner): Banner {
  const startDate = raw.start_date ? dayjs(raw.start_date).format("YYYY-MM-DD") : "";
  const endDate = raw.end_date ? dayjs(raw.end_date).format("YYYY-MM-DD") : "";
  const palette = GRADIENTS[hashStr(raw._id) % GRADIENTS.length];
  return {
    id: raw._id,
    name: raw.banner_name ?? "(ไม่มีชื่อ)",
    imageUrl: raw.banner_img?.length > 0 ? raw.banner_img : null,
    linkUrl: raw.banner_link ?? "",
    order: raw.sort_order,
    status: deriveStatus(raw.is_active, startDate, endDate),
    startDate,
    endDate,
    gradientFrom: palette.from,
    gradientTo: palette.to,
    textColor: palette.text,
  };
}

// --- Helpers ---

function dateDisplay(startDate: string, endDate: string, status: BannerStatus): string {
  if (status === "inactive" && !startDate && !endDate) return "หมดอายุแล้ว";
  if (!startDate && !endDate) return "ตลอดเวลา";
  return [startDate, endDate].filter(Boolean).join(" – ");
}

// --- Preview placeholder ---

function BannerPlaceholder({ banner }: { banner: Banner }) {
  return (
    <div
      className="w-full h-full flex flex-col items-center justify-center gap-1.5"
      style={{ background: `linear-gradient(135deg, ${banner.gradientFrom}, ${banner.gradientTo})` }}
      aria-hidden="true"
    >
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={banner.textColor} strokeWidth="1.5">
        <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/>
        <polyline points="21 15 16 10 5 21"/>
      </svg>
      <span className="text-xs font-medium truncate px-2 text-center max-w-full" style={{ color: banner.textColor }}>
        {banner.name}
      </span>
    </div>
  );
}

// --- Stat cards ---

function StatCard({
  label, value, color,
}: {
  label: string; value: number; color?: string;
}) {
  return (
    <div className="bg-white border border-slate-100 rounded-xl px-4 py-3">
      <p className="text-xs text-slate-400 mb-1">{label}</p>
      <p className="text-xl font-semibold" style={{ color: color ?? "#1e293b" }}>{value}</p>
    </div>
  );
}

// --- Banner Card ---

function BannerCard({
  banner,
  onEdit,
  onDelete,
  onDuplicate,
  onToggle,
}: {
  banner: Banner;
  onEdit: (b: Banner) => void;
  onDelete: (id: string) => void;
  onDuplicate: (b: Banner) => void;
  onToggle: (id: string) => void;
}) {
  const { antColor } = STATUS_CONFIG[banner.status];
  const isInactive = banner.status === "inactive";

  return (
    <div className={`bg-white border border-slate-100 rounded-xl overflow-hidden hover:shadow-md hover:border-slate-200 transition-all ${isInactive ? "opacity-60" : ""}`}>

      {/* Preview */}
      <div className="relative h-28 overflow-hidden group">
        {banner.imageUrl ? (
          <img src={banner.imageUrl} alt={banner.name} className="w-full h-full object-cover" />
        ) : (
          <BannerPlaceholder banner={banner} />
        )}

        {/* Status badge */}
        <span className="absolute top-2 left-2">
          <Tag color={antColor} className="!text-xs !py-0 !leading-5 !m-0">{STATUS_CONFIG[banner.status].label}</Tag>
        </span>

        {/* Order badge */}
        <span className="absolute top-2 right-2 w-5 h-5 bg-white/90 rounded flex items-center justify-center text-xs font-semibold text-slate-700">
          {banner.order}
        </span>

        {/* Hover overlay */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-all flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
          <Tooltip title="ดูตัวอย่าง">
            <button type="button" className="w-8 h-8 bg-white/90 rounded-lg flex items-center justify-center text-slate-700 hover:bg-white transition-colors" aria-label={`ดูตัวอย่าง ${banner.name}`}>
              <EyeOutlined className="text-sm" />
            </button>
          </Tooltip>
          <Tooltip title="แก้ไข">
            <button type="button" onClick={() => onEdit(banner)} className="w-8 h-8 bg-white/90 rounded-lg flex items-center justify-center text-slate-700 hover:bg-white transition-colors" aria-label={`แก้ไข ${banner.name}`}>
              <EditOutlined className="text-sm" />
            </button>
          </Tooltip>
          <Popconfirm title="ลบแบนเนอร์?" description="แบนเนอร์นี้จะถูกลบถาวร" onConfirm={() => onDelete(banner.id)} okText="ลบ" cancelText="ยกเลิก" okButtonProps={{ danger: true }}>
            <button type="button" className="w-8 h-8 bg-white/90 rounded-lg flex items-center justify-center text-red-500 hover:bg-white transition-colors" aria-label={`ลบ ${banner.name}`}>
              <DeleteOutlined className="text-sm" />
            </button>
          </Popconfirm>
        </div>
      </div>

      {/* Info */}
      <div className="px-3 py-2.5">
        <p className="text-xs font-semibold text-brown-800 truncate mb-1">{banner.name}</p>
        <div className="flex flex-col gap-0.5">
          {banner.linkUrl && (
            <span className="flex items-center gap-1 text-xs text-slate-400 truncate">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
              </svg>
              {banner.linkUrl}
            </span>
          )}
          <span className="flex items-center gap-1 text-xs text-slate-400">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
              <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
            {dateDisplay(banner.startDate, banner.endDate, banner.status)}
          </span>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between px-3 py-2 border-t border-slate-100">
        <div className="flex items-center gap-1.5">
          <Button size="small" icon={<EditOutlined />} className="!text-xs !h-6" onClick={() => onEdit(banner)}>แก้ไข</Button>
          <Button size="small" icon={<CopyOutlined />} className="!text-xs !h-6" onClick={() => onDuplicate(banner)}>ทำซ้ำ</Button>
          <Popconfirm title="ลบแบนเนอร์?" onConfirm={() => onDelete(banner.id)} okText="ลบ" cancelText="ยกเลิก" okButtonProps={{ danger: true }}>
            <Button size="small" danger icon={<DeleteOutlined />} className="!text-xs !h-6">ลบ</Button>
          </Popconfirm>
        </div>
        <Switch
          size="small"
          checked={banner.status === "active"}
          onChange={() => onToggle(banner.id)}
          className={banner.status === "active" ? "!bg-brown-800" : ""}
          aria-label={`Toggle ${banner.name}`}
        />
      </div>
    </div>
  );
}

// --- Banner Form Modal ---

function BannerFormModal({
  open,
  editTarget,
  onClose,
  onSubmit,
}: {
  open: boolean;
  editTarget: Banner | null;
  onClose: () => void;
  onSubmit: (values: Partial<Banner>, imagePreview: string | null) => void;
}) {
  const [form] = Form.useForm();
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [hasImageChanged, setHasImageChanged] = useState(false);
  const isEdit = editTarget !== null;

  // Sync form values when editing
  useEffect(() => {
    if (editTarget) {
      form.setFieldsValue({
        name: editTarget.name,
        linkUrl: editTarget.linkUrl,
        order: editTarget.order,
        status: editTarget.status,
        dateRange: editTarget.startDate && editTarget.endDate
          ? [dayjs(editTarget.startDate), dayjs(editTarget.endDate)]
          : undefined,
      });
      setImagePreview(editTarget.imageUrl);
      setHasImageChanged(false);
    } else {
      form.resetFields();
      setFileList([]);
      setImagePreview(null);
      setHasImageChanged(false);
    }
  }, [editTarget, form]);

  const handleOk = async () => {
    const values = await form.validateFields();
    const nextImagePreview = isEdit && !hasImageChanged
      ? editTarget?.imageUrl ?? imagePreview
      : imagePreview;

    onSubmit({
      name: values.name,
      linkUrl: values.linkUrl ?? "",
      order: values.order ?? 1,
      status: values.status ?? "active",
      startDate: values.dateRange?.[0]?.format("YYYY-MM-DD") ?? "",
      endDate: values.dateRange?.[1]?.format("YYYY-MM-DD") ?? "",
    }, nextImagePreview);
    form.resetFields();
    setFileList([]);
    setImagePreview(null);
    setHasImageChanged(false);
  };

  return (
    <Modal
      title={isEdit ? "แก้ไขแบนเนอร์" : "เพิ่มแบนเนอร์ใหม่"}
      open={open}
      onCancel={() => { onClose(); form.resetFields(); setFileList([]); setImagePreview(null); }}
      onOk={handleOk}
      okText={isEdit ? "บันทึกการแก้ไข" : "บันทึกแบนเนอร์"}
      cancelText="ยกเลิก"
      okButtonProps={{ icon: <SaveOutlined />, className: "!bg-brown-800 !border-brown-800 hover:!bg-brown-900" }}
      width={480}
      destroyOnHidden
    >
      <Divider className="!my-3" />
      <Form form={form} layout="vertical" size="small">

        {/* Upload */}
        <Form.Item label="รูปภาพแบนเนอร์" name="image">
          <Upload
            listType="picture-card"
            fileList={fileList}
            maxCount={1}
            beforeUpload={(file) => {
              const reader = new FileReader();
              reader.onload = () => setImagePreview(reader.result as string);
              reader.readAsDataURL(file);
              setHasImageChanged(true);
              setFileList([{ uid: file.uid, name: file.name, status: "done", originFileObj: file }]);
              return false;
            }}
            onRemove={() => { setHasImageChanged(true); setFileList([]); setImagePreview(null); }}
          >
            {fileList.length === 0 && !imagePreview && (
              <div className="flex flex-col items-center gap-1">
                <UploadOutlined className="text-slate-400 text-lg" />
                <span className="text-xs text-slate-400">อัปโหลดรูป</span>
              </div>
            )}
          </Upload>
          <p className="text-xs text-slate-400 mt-1">PNG, JPG, WebP · ขนาดแนะนำ 1200×400px · ไม่เกิน 5MB</p>
        </Form.Item>

        {/* Name */}
        <Form.Item
          label="ชื่อแบนเนอร์"
          name="name"
          rules={[{ required: true, message: "กรุณากรอกชื่อแบนเนอร์" }]}
        >
          <Input placeholder="เช่น โปรโมชันเดือนสิงหาคม" />
        </Form.Item>

        {/* Link + Order */}
        <div className="grid grid-cols-2 gap-3">
          <Form.Item label="ลิงก์ปลายทาง" name="linkUrl">
            <Input placeholder="https://..." />
          </Form.Item>
          <Form.Item label="ลำดับการแสดง" name="order">
            <InputNumber min={1} placeholder="1" className="!w-full" />
          </Form.Item>
        </div>

        {/* Date range */}
        <Form.Item label="ช่วงวันที่แสดง" name="dateRange">
          <DatePicker.RangePicker
            className="!w-full"
            placeholder={["วันที่เริ่ม", "วันที่สิ้นสุด"]}
            format="DD/MM/YYYY"
          />
        </Form.Item>

        {/* Status */}
        <Form.Item label="สถานะ" name="status" initialValue="active">
          <Select
            options={[
              { value: "active",    label: "Active — แสดงทันที" },
              { value: "scheduled", label: "Scheduled — แสดงตามกำหนดเวลา" },
              { value: "inactive",  label: "Inactive — ปิดใช้งาน" },
            ]}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}

// --- Main Page ---

export default function StoreDesignPage() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabFilter>("all");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Banner | null>(null);
  const [messageApi, contextHolder] = message.useMessage();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/banners?limit=100");
        if (!res.ok) throw new Error();
        const json = await res.json();
        if (!cancelled) setBanners(json.data.map(mapApiBanner));
      } catch {
        if (!cancelled) messageApi.error("โหลดข้อมูลแบนเนอร์ไม่สำเร็จ");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Filters ---

  const filtered = banners.filter((b) => {
    const matchTab = tab === "all" || b.status === tab;
    const matchSearch = b.name.toLowerCase().includes(search.toLowerCase());
    return matchTab && matchSearch;
  });

  const counts = {
    all:       banners.length,
    active:    banners.filter((b) => b.status === "active").length,
    scheduled: banners.filter((b) => b.status === "scheduled").length,
    inactive:  banners.filter((b) => b.status === "inactive").length,
  };

  // --- Handlers ---

  const openAdd = () => { setEditTarget(null); setModalOpen(true); };
  const openEdit = (b: Banner) => { setEditTarget(b); setModalOpen(true); };

  const handleSubmit = async (values: Partial<Banner>, imagePreview: string | null) => {
    if (!imagePreview) {
      messageApi.error("กรุณาอัปโหลดรูปแบนเนอร์");
      return;
    }
    const payload = {
      banner_name: values.name ?? "",
      banner_img: imagePreview,
      banner_link: values.linkUrl ?? "",
      sort_order: values.order ?? banners.length + 1,
      is_active: values.status !== "inactive",
      start_date: values.startDate || null,
      end_date: values.endDate || null,
    };
    try {
      const res = editTarget
        ? await fetch(`/api/banners/${editTarget.id}`, {
            method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
          })
        : await fetch("/api/banners", {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
          });
      if (!res.ok) throw new Error();
      const json = await res.json();
      const saved = mapApiBanner(json.data);
      setBanners((prev) =>
        editTarget ? prev.map((b) => (b.id === editTarget.id ? saved : b)) : [...prev, saved]
      );
      messageApi.success(editTarget ? "แก้ไขแบนเนอร์เรียบร้อยแล้ว" : "เพิ่มแบนเนอร์เรียบร้อยแล้ว");
      setModalOpen(false);
    } catch {
      messageApi.error("บันทึกแบนเนอร์ไม่สำเร็จ");
    }
  };

  const handleDelete = async (id: string) => {
    const prevBanners = banners;
    setBanners((prev) => prev.filter((b) => b.id !== id));
    try {
      const res = await fetch(`/api/banners/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      messageApi.success("ลบแบนเนอร์เรียบร้อยแล้ว");
    } catch {
      setBanners(prevBanners);
      messageApi.error("ลบแบนเนอร์ไม่สำเร็จ");
    }
  };

  const handleToggle = async (id: string) => {
    const target = banners.find((b) => b.id === id);
    if (!target) return;
    const nextActive = target.status === "inactive";
    const prevBanners = banners;
    setBanners((prev) => prev.map((b) => (b.id === id ? { ...b, status: nextActive ? "active" : "inactive" } : b)));
    try {
      const res = await fetch(`/api/banners/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ is_active: nextActive }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setBanners(prevBanners);
      messageApi.error("อัปเดตสถานะไม่สำเร็จ");
    }
  };

  const handleDuplicate = async (banner: Banner) => {
    if (!banner.imageUrl) {
      messageApi.error("แบนเนอร์นี้ยังไม่มีรูปภาพ ทำซ้ำไม่ได้");
      return;
    }
    try {
      const res = await fetch("/api/banners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          banner_name: `${banner.name} (สำเนา)`,
          banner_img: banner.imageUrl,
          banner_link: banner.linkUrl,
          sort_order: banners.length + 1,
          is_active: false,
          start_date: banner.startDate || null,
          end_date: banner.endDate || null,
        }),
      });
      if (!res.ok) throw new Error();
      const json = await res.json();
      setBanners((prev) => [...prev, mapApiBanner(json.data)]);
      messageApi.success("ทำซ้ำแบนเนอร์เรียบร้อยแล้ว");
    } catch {
      messageApi.error("ทำซ้ำแบนเนอร์ไม่สำเร็จ");
    }
  };

  return (
    <>
      {contextHolder}

      {/* ===== Store Design (Banner) Content ===== */}

      {/* Page header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">ออกแบบร้านออนไลน์ — แบนเนอร์</h1>
          <p className="text-xs text-slate-400 mt-0.5">อัปโหลดและจัดลำดับแบนเนอร์ที่แสดงบนหน้าร้านออนไลน์</p>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={openAdd}
          className="!bg-brown-800 !border-brown-800 hover:!bg-brown-900 !text-xs !h-8"
        >
          เพิ่มแบนเนอร์
        </Button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-4 gap-3 mb-5">
        <StatCard label="แบนเนอร์ทั้งหมด" value={counts.all} />
        <StatCard label="กำลังแสดงผล"      value={counts.active}    color="#16a34a" />
        <StatCard label="กำหนดเวลาแสดง"    value={counts.scheduled} color="#b45309" />
        <StatCard label="ปิดใช้งาน"        value={counts.inactive}  color="#94a3b8" />
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <Input.Search
          placeholder="ค้นหาแบนเนอร์..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-[240px]"
          size="small"
          allowClear
        />

        <div className="flex bg-white border border-slate-200 rounded-lg overflow-hidden" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.value}
              role="tab"
              aria-selected={tab === t.value}
              type="button"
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
      </div>

      {/* Banner Grid */}
      {loading ? (
        <div className="py-16 text-center text-sm text-slate-400">กำลังโหลดข้อมูลแบนเนอร์...</div>
      ) : filtered.length === 0 ? (
        <Empty description="ไม่พบแบนเนอร์ที่ตรงกับเงื่อนไข" className="py-16" />
      ) : (
        <div className="grid grid-cols-2 gap-3 mb-4 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((b) => (
            <BannerCard
              key={b.id}
              banner={b}
              onEdit={openEdit}
              onDelete={handleDelete}
              onDuplicate={handleDuplicate}
              onToggle={handleToggle}
            />
          ))}

          {/* Add card */}
          <button
            type="button"
            onClick={openAdd}
            className="border-2 border-dashed border-slate-200 rounded-xl flex items-center justify-center flex-col gap-2 min-h-[200px] hover:border-slate-400 hover:bg-slate-50 transition-all text-slate-400 hover:text-slate-600"
            aria-label="เพิ่มแบนเนอร์ใหม่"
          >
            <PlusOutlined className="text-2xl" />
            <span className="text-xs font-medium">เพิ่มแบนเนอร์ใหม่</span>
            <span className="text-xs text-center px-4 leading-relaxed">
              อัปโหลดรูปภาพ<br />ขนาดแนะนำ 1200×400px
            </span>
          </button>
        </div>
      )}

      {/* Form Modal */}
      <BannerFormModal
        open={modalOpen}
        editTarget={editTarget}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
      />

    </>
  );
}
