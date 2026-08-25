"use client";

import { useMemo, useState, useEffect } from "react";
import Table, { DataTableAction } from "@/app/components/table";
import {
  Segmented, Input, InputNumber, Button, Drawer, Divider, Tag, Empty, Popconfirm, Select,
} from "antd";
import {
  SearchOutlined, ShoppingCartOutlined, DeleteOutlined, EyeOutlined, CloseOutlined, TagOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import type { ColumnsType } from "antd/es/table";
import { formatCurrency } from "@/types/orderTypes";
import { calcPromotionDiscount } from "@/lib/promotionChannel";
import { alert } from "@/lib/alert";
import { usePermission } from "@/app/components/PermissionsContext";
import LoadingSpin from "@/app/components/LoadingSpin";

// ==============================================
// คำสั่งซื้อหน้าร้าน (POS) — ขายหน้าร้านแบบรวดเร็ว + ประวัติคำสั่งซื้อวันนี้
// ต่างจาก "จัดการคำสั่งซื้อ" (พร้อมขาย/พรีออเดอร์ทางออนไลน์) ตรงที่ลูกค้าจ่ายและรับสินค้าทันที
// ที่หน้าร้าน จึงไม่ต้องมีขั้นตอนรอจัดส่ง/ตรวจสอบสลิปเหมือนออเดอร์ออนไลน์
//
// เชื่อมกับ backend จริง: การขายหน้าร้าน = สร้าง Order จริง (order_type: "takeaway",
// สถานะ completed+paid ทันทีเพราะลูกค้าจ่ายและรับของที่หน้าเคาน์เตอร์เลย)
// หมายเหตุ: schema ของ Orders ต้องมี user_id เสมอ (ไม่รองรับลูกค้า guest ที่ไม่มีบัญชี)
// จึงผูกกับบัญชี "ลูกค้าหน้าร้าน" เริ่มต้นไว้ก่อนเมื่อไม่ได้ระบุชื่อลูกค้า
// วางที่: app/(owner)/orders/OrderInStore/page.tsx
// ==============================================

// --- Types ---

type PaymentMethod = "cash" | "qr";
type InStoreStatus = "completed" | "cancelled";

const PAYMENT_METHOD_CONFIG: Record<PaymentMethod, { label: string; antColor: string }> = {
  cash: { label: "เงินสด",        antColor: "success"    },
  qr:   { label: "พร้อมเพย์ / QR", antColor: "processing" },
};

const STATUS_CONFIG: Record<InStoreStatus, { label: string; antColor: string }> = {
  completed: { label: "สำเร็จ",  antColor: "success" },
  cancelled: { label: "ยกเลิก",  antColor: "error"   },
};

interface CatalogProduct {
  id: string;
  name: string;
  category: string;
  price: number;
  unit: string;
  emoji: string;
  gradient: [string, string];
  stock: number;
  imageUrl: string | null; // รูปสินค้าจริง — ไม่มีก็ fallback เป็น emoji + gradient เหมือนเดิม
}

interface BundleCartItem {
  productId: string;
  name: string;
  unitPrice: number;
  qty: number; // จำนวนต่อแพ็กเกจ 1 ชุด
}

interface CartLine {
  productId: string; // สินค้า = _id จริง, แพ็กเกจ = `bundle:${bundleId}` (กันชนกับ product _id)
  name: string;
  price: number; // ราคาต่อชุดที่แสดง (ราคาสินค้า หรือราคาแพ็กเกจที่ลดแล้ว)
  unit: string;
  qty: number;
  kind: "product" | "bundle";
  bundleId?: string;
  bundleItems?: BundleCartItem[];
  bundleOriginalPrice?: number; // ราคารวมปกติของสินค้าในแพ็กเกจ 1 ชุด (ก่อนลด)
}

// แพ็กเกจพิเศษที่ยังใช้งานได้ (active + ยังไม่หมดเขต) — ขายที่หน้าร้านได้เหมือนสินค้าปกติ
interface BundleOption {
  id: string;
  name: string;
  tagline: string;
  items: BundleCartItem[];
  originalPrice: number;
  bundlePrice: number;
  gradientFrom: string;
  gradientTo: string;
  soldCount: number;
}

interface InStoreOrderItem {
  name: string;
  qty: number;
  unit: string;
  price: number;
}

interface InStoreOrder {
  id: string;
  orderNo: string;
  createdAt: string;
  customerName: string;
  items: InStoreOrderItem[];
  subtotal: number;
  discount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  status: InStoreStatus;
  cashier: string;
}

// โปรโมชั่นที่ใช้ได้กับ "หน้าร้าน" เท่านั้น (กรองจาก applicable_channels ตอนโหลดข้อมูล)
interface PromotionOption {
  id: string;
  code: string;
  name: string;
  discount_type: "Percentage" | "Amount" | "FreeShipping";
  discount_value: number;
  min_order_amount: number | null;
  max_discount_amount: number | null;
  used_count: number;
}

// ค่าพิเศษของ categoryFilter ที่หมายถึง "กำลังดูแพ็กเกจ" แทนที่จะกรองตามหมวดสินค้าปกติ
const BUNDLE_FILTER_KEY = "__bundles__";

// --- Product picker (ฝั่งซ้าย) ---

function ProductPickerCard({ product, onAdd }: { product: CatalogProduct; onAdd: (p: CatalogProduct) => void }) {
  const outOfStock = product.stock <= 0;
  return (
    <button
      type="button"
      disabled={outOfStock}
      onClick={() => onAdd(product)}
      className={`text-left bg-white border border-slate-100 rounded-xl overflow-hidden transition-all ${
        outOfStock ? "opacity-50 cursor-not-allowed" : "hover:shadow-md hover:border-slate-200 cursor-pointer"
      }`}
    >
      <div className="relative h-40 overflow-hidden">
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center text-2xl"
            style={{ background: `linear-gradient(135deg, ${product.gradient[0]}, ${product.gradient[1]})` }}
            aria-hidden="true"
          >
            {product.emoji}
          </div>
        )}
        <span className="absolute top-1 right-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-white/85 text-slate-500">
          {outOfStock ? "หมดสต็อก" : `เหลือ ${product.stock}`}
        </span>
      </div>
      <div className="px-2.5 py-2">
        <p className="text-xs font-medium text-brown-800 truncate">{product.name}</p>
        <p className="text-xs font-semibold text-slate-700 mt-0.5">
          {formatCurrency(product.price)} <span className="text-[10px] font-normal text-slate-400">/ {product.unit}</span>
        </p>
      </div>
    </button>
  );
}

