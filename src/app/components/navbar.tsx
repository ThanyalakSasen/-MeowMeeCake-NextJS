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

export interface ActorOption {
  id: string;
  name: string;
  roleLabel: string;
}

interface NavbarProps {
  onToggleSidebar: () => void;
  breadcrumbs: BreadcrumbItem[];
  notifications?: NotificationItem[];
  actorOptions?: ActorOption[];
  actorId?: string | null;
  onActorChange?: (id: string) => void;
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
  actorOptions = [],
  actorId = null,
  onActorChange,
}: NavbarProps) {
  const [isMobile, setIsMobile] = useState<boolean>(false);
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const [actorMenuOpen, setActorMenuOpen] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const actorMenuRef = useRef<HTMLDivElement>(null);

  const currentActor = actorOptions.find((a) => a.id === actorId) ?? null;
  const displayName = currentActor?.name ?? "เลือกผู้ใช้งาน";
  const displayInitials = currentActor ? initialsOf(currentActor.name) : "?";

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

        {/* Actor switcher — เลือก "ผู้ใช้งานปัจจุบัน" เพื่อบันทึกลง audit log (ระบบยังไม่มี session จริง) */}
        <div style={{ position: "relative" }} ref={actorMenuRef}>
          <button
            type="button"
            className="navbar-actor-btn"
            onClick={() => setActorMenuOpen((p) => !p)}
            aria-label={`ผู้ใช้งานปัจจุบัน: ${displayName} — คลิกเพื่อสลับผู้ใช้งาน`}
            aria-expanded={actorMenuOpen}
            title="สลับผู้ใช้งาน"
          >
            <span className="owner-avatar">{displayInitials}</span>
            <span className="owner-name">{displayName}</span>
          </button>

          {actorMenuOpen && (
            <div className="notif-dropdown" style={{ right: 0 }}>
              <div className="notif-dropdown-header">
                <span className="notif-dropdown-title">สลับผู้ใช้งาน</span>
              </div>
              {actorOptions.length > 0 ? (
                <ul className="notif-list">
                  {actorOptions.map((a) => (
                    <li key={a.id}>
                      <button
                        type="button"
                        onClick={() => { onActorChange?.(a.id); setActorMenuOpen(false); }}
                        className={`notif-item${a.id === actorId ? " unread" : ""}`}
                        style={{ width: "100%", textAlign: "left", cursor: "pointer", background: "none", border: "none" }}
                      >
                        <span
                          className="owner-avatar"
                          style={{ width: "1.75rem", height: "1.75rem", fontSize: "0.7rem" }}
                          aria-hidden="true"
                        >
                          {initialsOf(a.name)}
                        </span>
                        <div className="notif-item-body">
                          <p className="notif-item-message">{a.name}</p>
                          <p className="notif-item-time">{a.roleLabel}</p>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="notif-empty">ไม่พบผู้ใช้งาน</p>
              )}
            </div>
          )}
        </div>

      </div>
    </nav>
  );
}