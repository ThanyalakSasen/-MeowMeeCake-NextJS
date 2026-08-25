"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  PresentationChartBarIcon,
  ShoppingBagIcon,
  ClipboardDocumentListIcon,
  BuildingStorefrontIcon,
  BeakerIcon,
  BookOpenIcon,
  UserGroupIcon,
  PaintBrushIcon,
  PowerIcon,
  TagIcon,
  WrenchScrewdriverIcon,
  CurrencyDollarIcon,
  ClockIcon,
  ChevronDownIcon,
  ChevronRightIcon,
} from "@heroicons/react/24/solid";
import type { MenuKey, MenuPermissionSet } from "@/lib/menuKeys";

// --- Types ---

interface SubItem {
  label: string;
  href: string;
  menuKey?: MenuKey; // ไม่ระบุ = ไม่ถูกกรองตามสิทธิ์ (แสดงเสมอตราบใด login อยู่)
}

interface MenuItem {
  label: string;
  icon: React.ElementType;
  href?: string;
  menuKey?: MenuKey;
  subItems?: SubItem[];
}

interface MenuSection {
  sectionLabel: string;
  items: MenuItem[];
}

// --- Data ---

const menuSections: MenuSection[] = [
  {
    sectionLabel: "ภาพรวม",
    items: [
      {
        label: "รายงานยอดขา & ความคิดเห็น",
        icon: PresentationChartBarIcon,
        subItems: [
          { label: "รายงานยอดขาย", href: "/owner/reports/sales", menuKey: "reports" },
          { label: "รายงานความคิดเห็น", href: "/owner/reports/reviews", menuKey: "reports" },
        ],
      },
      {
        label: "จัดการการเงิน",
        icon: CurrencyDollarIcon,
        subItems: [
          { label: "บันทึกค่าใช้จ่าย", href: "/owner/finance/expenses", menuKey: "reports" },
          { label: "สรุปกำไร-ขาดทุน", href: "/owner/finance/summary", menuKey: "reports" },
        ],
      },
      {
        label: "ประวัติการแจ้งเตือน",
        icon: ClockIcon,
        href: "/owner/notificationsHistory",
      },
    ],
  },
  {
    sectionLabel: "สินค้า & คำสั่งซื้อ",
    items: [
      {
        label: "จัดการข้อมูลสินค้า",
        icon: ShoppingBagIcon,
        href: "/owner/products",
        menuKey: "products",
      },
      {
        label: "จัดการคำสั่งซื้อ",
        icon: ClipboardDocumentListIcon,
        href: "/owner/orders/manageOrders",
        menuKey: "orders",
      },
      {
        label: "คำสั่งซื้อหน้าร้าน",
        icon: BuildingStorefrontIcon,
        href: "/owner/orders/OrderInStore",
        menuKey: "orders",
      },
      {
        label: "จัดการโปรโมชัน",
        icon: TagIcon,
        subItems: [
          { label: "ตั้งราคาสินค้า", href: "/owner/promotions/pricing", menuKey: "promotions" },
          { label: "คูปอง / ส่วนลด", href: "/owner/promotions/coupons", menuKey: "promotions" },
          // { label: "แพ็กเกจพิเศษ", href: "/owner/promotions/bundles", menuKey: "promotions" },
        ],
      },
    ],
  },
  {
    sectionLabel: "การผลิต & วัตถุดิบ",
    items: [
      {
        label: "จัดการข้อมูลการผลิต",
        icon: WrenchScrewdriverIcon,
        subItems: [
          {
            label: "แผนการผลิต / ใบสั่งผลิต",
            href: "/owner/production/planOrPurchaseOrder",
            menuKey: "production",
          },
          { label: "สถานะการผลิต", href: "/owner/production/productionstatus", menuKey: "production" },
          {
            label: "ประวัติการผลิต",
            href: "/owner/production/productionhistory",
            menuKey: "production",
          },
        ],
      },
      {
        label: "จัดการข้อมูลวัตถุดิบ",
        icon: BeakerIcon,
        subItems: [
          { label: "จัดการข้อมูลวัตถุดิบ", href: "/owner/ingredients", menuKey: "ingredients" },
          {
            label: "จัดการสต็อกวัตถุดิบ",
            href: "/owner/ingredients/ingredientStock",
            menuKey: "stock",
          },
          { label: "จัดการหน่วยนับ", href: "/owner/ingredients/units", menuKey: "ingredients" },
        ],
      },
      {
        label: "จัดการข้อมูลสูตร",
        icon: BookOpenIcon,
        href: "/owner/recipes",
        menuKey: "recipes",
      },
    ],
  },
  {
    sectionLabel: "พนักงาน",
    items: [
      {
        label: "จัดการข้อมูลพนักงาน",
        icon: UserGroupIcon,
        subItems: [
          { label: "จัดการข้อมูลพนักงาน", href: "/owner/employees", menuKey: "employees" },
          {
            label: "จัดการสิทธิ์การเข้าถึง",
            href: "/owner/employees/permissions",
            menuKey: "employees",
          },
          {
            label: "บันทึกการทำงานของพนักงาน",
            href: "/owner/employees/userLog",
            menuKey: "employees",
          },
        ],
      },
      {
        label: "จัดการแบนเนอร์",
        icon: PaintBrushIcon,
        href: "/owner/store-design",
      },
    ],
  },
];

