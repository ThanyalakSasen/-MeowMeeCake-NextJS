"use client";

import { useState, useEffect, useMemo } from "react";
import dayjs from "dayjs";
import "dayjs/locale/th";
import {
  Button,
  Form,
  Input,
  InputNumber,
  Select,
  DatePicker,
  Switch,
  Upload,
  Table,
  Tag,
  Tooltip,
  Image,
  Popconfirm,
  Divider,
  Progress,
} from "antd";
import { alert } from "@/lib/alert";
import { usePermission } from "@/app/components/PermissionsContext";
import type { ColumnsType } from "antd/es/table";
import type { UploadFile } from "antd/es/upload/interface";
import {
  PlusOutlined,
  DownloadOutlined,
  SaveOutlined,
  PaperClipOutlined,
  EditOutlined,
  DeleteOutlined,
  WarningOutlined,
  ClockCircleOutlined,
} from "@ant-design/icons";
import { exportToCsv, forceText } from "@/lib/exportCsv";

dayjs.locale("th");

// --- Types ---

type PaymentMethod = "เงินสด" | "โอนเงิน" | "บัตรเครดิต" | "QR Code";

type ExpenseCategory =
  | "วัตถุดิบ"
  | "บรรจุภัณฑ์"
  | "ค่าจ้างแรงงาน"
  | "ค่าสาธารณูปโภค"
  | "ค่าเช่า"
  | "ค่าการตลาด"
  | "ค่าซ่อมบำรุง"
  | "อื่นๆ";

interface Expense {
  id: string;
  date: string;
  description: string;
  category: ExpenseCategory;
  amount: number;
  paymentMethod: PaymentMethod;
  vendor: string;
  note: string;
  receiptUrl: string | null;
  isRecurring: boolean;
}

interface RecurringReminder {
  id: string;
  name: string;
  dueDate: string;
  amount: number;
  isUrgent: boolean;
}

interface CategorySummary {
  category: string;
  amount: number;
  color: string;
}

// --- Constants ---

const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  วัตถุดิบ: "#f9a8d4",
  บรรจุภัณฑ์: "#6ee7b7",
  ค่าจ้างแรงงาน: "#c4b5fd",
  ค่าสาธารณูปโภค: "#fcd34d",
  ค่าเช่า: "#93c5fd",
  ค่าการตลาด: "#fca5a5",
  ค่าซ่อมบำรุง: "#fdba74",
  อื่นๆ: "#a5b4fc",
};

const CATEGORY_TAG_COLORS: Record<ExpenseCategory, string> = {
  วัตถุดิบ: "blue",
  บรรจุภัณฑ์: "green",
  ค่าจ้างแรงงาน: "purple",
  ค่าสาธารณูปโภค: "gold",
  ค่าเช่า: "red",
  ค่าการตลาด: "orange",
  ค่าซ่อมบำรุง: "volcano",
  อื่นๆ: "default",
};

// --- API mapping ---

interface RawApiExpense {
  _id: string;
  date: string;
  description: string;
  category: ExpenseCategory;
  amount: number;
  payment_method: PaymentMethod;
  vendor: string;
  note: string;
  receipt_url: string | null;
  is_recurring: boolean;
}

function mapApiExpense(raw: RawApiExpense): Expense {
  return {
    id: raw._id,
    date: dayjs(raw.date).format("YYYY-MM-DD"),
    description: raw.description,
    category: raw.category,
    amount: raw.amount,
    paymentMethod: raw.payment_method,
    vendor: raw.vendor,
    note: raw.note,
    receiptUrl: raw.receipt_url,
    isRecurring: raw.is_recurring,
  };
}

