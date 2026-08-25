"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { alert, confirmAlert } from "@/lib/alert";
import { usePermission } from "@/app/components/PermissionsContext";
import LoadingSpin from "@/app/components/LoadingSpin";

// --- Types ---

type ProductType = "ready" | "preorder";
type TabFilter = "all" | ProductType;
type ViewMode = "grid" | "table";
type StockStatus = "ok" | "low" | "out";

interface Product {
  id: string;
  sku: string;
  product_name_th: string;
  product_name_eng: string;
  category: string;
  product_price: number;
  unit: string;
  product_type: ProductType;
  product_stock_quantity: number | null;
  lead_time_days: number | null;
  avg_rating: number;
  review_count: number;
  is_visible: boolean;
  emoji: string;
  gradient: [string, string];
  /** รูปสินค้าจริง (base64) — ถ้ามีจะแสดงแทนไอคอน emoji */
  product_img?: string[];
}

type CategoryKey = string; // "all" | ชื่อหมวดหมู่จริงจากฐานข้อมูล

// --- API mapping helpers ---
// ฐานข้อมูลไม่มี field sku/emoji/gradient ตรงๆ — สร้างขึ้นให้สอดคล้องกันจาก id/หมวดหมู่แทน

const GRADIENTS: [string, string][] = [
  ["#fce7f3", "#f9a8d4"], ["#dbeafe", "#93c5fd"], ["#d1fae5", "#6ee7b7"],
  ["#fef9c3", "#fcd34d"], ["#fef3c7", "#fde68a"], ["#ede9fe", "#c4b5fd"],
];

function hashStr(s: string): number {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

function gradientFor(id: string): [string, string] {
  return GRADIENTS[hashStr(id) % GRADIENTS.length];
}

function emojiFor(categoryName: string): string {
  const n = categoryName.toLowerCase();
  if (n.includes("ขนมปัง") || n.includes("bread") || n.includes("sourdough") || n.includes("ซาวโดว์")) return "🍞";
  if (n.includes("คัพเค้ก") || n.includes("cupcake")) return "🧁";
  if (n.includes("เค้ก") || n.includes("cake")) return "🎂";
  return "🍰";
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

interface RawApiProduct {
  _id: string;
  product_name_th: string;
  product_name_eng: string;
  category_id: string;
  product_price: number;
  unit_id: string;
  product_type: ProductType;
  product_stock_quantity: number | null;
  preorder_config?: { lead_time_days: number } | null;
  avg_rating: unknown;
  review_count: number;
  is_visible?: boolean;
  product_img?: string[];
}

function mapApiProduct(
  raw: RawApiProduct,
  catMap: Map<string, string>,
  unitMap: Map<string, string>
): Product {
  const categoryName = catMap.get(raw.category_id) ?? "ไม่ระบุหมวดหมู่";
  return {
    id: raw._id,
    sku: `SKU-${raw._id.slice(-6).toUpperCase()}`,
    product_name_th: raw.product_name_th,
    product_name_eng: raw.product_name_eng,
    category: categoryName,
    product_price: raw.product_price,
    unit: unitMap.get(raw.unit_id) ?? "",
    product_type: raw.product_type,
    product_stock_quantity: raw.product_stock_quantity ?? null,
    lead_time_days: raw.preorder_config?.lead_time_days ?? null,
    avg_rating: toNumber(raw.avg_rating),
    review_count: raw.review_count ?? 0,
    is_visible: raw.is_visible ?? true,
    emoji: emojiFor(categoryName),
    gradient: gradientFor(raw._id),
    product_img: raw.product_img,
  };
}

// --- Helpers ---

function getStockStatus(p: Product): StockStatus {
  if (p.product_type === "preorder") return "ok";
  if (p.product_stock_quantity === 0) return "out";
  if (p.product_stock_quantity !== null && p.product_stock_quantity <= 5) return "low";
  return "ok";
}

function StockBadge({ product }: { product: Product }) {
  const status = getStockStatus(product);
  if (product.product_type === "preorder") {
    return <span className="absolute top-1.5 right-1.5 text-xs font-medium px-1.5 py-0.5 rounded-full bg-white/85 text-slate-600">Lead {product.lead_time_days} วัน</span>;
  }
  if (status === "out")  return <span className="absolute top-1.5 right-1.5 text-xs font-medium px-1.5 py-0.5 rounded-full bg-red-100/90 text-red-600">หมดสต็อก</span>;
  if (status === "low")  return <span className="absolute top-1.5 right-1.5 text-xs font-medium px-1.5 py-0.5 rounded-full bg-amber-100/90 text-amber-700">สต็อกต่ำ {product.product_stock_quantity}</span>;
  return <span className="absolute top-1.5 right-1.5 text-xs font-medium px-1.5 py-0.5 rounded-full bg-white/85 text-slate-500">สต็อก {product.product_stock_quantity}</span>;
}

function TypeBadge({ type }: { type: ProductType }) {
  return type === "ready"
    ? <span className="text-xs font-medium px-1.5 py-0.5 rounded-full bg-green-100/90 text-green-700">หน้าร้าน</span>
    : <span className="text-xs font-medium px-1.5 py-0.5 rounded-full bg-blue-100/90 text-blue-700">พรีออเดอร์</span>;
}

function Toggle({ checked, onChange, ariaLabel }: { checked: boolean; onChange: (v: boolean) => void; ariaLabel: string }) {
  return (
    <label className="relative w-8 h-[18px] cursor-pointer flex-shrink-0" aria-label={ariaLabel}>
      <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className={`absolute inset-0 rounded-full border transition-colors duration-150 ${checked ? "bg-brown-800 border-brown-800" : "bg-slate-200 border-slate-200"}`} />
      <span className={`absolute top-[2px] left-[2px] w-[13px] h-[13px] rounded-full bg-white shadow-sm transition-transform duration-150 ${checked ? "translate-x-[13px]" : "translate-x-0"}`} />
    </label>
  );
}

// --- Product image / icon block (ใช้รูปจริงถ้ามี ไม่งั้น fallback เป็น emoji) ---

function ProductThumb({ product, className }: { product: Product; className?: string }) {
  if (product.product_img && product.product_img.length > 0) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- รูปเป็น base64 data URI จาก DB ใช้ next/image ไม่ได้
      <img src={product.product_img[0]} alt={product.product_name_th} className={`object-cover ${className ?? ""}`} />
    );
  }
  return (
    <div
      className={`flex items-center justify-center ${className ?? ""}`}
      style={{ background: `linear-gradient(135deg, ${product.gradient[0]}, ${product.gradient[1]})` }}
      aria-hidden="true"
    >
      {product.emoji}
    </div>
  );
}

