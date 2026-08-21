// ─────────────────────────────────────────────────────────────
// src/lib/dbConnect.ts
// Mongoose connection singleton สำหรับ Next.js (App Router)
// กันไม่ให้เปิด connection ใหม่ซ้ำๆ ตอน hot-reload (dev) หรือทุก request (serverless)
// ─────────────────────────────────────────────────────────────
import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

// เก็บ cache ไว้ที่ global object เพื่อให้รอดจาก module reload ตอน dev (Fast Refresh)
declare global {
  // eslint-disable-next-line no-var
  var mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = global.mongooseCache ?? { conn: null, promise: null };
if (!global.mongooseCache) {
  global.mongooseCache = cached;
}

/**
 * เชื่อมต่อ MongoDB (เรียกซ้ำได้ทุกที่ — ถ้าเชื่อมอยู่แล้วจะคืน connection เดิม)
 * ต้องตั้งค่า MONGODB_URI ใน .env.local ก่อนใช้งาน (ดูตัวอย่างใน .env.example)
 */
async function dbConnect(): Promise<typeof mongoose> {
  if (cached.conn) return cached.conn;

  if (!MONGODB_URI) {
    throw new Error(
      "Missing MONGODB_URI environment variable — กรุณาตั้งค่าใน .env.local (ดูตัวอย่างใน .env.example)"
    );
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(MONGODB_URI, { bufferCommands: false })
      .then((m) => m);
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;
    throw err;
  }

  return cached.conn;
}

export default dbConnect;
