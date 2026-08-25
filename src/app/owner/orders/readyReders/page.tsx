"use client";

import { useState } from "react";

import Table, { DataTableAction } from "@/app/components/table"
import OrderStatusStats from "@/app/components/OrderStatusStats"
import { Button, Drawer, Steps, Divider, Tag, Tooltip, Popconfirm } from "antd";
import { DownloadOutlined, EyeOutlined, CloseOutlined, RightOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { alert } from "@/lib/alert";
import { usePermission } from "@/app/components/PermissionsContext";
import type { ColumnsType } from "antd/es/table";
import {
  Order,
  OrderStatus,
  STATUS_CONFIG,
  PAYMENT_STATUS_CONFIG,
  getStatusFlow,
  getNextStatus,
  isFinalStatus,
  formatCurrency,
} from "@/types/orderTypes"
import { exportToCsv, forceText } from "@/lib/exportCsv";

// ==============================================
// คำสั่งซื้อสินค้าพร้อมขาย — ใช้ DataTable component กลาง
// วางที่: app/(owner)/orders/ready/page.tsx
// Flow: รอยืนยัน → กำลังจัดส่ง → สำเร็จ
//
// หมายเหตุ: หน้านี้เป็นหน้ารุ่นเก่าที่ถูกแทนที่ด้วย /owner/orders/manageOrders แล้ว
// (ไม่ได้ผูกไว้ใน sidebar) จึงยังคงใช้ข้อมูลจำลองไว้ตามเดิม ไม่ได้เชื่อมกับ API จริง
// ==============================================

const MOCK_ORDERS: Order[] = [
  { id:"1", orderNo:"#0051", createdAt:"2024-06-19T10:24:00", userId:"u1", customerName:"สมหญิง ใจดี",   customerPhone:"081-234-5678", items:[{name:"เค้กช็อกโกแลตชั้น",qty:1}], type:"ready", totalAmount:320, status:"pending",   paymentStatus:"pending", dueDate:"2024-06-19" },
  { id:"2", orderNo:"#0050", createdAt:"2024-06-19T09:10:00", userId:"u2", customerName:"วิชัย รักเค้ก",  customerPhone:"082-345-6789", items:[{name:"มาการอง",qty:6},{name:"คุกกี้",qty:2}], type:"ready", totalAmount:245, status:"confirmed", paymentStatus:"paid",    dueDate:"2024-06-19" },
  { id:"4", orderNo:"#0048", createdAt:"2024-06-18T14:20:00", userId:"u3", customerName:"ธนพล มีสุข",     customerPhone:"084-567-8901", items:[{name:"บราวนี่",qty:4}],            type:"ready", totalAmount:160, status:"ready",     paymentStatus:"paid",    dueDate:"2024-06-18" },
  { id:"5", orderNo:"#0047", createdAt:"2024-06-18T11:05:00", userId:"u4", customerName:"กานดา สวยงาม",   customerPhone:"085-678-9012", items:[{name:"เค้กสตรอว์เบอร์รี",qty:1}],  type:"ready", totalAmount:420, status:"completed", paymentStatus:"paid",    dueDate:"2024-06-18" },
  { id:"7", orderNo:"#0045", createdAt:"2024-06-17T10:00:00", userId:"u5", customerName:"อนันต์ ดีใจ",    customerPhone:"087-111-2222", items:[{name:"คัพเค้กวานิลลา",qty:6}],     type:"ready", totalAmount:390, status:"cancelled", paymentStatus:"failed",  dueDate:"2024-06-17" },
];
// ==============================================

// --- Order detail drawer ---

function OrderDetailDrawer({ order, open, onClose }: {
  order: Order | null; open: boolean; onClose: () => void;
}) {
  if (!order) return null;
  const flow = getStatusFlow(order.type);
  const currentIdx = flow.indexOf(order.status as never);
  const isCancelled = order.status === "cancelled";

  return (
    <Drawer title={`รายละเอียดออเดอร์ ${order.orderNo}`} open={open} onClose={onClose} size={400}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-blue-50 flex items-center justify-center text-sm font-semibold text-blue-700 flex-shrink-0">
            {order.customerName.slice(0, 2)}
          </div>
          <div>
            <p className="text-sm font-semibold text-brown-800">{order.customerName}</p>
            <p className="text-xs text-slate-400">{order.customerPhone}</p>
          </div>
        </div>

        <Divider className="!my-0" />

        {!isCancelled ? (
          <Steps size="small" current={currentIdx} items={flow.map((s) => ({ title: STATUS_CONFIG[s].label }))} />
        ) : (
          <Tag color="error" className="w-fit">ออเดอร์นี้ถูกยกเลิกแล้ว</Tag>
        )}

        <Divider className="!my-0" />

        <div>
          <p className="text-xs font-medium text-slate-500 mb-2">รายการสินค้า</p>
          <div className="flex flex-col gap-1.5">
            {order.items.map((it, i) => (
              <div key={i} className="flex items-center justify-between text-xs">
                <span className="text-slate-700">{it.name}</span>
                <span className="text-slate-400">x{it.qty}</span>
              </div>
            ))}
          </div>
        </div>

        <Divider className="!my-0" />

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">วันที่สั่ง</span>
            <span className="text-xs font-medium text-slate-700">{dayjs(order.createdAt).format("D MMM YYYY HH:mm")}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">วันที่จัดส่ง</span>
            <span className="text-xs font-medium text-slate-700">{dayjs(order.dueDate).format("D MMM YYYY")}</span>
          </div>
        </div>

        <Divider className="!my-0" />

        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-slate-700">ยอดรวม</span>
          <span className="text-lg font-bold text-brown-800">{formatCurrency(order.totalAmount)}</span>
        </div>
      </div>
    </Drawer>
  );
}

// --- Main Page ---

export default function OrderReadyPage() {
  const { update: canUpdate } = usePermission("orders");
  const [orders, setOrders] = useState<Order[]>(MOCK_ORDERS);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all">("all");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const readyOrders = orders.filter((o) => o.type === "ready");
  const filtered = readyOrders.filter((o) => statusFilter === "all" || o.status === statusFilter);

  const handleAdvance = (order: Order) => {
    const next = getNextStatus(order);
    if (!next) return;
    setOrders((prev) => prev.map((o) => o.id === order.id ? { ...o, status: next } : o));
    alert.success(`อัปเดตสถานะ ${order.orderNo} เป็น "${STATUS_CONFIG[next].label}" แล้ว`);
  };

  const handleCancel = (order: Order) => {
    setOrders((prev) => prev.map((o) => o.id === order.id ? { ...o, status: "cancelled" } : o));
    alert.success(`ยกเลิกออเดอร์ ${order.orderNo} แล้ว`);
  };

  // --- Export ออเดอร์ (CSV) ตามตัวกรองสถานะที่แสดงอยู่บนหน้าจอ ---
  const handleExport = () => {
    if (filtered.length === 0) {
      alert.info("ไม่มีออเดอร์ให้ Export ในตัวกรองนี้");
      return;
    }
    const headers = ["เลขออเดอร์", "วันที่สั่ง", "ลูกค้า", "เบอร์โทร", "รายการสินค้า", "ยอดรวม", "สถานะ", "สถานะการชำระเงิน", "วันที่จัดส่ง"];
    const rows = filtered.map((o) => [
      o.orderNo,
      forceText(dayjs(o.createdAt).format("DD/MM/YYYY HH:mm")),
      o.customerName,
      o.customerPhone,
      o.items.map((it) => `${it.name} x${it.qty}`).join(", "),
      o.totalAmount,
      STATUS_CONFIG[o.status].label,
      PAYMENT_STATUS_CONFIG[o.paymentStatus].label,
      forceText(dayjs(o.dueDate).format("DD/MM/YYYY")),
    ]);
    exportToCsv(`หน้าร้าน${dayjs().format("YYYYMMDD")}`, headers, rows);
    alert.success(`Export คำสั่งซื้อ ${filtered.length} รายการเรียบร้อยแล้ว`);
  };

  // --- Columns สำหรับ DataTable ---
  const columns: ColumnsType<Order> = [
    {
      title: "เลขออเดอร์",
      key: "orderNo",
      width: 110,
      render: (_: unknown, r: Order) => (
        <div>
          <p className="text-xs font-semibold text-brown-800">{r.orderNo}</p>
          <p className="text-xs text-slate-400">{dayjs(r.createdAt).format("D MMM HH:mm")}</p>
        </div>
      ),
    },
    {
      title: "ลูกค้า",
      key: "customer",
      render: (_: unknown, r: Order) => (
        <div className="flex items-center gap-2">
          <div className="w-[26px] h-[26px] rounded-full bg-blue-50 flex items-center justify-center text-xs font-semibold text-blue-700 flex-shrink-0">
            {r.customerName.slice(0, 2)}
          </div>
          <div>
            <p className="text-xs font-medium text-brown-800">{r.customerName}</p>
            <p className="text-xs text-slate-400">{r.customerPhone}</p>
          </div>
        </div>
      ),
    },
    {
      title: "รายการ",
      key: "items",
      render: (_: unknown, r: Order) => (
        <span className="text-xs text-slate-500">
          {r.items.map((it) => `${it.name} x${it.qty}`).join(", ")}
        </span>
      ),
    },
    {
      title: "ยอดรวม",
      dataIndex: "totalAmount",
      key: "totalAmount",
      align: "right" as const,
      width: 90,
      render: (v: number) => <span className="text-xs font-semibold text-brown-800">{formatCurrency(v)}</span>,
    },
    {
      title: "สถานะ",
      key: "status",
      width: 130,
      render: (_: unknown, r: Order) => {
        const cfg = STATUS_CONFIG[r.status];
        const next = getNextStatus(r);
        const final = isFinalStatus(r.status);
        return (
          <div className="flex items-center gap-1">
            <Tag color={cfg.antColor} className="!text-xs !py-0 !leading-5 !m-0">{cfg.label}</Tag>
            {!final && next && canUpdate && (
              <Tooltip title={`เปลี่ยนเป็น ${STATUS_CONFIG[next].label}`}>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); handleAdvance(r); }}
                  className="w-5 h-5 rounded flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                  aria-label={`เปลี่ยนสถานะเป็น ${STATUS_CONFIG[next].label}`}
                >
                  <RightOutlined className="text-xs" />
                </button>
              </Tooltip>
            )}
          </div>
        );
      },
    },
    {
      title: "วันที่จัดส่ง",
      dataIndex: "dueDate",
      key: "dueDate",
      width: 90,
      render: (v: string) => <span className="text-xs text-slate-500 whitespace-nowrap">{dayjs(v).format("D MMM")}</span>,
    },
  ];

  // --- Row actions สำหรับ DataTable ---
  const rowActions: DataTableAction<Order>[] = [
    {
      key: "view",
      icon: <EyeOutlined />,
      tooltip: "ดูรายละเอียด",
      onClick: (r) => { setSelectedOrder(r); setDrawerOpen(true); },
    },
    ...(canUpdate ? [{
      key: "cancel",
      icon: <CloseOutlined />,
      tooltip: "ยกเลิกออเดอร์",
      danger: true,
      hidden: (r: Order) => isFinalStatus(r.status),
      onClick: (r: Order) => handleCancel(r),
    }] : []),
  ];

  return (
    <>

      {/* ===== Order Ready Content ===== */}

      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">หน้าร้าน</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            รายการคำสั่งซื้อสินค้าหน้าร้านทั้งหมด {readyOrders.length} รายการ
          </p>
        </div>
        <Button type="primary" icon={<DownloadOutlined />} className="!bg-brown-800 !border-brown-800 hover:!bg-brown-900 !text-xs !h-8" onClick={handleExport}>Export</Button>
      </div>

      <div className="mb-5">
        <OrderStatusStats orders={readyOrders} type="ready" selected={statusFilter} onSelect={setStatusFilter} />
      </div>

      <Table<Order>
        data={filtered}
        columns={columns}
        searchFields={["orderNo", "customerName"]}
        searchPlaceholder="ค้นหาเลขออเดอร์, ชื่อลูกค้า..."
        rowActions={rowActions}
        selectable
        scrollX={680}
      />

      <OrderDetailDrawer order={selectedOrder} open={drawerOpen} onClose={() => setDrawerOpen(false)} />

    </>
  );
}