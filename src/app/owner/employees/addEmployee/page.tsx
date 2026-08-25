"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { alert } from "@/lib/alert";
import { useRequirePermission } from "@/app/components/PermissionsContext";
import { useStaffRoles } from "../useStaffRoles";

// --- Types ---

type AuthProvider = "local" | "google" | "";
type EmploymentType = "full_time" | "part_time";

interface AddEmployeeForm {
  user_fullname: string;
  email: string;
  password: string;
  auth_provider: AuthProvider;
  role_id: string;
  user_birthdate: string;
  user_phone: string;
  start_working_date: string;
  last_working_date: string;
  employment_type: EmploymentType;
  emp_salary: string;
  part_time_hours: string;
  emp_status: boolean;
  is_active: boolean;
  is_email_verified: boolean;
}

const INITIAL_FORM: AddEmployeeForm = {
  user_fullname: "",
  email: "",
  password: "",
  auth_provider: "local", // หน้านี้ยังไม่มี UI เลือกวิธีเข้าสู่ระบบ — พนักงานที่สร้างจากฝั่ง owner ใช้รหัสผ่านเสมอ
  role_id: "",
  user_birthdate: "",
  user_phone: "",
  start_working_date: "",
  last_working_date: "",
  employment_type: "full_time",
  emp_salary: "",
  part_time_hours: "",
  emp_status: true,
  is_active: true,
  is_email_verified: false,
};

// รหัสผ่านสุ่ม — ตัดตัวอักษรที่หน้าตาคล้ายกัน (I, l, 1, O, 0) ออก กันอ่าน/พิมพ์ผิดตอนบอกพนักงานปากเปล่า
const PASSWORD_CHARSET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%";

function generateRandomPassword(length = 12): string {
  const values = new Uint32Array(length);
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(values);
  } else {
    for (let i = 0; i < length; i++) values[i] = Math.floor(Math.random() * 0xffffffff);
  }
  return Array.from(values, (v) => PASSWORD_CHARSET[v % PASSWORD_CHARSET.length]).join("");
}

// --- Sub-components (ใช้ pattern เดียวกับ products/addProducts) ---

