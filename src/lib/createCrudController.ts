// ─────────────────────────────────────────────────────────────
// src/lib/createCrudController.ts
// Factory สร้าง CRUD controller มาตรฐานให้ Mongoose model ใดๆ
// โมเดลเกือบทั้งหมดในโปรเจกต์นี้มี field `deleted_at` สำหรับ soft delete
// อยู่แล้ว — factory นี้ใช้ field นั้นเป็นค่าเริ่มต้น (ปิดได้ผ่าน options)
// ─────────────────────────────────────────────────────────────
import { Model, QueryFilter, isValidObjectId } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import UserLogModel from "@/models/userLogModel";
import { entityLabelTh, ACTION_VERB_TH } from "@/lib/entityLabels";
import { SESSION_COOKIE, verifySession } from "@/lib/session";
import { isUnrestrictedRole, hasMenuPermission, type MenuKey } from "@/lib/menuAccess";

// ─────────────────────────────────────────────────────────────
// Audit log อัตโนมัติ — ทุก create/update/remove ที่ผ่าน factory นี้
// จะถูกบันทึกลง UserLogs โดยอัตโนมัติ โดยอ่าน "ผู้ใช้งานปัจจุบัน" จาก session
// cookie (mmc_session, httpOnly + เซ็นด้วย JWT — ตั้งค่าตอน login ที่ /api/auth/login
// เท่านั้น แก้ไขค่าจากฝั่ง client ไม่ได้) ถ้าไม่มี/หมดอายุ (เช่น เรียก API ตรงๆ โดยไม่ได้
// login) จะข้ามการบันทึกเงียบๆ ไม่บล็อกการทำงานหลัก
// ─────────────────────────────────────────────────────────────
function serialize<T>(doc: T): unknown {
  return JSON.parse(JSON.stringify(doc));
}

// ─────────────────────────────────────────────────────────────
// NextRequest รุ่นนี้ไม่มี .ip ให้ใช้แล้ว (ถูกตัดออกไปจาก Next.js เอง) — ต้องอ่าน
// IP ผู้ใช้จริงจาก header ที่ reverse proxy/CDN หน้าเซิร์ฟเวอร์ใส่มาให้แทน
// ลำดับที่เช็ค: Cloudflare > มาตรฐานทั่วไป (Vercel/Nginx) > x-real-ip
// หมายเหตุ: ถ้ารันแบบ `next dev`/`next start` ตรงๆ โดยไม่มี proxy คั่นกลาง (เช่นเปิดจาก
// localhost ตรงๆ) จะไม่มี header พวกนี้ส่งมาเลย ทำให้ยังคงเป็นค่าว่างอยู่ — เป็นเรื่องปกติ
// ไม่ใช่บั๊ก เพราะไม่มี IP ภายนอกที่แท้จริงให้บันทึกในสถานการณ์นั้น
// ─────────────────────────────────────────────────────────────
function getClientIp(req: NextRequest): string | null {
  const cfIp = req.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();

  // x-forwarded-for อาจมีหลาย IP คั่นด้วยจุลภาค (client, proxy1, proxy2, ...) — เอาตัวแรกสุด
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();

  return null;
}

// ─────────────────────────────────────────────────────────────
// เช็คสิทธิ์ create/update/delete เทียบกับ Permissions ของ role ผู้ใช้งาน — ทำงานเฉพาะ resource
// ที่ระบุ options.menuKey ไว้เท่านั้น (ไม่ระบุ = ข้ามการเช็คทั้งหมด พฤติกรรมเดิมทุกประการ)
// ต้อง login อยู่ด้วยเสมอถ้า resource นี้ผูก menuKey ไว้ — เจ้าของร้าน/แอดมินข้ามการเช็คสิทธิ์เสมอ
// คืนค่า NextResponse (401/403) ถ้าไม่ผ่าน ให้ caller return ทันที, null = ผ่าน ทำรายการต่อได้
// ─────────────────────────────────────────────────────────────
async function requirePermission(
  req: NextRequest,
  menuKey: MenuKey | undefined,
  action: "create" | "update" | "delete"
): Promise<NextResponse | null> {
  if (!menuKey) return null;
  const session = verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ message: "กรุณาเข้าสู่ระบบก่อนทำรายการ" }, { status: 401 });
  }
  if (isUnrestrictedRole(session.roleType)) return null;
  const allowed = await hasMenuPermission(session.roleId, menuKey, action);
  if (!allowed) {
    return NextResponse.json(
      { message: "คุณไม่มีสิทธิ์ทำรายการนี้ กรุณาติดต่อเจ้าของร้านหรือผู้ดูแลระบบ" },
      { status: 403 }
    );
  }
  return null;
}

