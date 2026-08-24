"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import "dayjs/locale/th";
import Navbar, { NotificationItem, ActorOption } from "@/app/components/navbar";
import { SidebarWithLogo } from "@/app/components/sidebar";
import { getActorId, setActorId } from "@/lib/actor";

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
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [isMobile, setIsMobile] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [actorOptions, setActorOptions] = useState<ActorOption[]>([]);
  const [actorId, setActorIdState] = useState<string | null>(null);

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

  // โหลดรายชื่อพนักงาน+เจ้าของร้าน (ทุก role ยกเว้นลูกค้า) มาให้เลือกเป็น "ผู้ใช้งานปัจจุบัน"
  // สำหรับบันทึกลง audit log — ระบบยังไม่มี session/auth จริง จึงจำลองด้วย cookie แทน
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [userRes, roleRes] = await Promise.all([
          fetch("/api/users?limit=200"),
          fetch("/api/roles?limit=50"),
        ]);
        if (!userRes.ok || !roleRes.ok) return;
        const [userJson, roleJson] = await Promise.all([userRes.json(), roleRes.json()]);
        if (cancelled) return;

        interface RawRole { _id: string; role_name: string; role_type: string }
        interface RawUser { _id: string; user_fullname: string; role_id: string | null; is_active: boolean }

        const roles: RawRole[] = roleJson.data ?? [];
        const roleMap = new Map(roles.map((r) => [r._id, r]));
        const staffRoleIds = new Set(roles.filter((r) => r.role_type !== "customer").map((r) => r._id));

        const users: RawUser[] = userJson.data ?? [];
        const options: ActorOption[] = users
          .filter((u) => u.is_active && u.role_id && staffRoleIds.has(u.role_id))
          .map((u) => ({
            id: u._id,
            name: u.user_fullname,
            roleLabel: (u.role_id && roleMap.get(u.role_id)?.role_name) ?? "—",
          }));
        setActorOptions(options);

        const savedId = getActorId();
        if (savedId && options.some((o) => o.id === savedId)) {
          setActorIdState(savedId);
        } else if (options.length > 0) {
          // ยังไม่เคยเลือก → ตั้งค่าเริ่มต้นเป็นเจ้าของร้านคนแรกที่ active
          const defaultOwner = options.find((o) =>
            roleMap.get(users.find((u) => u._id === o.id)?.role_id ?? "")?.role_type === "admin"
            || roleMap.get(users.find((u) => u._id === o.id)?.role_id ?? "")?.role_name === "Owner"
          ) ?? options[0];
          setActorIdState(defaultOwner.id);
          setActorId(defaultOwner.id);
        }
      } catch {
        // เงียบไว้ — ถ้าโหลดไม่สำเร็จ audit log จะข้ามการบันทึกจนกว่าจะเลือกผู้ใช้งานได้
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleActorChange = (id: string) => {
    setActorIdState(id);
    setActorId(id);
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
    <div className="layout-shell">
      {/* Desktop: Sidebar ถาวร */}
      {!isMobile && <SidebarWithLogo />}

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
            <SidebarWithLogo />
          </div>
        </>
      )}
{/* 
      <div>
        <nav className="breadcrumb">
          {breadcrumbs.map((item, index) => (
            <span key={index}>
              {item.href ? (
                <Link href={item.href}>{item.label}</Link>
              ) : (
                item.label
              )}
              {index < breadcrumbs.length - 1 && " / "}
            </span>
          ))}
        </nav>
        {children}
      </div> */}
      {/* Main */}
      <div className="layout-main">
        <Navbar
          onToggleSidebar={() => setSidebarOpen((p) => !p)}
          breadcrumbs={breadcrumbs}
          notifications={notifications}
          actorOptions={actorOptions}
          actorId={actorId}
          onActorChange={handleActorChange}
        />
        
        <main className="layout-content">{children}</main>
      </div>
    </div>
  );
}