function BundlePickerCard({ bundle, maxQty, onAdd }: { bundle: BundleOption; maxQty: number; onAdd: (b: BundleOption) => void }) {
  const soldOut = maxQty <= 0;
  const discountPct = bundle.originalPrice > 0
    ? Math.round((1 - bundle.bundlePrice / bundle.originalPrice) * 100)
    : 0;
  return (
    <button
      type="button"
      disabled={soldOut}
      onClick={() => onAdd(bundle)}
      className={`text-left bg-white border border-slate-100 rounded-xl overflow-hidden transition-all ${
        soldOut ? "opacity-50 cursor-not-allowed" : "hover:shadow-md hover:border-slate-200 cursor-pointer"
      }`}
    >
      <div className="relative h-40 overflow-hidden">
        <div
          className="w-full h-full flex items-center justify-center text-2xl"
          style={{ background: `linear-gradient(135deg, ${bundle.gradientFrom}, ${bundle.gradientTo})` }}
          aria-hidden="true"
        >
          🎁
        </div>
        {discountPct > 0 && (
          <span className="absolute top-1 left-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-rose-500 text-white">
            ลด {discountPct}%
          </span>
        )}
        <span className="absolute top-1 right-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-white/85 text-slate-500">
          {soldOut ? "จัดให้ไม่ได้" : `จัดได้อีก ${maxQty}`}
        </span>
      </div>
      <div className="px-2.5 py-2">
        <p className="text-xs font-medium text-brown-800 truncate">{bundle.name}</p>
        <p className="text-xs text-slate-400 truncate">{bundle.items.map((it) => `${it.name} x${it.qty}`).join(", ")}</p>
        <p className="text-xs font-semibold text-slate-700 mt-0.5 flex items-center gap-1.5">
          {formatCurrency(bundle.bundlePrice)}
          {bundle.originalPrice > bundle.bundlePrice && (
            <span className="text-[10px] font-normal text-slate-400 line-through">{formatCurrency(bundle.originalPrice)}</span>
          )}
        </p>
      </div>
    </button>
  );
}

// --- Cart panel (ฝั่งขวา) ---

