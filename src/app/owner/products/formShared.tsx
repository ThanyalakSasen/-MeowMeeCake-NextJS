"use client";

import Swal from "sweetalert2";
import { isProductUnit } from "@/lib/unitContext";

// ==============================================
// ชิ้นส่วน UI ที่ใช้ร่วมกันระหว่างฟอร์ม "เพิ่มสินค้าใหม่" และ "แก้ไขสินค้า"
// ==============================================

/**
 * แสดง popup แจ้งเตือนเมื่อบันทึกสินค้าไม่สำเร็จ (เช่น ชื่อสินค้าซ้ำ — API ตอบ 409)
 * ส่ง res = null เมื่อ fetch ล้มเหลวจริง ๆ (เช่น เน็ตหลุด ไม่ใช่ API ตอบกลับมาว่า error)
 */
export async function showProductSaveError(res: Response | null): Promise<void> {
  let msg = "บันทึกสินค้าไม่สำเร็จ กรุณาลองใหม่อีกครั้ง";
  if (res) {
    try {
      const json = await res.json();
      if (json?.message) msg = json.message;
    } catch {
      // ไม่มี body หรือ parse ไม่ได้ — ใช้ข้อความ default
    }
  }
  await Swal.fire({
    icon: "error",
    title: res?.status === 409 ? "ชื่อสินค้าซ้ำ" : "บันทึกไม่สำเร็จ",
    text: msg,
    confirmButtonText: "ตกลง",
    confirmButtonColor: "#1e293b",
  });
}

export const inputCls =
  "w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs text-brown-800 bg-white outline-none placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-200 transition-all";

export const selectCls =
  "w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs text-brown-800 bg-white outline-none cursor-pointer focus:border-slate-400 focus:ring-2 focus:ring-slate-200 transition-all appearance-none bg-[url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%2394a3b8%22%20stroke-width%3D%222%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22/%3E%3C/svg%3E')] bg-no-repeat bg-[right_10px_center] pr-7";

export function SectionCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl bg-white border border-slate-100 overflow-hidden mb-4 last:mb-0">
      <div className="px-4 py-3 border-b border-slate-100">
        <p className="text-sm font-semibold text-brown-800">{title}</p>
        {description && <p className="text-xs text-slate-400 mt-0.5">{description}</p>}
      </div>
      <div className="p-4 flex flex-col gap-3">{children}</div>
    </div>
  );
}

export function FormField({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-slate-700">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {hint && <span className="text-xs text-slate-400">{hint}</span>}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  ariaLabel: string;
}) {
  return (
    <label className="relative w-9 h-5 flex-shrink-0 cursor-pointer" aria-label={ariaLabel}>
      <input
        type="checkbox"
        className="sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span
        className={`absolute inset-0 rounded-full border transition-colors duration-150 ${
          checked ? "bg-brown-800 border-brown-800" : "bg-slate-200 border-slate-200"
        }`}
      />
      <span
        className={`absolute top-0.5 left-0.5 w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-transform duration-150 ${
          checked ? "translate-x-4" : "translate-x-0"
        }`}
      />
    </label>
  );
}

// --- Types ---

export type ProductType = "ready" | "preorder";

export interface PreorderConfigForm {
  min_order_qty: string;
  max_order_qty: string;
  lead_time_days: string;
}

export interface ProductForm {
  product_name_th: string;
  product_name_eng: string;
  category_id: string;
  unit_id: string;
  product_price: string;
  yield_per_batch: string;
  product_type: ProductType;
  product_stock_quantity: string;
  product_description: string;
  preparation_heating: string;
  preorder_config: PreorderConfigForm;
  is_visible: boolean;
}

export const EMPTY_PRODUCT_FORM: ProductForm = {
  product_name_th: "",
  product_name_eng: "",
  category_id: "",
  unit_id: "",
  product_price: "",
  yield_per_batch: "",
  product_type: "ready",
  product_stock_quantity: "",
  product_description: "",
  preparation_heating: "",
  preorder_config: { min_order_qty: "", max_order_qty: "", lead_time_days: "" },
  is_visible: true,
};

