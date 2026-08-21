"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Empty, Popconfirm, Button, Spin, message } from "antd";
import { DeleteOutlined } from "@ant-design/icons";
import { useStaffRoles } from "../useStaffRoles";

// --- Types ---

type AuthProvider = "local" | "google";
type EmploymentType = "full_time" | "part_time";

interface EditEmployeeForm {
  user_fullname: string;
  email: string;
  user_birthdate: string;
  user_phone: string;
  user_allergies: string[];
  role_id: string;
  start_working_date: string;
  last_working_date: string;
  employment_type: EmploymentType;
  emp_salary: string;
  part_time_hours: string;
  emp_status: boolean;
  is_active: boolean;
  is_email_verified: boolean;
}

interface EmployeeRecord extends EditEmployeeForm {
  id: string;
  auth_provider: AuthProvider;
  user_img: string | null;
  created_at: string;
  last_login_at: string | null;
}

// รูปร่างข้อมูลดิบที่ได้จาก GET /api/users/:id (field ที่อ่อนไหวถูกกรองออกโดย userController แล้ว)
interface RawApiUser {
  _id: string;
  user_fullname: string;
  email: string;
  user_phone: string | null;
  user_birthdate: string | null;
  user_allergies: string[];
  role_id: string | null;
  start_working_date: string | null;
  last_working_date: string | null;
  employment_type: EmploymentType;
  emp_salary: number | null;
  part_time_hours: number | null;
  emp_status: boolean;
  is_active: boolean;
  is_email_verified: boolean;
  auth_provider: AuthProvider;
  user_img: string | null;
  created_at: string;
  last_login_at: string | null;
}

/** ตัด ISO datetime ให้เหลือแค่ "YYYY-MM-DD" สำหรับ input type="date" */
function toDateInputValue(iso: string | null): string {
  return iso ? iso.slice(0, 10) : "";
}

function toEmployeeRecord(u: RawApiUser): EmployeeRecord {
  return {
    id: u._id,
    user_fullname: u.user_fullname,
    email: u.email,
    user_birthdate: toDateInputValue(u.user_birthdate),
    user_phone: u.user_phone ?? "",
    user_allergies: u.user_allergies ?? [],
    role_id: u.role_id ?? "",
    start_working_date: toDateInputValue(u.start_working_date),
    last_working_date: toDateInputValue(u.last_working_date),
    employment_type: u.employment_type ?? "full_time",
    emp_salary: u.emp_salary != null ? String(u.emp_salary) : "",
    part_time_hours: u.part_time_hours != null ? String(u.part_time_hours) : "",
    emp_status: u.emp_status ?? true,
    is_active: u.is_active ?? true,
    is_email_verified: u.is_email_verified ?? false,
    auth_provider: u.auth_provider ?? "local",
    user_img: u.user_img ?? null,
    created_at: u.created_at ?? "",
    last_login_at: u.last_login_at ?? null,
  };
}

function toEditForm(record: EmployeeRecord): EditEmployeeForm {
  return {
    user_fullname: record.user_fullname,
    email: record.email,
    user_birthdate: record.user_birthdate,
    user_phone: record.user_phone,
    user_allergies: record.user_allergies,
    role_id: record.role_id,
    start_working_date: record.start_working_date,
    last_working_date: record.last_working_date,
    employment_type: record.employment_type,
    emp_salary: record.emp_salary,
    part_time_hours: record.part_time_hours,
    emp_status: record.emp_status,
    is_active: record.is_active,
    is_email_verified: record.is_email_verified,
  };
}

function formatDateTime(value: string | null): string {
  if (!value) return "ยังไม่เคยเข้าสู่ระบบ";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" });
}

function formatDate(value: string): string {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("th-TH", { dateStyle: "medium" });
}

// --- Sub-components (ใช้ pattern เดียวกับ products/addProducts) ---