// เดือนล่าสุด 6 เดือน (รวมเดือนปัจจุบัน) ให้เลือกดูย้อนหลัง — คีย์เป็น YYYY-MM ส่วน label แสดงเป็น พ.ศ.
function buildMonthOptions(): { value: string; label: string }[] {
  return Array.from({ length: 6 }, (_, i) => {
    const d = dayjs().subtract(i, "month");
    return { value: d.format("YYYY-MM"), label: `${d.format("MMMM")} ${d.year() + 543}` };
  });
}

// --- Helpers ---

function formatCurrency(amount: number): string {
  return `฿${amount.toLocaleString()}`;
}

// --- Stat Card ---

function StatCard({
  label,
  value,
  sub,
  valueColor,
}: {
  label: string;
  value: string;
  sub: string;
  valueColor?: string;
}) {
  return (
    <div className="bg-white border border-slate-100 rounded-xl px-4 py-3">
      <p className="text-xs text-slate-400 mb-1">{label}</p>
      <p
        className="text-xl font-semibold"
        style={valueColor ? { color: valueColor } : { color: "#1e293b" }}
      >
        {value}
      </p>
      <p className="text-xs text-slate-400 mt-1">{sub}</p>
    </div>
  );
}

// --- Table columns ---

function useColumns(
  onEdit: (r: Expense) => void,
  onDelete: (id: string) => void,
): ColumnsType<Expense> {
  const { update: canUpdate, delete: canDelete } = usePermission("reports");
  return [
    {
      title: "วันที่",
      dataIndex: "date",
      key: "date",
      width: 90,
      render: (v: string) => (
        <span className="text-xs text-slate-600 whitespace-nowrap">
          {dayjs(v).format("D MMM")}
        </span>
      ),
    },
    {
      title: "รายการ",
      dataIndex: "description",
      key: "description",
      render: (v: string, record: Expense) => (
        <div>
          <p className="text-xs font-medium text-brown-800">{v}</p>
          {record.vendor && (
            <p className="text-xs text-slate-400">{record.vendor}</p>
          )}
        </div>
      ),
    },
    {
      title: "หมวดหมู่",
      dataIndex: "category",
      key: "category",
      render: (v: ExpenseCategory) => (
        <Tag
          color={CATEGORY_TAG_COLORS[v]}
          className="!text-xs !py-0 !leading-5"
        >
          {v}
        </Tag>
      ),
    },
    {
      title: "ช่องทาง",
      dataIndex: "paymentMethod",
      key: "paymentMethod",
      render: (v: string) => (
        <span className="text-xs text-slate-500">{v}</span>
      ),
    },
    {
      title: "จำนวน",
      dataIndex: "amount",
      key: "amount",
      align: "right" as const,
      render: (v: number) => (
        <span className="text-xs font-semibold text-red-500">
          -{formatCurrency(v)}
        </span>
      ),
    },
    {
      title: "ใบเสร็จ",
      dataIndex: "receiptUrl",
      key: "receiptUrl",
      align: "center" as const,
      render: (v: string | null) =>
        v ? (
          <Image
            src={v}
            alt="ใบเสร็จ"
            width={40}
            height={40}
            className="!object-cover !rounded"
            preview={{ mask: "ดูรูปใบเสร็จ" }}
          />
        ) : (
          <span className="text-slate-400">-</span>
        ),
    },
    ...((canUpdate || canDelete) ? [{
      title: "",
      key: "actions",
      width: 80,
      render: (_: unknown, record: Expense) => (
        <div className="flex items-center gap-1">
          {canUpdate && (
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              className="!text-slate-400 hover:!text-slate-700"
              onClick={() => onEdit(record)}
              aria-label={`แก้ไข ${record.description}`}
            />
          )}
          {canDelete && (
            <Popconfirm
              title="ลบรายการ?"
              description="รายการนี้จะถูกลบถาวร"
              onConfirm={() => onDelete(record.id)}
              okText="ลบ"
              cancelText="ยกเลิก"
              okButtonProps={{ danger: true }}
            >
              <Button
                type="text"
                size="small"
                icon={<DeleteOutlined />}
                className="!text-slate-400 hover:!text-red-500"
                aria-label={`ลบ ${record.description}`}
              />
            </Popconfirm>
          )}
        </div>
      ),
    }] : []),
  ];
}