// --- Component ---

export function SidebarWithLogo({
  onLogout,
  menuAccess,
}: {
  onLogout?: () => void;
  /** สิทธิ์ของแต่ละ menu_key ตาม role ปัจจุบัน (จาก /api/auth/me) — undefined/null = ยังโหลดไม่เสร็จ
   *  หรือเป็นเจ้าของร้าน/แอดมิน แสดงทุกเมนูไปก่อน (แค่กรอง UX เท่านั้น ตัวกันจริงอยู่ที่ proxy.ts) */
  menuAccess?: Record<MenuKey, MenuPermissionSet> | null;
} = {}) {
  const pathname = usePathname();

  // กรองเมนูตามสิทธิ์ที่มองเห็น — เมนูที่ไม่มี menuKey (เช่น แจ้งเตือน, ออกแบบร้าน) แสดงเสมอ
  // กลุ่มที่ subItems ถูกกรองจนว่างหมด หรือ section ที่ไม่เหลือ item เลย จะถูกซ่อนทั้งกลุ่ม/หมวดไปด้วย
  const visibleSections = useMemo(() => {
    if (!menuAccess) return menuSections;
    return menuSections
      .map((section) => ({
        ...section,
        items: section.items
          .map((item) => {
            if (item.subItems) {
              const subItems = item.subItems.filter((s) => !s.menuKey || menuAccess[s.menuKey]?.view);
              return subItems.length > 0 ? { ...item, subItems } : null;
            }
            return !item.menuKey || menuAccess[item.menuKey]?.view ? item : null;
          })
          .filter((item): item is MenuItem => item !== null),
      }))
      .filter((section) => section.items.length > 0);
  }, [menuAccess]);

  // เปิด accordion ของ group ที่ตรงกับ pathname ตอน mount
  const [openKey, setOpenKey] = useState<string | null>(() => {
    for (const section of menuSections) {
      for (const item of section.items) {
        if (item.subItems?.some((s) => pathname.startsWith(s.href))) {
          return `${section.sectionLabel}-${item.label}`;
        }
      }
    }
    return null;
  });

  const toggle = (key: string): void => {
    setOpenKey((prev) => (prev === key ? null : key));
  };

  const isSubActive = (href: string): boolean => pathname === href;
  const isGroupActive = (subItems?: SubItem[]): boolean =>
    subItems?.some((s) => pathname.startsWith(s.href)) ?? false;

  return (
    <aside className="sidebar">
      {/* ─── Header ─── */}
      <div className="sidebar-header flex flex-col items-center py-5">
        <div className="sidebar-logo flex justify-center">
          <Image
            src="/pictures/logoMoewMeeCake.png"
            alt="MeowMee Cake Logo"
            width={80}
            height={80}
            className="rounded-full"
          />
        </div>
        <div className="text-center mt-2">
          <p className="sidebar-brand-sub">ระบบจัดการร้าน</p>
        </div>
      </div>

      {/* ─── Menu ─── */}
      <nav className="sidebar-body" aria-label="เมนูหลัก">
        {visibleSections.map(({ sectionLabel, items }, sectionIdx) => (
          <div key={sectionLabel}>
            {sectionIdx > 0 && <div className="sidebar-divider" />}
            <p className="sidebar-section-label">{sectionLabel}</p>

            <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {items.map(({ label, icon: Icon, href, subItems }) => {
                const key = `${sectionLabel}-${label}`;
                const isOpen = openKey === key;
                const groupActive = isGroupActive(subItems);

                return (
                  <li key={key}>
                    {subItems ? (
                      <>
                        {/* Parent with submenu */}
                        <button
                          type="button"
                          className={`menu-item-btn${groupActive ? " active" : ""}`}
                          onClick={() => toggle(key)}
                          aria-expanded={isOpen}
                        >
                          <Icon className="menu-icon" aria-hidden="true" />
                          <span className="menu-item-label">{label}</span>
                          <ChevronDownIcon
                            className={`menu-chevron${isOpen ? " open" : ""}`}
                            aria-hidden="true"
                          />
                        </button>

                        {/* Submenu */}
                        {isOpen && (
                          <ul className="submenu-list">
                            {subItems.map(
                              ({ label: subLabel, href: subHref }) => (
                                <li key={subHref}>
                                  <Link
                                    href={subHref}
                                    className={`submenu-item-link${isSubActive(subHref) ? " active" : ""}`}
                                  >
                                    <ChevronRightIcon
                                      className="submenu-chevron"
                                      aria-hidden="true"
                                    />
                                    {subLabel}
                                  </Link>
                                </li>
                              ),
                            )}
                          </ul>
                        )}
                      </>
                    ) : (
                      /* Link without submenu */
                      <Link
                        href={href ?? "#"}
                        className={`menu-item-link${pathname === href ? " active" : ""}`}
                      >
                        <Icon className="menu-icon" aria-hidden="true" />
                        <span className="menu-item-label">{label}</span>
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* ─── Footer ─── */}
      <div className="sidebar-footer">
        <button type="button" className="logout-btn" onClick={onLogout}>
          <PowerIcon className="menu-icon" aria-hidden="true" />
          ออกจากระบบ
        </button>
      </div>
    </aside>
  );
}