export interface OptionItem { id: string; label: string }

export async function fetchCategoriesAndUnits(): Promise<{ categories: OptionItem[]; units: OptionItem[] }> {
  const [catRes, unitRes] = await Promise.all([
    fetch("/api/product-categories?limit=100"),
    fetch("/api/units?limit=100"),
  ]);
  const [catJson, unitJson] = await Promise.all([catRes.json(), unitRes.json()]);
  return {
    categories: catJson.data.map((c: { _id: string; product_category_name: string }) => ({ id: c._id, label: c.product_category_name })),
    // เฉพาะหน่วยที่ตั้งค่าไว้ว่าใช้กับ "สินค้า" เท่านั้น (จัดการได้ที่หน้าจัดการหน่วยนับ)
    units: unitJson.data
      .filter((u: { usage_context?: string[] }) => isProductUnit(u.usage_context))
      .map((u: { _id: string; unit_name: string }) => ({ id: u._id, label: u.unit_name })),
  };
}

// --- Shared form body (ใช้ร่วมกันระหว่างหน้าเพิ่ม/แก้ไขสินค้า) ---

export function ProductFormFields({
  form, setField, setPreorderField,
  images, onImagesChange, onRemoveImage, fileInputRef,
  categories, units,
  submitting, onCancel, submitLabel,
}: {
  form: ProductForm;
  setField: <K extends keyof ProductForm>(key: K, value: ProductForm[K]) => void;
  setPreorderField: (key: keyof PreorderConfigForm, value: string) => void;
  images: string[];
  onImagesChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveImage: (index: number) => void;
  fileInputRef: React.Ref<HTMLInputElement>;
  categories: OptionItem[];
  units: OptionItem[];
  submitting: boolean;
  onCancel: () => void;
  submitLabel: string;
}) {
  const categoryLabel = categories.find((c) => c.id === form.category_id)?.label ?? "ยังไม่ได้เลือก";
  const unitLabel = units.find((u) => u.id === form.unit_id)?.label ?? "ยังไม่ได้เลือก";

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_272px] items-start">

      {/* ── Left column ── */}
      <div>

        {/* ข้อมูลพื้นฐาน */}
        <SectionCard title="ข้อมูลพื้นฐาน" description="ชื่อ หมวดหมู่ ราคา และประเภทสินค้า">

          <div className="grid grid-cols-2 gap-2.5">
            <FormField label="ชื่อสินค้า (ภาษาไทย)" required>
              <input
                type="text"
                className={inputCls}
                placeholder="เช่น เค้กช็อกโกแลต"
                value={form.product_name_th}
                onChange={(e) => setField("product_name_th", e.target.value)}
                required
              />
            </FormField>
            <FormField label="ชื่อสินค้า (ภาษาอังกฤษ)" required>
              <input
                type="text"
                className={inputCls}
                placeholder="เช่น Chocolate Cake"
                value={form.product_name_eng}
                onChange={(e) => setField("product_name_eng", e.target.value)}
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <FormField label="หมวดหมู่สินค้า" required>
              <select
                className={selectCls}
                value={form.category_id}
                onChange={(e) => setField("category_id", e.target.value)}
                required
              >
                <option value="">เลือกหมวดหมู่</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </FormField>
            <FormField label="หน่วยสินค้า" required>
              <select
                className={selectCls}
                value={form.unit_id}
                onChange={(e) => setField("unit_id", e.target.value)}
                required
              >
                <option value="">เลือกหน่วย</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>{u.label}</option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <FormField label="ราคาสินค้า (บาท)" required>
              <input
                type="number"
                className={inputCls}
                min={0}
                placeholder="0.00"
                value={form.product_price}
                onChange={(e) => setField("product_price", e.target.value)}
                required
              />
            </FormField>
            <FormField label="จำนวนผลผลิตต่อ Batch" hint="ใช้สำหรับคำนวณต้นทุน">
              <input
                type="number"
                className={inputCls}
                min={0}
                placeholder="เช่น 12"
                value={form.yield_per_batch}
                onChange={(e) => setField("yield_per_batch", e.target.value)}
              />
            </FormField>
          </div>

          <hr className="border-slate-100" />

          {/* Product type */}
          <FormField label="ประเภทสินค้า" required>
            <div className="grid grid-cols-2 gap-2">
              {(["ready", "preorder"] as ProductType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setField("product_type", t)}
                  className={`text-left px-3 py-2 border rounded-lg transition-all ${
                    form.product_type === t
                      ? "border-slate-700 bg-slate-50"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <p className={`text-xs font-medium ${form.product_type === t ? "text-brown-800" : "text-slate-700"}`}>
                    {t === "ready" ? "หน้าร้าน (In-Store)" : "พรีออเดอร์ (Pre-order)"}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {t === "ready"
                      ? "สินค้ามีในสต็อก พร้อมจัดส่งทันที"
                      : "ผลิตตามสั่ง ต้องใช้เวลาเตรียม"}
                  </p>
                </button>
              ))}
            </div>
          </FormField>

          {/* Ready: stock */}
          {form.product_type === "ready" && (
            <FormField label="จำนวนสต็อก (ชิ้น)" hint="จำนวนสินค้าคงเหลือในปัจจุบัน">
              <input
                type="number"
                className={inputCls}
                min={0}
                placeholder="0"
                value={form.product_stock_quantity}
                onChange={(e) => setField("product_stock_quantity", e.target.value)}
              />
            </FormField>
          )}

          {/* Preorder: config */}
          {form.product_type === "preorder" && (
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 border-b border-slate-100">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-slate-400" aria-hidden="true">
                  <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                </svg>
                <span className="text-xs font-medium text-slate-700">การตั้งค่าพรีออเดอร์</span>
              </div>
              <div className="p-3">
                <div className="grid grid-cols-3 gap-2.5">
                  <FormField label="จำนวนขั้นต่ำ" required hint="ต่อ 1 ออเดอร์">
                    <input
                      type="number"
                      className={inputCls}
                      min={1}
                      placeholder="1"
                      value={form.preorder_config.min_order_qty}
                      onChange={(e) => setPreorderField("min_order_qty", e.target.value)}
                      required
                    />
                  </FormField>
                  <FormField label="จำนวนสูงสุด" required hint="ต่อ 1 ออเดอร์">
                    <input
                      type="number"
                      className={inputCls}
                      min={1}
                      placeholder="10"
                      value={form.preorder_config.max_order_qty}
                      onChange={(e) => setPreorderField("max_order_qty", e.target.value)}
                      required
                    />
                  </FormField>
                  <FormField label="Lead Time (วัน)" required hint="วันผลิตล่วงหน้า">
                    <input
                      type="number"
                      className={inputCls}
                      min={1}
                      placeholder="3"
                      value={form.preorder_config.lead_time_days}
                      onChange={(e) => setPreorderField("lead_time_days", e.target.value)}
                      required
                    />
                  </FormField>
                </div>
              </div>
            </div>
          )}
        </SectionCard>

        {/* รายละเอียดสินค้า */}
        <SectionCard title="รายละเอียดสินค้า" description="คำอธิบายและวิธีเตรียม/อุ่น">
          <FormField label="คำอธิบายสินค้า">
            <textarea
              className={`${inputCls} min-h-[80px] resize-y`}
              placeholder="บรรยายสินค้า วัตถุดิบหลัก รสชาติ หรือจุดเด่น..."
              value={form.product_description}
              onChange={(e) => setField("product_description", e.target.value)}
            />
          </FormField>
          <FormField label="วิธีเตรียม / การอุ่น" hint="แสดงให้ลูกค้าเห็นบนหน้าสินค้า">
            <textarea
              className={`${inputCls} min-h-[64px] resize-y`}
              placeholder="เช่น อุ่นในไมโครเวฟ 30 วินาที หรือแช่เย็นก่อนรับประทาน..."
              value={form.preparation_heating}
              onChange={(e) => setField("preparation_heating", e.target.value)}
            />
          </FormField>
        </SectionCard>

        {/* รูปภาพสินค้า */}
        <SectionCard title="รูปภาพสินค้า" description="อัปโหลดได้หลายรูป รูปแรกเป็นภาพหลัก">
          <label
            className="border-2 border-dashed border-slate-200 rounded-lg p-5 flex flex-col items-center gap-1.5 cursor-pointer hover:border-slate-400 hover:bg-slate-50 transition-all"
            aria-label="อัปโหลดรูปภาพสินค้า"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-slate-400" aria-hidden="true">
              <polyline points="16 16 12 12 8 16"/><line x1="12" y1="12" x2="12" y2="21"/>
              <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/>
            </svg>
            <span className="text-xs font-medium text-slate-500">คลิกเพื่ออัปโหลด หรือลากไฟล์มาวาง</span>
            <span className="text-xs text-slate-400">PNG, JPG, WebP · ไม่เกิน 5MB ต่อรูป</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple
              className="hidden"
              onChange={onImagesChange}
            />
          </label>

          {images.length > 0 && (
            <div className="grid grid-cols-4 gap-2 mt-1">
              {images.map((src, i) => (
                <div key={i} className="relative rounded-lg overflow-hidden border border-slate-100 aspect-square bg-slate-50">
                  {/* eslint-disable-next-line @next/next/no-img-element -- ภาพเป็น base64 data URI จาก input file ก่อน submit */}
                  <img src={src} alt={`product-${i}`} className="w-full h-full object-cover" />
                  {i === 0 && (
                    <span className="absolute bottom-1 left-1 text-xs bg-brown-800/80 text-white px-1.5 py-0.5 rounded">
                      ภาพหลัก
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveImage(i)}
                    aria-label={`ลบรูปที่ ${i + 1}`}
                    className="absolute top-1 right-1 w-5 h-5 rounded bg-white/90 flex items-center justify-center text-red-500 hover:bg-white transition-colors shadow-sm"
                  >
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        {/* Action buttons */}
        <div className="flex items-center justify-end gap-2 mt-1">
          <button
            type="button"
            className="px-4 py-1.5 text-xs text-slate-500 border border-slate-200 rounded-lg bg-transparent hover:bg-slate-50 hover:text-slate-700 transition-all"
            onClick={onCancel}
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-1.5 text-xs font-medium text-white bg-brown-800 rounded-lg hover:bg-brown-900 disabled:opacity-60 transition-all"
          >
            {submitting ? "กำลังบันทึก..." : submitLabel}
          </button>
        </div>
      </div>

      {/* ── Right column ── */}
      <div className="flex flex-col gap-4">

        {/* สรุป */}
        <div className="rounded-xl bg-white border border-slate-100 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100">
            <p className="text-sm font-semibold text-brown-800">สรุป</p>
          </div>
          <div className="px-4 py-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">ประเภท</span>
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                form.product_type === "ready"
                  ? "bg-green-50 text-green-700"
                  : "bg-blue-50 text-blue-700"
              }`}>
                {form.product_type === "ready" ? "หน้าร้าน" : "พรีออเดอร์"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">หมวดหมู่</span>
              <span className="text-xs font-medium text-brown-800">{categoryLabel}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">ราคา</span>
              <span className="text-xs font-medium text-brown-800">
                {form.product_price ? `฿${Number(form.product_price).toLocaleString()}` : "฿ —"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">หน่วย</span>
              <span className="text-xs font-medium text-brown-800">{unitLabel}</span>
            </div>
          </div>
        </div>

        {/* การมองเห็น */}
        <div className="rounded-xl bg-white border border-slate-100 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100">
            <p className="text-sm font-semibold text-brown-800">การมองเห็น</p>
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-700">แสดงสินค้า</p>
              <p className="text-xs text-slate-400 mt-0.5">ลูกค้าเห็นสินค้านี้ในร้าน</p>
            </div>
            <Toggle
              checked={form.is_visible}
              onChange={(v) => setField("is_visible", v)}
              ariaLabel="เปิด/ปิดการแสดงสินค้า"
            />
          </div>
        </div>

        {/* สูตรที่ใช้ */}
        <div className="rounded-xl bg-white border border-slate-100 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100">
            <p className="text-sm font-semibold text-brown-800">สูตรที่ใช้</p>
            <p className="text-xs text-slate-400 mt-0.5">ผูกสูตรกับสินค้าเพื่อตัดสต็อกวัตถุดิบอัตโนมัติ</p>
          </div>
          <div className="px-4 py-3">
            <p className="text-xs text-slate-500">
              บันทึกสินค้านี้ก่อน แล้วไปสร้างสูตรที่{" "}
              <a href="/owner/recipes" className="text-brown-800 underline font-medium">หน้าจัดการสูตร</a>{" "}
              แล้วเลือกผูกกับสินค้านี้ได้เลย
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}

/** ข้อมูลสินค้าจริงตาม productModel.ts (เท่าที่ฟอร์มใช้) */
export interface ApiProduct {
  _id: string;
  product_name_th: string;
  product_name_eng: string;
  category_id: string | { _id: string };
  unit_id: string | { _id: string };
  product_price: number;
  yield_per_batch: number | null;
  product_type: ProductType;
  product_stock_quantity: number | null;
  product_description: string | null;
  preparation_heating: string | null;
  preorder_config: PreorderConfigForm2 | null;
  is_visible: boolean;
  product_img: string[];
}

interface PreorderConfigForm2 {
  min_order_qty: number;
  max_order_qty: number;
  lead_time_days: number;
}

function refId(v: string | { _id: string } | null | undefined): string {
  if (!v) return "";
  return typeof v === "string" ? v : v._id;
}

/** แปลงข้อมูลสินค้าจริงจาก API → ฟอร์ม (string ทั้งหมด) สำหรับ prefill หน้าแก้ไข */
export function apiProductToForm(p: ApiProduct): ProductForm {
  return {
    product_name_th: p.product_name_th ?? "",
    product_name_eng: p.product_name_eng ?? "",
    category_id: refId(p.category_id),
    unit_id: refId(p.unit_id),
    product_price: p.product_price != null ? String(p.product_price) : "",
    yield_per_batch: p.yield_per_batch != null ? String(p.yield_per_batch) : "",
    product_type: p.product_type ?? "ready",
    product_stock_quantity: p.product_stock_quantity != null ? String(p.product_stock_quantity) : "",
    product_description: p.product_description ?? "",
    preparation_heating: p.preparation_heating ?? "",
    preorder_config: p.preorder_config
      ? {
          min_order_qty: String(p.preorder_config.min_order_qty ?? ""),
          max_order_qty: String(p.preorder_config.max_order_qty ?? ""),
          lead_time_days: String(p.preorder_config.lead_time_days ?? ""),
        }
      : { min_order_qty: "", max_order_qty: "", lead_time_days: "" },
    is_visible: p.is_visible ?? true,
  };
}

/** แปลงฟอร์ม (string) → payload จริงสำหรับส่งไป API (number/null ตาม schema) */
export function buildProductPayload(form: ProductForm, images: string[]) {
  return {
    product_name_th: form.product_name_th,
    product_name_eng: form.product_name_eng,
    category_id: form.category_id,
    unit_id: form.unit_id,
    product_price: Number(form.product_price) || 0,
    yield_per_batch: form.yield_per_batch ? Number(form.yield_per_batch) : null,
    product_type: form.product_type,
    product_stock_quantity: form.product_type === "ready" ? Number(form.product_stock_quantity) || 0 : null,
    product_description: form.product_description || null,
    preparation_heating: form.preparation_heating || null,
    preorder_config: form.product_type === "preorder" ? {
      min_order_qty: Number(form.preorder_config.min_order_qty) || 1,
      max_order_qty: Number(form.preorder_config.max_order_qty) || 1,
      lead_time_days: Number(form.preorder_config.lead_time_days) || 1,
    } : null,
    is_visible: form.is_visible,
    product_img: images,
  };
}