// --- Grid card ---

function ProductCard({ product, onToggle, onDelete }: {
  product: Product;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const { update: canUpdate, delete: canDelete } = usePermission("products");
  return (
    <div className="bg-white border border-slate-100 rounded-xl overflow-hidden hover:shadow-md hover:border-slate-200 transition-all">
      <div className="relative h-40 overflow-hidden">
        <ProductThumb product={product} className="w-full h-full text-2xl" />
        <span className="absolute top-1.5 left-1.5"><TypeBadge type={product.product_type} /></span>
        <StockBadge product={product} />
      </div>

      <div className="px-3 py-2.5">
        <p className="text-xs text-slate-400 mb-0.5">{product.category}</p>
        <p className="text-xs font-semibold text-brown-800 truncate mb-1">{product.product_name_th}</p>
        <p className="text-sm font-semibold text-brown-800 mb-1.5">
          ฿{product.product_price.toLocaleString()}
          <span className="text-xs font-normal text-slate-400"> / {product.unit}</span>
        </p>
        <div className="flex items-center gap-2 mb-2 text-xs text-slate-400">
          <span className="flex items-center gap-0.5">
            <span className="text-amber-400">★</span>
            {product.avg_rating.toFixed(1)} ({product.review_count})
          </span>
          <span className="text-slate-300">·</span>
          <span>{product.sku}</span>
        </div>
        {(canUpdate || canDelete) && (
          <div className="flex gap-1.5">
            {canUpdate && (
              <Link
                href={`/owner/products/${product.id}/edit`}
                className="flex-1 flex items-center justify-center gap-1 py-1.5 border border-slate-200 rounded-md text-xs text-slate-500 hover:bg-slate-50 hover:text-slate-700 transition-colors"
              >
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                </svg>
                แก้ไข
              </Link>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={() => onDelete(product.id)}
                className="flex-1 flex items-center justify-center gap-1 py-1.5 border border-slate-200 rounded-md text-xs text-slate-500 hover:bg-red-50 hover:text-red-500 hover:border-red-200 transition-colors"
                aria-label={`ลบ ${product.product_name_th}`}
              >
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                  <path d="M10 11v6"/><path d="M14 11v6"/>
                </svg>
                ลบ
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between px-3 py-2 border-t border-slate-100">
        <span className="text-xs text-slate-400">แสดงผล</span>
        <Toggle
          checked={product.is_visible}
          onChange={() => onToggle(product.id)}
          ariaLabel={`Toggle visibility for ${product.product_name_th}`}
        />
      </div>
    </div>
  );
}

// --- Table row ---

function ProductTableRow({ product, onToggle, onDelete }: {
  product: Product;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const { update: canUpdate, delete: canDelete } = usePermission("products");
  const stockDisplay =
    product.product_type === "preorder"
      ? `Lead ${product.lead_time_days} วัน`
      : product.product_stock_quantity === 0
      ? "หมดสต็อก"
      : `${product.product_stock_quantity} ${product.unit}`;

  const stockColor =
    product.product_stock_quantity === 0 && product.product_type === "ready"
      ? "text-red-500"
      : "text-slate-600";

  return (
    <tr className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
      <td className="px-3 py-2.5">
        <input type="checkbox" className="rounded" aria-label={`เลือก ${product.product_name_th}`} />
      </td>
      <td className="px-3 py-2.5">
        <div className="flex items-center gap-2">
          <ProductThumb product={product} className="w-8 h-8 rounded-lg text-base flex-shrink-0 border border-slate-100" />
          <div>
            <p className="text-xs font-medium text-brown-800">{product.product_name_th}</p>
            <p className="text-xs text-slate-400">{product.sku}</p>
          </div>
        </div>
      </td>
      <td className="px-3 py-2.5 text-xs text-slate-600">{product.category}</td>
      <td className="px-3 py-2.5"><TypeBadge type={product.product_type} /></td>
      <td className="px-3 py-2.5 text-xs text-brown-800 font-medium">฿{product.product_price.toLocaleString()}</td>
      <td className={`px-3 py-2.5 text-xs font-medium ${stockColor}`}>{stockDisplay}</td>
      <td className="px-3 py-2.5 text-xs text-slate-500">
        <span className="text-amber-400">★</span> {product.avg_rating.toFixed(1)} ({product.review_count})
      </td>
      <td className="px-3 py-2.5">
        <Toggle
          checked={product.is_visible}
          onChange={() => onToggle(product.id)}
          ariaLabel={`Toggle visibility for ${product.product_name_th}`}
        />
      </td>
      <td className="px-3 py-2.5">
        <div className="flex gap-1">
          {canUpdate && (
            <Link
              href={`/owner/products/${product.id}/edit`}
              className="w-6 h-6 border border-slate-200 rounded flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
              aria-label={`แก้ไข ${product.product_name_th}`}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </Link>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={() => onDelete(product.id)}
              className="w-6 h-6 border border-slate-200 rounded flex items-center justify-center text-slate-400 hover:bg-red-50 hover:text-red-500 hover:border-red-200 transition-colors"
              aria-label={`ลบ ${product.product_name_th}`}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
              </svg>
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

// --- Main Page ---

export default function ProductManagePage() {
  const { create: canCreate } = usePermission("products");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabFilter>("all");
  const [category, setCategory] = useState<CategoryKey>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("latest");
  const [view, setView] = useState<ViewMode>("grid");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [prodRes, catRes, unitRes] = await Promise.all([
          fetch("/api/products?limit=200"),
          fetch("/api/product-categories?limit=100"),
          fetch("/api/units?limit=100"),
        ]);
        if (!prodRes.ok || !catRes.ok || !unitRes.ok) throw new Error("โหลดข้อมูลสินค้าไม่สำเร็จ");
        const [prodJson, catJson, unitJson] = await Promise.all([prodRes.json(), catRes.json(), unitRes.json()]);
        if (cancelled) return;
        const catMap = new Map<string, string>(
          catJson.data.map((c: { _id: string; product_category_name: string }) => [c._id, c.product_category_name])
        );
        const unitMap = new Map<string, string>(
          unitJson.data.map((u: { _id: string; unit_name: string }) => [u._id, u.unit_name])
        );
        setProducts(prodJson.data.map((p: RawApiProduct) => mapApiProduct(p, catMap, unitMap)));
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "เกิดข้อผิดพลาดในการโหลดข้อมูล");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // โหลดรูปสินค้าทีละชิ้นแบบ background หลังรายการหลัก (ที่ตัด product_img ออกแล้ว) โหลดเสร็จ
  // กันหน้าโหลดช้าตอนมีสินค้าเยอะ — การ์ดแสดง emoji placeholder ไปก่อนแล้วค่อยสลับเป็นรูปจริงทีละใบ
  useEffect(() => {
    let cancelled = false;
    const pending = products.filter((p) => p.product_img === undefined);
    if (pending.length === 0) return;
    (async () => {
      await Promise.all(
        pending.map(async (p) => {
          try {
            const res = await fetch(`/api/products/${p.id}`);
            if (!res.ok || cancelled) return;
            const json = await res.json();
            const img = json.data?.product_img as string[] | undefined;
            if (!cancelled) {
              setProducts((prev) => prev.map((x) => (x.id === p.id ? { ...x, product_img: img ?? [] } : x)));
            }
          } catch {
            // เงียบไว้ — แค่รูปนี้ยังไม่ขึ้น ไม่กระทบข้อมูลอื่น
          }
        })
      );
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products.length]);

  const handleToggle = async (id: string) => {
    const target = products.find((p) => p.id === id);
    if (!target) return;
    const next = !target.is_visible;
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, is_visible: next } : p)));
    try {
      const res = await fetch(`/api/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_visible: next }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, is_visible: !next } : p)));
      alert.error("อัปเดตการแสดงผลไม่สำเร็จ");
    }
  };

  const handleDelete = async (id: string) => {
    const target = products.find((p) => p.id === id);
    if (!target) return;
    if (!(await confirmAlert(`ลบสินค้า "${target.product_name_th}" ใช่หรือไม่?`, { title: "ยืนยันการลบสินค้า", confirmText: "ลบสินค้า", danger: true }))) return;
    const prevProducts = products;
    setProducts((prev) => prev.filter((p) => p.id !== id));
    try {
      const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      alert.success("ลบสินค้าแล้ว");
    } catch {
      setProducts(prevProducts);
      alert.error("ลบสินค้าไม่สำเร็จ");
    }
  };

  const filtered = products
    .filter((p) => tab === "all" || p.product_type === tab)
    .filter((p) => category === "all" || p.category === category)
    .filter((p) =>
      p.product_name_th.toLowerCase().includes(search.toLowerCase()) ||
      p.product_name_eng.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => {
      if (sort === "price_asc") return a.product_price - b.product_price;
      if (sort === "price_desc") return b.product_price - a.product_price;
      if (sort === "rating") return b.avg_rating - a.avg_rating;
      return 0;
    });

  const counts = {
    all:      products.length,
    ready:    products.filter((p) => p.product_type === "ready").length,
    preorder: products.filter((p) => p.product_type === "preorder").length,
  };

  // สร้างชิปหมวดหมู่จากหมวดหมู่ที่มีสินค้าจริงเท่านั้น (แทนรายการตายตัวแบบเดิม)
  const categoryChips = useMemo(() => {
    const names = Array.from(new Set(products.map((p) => p.category))).sort();
    return [
      { key: "all" as CategoryKey, label: "ทั้งหมด", emoji: "" },
      ...names.map((n) => ({ key: n as CategoryKey, label: n, emoji: emojiFor(n) })),
    ];
  }, [products]);

  const catCounts = (key: CategoryKey) =>
    key === "all" ? products.length : products.filter((p) => p.category === key).length;

  return (
    <>
      {/* ===== Product Manage Content ===== */}

      {/* Header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-base font-semibold text-brown-800">รายการสินค้าทั้งหมด</h1>
          <p className="text-xs text-slate-400 mt-0.5">จัดการสินค้าหน้าร้านและพรีออเดอร์ทั้งหมด {products.length} รายการ</p>
        </div>
        {canCreate && (
          <Link
            href="/owner/products/addProducts"
            className="inline-flex items-center gap-2 rounded-lg !bg-brown-800 px-4 py-2.5 text-sm font-medium !text-white shadow-sm transition-all hover:!bg-brown-900"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            เพิ่มสินค้าใหม่
          </Link>
        )}
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-600">{error}</div>
      )}

      {loading ? (
        <LoadingSpin className="py-20" />
      ) : (
        <>
          {/* Category stat chips */}
          <div className="flex flex-wrap gap-3 mb-5 align-center justify-center">
            {categoryChips.map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => setCategory(cat.key)}
                className={`text-left bg-white border rounded-xl px-3.5 py-3 min-w-[194px] transition-all ${
                  category === cat.key
                    ? "border-slate-700"
                    : "border-slate-100 hover:border-slate-300"
                }`}
              >
                <p className="text-xs text-slate-400 mb-1">
                  {cat.emoji && <span className="mr-1">{cat.emoji}</span>}
                  {cat.label}
                </p>
                <p className="text-xl font-semibold text-brown-800">{catCounts(cat.key)}</p>
                <p className="text-xs text-slate-400 mt-0.5">รายการ</p>
              </button>
            ))}
          </div>

          {/* Toolbar */}
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            {/* Search */}
            <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 flex-1 min-w-[180px] max-w-[260px]">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-slate-400 flex-shrink-0" aria-hidden="true">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input
                type="text"
                placeholder="ค้นหาชื่อสินค้า, SKU..."
                className="border-none outline-none bg-transparent text-xs text-slate-700 placeholder:text-slate-400 w-full"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {/* Type tab */}
            <div className="flex bg-white border border-slate-200 rounded-lg overflow-hidden" role="tablist">
              {(["all", "ready", "preorder"] as TabFilter[]).map((t) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={tab === t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`px-3 py-1.5 text-xs whitespace-nowrap border-none font-${tab === t ? "medium" : "normal"} transition-colors ${
                    tab === t
                      ? "bg-slate-100 text-brown-800"
                      : "bg-transparent text-slate-400 hover:bg-slate-50 hover:text-slate-600"
                  }`}
                >
                  {t === "all" ? `ทั้งหมด (${counts.all})`
                   : t === "ready" ? `หน้าร้าน (${counts.ready})`
                   : `พรีออเดอร์ (${counts.preorder})`}
                </button>
              ))}
            </div>

            {/* Sort */}
            <select
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-600 bg-white outline-none cursor-pointer"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="เรียงลำดับ"
            >
              <option value="latest">เรียงตาม: ล่าสุด</option>
              <option value="price_asc">ราคา: น้อย → มาก</option>
              <option value="price_desc">ราคา: มาก → น้อย</option>
              <option value="rating">คะแนนสูงสุด</option>
            </select>

            <div className="flex-1" />

            {/* View toggle */}
            <div className="flex gap-1">
              {(["grid", "table"] as ViewMode[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  aria-label={v === "grid" ? "Grid view" : "Table view"}
                  className={`w-8 h-8 border rounded-lg flex items-center justify-center transition-colors ${
                    view === v
                      ? "bg-slate-100 border-slate-300 text-slate-700"
                      : "bg-white border-slate-200 text-slate-400 hover:bg-slate-50"
                  }`}
                >
                  {v === "grid" ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
                      <rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>
                    </svg>
                  ) : (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <line x1="3" y1="6" x2="21" y2="6"/>
                      <line x1="3" y1="12" x2="21" y2="12"/>
                      <line x1="3" y1="18" x2="21" y2="18"/>
                    </svg>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Grid view */}
          {view === "grid" && (
            <div className="grid grid-cols-2 gap-3 mb-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.map((p) => (
                <ProductCard key={p.id} product={p} onToggle={handleToggle} onDelete={handleDelete} />
              ))}
              {filtered.length === 0 && (
                <div className="col-span-full py-16 text-center text-sm text-slate-400">
                  ไม่พบสินค้าที่ตรงกับเงื่อนไข
                </div>
              )}
            </div>
          )}

          {/* Table view */}
          {view === "table" && (
            <div className="bg-white border border-slate-100 rounded-xl overflow-hidden mb-4">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                      <th className="px-3 py-2.5 w-8">
                        <input type="checkbox" aria-label="เลือกทั้งหมด" />
                      </th>
                      {["สินค้า","หมวดหมู่","ประเภท","ราคา","สต็อก / Lead","คะแนน","แสดงผล","จัดการ"].map((h) => (
                        <th key={h} className="px-3 py-2.5 text-left text-xs font-medium text-slate-400 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((p) => (
                      <ProductTableRow key={p.id} product={p} onToggle={handleToggle} onDelete={handleDelete} />
                    ))}
                    {filtered.length === 0 && (
                      <tr>
                        <td colSpan={9} className="py-16 text-center text-sm text-slate-400">
                          ไม่พบสินค้าที่ตรงกับเงื่อนไข
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Pagination */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">
              แสดง 1–{filtered.length} จาก {filtered.length} รายการ
            </span>
            <div className="flex gap-1">
              {["‹","1","2","3","›"].map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`w-7 h-7 rounded-lg border text-xs font-medium transition-colors ${
                    p === "1"
                      ? "bg-brown-800 border-brown-800 text-white"
                      : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ===== End Product Manage Content ===== */}
    </>
  );
}