function CartPanel({
  cart, subtotal, discount, total, customerName, paymentMethod,
  promotions, selectedPromotion, promoDiscount,
  onChangeQty, onRemove, onClear, onChangeDiscount, onChangeCustomerName, onChangePaymentMethod, onChangePromotion, onConfirm,
}: {
  cart: CartLine[];
  subtotal: number;
  discount: number;
  total: number;
  customerName: string;
  paymentMethod: PaymentMethod;
  promotions: PromotionOption[];
  selectedPromotion: PromotionOption | null;
  promoDiscount: number;
  onChangeQty: (productId: string, qty: number) => void;
  onRemove: (productId: string) => void;
  onClear: () => void;
  onChangeDiscount: (v: number) => void;
  onChangeCustomerName: (v: string) => void;
  onChangePaymentMethod: (v: PaymentMethod) => void;
  onChangePromotion: (id: string | null) => void;
  onConfirm: () => void;
}) {
  const { create: canCreate } = usePermission("orders");
  const belowMinOrder = !!selectedPromotion?.min_order_amount && subtotal < selectedPromotion.min_order_amount;
  return (
    <div className="bg-white border border-slate-100 rounded-xl flex flex-col h-fit sticky top-4">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
        <div className="flex items-center gap-1.5">
          <ShoppingCartOutlined className="text-slate-400" />
          <p className="text-sm font-semibold text-brown-800">ตะกร้าสินค้า</p>
          {cart.length > 0 && <Tag className="!m-0 !text-xs">{cart.reduce((s, c) => s + c.qty, 0)} รายการ</Tag>}
        </div>
        {cart.length > 0 && (
          <Button type="text" size="small" className="!text-xs !text-slate-400" onClick={onClear}>ล้างตะกร้า</Button>
        )}
      </div>

      {cart.length === 0 ? (
        <Empty
          description={<span className="text-xs text-slate-400">แตะสินค้าด้านซ้ายเพื่อเพิ่มลงตะกร้า</span>}
          className="py-10"
        />
      ) : (
        <div className="flex flex-col gap-2.5 px-4 py-3 max-h-80 overflow-y-auto">
          {cart.map((c) => (
            <div key={c.productId} className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-brown-800 truncate flex items-center gap-1">
                  {c.kind === "bundle" && <Tag color="magenta" className="!m-0 !text-[10px] !leading-4 !py-0">🎁 แพ็กเกจ</Tag>}
                  <span className="truncate">{c.name}</span>
                </p>
                <p className="text-xs text-slate-400">{formatCurrency(c.price)} / {c.unit}</p>
              </div>
              <InputNumber
                size="small"
                min={1}
                value={c.qty}
                onChange={(v) => onChangeQty(c.productId, v ?? 1)}
                className="!w-16"
              />
              <span className="text-xs font-semibold text-slate-700 w-14 text-right">{formatCurrency(c.price * c.qty)}</span>
              <Button
                type="text" size="small" danger icon={<DeleteOutlined />}
                aria-label={`ลบ ${c.name} ออกจากตะกร้า`}
                onClick={() => onRemove(c.productId)}
              />
            </div>
          ))}
        </div>
      )}

      <Divider className="!my-0" />

      <div className="flex flex-col gap-2 px-4 py-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-slate-400 flex items-center gap-1"><TagOutlined />โปรโมชัน</span>
          <Select
            size="small"
            allowClear
            placeholder="ไม่ใช้โปรโมชัน"
            value={selectedPromotion?.id}
            onChange={(v) => onChangePromotion(v ?? null)}
            options={promotions.map((p) => ({
              value: p.id,
              label: `${p.code}${p.name ? ` — ${p.name}` : ""}`,
            }))}
            notFoundContent={<span className="text-xs text-slate-400">ไม่มีโปรโมชันที่ใช้กับหน้าร้านได้ตอนนี้</span>}
          />
          {selectedPromotion && belowMinOrder && (
            <span className="text-xs text-amber-600">
              ยอดยังไม่ถึงขั้นต่ำ ฿{selectedPromotion.min_order_amount?.toLocaleString()} — ยังไม่ได้รับส่วนลด
            </span>
          )}
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-400">ยอดรวมสินค้า</span>
          <span className="text-xs font-medium text-slate-700">{formatCurrency(subtotal)}</span>
        </div>
        {promoDiscount > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">ส่วนลดโปรโมชัน</span>
            <span className="text-xs font-medium text-green-600">-{formatCurrency(promoDiscount)}</span>
          </div>
        )}
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-400">ส่วนลดเพิ่มเติม</span>
          <InputNumber
            size="small"
            min={0}
            max={subtotal}
            value={discount}
            onChange={(v) => onChangeDiscount(v ?? 0)}
            prefix="฿"
            className="!w-24"
          />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-slate-700">ยอดชำระ</span>
          <span className="text-lg font-bold text-brown-800">{formatCurrency(total)}</span>
        </div>
      </div>

      <Divider className="!my-0" />

      <div className="flex flex-col gap-2.5 px-4 py-3">
        <Input
          size="small"
          placeholder="ชื่อลูกค้า (ไม่ระบุก็ได้)"
          value={customerName}
          onChange={(e) => onChangeCustomerName(e.target.value)}
        />
        <Segmented
          size="small"
          block
          value={paymentMethod}
          onChange={(v) => onChangePaymentMethod(v as PaymentMethod)}
          options={(Object.keys(PAYMENT_METHOD_CONFIG) as PaymentMethod[]).map((m) => ({
            label: PAYMENT_METHOD_CONFIG[m].label, value: m,
          }))}
        />
        {canCreate ? (
          <Button
            type="primary"
            disabled={cart.length === 0}
            className="!h-9 !bg-brown-800 !border-brown-800 hover:!bg-brown-900 disabled:!bg-slate-200"
            onClick={onConfirm}
          >
            ยืนยันคำสั่งซื้อ · {formatCurrency(total)}
          </Button>
        ) : (
          <p className="text-xs text-slate-400 text-center">คุณไม่มีสิทธิ์สร้างออเดอร์ — ติดต่อเจ้าของร้าน</p>
        )}
      </div>
    </div>
  );
}

// --- Order detail drawer (ประวัติ) ---