async function logAudit(
  req: NextRequest,
  modelName: string,
  actionType: "CREATE" | "UPDATE" | "DELETE",
  entityId: string,
  before: unknown,
  after: unknown
): Promise<void> {
  if (modelName === "UserLogs") return; // กันบันทึก log ของ log ตัวเอง (recursion)
  try {
    const session = verifySession(req.cookies.get(SESSION_COOKIE)?.value);
    const actorId = session?.userId;
    if (!actorId || !isValidObjectId(actorId)) return;
    await UserLogModel.create({
      user_id: actorId,
      action: `${ACTION_VERB_TH[actionType]}${entityLabelTh(modelName)}`,
      action_type: actionType,
      entity: modelName,
      entity_id: entityId,
      ip_address: getClientIp(req),
      before: before ?? undefined,
      after: after ?? undefined,
    });
  } catch (err) {
    console.error("audit log write failed:", err);
    // ไม่ throw — การบันทึก log ต้องไม่ทำให้ operation หลักล้มเหลว
  }
}

export interface CrudController {
  /** GET /api/<resource>?page=1&limit=50 */
  getAll: (req: NextRequest) => Promise<NextResponse>;
  /** GET /api/<resource>/:id */
  getById: (id: string) => Promise<NextResponse>;
  /** POST /api/<resource> */
  create: (req: NextRequest) => Promise<NextResponse>;
  /** PATCH /api/<resource>/:id */
  update: (id: string, req: NextRequest) => Promise<NextResponse>;
  /** DELETE /api/<resource>/:id */
  remove: (id: string, req: NextRequest) => Promise<NextResponse>;
}