function SectionCard({
  title,
  description,
  danger,
  children,
}: {
  title: string;
  description?: string;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`rounded-xl bg-white border overflow-hidden mb-4 last:mb-0 ${danger ? "border-red-100" : "border-slate-100"}`}>
      <div className={`px-4 py-3 border-b ${danger ? "border-red-100" : "border-slate-100"}`}>
        <p className="text-sm font-semibold text-slate-800">{title}</p>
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
  "w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-800 bg-white outline-none placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-200 transition-all";

const selectCls =
  "w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-800 bg-white outline-none cursor-pointer focus:border-slate-400 focus:ring-2 focus:ring-slate-200 transition-all appearance-none bg-[url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%2394a3b8%22%20stroke-width%3D%222%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22/%3E%3C/svg%3E')] bg-no-repeat bg-[right_10px_center] pr-7";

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
          checked ? "bg-slate-800 border-slate-800" : "bg-slate-200 border-slate-200"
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

function MetaChip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
      {label} <b className="font-medium text-slate-700">{value}</b>
    </span>
  );
}

function EditEmployeeFallback() {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-24 text-xs text-slate-400">
      <Spin size="large" />
      กำลังโหลดข้อมูลพนักงาน...
    </div>
  );
}

// --- Main content (ใช้ useSearchParams จึงต้องอยู่ใต้ Suspense) ---

function EditEmployeeContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const { roles, rolesLoading, rolesError } = useStaffRoles();

  const [source, setSource] = useState<EmployeeRecord | null>(null);
  const [form, setForm] = useState<EditEmployeeForm | null>(null);
  // resolvedId / notFoundId ติดตามว่าผลลัพธ์ล่าสุดตรงกับ id ปัจจุบันหรือยัง
  // (ใช้แทน status state แยก เพื่อไม่ต้อง setState แบบ sync ทันทีที่ effect เริ่มทำงาน)
  const [resolvedId, setResolvedId] = useState<string | null>(null);
  const [notFoundId, setNotFoundId] = useState<string | null>(null);
  const [allergyInput, setAllergyInput] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [changePassword, setChangePassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    if (!id) {
      setSource(null);
      setForm(null);
      setResolvedId(null);
      setNotFoundId(id);
      return;
    }

    (async () => {
      try {
        const res = await fetch(`/api/users/${id}`);
        const json = await res.json();
        if (cancelled) return;

        if (!res.ok || !json.data) {
          setSource(null);
          setForm(null);
          setResolvedId(null);
          setNotFoundId(id);
          return;
        }

        const found = toEmployeeRecord(json.data as RawApiUser);
        setSource(found);
        setForm(toEditForm(found));
        setAvatarPreview(found.user_img);
        setChangePassword(false);
        setNewPassword("");
        setResolvedId(id);
        setNotFoundId(null);
      } catch {
        if (!cancelled) {
          setSource(null);
          setForm(null);
          setResolvedId(null);
          setNotFoundId(id);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id]);

  const status: "loading" | "notfound" | "ready" =
    resolvedId === id && source && form
      ? "ready"
      : notFoundId === id
        ? "notfound"
        : "loading";

  const setField = <K extends keyof EditEmployeeForm>(
    key: K,
    value: EditEmployeeForm[K],
  ) => setForm((prev) => (prev ? { ...prev, [key]: value } : prev));

  const handleAllergyKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter" || !form) return;
    e.preventDefault();
    const val = allergyInput.trim();
    if (!val || form.user_allergies.includes(val)) return;
    setField("user_allergies", [...form.user_allergies, val]);
    setAllergyInput("");
  };

  const removeAllergy = (tag: string) => {
    if (!form) return;
    setField("user_allergies", form.user_allergies.filter((a) => a !== tag));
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
    if (!form || !source) return;
    if (!form.user_fullname || !form.email || !form.role_id) {
      message.error("กรุณากรอกชื่อ-นามสกุล, อีเมล และเลือกตำแหน่งให้ครบ");
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        user_fullname: form.user_fullname,
        email: form.email,
        role_id: form.role_id,
        user_birthdate: form.user_birthdate || null,
        user_phone: form.user_phone || null,
        user_allergies: form.user_allergies,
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
      };
      // ส่ง password ไปเฉพาะตอนที่ผู้ใช้ตั้งรหัสผ่านใหม่จริงๆ — ไม่งั้นจะไปเขียนทับรหัสผ่านเดิมด้วยค่าว่าง
      if (changePassword && newPassword) {
        payload.password = newPassword;
      }

      const res = await fetch(`/api/users/${source.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? "บันทึกไม่สำเร็จ");

      message.success(`บันทึกการแก้ไขข้อมูลของ "${form.user_fullname}" แล้ว`);
      setChangePassword(false);
      setNewPassword("");
    } catch (err) {
      message.error(err instanceof Error ? err.message : "เกิดข้อผิดพลาด กรุณาลองใหม่");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeactivate = async () => {
    if (!form || !source) return;
    try {
      const res = await fetch(`/api/users/${source.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: false }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? "ปิดใช้งานไม่สำเร็จ");

      setField("is_active", false);
      message.success("ปิดใช้งานบัญชีพนักงานแล้ว");
    } catch (err) {
      message.error(err instanceof Error ? err.message : "เกิดข้อผิดพลาด กรุณาลองใหม่");
    }
  };

  if (status === "loading") return <EditEmployeeFallback />;

  if (status === "notfound" || !form || !source) {
    return (
      <Empty
        description={
          id
            ? `ไม่พบข้อมูลพนักงานรหัส "${id}"`
            : "ไม่พบรหัสพนักงานที่ต้องการแก้ไข กรุณาเลือกพนักงานจากหน้ารายชื่อ"
        }
        className="py-16"
      />
    );
  }

  const roleLabel = roles.find((r) => r._id === form.role_id)?.role_name ?? "ยังไม่ได้เลือก";

  return (
    <>
      {/* ===== Edit Employee Content ===== */}

      {/* Page header */}
      <div className="mb-6 flex items-center justify-between rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <div>
          <h1 className="text-base font-semibold text-slate-800">แก้ไขข้อมูลพนักงาน</h1>
          <p className="text-xs text-slate-400 mt-0.5">{source.user_fullname} · {roleLabel}</p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            <MetaChip label="รหัสพนักงาน" value={`#${source.id}`} />
            <MetaChip label="สมัครเมื่อ" value={formatDate(source.created_at)} />
            <MetaChip label="เข้าสู่ระบบล่าสุด" value={formatDateTime(source.last_login_at)} />
          </div>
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

              <FormField
                label="แพ้อาหาร / วัตถุดิบ"
                hint="พิมพ์แล้วกด Enter เพื่อเพิ่ม เช่น กุ้ง, นมวัว, ถั่ว"
              >
                <div className="w-full min-h-[38px] px-2 py-1.5 border border-slate-200 rounded-lg flex flex-wrap gap-1.5 items-center focus-within:border-slate-400 focus-within:ring-2 focus-within:ring-slate-200 transition-all">
                  {form.user_allergies.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 bg-slate-100 text-slate-700 text-xs px-2 py-0.5 rounded-md"
                    >
                      {tag}
                      <button
                        type="button"
                        aria-label={`ลบ ${tag}`}
                        onClick={() => removeAllergy(tag)}
                        className="text-slate-400 hover:text-red-500 transition-colors"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    className="flex-1 min-w-[80px] text-xs outline-none placeholder:text-slate-400"
                    placeholder={form.user_allergies.length ? "" : "เช่น กุ้ง, นมวัว"}
                    value={allergyInput}
                    onChange={(e) => setAllergyInput(e.target.value)}
                    onKeyDown={handleAllergyKeyDown}
                  />
                </div>
              </FormField>
            </SectionCard>

            {/* ความปลอดภัย */}
            <SectionCard title="ความปลอดภัยบัญชี" description="วิธีเข้าสู่ระบบและรหัสผ่าน">
              <FormField label="วิธีเข้าสู่ระบบ">
                <div className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 text-xs text-slate-700">
                  {source.auth_provider === "google" ? "Google" : "รหัสผ่าน (Local)"}
                </div>
              </FormField>

              {source.auth_provider === "local" ? (
                <>
                  <button
                    type="button"
                    className="text-xs font-medium text-slate-600 hover:text-slate-800 transition-colors text-left w-fit"
                    onClick={() => setChangePassword((v) => !v)}
                  >
                    {changePassword ? "− ยกเลิกการตั้งรหัสผ่านใหม่" : "+ ตั้งรหัสผ่านใหม่"}
                  </button>
                  {changePassword && (
                    <FormField label="รหัสผ่านใหม่" hint="เว้นว่างไว้หากไม่ต้องการเปลี่ยนรหัสผ่าน">
                      <input
                        type="password"
                        className={inputCls}
                        placeholder="ตั้งรหัสผ่านใหม่"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                      />
                    </FormField>
                  )}
                </>
              ) : (
                <p className="text-xs text-slate-400">
                  บัญชีนี้เข้าสู่ระบบผ่าน Google จึงไม่สามารถตั้งรหัสผ่านที่นี่ได้
                </p>
              )}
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
                      <p className={`text-xs font-medium ${form.employment_type === t.value ? "text-slate-800" : "text-slate-700"}`}>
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
                className="px-4 py-1.5 text-xs font-medium text-white bg-slate-800 rounded-lg hover:bg-slate-900 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={submitting}
              >
                {submitting ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
              </button>
            </div>
          </div>

          {/* ── Right column ── */}
          <div className="flex flex-col gap-4">
            {/* รูปโปรไฟล์ */}
            <div className="rounded-xl bg-white border border-slate-100 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100">
                <p className="text-sm font-semibold text-slate-800">รูปโปรไฟล์</p>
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
                  คลิกเพื่อเปลี่ยนรูป
                  <br />
                  PNG, JPG ขนาดไม่เกิน 2MB
                </p>
              </div>
            </div>

            {/* การตั้งค่าบัญชี */}
            <div className="rounded-xl bg-white border border-slate-100 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100">
                <p className="text-sm font-semibold text-slate-800">การตั้งค่าบัญชี</p>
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
                  description="อีเมลของพนักงานได้รับการยืนยันแล้ว"
                  checked={form.is_email_verified}
                  onChange={(v) => setField("is_email_verified", v)}
                  ariaLabel="ยืนยันอีเมลพนักงาน"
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
                <p className="text-sm font-semibold text-slate-800">สรุป</p>
              </div>
              <div className="px-4 py-3 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400">ตำแหน่ง</span>
                  <span className="text-xs font-medium text-slate-800">{roleLabel}</span>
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
                  <span className="text-xs font-medium text-slate-800">
                    {source.auth_provider === "google" ? "Google" : "รหัสผ่าน (Local)"}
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

            {/* โซนอันตราย */}
            <SectionCard title="โซนอันตราย" danger>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-slate-700">ปิดใช้งานบัญชีนี้</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    พนักงานจะเข้าสู่ระบบไม่ได้จนกว่าจะเปิดใช้งานอีกครั้ง
                  </p>
                </div>
                <Popconfirm
                  title="ปิดใช้งานบัญชีพนักงาน?"
                  description={`"${form.user_fullname}" จะไม่สามารถเข้าสู่ระบบได้`}
                  okText="ปิดใช้งาน"
                  cancelText="ยกเลิก"
                  okButtonProps={{ danger: true }}
                  onConfirm={handleDeactivate}
                  disabled={!form.is_active}
                >
                  <Button
                    danger
                    size="small"
                    icon={<DeleteOutlined />}
                    disabled={!form.is_active}
                    className="!text-xs flex-shrink-0"
                  >
                    {form.is_active ? "ปิดใช้งาน" : "ปิดใช้งานแล้ว"}
                  </Button>
                </Popconfirm>
              </div>
            </SectionCard>
          </div>
        </div>
      </form>

      {/* ===== End Edit Employee Content ===== */}
    </>
  );
}

export default function EditEmployeePage() {
  return (
    <Suspense fallback={<EditEmployeeFallback />}>
      <EditEmployeeContent />
    </Suspense>
  );
}