function OrderDetailDrawer({ order, open, onClose, onCancel }: {
  order: InStoreOrder | null; open: boolean; onClose: () => void; onCancel: (order: InStoreOrder) => void;
}) {
  const { update: canUpdate } = usePermission("orders");
  if (!order) return null;
  return (
    <Drawer title={`รายละเอียดออเดอร์ ${order.orderNo}`} open={open} onClose={onClose} size={380}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-brown-800">{order.customerName}</p>
            <p className="text-xs text-slate-400">{dayjs(order.createdAt).format("D MMM YYYY HH:mm")}</p>
          </div>
          <Tag color={STATUS_CONFIG[order.status].antColor} className="!m-0">{STATUS_CONFIG[order.status].label}</Tag>
        </div>

        <Divider className="!my-0" />

        <div>
          <p className="text-xs font-medium text-slate-500 mb-2">รายการสินค้า</p>
          <div className="flex flex-col gap-1.5">
            {order.items.map((it, i) => (
              <div key={i} className="flex items-center justify-between text-xs">
                <span className="text-slate-700">{it.name} x{it.qty}</span>
                <span className="text-slate-500">{formatCurrency(it.price * it.qty)}</span>
              </div>
            ))}
          </div>
        </div>

        <Divider className="!my-0" />

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">ยอดรวมสินค้า</span>
            <span className="text-xs font-medium text-slate-700">{formatCurrency(order.subtotal)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">ส่วนลด</span>
            <span className="text-xs font-medium text-slate-700">-{formatCurrency(order.discount)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">การชำระเงิน</span>
            <Tag color={PAYMENT_METHOD_CONFIG[order.paymentMethod].antColor} className="!text-xs !py-0 !leading-5 !m-0">
              {PAYMENT_METHOD_CONFIG[order.paymentMethod].label}
            </Tag>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">พนักงานขาย</span>
            <span className="text-xs font-medium text-slate-700">{order.cashier}</span>
          </div>
        </div>

        <Divider className="!my-0" />

        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-slate-700">ยอดชำระ</span>
          <span className="text-lg font-bold text-brown-800">{formatCurrency(order.totalAmount)}</span>
        </div>

        {order.status !== "cancelled" && canUpdate && (
          <Popconfirm
            title="ยกเลิกออเดอร์นี้?"
            description="สต็อกสินค้าที่ตัดไปจะถูกคืนกลับให้อัตโนมัติ"
            okText="ยกเลิกออเดอร์" okType="danger" cancelText="ปิด"
            onConfirm={() => onCancel(order)}
          >
            <Button danger className="!h-9">ยกเลิกออเดอร์ / คืนเงิน</Button>
          </Popconfirm>
        )}
      </div>
    </Drawer>
  );
}

// --- Main page ---

export default function OrderInStorePage() {
  const { update: canUpdateOrders } = usePermission("orders");
  const [activeTab, setActiveTab] = useState<"pos" | "history">("pos");
  const [loading, setLoading] = useState(true);

  // ฝั่งขาย (POS)
  const [catalog, setCatalog] = useState<CatalogProduct[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discount, setDiscount] = useState(0);
  const [customerName, setCustomerName] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [productSearch, setProductSearch] = useState("");
  const [promotions, setPromotions] = useState<PromotionOption[]>([]);
  const [selectedPromotionId, setSelectedPromotionId] = useState<string | null>(null);
  const [bundles, setBundles] = useState<BundleOption[]>([]);

  // ประวัติคำสั่งซื้อ
  const [orders, setOrders] = useState<InStoreOrder[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const selectedOrder = orders.find((o) => o.id === selectedOrderId) ?? null;

  // ผู้ใช้ที่จะผูกกับออเดอร์เมื่อไม่ได้ระบุชื่อลูกค้า (schema บังคับต้องมี user_id เสมอ)
  const [walkInUserId, setWalkInUserId] = useState<string | null>(null);


  // โหลดข้อมูลทั้งหน้าด้วย API เดียว — เดิมยิง 9 เส้นพร้อมกัน (products, product-categories,
  // orders, order-items, payments, users, roles, promotions, bundles) ทำให้หน้าโหลดช้าเพราะรอ
  // round-trip ครบทั้ง 9 เส้น ย้าย join/กรองทั้งหมดไปทำฝั่ง server แล้ว (ดู
  // src/app/api/reports/order-in-store/route.ts) เหลือแค่ fetch เดียวได้ข้อมูลที่พร้อมใช้เลย
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/reports/order-in-store");
        if (!res.ok) throw new Error();
        const json = await res.json();
        if (cancelled) return;
        setCatalog(json.data.catalog);
        setOrders(json.data.orders);
        setPromotions(json.data.promotions);
        setBundles(json.data.bundles);
        setWalkInUserId(json.data.walkInUserId);
      } catch {
        if (!cancelled) alert.error("โหลดข้อมูลไม่สำเร็จ");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // โหลดรูปสินค้าทีละชิ้นแบบ background หลังรายการหลัก (ที่ตัด product_img ออกแล้ว) โหลดเสร็จ
  // กันหน้าขายหน้าร้านโหลดช้าตอนมีสินค้าเยอะ — การ์ดแสดง emoji placeholder ไปก่อนแล้วค่อยสลับเป็นรูปจริงทีละใบ
  // (imageUrl เป็น null ได้ทั้งจาก "ยังไม่โหลด" กับ "ไม่มีรูปจริง" — fetch ซ้ำของตัวหลังไม่มีผลเสีย แค่เสียคำขอ 1 ครั้งเปล่าๆ)
  useEffect(() => {
    let cancelled = false;
    const pending = catalog.filter((p) => p.imageUrl === null);
    if (pending.length === 0) return;
    (async () => {
      await Promise.all(
        pending.map(async (p) => {
          try {
            const res = await fetch(`/api/products/${p.id}`);
            if (!res.ok || cancelled) return;
            const json = await res.json();
            const img = json.data?.product_img?.[0] as string | undefined;
            if (img && !cancelled) {
              setCatalog((prev) => prev.map((x) => (x.id === p.id ? { ...x, imageUrl: img } : x)));
            }
          } catch {
            // เงียบไว้ — แค่รูปนี้ยังไม่ขึ้น ไม่กระทบข้อมูลอื่น
          }
        })
      );
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog.length]);

  const categories = useMemo(
    () => ["all", ...Array.from(new Set(catalog.map((p) => p.category)))],
    [catalog]
  );

  const filteredCatalog = catalog.filter((p) =>
    (categoryFilter === "all" || p.category === categoryFilter) &&
    (!productSearch || p.name.toLowerCase().includes(productSearch.toLowerCase()))
  );

  const subtotal = cart.reduce((s, c) => s + c.price * c.qty, 0);
  const selectedPromotion = promotions.find((p) => p.id === selectedPromotionId) ?? null;
  const promoDiscount = selectedPromotion ? calcPromotionDiscount(selectedPromotion, subtotal) : 0;
  const total = Math.max(subtotal - promoDiscount - discount, 0);

  const activeOrders = orders.filter((o) => o.status !== "cancelled");
  const todaySales = activeOrders.reduce((s, o) => s + o.totalAmount, 0);
  const cancelledCount = orders.length - activeOrders.length;

  // --- Cart actions ---

  // จำนวนแพ็กเกจสูงสุดที่ยังจัดได้จริง — จำกัดด้วยสินค้าใต้แพ็กเกจที่มีสต็อกน้อยที่สุด
  const maxBundleQty = (bundle: BundleOption): number => {
    if (bundle.items.length === 0) return 0;
    return Math.min(...bundle.items.map((it) => {
      const stock = catalog.find((p) => p.id === it.productId)?.stock ?? 0;
      return Math.floor(stock / it.qty);
    }));
  };

  const addToCart = (product: CatalogProduct) => {
    const inCart = cart.find((c) => c.productId === product.id && c.kind === "product")?.qty ?? 0;
    if (inCart >= product.stock) {
      alert.warning(`สินค้า "${product.name}" มีไม่พอ (เหลือ ${product.stock} ${product.unit})`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === product.id && c.kind === "product");
      if (existing) {
        return prev.map((c) => c === existing ? { ...c, qty: c.qty + 1 } : c);
      }
      return [...prev, { productId: product.id, name: product.name, price: product.price, unit: product.unit, qty: 1, kind: "product" }];
    });
  };

  const addBundleToCart = (bundle: BundleOption) => {
    const key = `bundle:${bundle.id}`;
    const inCart = cart.find((c) => c.productId === key)?.qty ?? 0;
    const max = maxBundleQty(bundle);
    if (inCart >= max) {
      alert.warning(`แพ็กเกจ "${bundle.name}" จัดให้ไม่ได้อีก (สินค้าบางรายการในแพ็กเกจเหลือไม่พอ)`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === key);
      if (existing) {
        return prev.map((c) => c === existing ? { ...c, qty: c.qty + 1 } : c);
      }
      return [...prev, {
        productId: key, name: bundle.name, price: bundle.bundlePrice, unit: "แพ็กเกจ", qty: 1,
        kind: "bundle", bundleId: bundle.id, bundleItems: bundle.items, bundleOriginalPrice: bundle.originalPrice,
      }];
    });
  };

  const changeQty = (productId: string, qty: number) => {
    const line = cart.find((c) => c.productId === productId);
    let max = qty;
    if (line?.kind === "bundle") {
      const bundle = bundles.find((b) => b.id === line.bundleId);
      if (bundle) max = maxBundleQty(bundle);
    } else {
      max = catalog.find((p) => p.id === productId)?.stock ?? qty;
    }
    const clamped = Math.min(Math.max(qty, 1), max);
    setCart((prev) => prev.map((c) => c.productId === productId ? { ...c, qty: clamped } : c));
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((c) => c.productId !== productId));
  };

  const clearCart = () => {
    setCart([]);
    setDiscount(0);
    setCustomerName("");
    setPaymentMethod("cash");
    setSelectedPromotionId(null);
  };

  const confirmOrder = async () => {
    if (cart.length === 0) return;
    if (!walkInUserId) {
      alert.error("ไม่พบบัญชีผู้ใช้สำหรับผูกกับออเดอร์ กรุณาลองใหม่");
      return;
    }

    const name = customerName.trim() || "ลูกค้าหน้าร้าน";

    // กระจายรายการ "แพ็กเกจ" ในตะกร้าให้เป็นรายการสินค้าจริงแต่ละชิ้น เพื่อให้การตัดสต็อก/
    // รายงานยอดขายอ้างอิงกับสินค้าจริงเสมอ — ราคาต่อชิ้นจะลดตามสัดส่วนราคาแพ็กเกจ (ratio)
    // เทียบกับราคารวมปกติของแพ็กเกจ เพื่อให้ผลรวมราคาที่บันทึกเท่ากับยอดที่ลูกค้าจ่ายจริงเป๊ะๆ
    const expandedItems: { productId: string; name: string; qty: number; unit: string; unitPrice: number }[] = [];
    for (const c of cart) {
      if (c.kind === "bundle" && c.bundleItems) {
        const ratio = c.bundleOriginalPrice ? c.price / c.bundleOriginalPrice : 1;
        for (const it of c.bundleItems) {
          expandedItems.push({
            productId: it.productId, name: it.name, unit: "ชิ้น",
            qty: it.qty * c.qty,
            unitPrice: Math.round(it.unitPrice * ratio * 100) / 100,
          });
        }
      } else {
        expandedItems.push({ productId: c.productId, name: c.name, qty: c.qty, unit: c.unit, unitPrice: c.price });
      }
    }
    // รวมจำนวนที่ต้องตัดสต็อกต่อสินค้าจริง 1 ครั้ง (สินค้าตัวเดียวกันอาจโผล่ได้หลายรายการ
    // ถ้าถูกหยิบตรงๆ พร้อมกับอยู่ในแพ็กเกจด้วย หรืออยู่ในหลายแพ็กเกจ)
    const stockDeductions = new Map<string, number>();
    for (const it of expandedItems) {
      stockDeductions.set(it.productId, (stockDeductions.get(it.productId) ?? 0) + it.qty);
    }
    const bundleLines = cart.filter((c) => c.kind === "bundle" && c.bundleId);

    try {
      // เลขออเดอร์อาจชนกับออเดอร์เก่าที่ถูกลบไปแล้ว (deleted_at) แต่ยังจองเลขไว้ใน DB อยู่
      // (unique index ไม่ได้มองข้าม soft-delete) — ถ้าเจอเลขซ้ำให้ขยับเลขแล้วลองใหม่ไม่กี่ครั้ง
      let orderId = "";
      let orderNo = "";
      let lastErrText = "";
      for (let attempt = 0; attempt < 5; attempt++) {
        const nextSeq = orders.length + 1 + attempt;
        orderNo = `POS-${String(nextSeq).padStart(4, "0")}`;
        const orderRes = await fetch("/api/orders", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            order_no: orderNo, user_id: walkInUserId, order_type: "takeaway",
            order_status: "completed", payment_status: "paid",
            delivery_address: { recipient_name: name, recipient_phone: "-", house_no: "-", sub_district: "-", district: "-", province: "-", zip_code: "-" },
            subtotal, discount_amount: promoDiscount + discount, delivery_fee: 0, total_amount: total,
            promotion_id: selectedPromotionId,
          }),
        });
        if (orderRes.ok) {
          const orderJson = await orderRes.json();
          orderId = orderJson.data._id;
          break;
        }
        lastErrText = await orderRes.text().catch(() => "");
        if (!lastErrText.includes("duplicate key") || !lastErrText.includes("order_no")) throw new Error();
      }
      if (!orderId) throw new Error();

      // นับจำนวนครั้งที่ใช้โปรโมชันนี้เพิ่มขึ้น 1
      if (selectedPromotion) {
        await fetch(`/api/promotions/${selectedPromotion.id}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ used_count: selectedPromotion.used_count + 1 }),
        }).catch(() => {});
      }

      await Promise.all(expandedItems.map((it) =>
        fetch("/api/order-items", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            order_id: orderId, product_id: it.productId,
            product_snapshot: { product_name_th: it.name, product_name_eng: it.name },
            quantity: it.qty, unit_price: it.unitPrice, total_price: it.unitPrice * it.qty,
          }),
        })
      ));

      // นับจำนวนแพ็กเกจที่ขายไปเพิ่มในแต่ละแพ็กเกจที่ถูกใช้
      await Promise.all(bundleLines.map((c) => {
        const bundle = bundles.find((b) => b.id === c.bundleId);
        if (!bundle) return Promise.resolve();
        return fetch(`/api/bundles/${bundle.id}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sold_count: bundle.soldCount + c.qty }),
        }).catch(() => {});
      }));

      await fetch("/api/payments", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: orderId, user_id: walkInUserId, amount: total, status: "paid",
          promptpay_ref: paymentMethod === "qr" ? `POS${Date.now() % 1000000}` : null,
          verified_by: walkInUserId, verified_at: dayjs().format(),
        }),
      });

      // ตัดสต็อกสินค้าจริงตามจำนวนที่ขายไปจริงในฐานข้อมูล (รวมสินค้าที่อยู่ในแพ็กเกจด้วยแล้ว)
      await Promise.all(Array.from(stockDeductions.entries()).map(([productId, qty]) => {
        const product = catalog.find((p) => p.id === productId);
        if (!product) return Promise.resolve();
        return fetch(`/api/products/${productId}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ product_stock_quantity: Math.max(product.stock - qty, 0) }),
        });
      }));

      setOrders((prev) => [{
        id: orderId, orderNo, createdAt: dayjs().format(), customerName: name,
        items: expandedItems.map((it) => ({ name: it.name, qty: it.qty, unit: it.unit, price: it.unitPrice })),
        subtotal, discount, totalAmount: total, paymentMethod, status: "completed", cashier: "พนักงานขาย",
      }, ...prev]);
      setCatalog((prev) => prev.map((p) => {
        const qty = stockDeductions.get(p.id) ?? 0;
        return qty > 0 ? { ...p, stock: Math.max(p.stock - qty, 0) } : p;
      }));
      setBundles((prev) => prev.map((b) => {
        const line = bundleLines.find((c) => c.bundleId === b.id);
        return line ? { ...b, soldCount: b.soldCount + line.qty } : b;
      }));
      clearCart();
      alert.success(`บันทึกคำสั่งซื้อ ${orderNo} แล้ว ยอดชำระ ${formatCurrency(total)}`);
    } catch {
      alert.error("บันทึกคำสั่งซื้อไม่สำเร็จ");
    }
  };

  // --- History actions ---

  const cancelOrder = async (order: InStoreOrder) => {
    const prevOrders = orders;
    const prevCatalog = catalog;
    // รวมจำนวนต่อชื่อสินค้าก่อนคืนสต็อก — ออเดอร์จากแพ็กเกจอาจมีสินค้าชื่อเดียวกันซ้ำหลายรายการ
    // (เช่น หยิบตรงๆ พร้อมกับอยู่ในแพ็กเกจ หรืออยู่ในหลายแพ็กเกจพร้อมกัน)
    const restoreByName = new Map<string, number>();
    for (const it of order.items) {
      restoreByName.set(it.name, (restoreByName.get(it.name) ?? 0) + it.qty);
    }
    setOrders((prev) => prev.map((o) => o.id === order.id ? { ...o, status: "cancelled" } : o));
    setCatalog((prev) => prev.map((p) => {
      const qty = restoreByName.get(p.name) ?? 0;
      return qty > 0 ? { ...p, stock: p.stock + qty } : p;
    }));
    setDrawerOpen(false);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_status: "cancelled", payment_status: "refunded" }),
      });
      if (!res.ok) throw new Error();
      // คืนสต็อกสินค้าที่เคยตัดไปตอนขายกลับเข้าฐานข้อมูลจริง
      await Promise.all(Array.from(restoreByName.entries()).map(([name, qty]) => {
        const product = catalog.find((p) => p.name === name);
        if (!product) return Promise.resolve();
        return fetch(`/api/products/${product.id}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ product_stock_quantity: product.stock + qty }),
        });
      }));
      alert.success(`ยกเลิกออเดอร์ ${order.orderNo} แล้ว`);
    } catch {
      setOrders(prevOrders);
      setCatalog(prevCatalog);
      alert.error("ยกเลิกออเดอร์ไม่สำเร็จ");
    }
  };

  const columns: ColumnsType<InStoreOrder> = [
    {
      title: "เลขออเดอร์",
      key: "orderNo",
      width: 130,
      render: (_: unknown, r: InStoreOrder) => (
        <div>
          <p className="text-xs font-semibold text-brown-800">{r.orderNo}</p>
          <p className="text-xs text-slate-400">{dayjs(r.createdAt).format("D MMM HH:mm")}</p>
        </div>
      ),
    },
    { title: "ลูกค้า", dataIndex: "customerName", key: "customerName",
      render: (v: string) => <span className="text-xs text-slate-700">{v}</span> },
    {
      title: "รายการ",
      key: "items",
      render: (_: unknown, r: InStoreOrder) => (
        <span className="text-xs text-slate-500">{r.items.map((it) => `${it.name} x${it.qty}`).join(", ")}</span>
      ),
    },
    {
      title: "ยอดชำระ", dataIndex: "totalAmount", key: "totalAmount", align: "right" as const, width: 90,
      render: (v: number) => <span className="text-xs font-semibold text-brown-800">{formatCurrency(v)}</span>,
    },
    {
      title: "การชำระเงิน", key: "paymentMethod", width: 130,
      render: (_: unknown, r: InStoreOrder) => (
        <Tag color={PAYMENT_METHOD_CONFIG[r.paymentMethod].antColor} className="!text-xs !py-0 !leading-5 !m-0">
          {PAYMENT_METHOD_CONFIG[r.paymentMethod].label}
        </Tag>
      ),
    },
    {
      title: "สถานะ", key: "status", width: 90,
      render: (_: unknown, r: InStoreOrder) => (
        <Tag color={STATUS_CONFIG[r.status].antColor} className="!text-xs !py-0 !leading-5 !m-0">
          {STATUS_CONFIG[r.status].label}
        </Tag>
      ),
    },
    { title: "พนักงานขาย", dataIndex: "cashier", key: "cashier", width: 110,
      render: (v: string) => <span className="text-xs text-slate-500">{v}</span> },
  ];

  const rowActions: DataTableAction<InStoreOrder>[] = [
    { key: "view", icon: <EyeOutlined />, tooltip: "ดูรายละเอียด",
      onClick: (r) => { setSelectedOrderId(r.id); setDrawerOpen(true); } },
    ...(canUpdateOrders ? [{ key: "cancel", icon: <CloseOutlined />, tooltip: "ยกเลิกออเดอร์", danger: true,
      hidden: (r: InStoreOrder) => r.status === "cancelled", onClick: (r: InStoreOrder) => cancelOrder(r) }] : []),
  ];

  return (
    <>

      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">คำสั่งซื้อหน้าร้าน</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            ขายหน้าร้านแบบรวดเร็ว ลูกค้าชำระเงินและรับสินค้าได้ทันที
          </p>
        </div>
      </div>

      {/* แถวเดียวกับช่องค้นหาสินค้า — Segmented อยู่เสมอไม่ว่าจะแท็บไหน ส่วนช่องค้นหา/หมวดหมู่โชว์เฉพาะแท็บขายหน้าร้าน */}
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        <Segmented
          size="middle"
          value={activeTab}
          onChange={(v) => setActiveTab(v as "pos" | "history")}
          options={[
            { label: "ขายหน้าร้าน", value: "pos" },
            { label: `ประวัติวันนี้ (${orders.length})`, value: "history" },
          ]}
          className="[&_.ant-segmented-item-selected]:!bg-brown-800 [&_.ant-segmented-item-selected_.ant-segmented-item-label]:!text-white"
        />
        {activeTab === "pos" && (
          <>
            <Input
              size="middle"
              placeholder="ค้นหาสินค้า..."
              prefix={<SearchOutlined className="text-slate-300" />}
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              className="!w-56"
              allowClear
            />
            <div className="flex items-center gap-1.5 flex-wrap">
              {bundles.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCategoryFilter(BUNDLE_FILTER_KEY)}
                  className={`text-xs px-3 py-1.5 rounded-full border transition-colors flex items-center gap-1 ${
                    categoryFilter === BUNDLE_FILTER_KEY
                      ? "bg-rose-500 border-rose-500 text-white"
                      : "bg-white border-rose-200 text-rose-500 hover:border-rose-300"
                  }`}
                >
                  🎁 แพ็กเกจ
                </button>
              )}
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategoryFilter(c)}
                  className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                    categoryFilter === c
                      ? "bg-brown-800 border-brown-800 text-white"
                      : "bg-white border-slate-200 text-slate-500 hover:border-slate-300"
                  }`}
                >
                  {c === "all" ? "ทั้งหมด" : c}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {loading ? (
        <LoadingSpin />
      ) : activeTab === "pos" ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4 items-start">
          {/* ฝั่งซ้าย: เลือกสินค้า */}
          <div>
            {categoryFilter === BUNDLE_FILTER_KEY ? (
              bundles.length === 0 ? (
                <div className="bg-white border border-slate-100 rounded-xl">
                  <Empty description="ยังไม่มีแพ็กเกจที่เปิดขาย" className="py-12" />
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-3 gap-3">
                  {bundles.map((b) => (
                    <BundlePickerCard key={b.id} bundle={b} maxQty={maxBundleQty(b)} onAdd={addBundleToCart} />
                  ))}
                </div>
              )
            ) : filteredCatalog.length === 0 ? (
              <div className="bg-white border border-slate-100 rounded-xl">
                <Empty description="ไม่พบสินค้าที่ตรงกับเงื่อนไข" className="py-12" />
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-3 gap-3">
                {filteredCatalog.map((p) => (
                  <ProductPickerCard key={p.id} product={p} onAdd={addToCart} />
                ))}
              </div>
            )}
          </div>

          {/* ฝั่งขวา: ตะกร้า + ชำระเงิน */}
          <CartPanel
            cart={cart}
            subtotal={subtotal}
            discount={discount}
            total={total}
            customerName={customerName}
            paymentMethod={paymentMethod}
            promotions={promotions}
            selectedPromotion={selectedPromotion}
            promoDiscount={promoDiscount}
            onChangeQty={changeQty}
            onRemove={removeFromCart}
            onClear={clearCart}
            onChangeDiscount={setDiscount}
            onChangeCustomerName={setCustomerName}
            onChangePaymentMethod={setPaymentMethod}
            onChangePromotion={setSelectedPromotionId}
            onConfirm={confirmOrder}
          />
        </div>
      ) : (
        <div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
            <div className="bg-white border border-slate-100 rounded-xl px-4 py-3">
              <p className="text-xs text-slate-400 mb-1">ยอดขายวันนี้</p>
              <p className="text-xl font-semibold text-brown-800">{formatCurrency(todaySales)}</p>
            </div>
            <div className="bg-white border border-slate-100 rounded-xl px-4 py-3">
              <p className="text-xs text-slate-400 mb-1">จำนวนออเดอร์ (สำเร็จ)</p>
              <p className="text-xl font-semibold text-brown-800">{activeOrders.length}</p>
            </div>
            <div className="bg-white border border-slate-100 rounded-xl px-4 py-3">
              <p className="text-xs text-slate-400 mb-1">ออเดอร์ที่ยกเลิก</p>
              <p className="text-xl font-semibold text-brown-800">{cancelledCount}</p>
            </div>
          </div>

          <Table<InStoreOrder>
            data={orders}
            columns={columns}
            searchFields={["orderNo", "customerName"]}
            searchPlaceholder="ค้นหาเลขออเดอร์, ชื่อลูกค้า..."
            rowActions={rowActions}
            scrollX={780}
          />
        </div>
      )}

      <OrderDetailDrawer
        order={selectedOrder}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onCancel={cancelOrder}
      />
    </>
  );
}
