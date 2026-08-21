"use client";

import { useState } from "react";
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

// --- Types ---

interface SubItem {
  label: string;
  href: string;
}

interface MenuItem {
  label: string;
  icon: React.ElementType;
  href?: string;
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
        label: "รายงานยอดขาย/ความคิดเห็น",
        icon: PresentationChartBarIcon,
        subItems: [
          { label: "รายงานยอดขาย", href: "/owner/reports/sales" },
          { label: "รายงานความคิดเห็น", href: "/owner/reports/reviews" },
        ],
      },
      {
        label: "จัดการการเงิน",
        icon: CurrencyDollarIcon,
        subItems: [
          { label: "บันทึกค่าใช้จ่าย", href: "/owner/finance/expenses" },
          { label: "สรุปกำไร-ขาดทุน", href: "/owner/finance/summary" },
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
      },
      {
        label: "จัดการคำสั่งซื้อ",
        icon: ClipboardDocumentListIcon,
        href: "/owner/orders/manageOrders",
      },
      {
        label: "คำสั่งซื้อหน้าร้าน",
        icon: BuildingStorefrontIcon,
        href: "/owner/orders/OrderInStore",
      },
      {
        label: "จัดการโปรโมชัน",
        icon: TagIcon,
        subItems: [
          { label: "ตั้งราคาสินค้า", href: "/owner/promotions/pricing" },
          { label: "คูปอง / ส่วนลด", href: "/owner/promotions/coupons" },
          { label: "แพ็กเกจพิเศษ", href: "/owner/promotions/bundles" },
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
          },
          { label: "สถานะการผลิต", href: "/owner/production/productionstatus" },
          {
            label: "ประวัติการผลิต",
            href: "/owner/production/productionhistory",
          },
        ],
      },
      {
        label: "จัดการข้อมูลวัตถุดิบ",
        icon: BeakerIcon,
        subItems: [
          { label: "จัดการข้อมูลวัตถุดิบ", href: "/owner/ingredients" },
          {
            label: "จัดการสต็อกวัตถุดิบ",
            href: "/owner/ingredients/ingredientStock",
          },
          { label: "จัดการหน่วยนับ", href: "/owner/ingredients/units" },
        ],
      },
      {
        label: "จัดการข้อมูลสูตร",
        icon: BookOpenIcon,
        href: "/owner/recipes",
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
          { label: "จัดการข้อมูลพนักงาน", href: "/owner/employees" },
          {
            label: "จัดการสิทธิ์การเข้าถึง",
            href: "/owner/employees/permissions",
          },
          {
            label: "บันทึกการทำงานของพนักงาน",
            href: "/owner/employees/userLog",
          },
        ],
      },
      {
        label: "การออกแบบร้านออนไลน์",
        icon: PaintBrushIcon,
        href: "/owner/store-design",
      },
    ],
  },
];

// --- Component ---

export function SidebarWithLogo() {
  const pathname = usePathname();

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
        {menuSections.map(({ sectionLabel, items }, sectionIdx) => (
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
        <button type="button" className="logout-btn">
          <PowerIcon className="menu-icon" aria-hidden="true" />
          ออกจากระบบ
        </button>
      </div>
    </aside>
  );
}