// --- Expense Form ---

function ExpenseForm({
  editTarget,
  onSubmit,
  onCancel,
}: {
  editTarget: Expense | null;
  onSubmit: (values: Omit<Expense, "id">) => void;
  onCancel: () => void;
}) {
  const [form] = Form.useForm();
  const [fileList, setFileList] = useState<UploadFile[]>([]);

  const handleSubmit = async () => {
    const values = await form.validateFields();
    onSubmit({
      date: values.date?.format("YYYY-MM-DD") ?? dayjs().format("YYYY-MM-DD"),
      description: values.description,
      category: values.category,
      amount: values.amount,
      paymentMethod: values.paymentMethod ?? "เงินสด",
      vendor: values.vendor ?? "",
      note: values.note ?? "",
      receiptUrl: fileList.length > 0 ? fileList[0].name! : null,
      isRecurring: values.isRecurring ?? false,
    });
    form.resetFields();
    setFileList([]);
  };

  return (
    <div className="bg-white border border-slate-100 rounded-xl overflow-hidden mb-4">
      <div className="px-4 py-3 border-b border-slate-100">
        <p className="text-sm font-semibold text-brown-800">
          {editTarget ? "แก้ไขรายการค่าใช้จ่าย" : "บันทึกรายการค่าใช้จ่าย"}
        </p>
        <p className="text-xs text-slate-400 mt-0.5">
          กรอกข้อมูลค่าใช้จ่ายให้ครบถ้วน
        </p>
      </div>

      <div className="p-4">
        <Form form={form} layout="vertical" size="small">
          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="date"
              label="วันที่"
              initialValue={dayjs()}
              rules={[{ required: true, message: "กรุณาเลือกวันที่" }]}
            >
              <DatePicker
                className="!w-full"
                format="DD/MM/YYYY"
                placeholder="เลือกวันที่"
              />
            </Form.Item>

            <Form.Item
              name="category"
              label="หมวดหมู่ค่าใช้จ่าย"
              rules={[{ required: true, message: "กรุณาเลือกหมวดหมู่" }]}
            >
              <Select
                placeholder="เลือกหมวดหมู่"
                options={(
                  Object.keys(CATEGORY_COLORS) as ExpenseCategory[]
                ).map((c) => ({
                  value: c,
                  label: c,
                }))}
              />
            </Form.Item>
          </div>

          <Form.Item
            name="description"
            label="รายการ / คำอธิบาย"
            rules={[{ required: true, message: "กรุณากรอกรายการ" }]}
          >
            <Input placeholder="เช่น ซื้อแป้งสาลี 20kg, ค่าไฟฟ้าเดือนมิถุนายน" />
          </Form.Item>

          <div className="grid grid-cols-3 gap-3">
            <Form.Item
              name="amount"
              label="จำนวนเงิน (บาท)"
              rules={[{ required: true, message: "กรุณากรอกจำนวน" }]}
            >
              <InputNumber<number>
                className="!w-full"
                min={0}
                placeholder="0.00"
                formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
                parser={(v) => Number(v?.replace(/,/g, "") ?? 0)}
              />
            </Form.Item>

            <Form.Item
              name="paymentMethod"
              label="ช่องทางการชำระ"
              initialValue="เงินสด"
            >
              <Select
                options={[
                  { value: "เงินสด", label: "เงินสด" },
                  { value: "โอนเงิน", label: "โอนเงิน" },
                  { value: "บัตรเครดิต", label: "บัตรเครดิต" },
                  { value: "QR Code", label: "QR Code" },
                ]}
              />
            </Form.Item>

            <Form.Item name="vendor" label="ผู้รับเงิน / ร้านค้า">
              <Input placeholder="เช่น ตลาดสด, ร้านวัสดุ" />
            </Form.Item>
          </div>

          <Form.Item name="note" label="หมายเหตุ">
            <Input.TextArea
              placeholder="รายละเอียดเพิ่มเติม เช่น เลขที่ใบเสร็จ, ชื่อผู้จ่าย..."
              rows={2}
            />
          </Form.Item>

          <Divider className="!my-3" />

          {/* Receipt upload */}
          <Form.Item name="receipt" label="แนบใบเสร็จ / เอกสาร">
            <Upload
              fileList={fileList}
              beforeUpload={(file) => {
                setFileList([
                  { uid: file.uid, name: file.name, status: "done" },
                ]);
                return false;
              }}
              onRemove={() => setFileList([])}
              accept=".jpg,.jpeg,.png,.pdf"
              maxCount={1}
            >
              <Button icon={<PaperClipOutlined />} size="small">
                แนบไฟล์
              </Button>
            </Upload>
            <p className="text-xs text-slate-400 mt-1">
              JPG, PNG, PDF · ไม่เกิน 10MB
            </p>
          </Form.Item>

          <Divider className="!my-3" />

          <Form.Item
            name="isRecurring"
            label="รายจ่ายที่เกิดขึ้นซ้ำ"
            valuePropName="checked"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-700">
                  บันทึกซ้ำอัตโนมัติทุกเดือน
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  เหมาะสำหรับค่าเช่า ค่าไฟ ที่จ่ายประจำ
                </p>
              </div>
              <Switch
                size="small"
                className="!bg-slate-200"
                aria-label="รายจ่ายที่เกิดขึ้นซ้ำ"
              />
            </div>
          </Form.Item>
        </Form>

        <div className="flex items-center justify-end gap-2 mt-2">
          <Button onClick={onCancel} className="!text-xs">
            ยกเลิก
          </Button>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            onClick={handleSubmit}
            className="!bg-brown-800 !border-brown-800 hover:!bg-brown-900 !text-xs"
          >
            บันทึกรายการ
          </Button>
        </div>
      </div>
    </div>
  );
}

