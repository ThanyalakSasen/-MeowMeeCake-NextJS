"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Bars3Icon,
  BellIcon,
  ChevronRightIcon,
  ClockIcon,
} from "@heroicons/react/24/solid";

// --- Types ---

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface NotificationItem {
  id: string;
  message: string;
  type: "warning" | "info" | "success" | "error";
  time: string;
  read: boolean;
}

export interface CurrentUser {
  name: string;
  roleLabel: string;
}

interface NavbarProps {
  onToggleSidebar: () => void;
  breadcrumbs: BreadcrumbItem[];
  notifications?: NotificationItem[];
  currentUser?: CurrentUser | null;
  onLogout?: () => void;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

// --- Component ---

export default function Navbar({
  onToggleSidebar,
  breadcrumbs,
  notifications = [],
  currentUser = null,
  onLogout,
}: NavbarProps) {
  const [isMobile, setIsMobile] = useState<boolean>(false);
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const [actorMenuOpen, setActorMenuOpen] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const actorMenuRef = useRef<HTMLDivElement>(null);

  const displayName = currentUser?.name ?? "…";
  const displayInitials = currentUser ? initialsOf(currentUser.name) : "?";

  const unreadCount = notifications.filter((n) => !n.read).length;
  const hasUnread = unreadCount > 0;

  useEffect(() => {
    const handleResize = (): void => setIsMobile(window.innerWidth < 992);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // ปิด dropdown เมื่อคลิกนอก
  useEffect(() => {
    const handleOutside = (e: MouseEvent): void => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
      if (actorMenuRef.current && !actorMenuRef.current.contains(e.target as Node)) {
        setActorMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  return (
    <nav className="navbar">

      {/* Toggle — mobile only */}
      {isMobile && (
        <>
          <button
            type="button"
            className="navbar-toggle-btn"
            onClick={onToggleSidebar}
            aria-label="เปิดเมนู"
          >
            <Bars3Icon />
          </button>
          <div className="navbar-divider" />
        </>
      )}

      {/* Breadcrumb */}
      <ol className="breadcrumb" aria-label="Breadcrumb">
        {breadcrumbs.map((item, index) => {
          const isLast = index === breadcrumbs.length - 1;
          if (isMobile && !isLast) return null;
          return (
            <li
              key={index}
              className="breadcrumb-item"
              style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}
            >
              {index > 0 && !isMobile && (
                <ChevronRightIcon
                  className="breadcrumb-separator"
                  aria-hidden="true"
                />
              )}
              {isLast ? (
                <span className="breadcrumb-current">{item.label}</span>
              ) : (
                <Link href={item.href ?? "#"} className="breadcrumb-link">
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>

      {/* Right */}
      <div className="navbar-right">

        {/* Bell + Dropdown */}
        <div style={{ position: "relative" }} ref={dropdownRef}>
          <button
            type="button"
            className="navbar-icon-btn"
            onClick={() => setDropdownOpen((p) => !p)}
            aria-label={`การแจ้งเตือน${hasUnread ? ` (${unreadCount} ใหม่)` : ""}`}
            aria-expanded={dropdownOpen}
          >
            <BellIcon />
            {hasUnread && <span className="notif-dot" />}
          </button>

          {dropdownOpen && (
            <div className="notif-dropdown">
              <div className="notif-dropdown-header">
                <span className="notif-dropdown-title">การแจ้งเตือน</span>
                {hasUnread && (
                  <span className="notif-unread-badge">{unreadCount} ใหม่</span>
                )}
              </div>

              {notifications.length > 0 ? (
                <ul className="notif-list">
                  {notifications.slice(0, 5).map((item) => (
                    <li
                      key={item.id}
                      className={`notif-item${!item.read ? " unread" : ""}`}
                    >
                      <span className={`notif-type-dot ${item.type}`} />
                      <div className="notif-item-body">
                        <p className="notif-item-message">{item.message}</p>
                        <p className="notif-item-time">{item.time}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="notif-empty">ไม่มีการแจ้งเตือน</p>
              )}

              <div className="notif-dropdown-footer">
                <Link
                  href="/owner/notificationsHistory"
                  className="notif-history-link"
                  onClick={() => setDropdownOpen(false)}
                >
                  <ClockIcon aria-hidden="true" />
                  ดูประวัติการแจ้งเตือนทั้งหมด
                </Link>
              </div>
            </div>
          )}
        </div>

        <div className="navbar-divider" />

        {/* ผู้ใช้งานที่ login อยู่จริง (จาก session cookie) — คลิกเพื่อออกจากระบบ */}
        <div style={{ position: "relative" }} ref={actorMenuRef}>
          <button
            type="button"
            className="navbar-actor-btn"
            onClick={() => setActorMenuOpen((p) => !p)}
            aria-label={`ผู้ใช้งานปัจจุบัน: ${displayName} — คลิกเพื่อดูตัวเลือก`}
            aria-expanded={actorMenuOpen}
            title={displayName}
          >
            <span className="owner-avatar">{displayInitials}</span>
            <span className="owner-name">{displayName}</span>
          </button>

          {actorMenuOpen && (
            <div className="notif-dropdown" style={{ right: 0 }}>
              <div className="notif-dropdown-header">
                <span className="notif-dropdown-title">บัญชีผู้ใช้งาน</span>
              </div>
              {currentUser ? (
                <div className="notif-item" style={{ width: "100%" }}>
                  <span
                    className="owner-avatar"
                    style={{ width: "1.75rem", height: "1.75rem", fontSize: "0.7rem" }}
                    aria-hidden="true"
                  >
                    {displayInitials}
                  </span>
                  <div className="notif-item-body">
                    <p className="notif-item-message">{currentUser.name}</p>
                    <p className="notif-item-time">{currentUser.roleLabel}</p>
                  </div>
                </div>
              ) : (
                <p className="notif-empty">ไม่พบข้อมูลผู้ใช้งาน</p>
              )}
              <div className="notif-dropdown-footer">
                <button
                  type="button"
                  onClick={() => { setActorMenuOpen(false); onLogout?.(); }}
                  className="notif-history-link"
                  style={{ width: "100%", cursor: "pointer", background: "none", border: "none" }}
                >
                  ออกจากระบบ
                </button>
              </div>
            </div>
          )}
        </div>

      </div>
    </nav>
  );
}