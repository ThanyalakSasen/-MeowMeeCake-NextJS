"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import "dayjs/locale/th";
import Navbar, { NotificationItem, CurrentUser } from "@/app/components/navbar";
import { SidebarWithLogo } from "@/app/components/sidebar";
import { PermissionsProvider } from "@/app/components/PermissionsContext";
import type { MenuKey, MenuPermissionSet } from "@/lib/menuKeys";

// import Link from "next/link";

dayjs.extend(relativeTime);
dayjs.locale("th");

interface BreadcrumbItem {
  label: string;
  href?: string;
}
// --- Types ---

interface RawApiNotification {
  _id: string;
  message: string;
  type: "warning" | "info" | "success" | "error";
  is_read: boolean;
  created_at: string;
}

function mapApiNotification(raw: RawApiNotification): NotificationItem {
  return {
    id: raw._id,
    message: raw.message,
    type: raw.type,
    time: dayjs(raw.created_at).fromNow(),
    read: raw.is_read,
  };
}

// --- Breadcrumb helper ---

const ROUTE_LABELS: Record<string, string> = {
  "/owner/dashboard": "แดชบอร์ด",
  "/owner/reports/sales": "รายงานยอดขาย",
  "/owner/reports/reviews": "ความคิดเห็นลูกค้า",
  "/owner/notificationsHistory": "ประวัติการแจ้งเตือน",
  "/owner/products": "จัดการข้อมูลสินค้า",
  "/owner/products/addProducts": "เพิ่มสินค้า",
  "/owner/orders/manageOrders": "จัดการคำสั่งซื้อ",
  "/owner/promotions/productpricing": "จัดการโปรโมชัน",
  "/owner/promotions/pricing": "ตั้งราคาสินค้า",
  "/owner/promotions/coupons": "คูปอง / ส่วนลด",
  "/owner/promotions/bundles": "แพ็กเกจพิเศษ",
  "/owner/production/planOrPurchaseOrder": "แผนการผลิต / ใบสั่งผลิต",
  "/owner/production/productionstatus": "สถานะการผลิต",
  "/owner/production/productionhistory": "ประวัติการผลิต",
  "/owner/ingredients": "จัดการข้อมูลวัตถุดิบ",
  "/owner/ingredients/ingredientStock": "จัดการข้อมูลสต็อกวัตถุดิบ",
  "/owner/ingredients/ingredientHistory": "ประวัติการเบิกใช้",
  "/owner/ingredients/units": "จัดการหน่วยนับ",
  "/owner/recipes": "จัดการข้อมูลสูตร",
  "/owner/finance/expenses": "บันทึกค่าใช้จ่าย",
  "/owner/finance/summary": "สรุปกำไร-ขาดทุน",
  "/owner/employees": "จัดการข้อมูลพนักงาน",
  "/owner/employees/permissions": "จัดการสิทธิ์การเข้าถึง",
  "/owner/employees/userLog": "บันทึกการทำงานของพนักงาน",
  "/owner/store-design": "การออกแบบร้านออนไลน์",
};

function buildBreadcrumbs(pathname: string) {
  const segments = pathname.split("/").filter(Boolean);
  const crumbs = [{ label: "หน้าหลัก", href: "/owner/dashboard" }];
  let accumulated = "";
  for (const seg of segments) {
    accumulated += `/${seg}`;
    const label = ROUTE_LABELS[accumulated];
    if (label && accumulated !== "/owner/dashboard") {
      crumbs.push({ label, href: accumulated });
    }
  }
  return crumbs;
}

// --- Component ---
// route group "(owner)" ทำให้ URL ไม่มีคำว่า (owner) แต่ทุกหน้าใน group นี้จะได้ Sidebar+Navbar

export default function OwnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [isMobile, setIsMobile] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [menuAccess, setMenuAccess] = useState<Record<MenuKey, MenuPermissionSet> | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/notifications?limit=5");
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled) setNotifications(json.data.map(mapApiNotification));
      } catch {
        // เงียบไว้ — แจ้งเตือนไม่ใช่ข้อมูลสำคัญขั้นบล็อกการใช้งาน
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // ผู้ใช้งานที่ login อยู่จริงตอนนี้ — อ่านจาก session cookie (httpOnly) ผ่าน /api/auth/me
  // เพราะ client-side JS อ่าน cookie นี้ตรงๆ ไม่ได้ (ตั้งใจ กันแก้ไขค่าเอง)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/auth/me");
        if (res.status === 401) {
          // proxy.ts ควรกันไว้ก่อนหน้านี้แล้ว แต่เผื่อ session หมดอายุระหว่างใช้งานหน้าเดิมอยู่
          router.replace("/login");
          return;
        }
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled && json.data) {
          setCurrentUser({ name: json.data.fullname, roleLabel: json.data.roleName || "—" });
          setMenuAccess(json.data.menuAccess ?? null);
        }
      } catch {
        // เงียบไว้ — ถ้าโหลดไม่สำเร็จแค่ไม่แสดงชื่อผู้ใช้งานบน Navbar เฉยๆ
      }
    })();
    return () => { cancelled = true; };
  }, [router]);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
    }
  };

  const breadcrumbs = buildBreadcrumbs(pathname);

  useEffect(() => {
    const handleResize = (): void => {
      const mobile = window.innerWidth < 992;
      setIsMobile(mobile);
      if (!mobile) setSidebarOpen(false);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // ปิด sidebar เมื่อเปลี่ยน route (mobile)
  useEffect(() => {
    if (!isMobile) return;
    const closeSidebar = window.setTimeout(() => setSidebarOpen(false), 0);
    return () => window.clearTimeout(closeSidebar);
  }, [pathname, isMobile]);

  return (
    <PermissionsProvider value={menuAccess}>
      <div className="layout-shell">
        {/* Desktop: Sidebar ถาวร */}
        {!isMobile && <SidebarWithLogo onLogout={handleLogout} menuAccess={menuAccess} />}

        {/* Mobile: Drawer + Overlay */}
        {isMobile && (
          <>
            {sidebarOpen && (
              <div
                className="sidebar-overlay"
                onClick={() => setSidebarOpen(false)}
                aria-hidden="true"
              />
            )}
            <div className={`sidebar-drawer ${sidebarOpen ? "open" : ""}`}>
              <SidebarWithLogo onLogout={handleLogout} menuAccess={menuAccess} />
            </div>
          </>
        )}
        {/* Main */}
        <div className="layout-main">
          <Navbar
            onToggleSidebar={() => setSidebarOpen((p) => !p)}
            breadcrumbs={breadcrumbs}
            notifications={notifications}
            currentUser={currentUser}
            onLogout={handleLogout}
          />

          <main className="layout-content">{children}</main>
        </div>
      </div>
    </PermissionsProvider>
  );
}