// --- Main Page ---

export default function ExpensePage() {
  const { create: canCreate } = usePermission("reports");
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [paidOrders, setPaidOrders] = useState<{ total_amount: number; created_at: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [editTarget, setEditTarget] = useState<Expense | null>(null);
  const [showForm, setShowForm] = useState(true);
  const monthOptions = useMemo(buildMonthOptions, []);
  const [selectedMonth, setSelectedMonth] = useState(monthOptions[0].value);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [expRes, orderRes] = await Promise.all([
          fetch("/api/expenses?limit=200"),
          fetch("/api/orders?limit=200"),
        ]);
        if (!expRes.ok) throw new Error();
        const expJson = await expRes.json();
        if (cancelled) return;
        setExpenses(expJson.data.map(mapApiExpense));
        if (orderRes.ok) {
          const orderJson = await orderRes.json();
          if (!cancelled) {
            setPaidOrders(
              orderJson.data
                .filter((o: { payment_status: string }) => o.payment_status === "paid")
                .map((o: { total_amount: number; created_at: string }) => ({ total_amount: o.total_amount, created_at: o.created_at }))
            );
          }
        }
      } catch {
        if (!cancelled) alert.error("โหลดข้อมูลค่าใช้จ่ายไม่สำเร็จ");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const columns = useColumns(
    (r) => {
      setEditTarget(r);
      setShowForm(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    async (id) => {
      const prev = expenses;
      setExpenses((p) => p.filter((e) => e.id !== id));
      try {
        const res = await fetch(`/api/expenses/${id}`, { method: "DELETE" });
        if (!res.ok) throw new Error();
        alert.success("ลบรายการเรียบร้อยแล้ว");
      } catch {
        setExpenses(prev);
        alert.error("ลบรายการไม่สำเร็จ");
      }
    },
  );

  const handleSubmit = async (values: Omit<Expense, "id">) => {
    const payload = {
      date: values.date,
      description: values.description,
      category: values.category,
      amount: values.amount,
      payment_method: values.paymentMethod,
      vendor: values.vendor,
      note: values.note,
      receipt_url: values.receiptUrl,
      is_recurring: values.isRecurring,
    };
    try {
      const res = editTarget
        ? await fetch(`/api/expenses/${editTarget.id}`, {
            method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
          })
        : await fetch("/api/expenses", {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
          });
      if (!res.ok) throw new Error();
      const json = await res.json();
      const saved = mapApiExpense(json.data);
      setExpenses((prev) =>
        editTarget ? prev.map((e) => (e.id === editTarget.id ? saved : e)) : [saved, ...prev]
      );
      alert.success(editTarget ? "แก้ไขรายการเรียบร้อยแล้ว" : "บันทึกรายการเรียบร้อยแล้ว");
      setEditTarget(null);
      // setShowForm(false);
    } catch {
      alert.error("บันทึกรายการไม่สำเร็จ");
    }
  };

  // --- ข้อมูลที่คำนวณจาก expenses จริง (กรองตามเดือนที่เลือก) ---

  const monthExpenses = useMemo(
    () => expenses.filter((e) => e.date.startsWith(selectedMonth)),
    [expenses, selectedMonth]
  );

  const totalExpense = monthExpenses.reduce((s, e) => s + e.amount, 0);
  const noReceiptCount = monthExpenses.filter((e) => !e.receiptUrl).length;

  const categorySummary: CategorySummary[] = useMemo(() => {
    const byCategory = new Map<string, number>();
    for (const e of monthExpenses) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount);
    return Array.from(byCategory.entries())
      .map(([category, amount]) => ({ category, amount, color: CATEGORY_COLORS[category as ExpenseCategory] }))
      .sort((a, b) => b.amount - a.amount);
  }, [monthExpenses]);

  const topCategory = categorySummary[0];

  const totalIncome = useMemo(
    () => paidOrders.filter((o) => o.created_at?.startsWith(selectedMonth)).reduce((s, o) => s + o.total_amount, 0),
    [paidOrders, selectedMonth]
  );
  const netProfit = totalIncome - totalExpense;

  // รายจ่ายประจำ (isRecurring) — เลื่อนวันครบกำหนดไปเรื่อยๆ ทีละเดือนจนกว่าจะถึงอนาคต
  const recurringReminders: RecurringReminder[] = useMemo(() => {
    const today = dayjs();
    return expenses
      .filter((e) => e.isRecurring)
      .map((e) => {
        let due = dayjs(e.date);
        while (due.isBefore(today, "day")) due = due.add(1, "month");
        return {
          id: e.id,
          name: e.description,
          dueDate: due.format("D MMM"),
          amount: e.amount,
          isUrgent: due.diff(today, "day") <= 7,
        };
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [expenses]);

  // --- Export รายจ่าย (CSV) ของเดือนที่กำลังดูอยู่ ---
  const handleExport = () => {
    if (monthExpenses.length === 0) {
      alert.info("ไม่มีรายการค่าใช้จ่ายให้ Export ในเดือนนี้");
      return;
    }
    const headers = ["วันที่", "รายการ", "หมวดหมู่", "จำนวนเงิน", "วิธีชำระ", "ผู้ขาย/ร้านค้า", "รายจ่ายประจำ", "มีใบเสร็จ", "หมายเหตุ"];
    const rows = monthExpenses.map((e) => [
      forceText(dayjs(e.date).format("DD/MM/YYYY")),
      e.description,
      e.category,
      e.amount,
      e.paymentMethod,
      e.vendor,
      e.isRecurring ? "ใช่" : "ไม่ใช่",
      e.receiptUrl ? "มี" : "ไม่มี",
      e.note,
    ]);
    exportToCsv(`รายจ่าย_${selectedMonth}`, headers, rows);
    alert.success(`Export รายจ่าย ${monthExpenses.length} รายการเรียบร้อยแล้ว`);
  };

  return (
    <>

      {/* ===== Expense Content ===== */}

      {/* Header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">
            บันทึกค่าใช้จ่าย
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            บันทึกและติดตามค่าใช้จ่ายของร้านประจำ{selectedMonth}
          </p>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <Button type="primary" icon={<DownloadOutlined />} className="!bg-brown-800 !border-brown-800 hover:!bg-brown-900 !text-xs !h-8" onClick={handleExport}>
            Export
          </Button>
          {/* {canCreate && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setEditTarget(null);
                setShowForm(true);
              }}
              className="!bg-brown-800 !border-brown-800 hover:!bg-brown-900 !text-xs !h-8"
            >
              บันทึกรายการใหม่
            </Button>
          )} */}
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-4 gap-3 mb-5">
        <StatCard
          label="ค่าใช้จ่ายเดือนนี้"
          value={formatCurrency(totalExpense)}
          sub={`${monthExpenses.length} รายการ`}
          valueColor="#ef4444"
        />
        <StatCard
          label="รายการทั้งหมด"
          value={String(monthExpenses.length)}
          sub="รายการในเดือนนี้"
        />
        <StatCard
          label="หมวดหมู่สูงสุด"
          value={topCategory ? topCategory.category : "—"}
          sub={topCategory ? `${formatCurrency(topCategory.amount)} (${Math.round((topCategory.amount / totalExpense) * 100)}%)` : "ยังไม่มีรายการ"}
        />
        <StatCard
          label="รอแนบใบเสร็จ"
          value={String(noReceiptCount)}
          sub="รายการยังไม่มีเอกสาร"
          valueColor="#b45309"
        />
      </div>

      <div
        className="grid gap-4"
        style={{ gridTemplateColumns: "minmax(0,1fr) 288px" }}
      >
        {/* ── Left column ── */}
        <div>
          {/* Form */}
          {showForm && (canCreate || editTarget) && (
            <ExpenseForm
              editTarget={editTarget}
              onSubmit={handleSubmit}
              onCancel={() => {
                setShowForm(false);
                setEditTarget(null);
              }}
            />
          )}

          {/* {!showForm && canCreate && (
            <div className="mb-4">
              <Button
                icon={<PlusOutlined />}
                onClick={() => setShowForm(true)}
                className="!text-xs"
              >
                เพิ่มรายการค่าใช้จ่าย
              </Button>
            </div>
          )} */}

          {/* Recent table */}
          {/* <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
              <p className="text-sm font-semibold text-brown-800">
                รายการค่าใช้จ่ายล่าสุด
              </p>
              <span className="text-xs text-slate-400 cursor-pointer hover:text-slate-600 transition-colors">
                ดูทั้งหมด →
              </span>
            </div>
            <Table
              columns={columns}
              dataSource={monthExpenses}
              loading={{ spinning: loading, tip: "กำลังโหลดข้อมูล..." }}
              rowKey="id"
              pagination={{ pageSize: 8, size: "small" }}
              size="small"
              className="expense-table"
              scroll={{ x: 600 }}
            />
          </div> */}
        </div>

        {/* ── Right column ── */}
        <div className="flex flex-col gap-3">
          {/* Month selector */}
          <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100">
              <p className="text-sm font-semibold text-brown-800">เลือกเดือน</p>
            </div>
            <div className="px-4 py-3">
              <Select
                className="!w-full"
                size="small"
                value={selectedMonth}
                onChange={setSelectedMonth}
                options={monthOptions}
              />
            </div>
          </div>

          {/* Monthly summary */}
          <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100">
              <p className="text-sm font-semibold text-brown-800">
                สรุปเดือน{monthOptions.find((m) => m.value === selectedMonth)?.label ?? ""}
              </p>
            </div>
            <div className="px-4 py-3 flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="w-2 h-2 rounded-full bg-green-500 inline-block" />
                  รายรับรวม (ออเดอร์ชำระแล้ว)
                </span>
                <span className="text-xs font-semibold text-green-600">
                  {formatCurrency(totalIncome)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="w-2 h-2 rounded-full bg-red-400 inline-block" />
                  รายจ่ายรวม
                </span>
                <span className="text-xs font-semibold text-red-500">
                  {formatCurrency(totalExpense)}
                </span>
              </div>
              <Divider className="!my-1" />
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700">
                  กำไรสุทธิ
                </span>
                <span className={`text-sm font-bold ${netProfit >= 0 ? "text-green-600" : "text-red-500"}`}>
                  {formatCurrency(netProfit)}
                </span>
              </div>
              <div className="text-xs text-slate-400 text-right">
                {totalIncome > 0 ? `อัตรากำไร ${((netProfit / totalIncome) * 100).toFixed(1)}%` : "ยังไม่มีรายรับเดือนนี้"}
              </div>
            </div>
          </div>

          {/* Category breakdown */}
          <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100">
              <p className="text-sm font-semibold text-brown-800">
                ค่าใช้จ่ายแยกตามหมวด
              </p>
            </div>
            <div className="px-4 py-3 flex flex-col gap-2.5">
              {categorySummary.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-2">ยังไม่มีรายการในเดือนนี้</p>
              )}
              {categorySummary.map((cat) => {
                const pct = Math.round((cat.amount / totalExpense) * 100);
                return (
                  <div key={cat.category}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-slate-600">
                        {cat.category}
                      </span>
                      <span className="text-xs font-medium text-slate-700">
                        {formatCurrency(cat.amount)}
                        <span className="text-slate-400 ml-1">({pct}%)</span>
                      </span>
                    </div>
                    <Progress
                      percent={pct}
                      showInfo={false}
                      size="small"
                      strokeColor={cat.color}
                      railColor="#f1f5f9"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recurring reminders */}
          <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100">
              <p className="text-sm font-semibold text-brown-800">
                รายจ่ายประจำที่ใกล้ครบกำหนด
              </p>
            </div>
            <div className="px-4 py-3 flex flex-col gap-2">
              {recurringReminders.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-2">ไม่มีรายจ่ายประจำ</p>
              )}
              {recurringReminders.map((r) => (
                <div
                  key={r.id}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg ${
                    r.isUrgent
                      ? "bg-red-50 border border-red-100"
                      : "bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {r.isUrgent ? (
                      <WarningOutlined className="text-red-400 text-xs" />
                    ) : (
                      <ClockCircleOutlined className="text-slate-400 text-xs" />
                    )}
                    <div>
                      <p className="text-xs font-medium text-brown-800">
                        {r.name}
                      </p>
                      <p className="text-xs text-slate-400">
                        ครบกำหนด {r.dueDate}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold ${r.isUrgent ? "text-red-500" : "text-amber-600"}`}
                  >
                    {formatCurrency(r.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
        {/* Row bottom */}
        <div className="col-span-2">
          {/* Recent table */}
          <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
              <p className="text-sm font-semibold text-brown-800">
                รายการค่าใช้จ่ายล่าสุด
              </p>
              <span className="text-xs text-slate-400 cursor-pointer hover:text-slate-600 transition-colors">
                ดูทั้งหมด →
              </span>
            </div>
            <Table
              columns={columns}
              dataSource={monthExpenses}
              loading={{ spinning: loading, tip: "กำลังโหลดข้อมูล..." }}
              rowKey="id"
              pagination={{ pageSize: 8, size: "small" }}
              size="small"
              className="expense-table"
              scroll={{ x: 600 }}
            />
          </div>
        </div>
      </div>
    </>
  );
}