function SectionCard({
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

function FormField({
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

const inputCls =
  "w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs text-brown-800 bg-white outline-none placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-200 transition-all";

const selectCls =
  "w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs text-brown-800 bg-white outline-none cursor-pointer focus:border-slate-400 focus:ring-2 focus:ring-slate-200 transition-all appearance-none bg-[url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%2394a3b8%22%20stroke-width%3D%222%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22/%3E%3C/svg%3E')] bg-no-repeat bg-[right_10px_center] pr-7";

function Toggle({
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

function EyeIcon({ off }: { off?: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      {off ? (
        <>
          <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a18.5 18.5 0 0 1 5.06-5.94M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
          <line x1="1" y1="1" x2="23" y2="23" />
        </>
      ) : (
        <>
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

function ShuffleIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <polyline points="16 3 21 3 21 8" /><line x1="4" y1="20" x2="21" y2="3" />
      <polyline points="21 16 21 21 16 21" /><line x1="15" y1="15" x2="21" y2="21" /><line x1="4" y1="4" x2="9" y2="9" />
    </svg>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
  ariaLabel,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  ariaLabel: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-xs font-medium text-slate-700">{label}</p>
        <p className="text-xs text-slate-400 mt-0.5">{description}</p>
      </div>
      <Toggle checked={checked} onChange={onChange} ariaLabel={ariaLabel} />
    </div>
  );
}

// --- Main Page ---

export default function AddEmployeePage() {
  useRequirePermission("employees", "create");
  const router = useRouter();
  const { roles, rolesLoading, rolesError } = useStaffRoles();

  const [form, setForm] = useState<AddEmployeeForm>(INITIAL_FORM);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const setField = <K extends keyof AddEmployeeForm>(
    key: K,
    value: AddEmployeeForm[K],
  ) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleGeneratePassword = () => {
    setField("password", generateRandomPassword());
    setShowPassword(true); // โชว์รหัสผ่านที่สุ่มได้ทันที ไม่งั้นเจ้าของร้านจะไม่เห็นรหัสที่ต้องไปบอกพนักงาน
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setAvatarPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.user_fullname || !form.email || !form.role_id) {
      alert.error("กรุณากรอกชื่อ-นามสกุล, อีเมล และเลือกตำแหน่งให้ครบ");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_fullname: form.user_fullname,
          email: form.email,
          password: form.password || undefined,
          auth_provider: "local",
          role_id: form.role_id,
          user_birthdate: form.user_birthdate || null,
          user_phone: form.user_phone || null,
          start_working_date: form.start_working_date || null,
          last_working_date: form.last_working_date || null,
          employment_type: form.employment_type,
          emp_salary: form.emp_salary ? Number(form.emp_salary) : null,
          part_time_hours:
            form.employment_type === "part_time" && form.part_time_hours
              ? Number(form.part_time_hours)
              : null,
          emp_status: form.emp_status,
          is_active: form.is_active,
          is_email_verified: form.is_email_verified,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? "บันทึกไม่สำเร็จ");

      alert.success(`เพิ่มพนักงาน "${form.user_fullname}" เรียบร้อยแล้ว`);
      router.push("/owner/employees");
    } catch (err) {
      alert.error(err instanceof Error ? err.message : "เกิดข้อผิดพลาด กรุณาลองใหม่");
    } finally {
      setSubmitting(false);
    }
  };

  const roleLabel =
    roles.find((r) => r._id === form.role_id)?.role_name ?? "ยังไม่ได้เลือก";

  return (
    <>
      {/* ===== Add Employee Content ===== */}

      {/* Page header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">เพิ่มพนักงานใหม่</h1>
          <p className="text-xs text-slate-400 mt-0.5">กรอกข้อมูลพนักงานให้ครบถ้วนก่อนบันทึก</p>
        </div>
        <span className="text-xs text-slate-400 pt-0.5 flex-shrink-0">
          <span className="text-red-500">*</span> จำเป็นต้องกรอก
        </span>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_272px] items-start">

          {/* ── Left column ── */}
          <div>
            {/* ข้อมูลส่วนตัว */}
            <SectionCard title="ข้อมูลส่วนตัว" description="ชื่อ อีเมล และข้อมูลติดต่อ">
              <div className="grid grid-cols-2 gap-2.5">
                <FormField label="ชื่อ-นามสกุล" required>
                  <input
                    type="text"
                    className={inputCls}
                    placeholder="เช่น สมชาย ใจดี"
                    value={form.user_fullname}
                    onChange={(e) => setField("user_fullname", e.target.value)}
                    required
                  />
                </FormField>
                <FormField label="วันเกิด">
                  <input
                    type="date"
                    className={inputCls}
                    value={form.user_birthdate}
                    onChange={(e) => setField("user_birthdate", e.target.value)}
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <FormField label="อีเมล" required hint="ใช้สำหรับเข้าสู่ระบบ">
                  <input
                    type="email"
                    className={inputCls}
                    placeholder="email@meowmee.com"
                    value={form.email}
                    onChange={(e) => setField("email", e.target.value)}
                    required
                  />
                </FormField>
                <FormField label="เบอร์โทรศัพท์">
                  <input
                    type="tel"
                    className={inputCls}
                    placeholder="08x-xxx-xxxx"
                    value={form.user_phone}
                    onChange={(e) => setField("user_phone", e.target.value)}
                  />
                </FormField>
              </div>

              <FormField label="รหัสผ่านเริ่มต้น" hint="พนักงานสามารถเปลี่ยนภายหลังได้">
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <input
                      type={showPassword ? "text" : "password"}
                      className={`${inputCls} pr-8`}
                      placeholder="ตั้งรหัสผ่านชั่วคราว หรือกดสุ่ม"
                      value={form.password}
                      onChange={(e) => setField("password", e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                    >
                      <EyeIcon off={showPassword} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="flex items-center gap-1 px-2.5 py-[7px] text-xs text-slate-600 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 hover:border-slate-300 transition-all flex-shrink-0"
                  >
                    <ShuffleIcon />
                    สุ่มรหัสผ่าน
                  </button>
                </div>
              </FormField>
            </SectionCard>

            {/* ข้อมูลการทำงาน */}
            <SectionCard title="ข้อมูลการทำงาน" description="ตำแหน่ง ประเภทพนักงาน และเงินเดือน">
              <div className="grid grid-cols-2 gap-2.5">
                <FormField
                  label="ตำแหน่ง (Role)"
                  required
                  hint={rolesError ? `โหลดตำแหน่งไม่สำเร็จ: ${rolesError}` : undefined}
                >
                  <select
                    className={selectCls}
                    value={form.role_id}
                    onChange={(e) => setField("role_id", e.target.value)}
                    required
                    disabled={rolesLoading}
                  >
                    <option value="">{rolesLoading ? "กำลังโหลด..." : "เลือกตำแหน่ง"}</option>
                    {roles.map((r) => (
                      <option key={r._id} value={r._id}>{r.role_name}</option>
                    ))}
                  </select>
                </FormField>
                <FormField label="วันที่เริ่มงาน">
                  <input
                    type="date"
                    className={inputCls}
                    value={form.start_working_date}
                    onChange={(e) => setField("start_working_date", e.target.value)}
                  />
                </FormField>
              </div>

              {/* Employment type */}
              <FormField label="ประเภทพนักงาน" required>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { value: "full_time", label: "Full-time", desc: "พนักงานประจำ มีเงินเดือนคงที่" },
                      { value: "part_time", label: "Part-time", desc: "รายชั่วโมง กำหนดชั่วโมงต่อเดือน" },
                    ] as { value: EmploymentType; label: string; desc: string }[]
                  ).map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => setField("employment_type", t.value)}
                      className={`text-left px-3 py-2 border rounded-lg transition-all ${
                        form.employment_type === t.value
                          ? "border-slate-700 bg-slate-50"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <p className={`text-xs font-medium ${form.employment_type === t.value ? "text-brown-800" : "text-slate-700"}`}>
                        {t.label}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">{t.desc}</p>
                    </button>
                  ))}
                </div>
              </FormField>

              {/* Salary fields */}
              {form.employment_type === "full_time" ? (
                <FormField label="เงินเดือน (บาท)">
                  <input
                    type="number"
                    className={inputCls}
                    min={0}
                    placeholder="เช่น 15000"
                    value={form.emp_salary}
                    onChange={(e) => setField("emp_salary", e.target.value)}
                  />
                </FormField>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <FormField label="อัตราต่อชั่วโมง (บาท)">
                    <input
                      type="number"
                      className={inputCls}
                      min={0}
                      placeholder="เช่น 60"
                      value={form.emp_salary}
                      onChange={(e) => setField("emp_salary", e.target.value)}
                    />
                  </FormField>
                  <FormField label="ชั่วโมงต่อเดือน">
                    <input
                      type="number"
                      className={inputCls}
                      min={0}
                      placeholder="เช่น 80"
                      value={form.part_time_hours}
                      onChange={(e) => setField("part_time_hours", e.target.value)}
                    />
                  </FormField>
                </div>
              )}

              <FormField label="วันสิ้นสุดการทำงาน" hint="เว้นว่างหากยังไม่มีกำหนด">
                <input
                  type="date"
                  className={inputCls}
                  value={form.last_working_date}
                  onChange={(e) => setField("last_working_date", e.target.value)}
                />
              </FormField>
            </SectionCard>

            {/* Action buttons */}
            <div className="flex items-center justify-end gap-2 mt-1">
              <button
                type="button"
                className="px-4 py-1.5 text-xs text-slate-500 border border-slate-200 rounded-lg bg-transparent hover:bg-slate-50 hover:text-slate-700 transition-all"
                onClick={() => window.history.back()}
                disabled={submitting}
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-medium text-white bg-brown-800 rounded-lg hover:bg-brown-900 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={submitting}
              >
                {submitting ? "กำลังบันทึก..." : "บันทึกพนักงาน"}
              </button>
            </div>
          </div>

          {/* ── Right column ── */}
          <div className="flex flex-col gap-4">
            {/* รูปโปรไฟล์ */}
            <div className="rounded-xl bg-white border border-slate-100 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100">
                <p className="text-sm font-semibold text-brown-800">รูปโปรไฟล์</p>
              </div>
              <div className="p-4 flex flex-col items-center gap-2.5">
                <label
                  className="w-20 h-20 rounded-full border-2 border-dashed border-slate-200 bg-slate-50 flex items-center justify-center cursor-pointer overflow-hidden hover:border-slate-400 hover:bg-slate-100 transition-all"
                  aria-label="อัปโหลดรูปภาพ"
                >
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="preview" className="w-full h-full object-cover" />
                  ) : (
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-slate-400" aria-hidden="true">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  )}
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    className="hidden"
                    onChange={handleAvatarChange}
                  />
                </label>
                <p className="text-xs text-slate-400 text-center leading-relaxed">
                  คลิกเพื่ออัปโหลดรูป
                  <br />
                  PNG, JPG ขนาดไม่เกิน 2MB
                </p>
              </div>
            </div>

            {/* การตั้งค่าบัญชี */}
            <div className="rounded-xl bg-white border border-slate-100 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100">
                <p className="text-sm font-semibold text-brown-800">การตั้งค่าบัญชี</p>
              </div>
              <div className="p-4 flex flex-col gap-3">
                <ToggleRow
                  label="เปิดใช้งาน"
                  description="บัญชีนี้ใช้งานได้ทันที"
                  checked={form.is_active}
                  onChange={(v) => setField("is_active", v)}
                  ariaLabel="เปิดใช้งานบัญชี"
                />
                <hr className="border-slate-100" />
                <ToggleRow
                  label="ยืนยันอีเมล"
                  description="ส่งลิงก์ยืนยันให้พนักงาน"
                  checked={form.is_email_verified}
                  onChange={(v) => setField("is_email_verified", v)}
                  ariaLabel="ส่งลิงก์ยืนยันอีเมล"
                />
                <hr className="border-slate-100" />
                <ToggleRow
                  label="สถานะการทำงาน"
                  description="พนักงานยังทำงานอยู่ (ยังไม่ลาออก)"
                  checked={form.emp_status}
                  onChange={(v) => setField("emp_status", v)}
                  ariaLabel="สถานะการทำงานปัจจุบัน"
                />
              </div>
            </div>

            {/* สรุป */}
            <div className="rounded-xl bg-white border border-slate-100 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100">
                <p className="text-sm font-semibold text-brown-800">สรุป</p>
              </div>
              <div className="px-4 py-3 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400">ตำแหน่ง</span>
                  <span className="text-xs font-medium text-brown-800">{roleLabel}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400">ประเภท</span>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                    form.employment_type === "full_time"
                      ? "bg-blue-50 text-blue-700"
                      : "bg-amber-50 text-amber-700"
                  }`}>
                    {form.employment_type === "full_time" ? "Full-time" : "Part-time"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400">การเข้าสู่ระบบ</span>
                  <span className="text-xs font-medium text-brown-800">
                    {form.auth_provider === "local"
                      ? "รหัสผ่าน (Local)"
                      : form.auth_provider === "google"
                        ? "Google"
                        : "ยังไม่ได้เลือก"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400">สถานะ</span>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                    form.is_active ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-500"
                  }`}>
                    {form.is_active ? "ใช้งานได้" : "ปิดใช้งาน"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </form>

      {/* ===== End Add Employee Content ===== */}
    </>
  );
}