export interface CrudOptions {
  /** ชื่อ field สำหรับ soft delete (default: "deleted_at") ใส่ null ถ้า model ไม่มี field นี้ → จะลบจริงแทน */
  softDeleteField?: string | null;
  /** field ที่ใช้เรียงผลลัพธ์ล่าสุดก่อน (default: "created_at") */
  sortField?: string;
  /** จำนวนรายการต่อหน้า เมื่อไม่ได้ระบุ query ?limit= (default: 50) */
  defaultLimit?: number;
  /** field ที่ไม่ต้องการให้ getAll/getById ส่งกลับไป เช่น password, token ต่างๆ (ไม่กระทบ create/update) */
  excludeFields?: string[];
  /**
   * field ที่หนัก (เช่นรูปภาพ base64) ที่ getAll (list) ไม่ต้องส่งกลับมาเป็นค่าเริ่มต้น — ช่วยให้หน้าที่ต้อง
   * fetch รายการจำนวนมาก (แต่ไม่ได้ใช้ field นี้ทันที) โหลดเร็วขึ้นมาก โดยไม่กระทบ getById ซึ่งยังคืนค่าเต็ม
   * หน้าที่ต้องใช้ field นี้จริง ๆ ใน list ขอคืนกลับมาได้ผ่าน query ?include=<field>
   */
  listOnlyExcludeFields?: string[];
  /**
   * ฟิลด์ (string) ที่ห้ามซ้ำกัน — เทียบแบบไม่สนตัวพิมพ์เล็ก/ใหญ่ กับ record ที่ยัง active เท่านั้น
   * ถ้าซ้ำ create/update จะตอบ 409 พร้อมข้อความที่กำหนด (ไม่ทำให้ operation อื่น ๆ พัง)
   */
  uniqueFields?: { field: string; label: string }[];
  /**
   * ผูก resource นี้กับ menu_key (ดู src/lib/menuKeys.ts) เพื่อเช็คสิทธิ์ create/update/delete
   * กับ Permissions ของ role ผู้ใช้งานก่อนอนุญาตให้ทำรายการ (ต้อง login อยู่ด้วย) — ไม่ระบุ = ไม่เช็ค
   * สิทธิ์อะไรเลย (พฤติกรรมเดิม) เจ้าของร้าน/แอดมิน (role_type admin/Owner) ข้ามการเช็คนี้เสมอ
   */
  menuKey?: MenuKey;
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Internal server error";
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function createCrudController<T>(
  model: Model<T>,
  options: CrudOptions = {}
): CrudController {
  const softDeleteField = options.softDeleteField === undefined ? "deleted_at" : options.softDeleteField;
  const sortField = options.sortField ?? "created_at";
  const defaultLimit = options.defaultLimit ?? 50;
  const excludeProjection = (options.excludeFields ?? []).map((f) => `-${f}`).join(" ");
  const listOnlyExcludeFields = options.listOnlyExcludeFields ?? [];
  const uniqueFields = options.uniqueFields ?? [];

  const activeFilter = (): QueryFilter<T> =>
    (softDeleteField ? { [softDeleteField]: null } : {}) as QueryFilter<T>;

  /** คืนข้อความ error ถ้าเจอ record อื่นที่ active อยู่ซึ่งมีค่าฟิลด์ใดฟิลด์หนึ่งใน uniqueFields ซ้ำกัน (ไม่สนตัวพิมพ์เล็ก/ใหญ่) */
  async function findDuplicate(body: Record<string, unknown>, excludeId: string | null): Promise<string | null> {
    for (const { field, label } of uniqueFields) {
      const value = body[field];
      if (typeof value !== "string" || !value.trim()) continue;
      const filter: Record<string, unknown> = {
        ...activeFilter(),
        [field]: { $regex: `^${escapeRegex(value.trim())}$`, $options: "i" },
      };
      if (excludeId) filter._id = { $ne: excludeId };
      const existing = await model.findOne(filter as QueryFilter<T>).lean();
      if (existing) return `${label}นี้มีอยู่แล้วในระบบ กรุณาใช้ชื่ออื่น`;
    }
    return null;
  }

  return {
    async getAll(req: NextRequest) {
      try {
        await dbConnect();
        const { searchParams } = new URL(req.url);
        const page  = Math.max(1, Number(searchParams.get("page")) || 1);
        const limit = Math.max(1, Math.min(200, Number(searchParams.get("limit")) || defaultLimit));

        // ฟิลด์ที่ระบุผ่าน ?include= จะไม่ถูกตัดออกแม้จะอยู่ใน listOnlyExcludeFields
        const includeParam = new Set(
          (searchParams.get("include") ?? "").split(",").map((s) => s.trim()).filter(Boolean)
        );
        const listExcludeProjection = [...(options.excludeFields ?? []), ...listOnlyExcludeFields]
          .filter((f) => !includeParam.has(f))
          .map((f) => `-${f}`)
          .join(" ");

        const [data, total] = await Promise.all([
          model
            .find(activeFilter())
            .select(listExcludeProjection)
            .sort({ [sortField]: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
          model.countDocuments(activeFilter()),
        ]);

        return NextResponse.json({ data, meta: { page, limit, total } });
      } catch (err) {
        console.error(`GET ${model.modelName}:`, err);
        return NextResponse.json({ message: errorMessage(err) }, { status: 500 });
      }
    },

    async getById(id: string) {
      try {
        await dbConnect();
        if (!isValidObjectId(id)) {
          return NextResponse.json({ message: "Invalid ID" }, { status: 400 });
        }
        const doc = await model
          .findOne({ _id: id, ...activeFilter() } as QueryFilter<T>)
          .select(excludeProjection)
          .lean();
        if (!doc) {
          return NextResponse.json({ message: "Not found" }, { status: 404 });
        }
        return NextResponse.json({ data: doc });
      } catch (err) {
        console.error(`GET ${model.modelName}/:id:`, err);
        return NextResponse.json({ message: errorMessage(err) }, { status: 500 });
      }
    },

    async create(req: NextRequest) {
      try {
        const denied = await requirePermission(req, options.menuKey, "create");
        if (denied) return denied;
        await dbConnect();
        const body = await req.json();
        if (uniqueFields.length > 0) {
          const dupMessage = await findDuplicate(body, null);
          if (dupMessage) return NextResponse.json({ message: dupMessage }, { status: 409 });
        }
        const doc = await model.create(body);
        await logAudit(req, model.modelName, "CREATE", String(doc._id), null, serialize(doc));
        return NextResponse.json({ data: doc }, { status: 201 });
      } catch (err) {
        console.error(`POST ${model.modelName}:`, err);
        return NextResponse.json({ message: errorMessage(err) }, { status: 400 });
      }
    },

    async update(id: string, req: NextRequest) {
      try {
        const denied = await requirePermission(req, options.menuKey, "update");
        if (denied) return denied;
        await dbConnect();
        if (!isValidObjectId(id)) {
          return NextResponse.json({ message: "Invalid ID" }, { status: 400 });
        }
        const before = await model.findById(id).lean();
        const body = await req.json();
        if (uniqueFields.length > 0) {
          const dupMessage = await findDuplicate(body, id);
          if (dupMessage) return NextResponse.json({ message: dupMessage }, { status: 409 });
        }
        const doc = await model
          .findByIdAndUpdate(id, body, { new: true, runValidators: true })
          .lean();
        if (!doc) {
          return NextResponse.json({ message: "Not found" }, { status: 404 });
        }
        await logAudit(req, model.modelName, "UPDATE", id, serialize(before), serialize(doc));
        return NextResponse.json({ data: doc });
      } catch (err) {
        console.error(`PATCH ${model.modelName}/:id:`, err);
        return NextResponse.json({ message: errorMessage(err) }, { status: 400 });
      }
    },

    async remove(id: string, req: NextRequest) {
      try {
        const denied = await requirePermission(req, options.menuKey, "delete");
        if (denied) return denied;
        await dbConnect();
        if (!isValidObjectId(id)) {
          return NextResponse.json({ message: "Invalid ID" }, { status: 400 });
        }
        const before = await model.findById(id).lean();
        if (!before) {
          return NextResponse.json({ message: "Not found" }, { status: 404 });
        }

        if (softDeleteField) {
          const doc = await model
            .findByIdAndUpdate(id, { [softDeleteField]: new Date() } as never, { new: true })
            .lean();
          await logAudit(req, model.modelName, "DELETE", id, serialize(before), serialize(doc));
          return NextResponse.json({ data: doc });
        }

        const doc = await model.findByIdAndDelete(id).lean();
        await logAudit(req, model.modelName, "DELETE", id, serialize(before), null);
        return NextResponse.json({ data: doc });
      } catch (err) {
        console.error(`DELETE ${model.modelName}/:id:`, err);
        return NextResponse.json({ message: errorMessage(err) }, { status: 500 });
      }
    },
  };
}
