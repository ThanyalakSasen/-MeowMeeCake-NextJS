// ==============================================
// Shared types สำหรับ 3 หน้าวัตถุดิบ
// วางที่: lib/ingredientTypes.ts
// ==============================================

export type StockStatus   = "ok" | "low" | "out";
export type TransactionType = "use" | "receive" | "adjust";

export interface Ingredient {
  id: string;
  sku: string;
  name: string;
  emoji: string;
  emojiColor: string;
  category: string;
  unit: string;
  currentQty: number;
  minQty: number;
  maxQty: number;
  costPerUnit: number;
  supplier: string;
  updatedAt: string;
}

export interface StockTransaction {
  id: string;
  ingredientId: string;
  ingredientName: string;
  ingredientEmoji: string;
  emojiColor: string;
  type: TransactionType;
  qty: number;
  unit: string;
  note: string;
  poRef: string | null;
  performedBy: string;
  createdAt: string;
}

// --- Config ---

export const STATUS_CONFIG: Record<StockStatus, { label: string; antColor: string; dotColor: string; bg: string; text: string }> = {
  ok:  { label: "ปกติ",      antColor: "success",  dotColor: "#22c55e", bg: "#dcfce7", text: "#15803d" },
  low: { label: "ใกล้หมด",  antColor: "warning",  dotColor: "#f59e0b", bg: "#fef3c7", text: "#b45309" },
  out: { label: "หมดสต็อก", antColor: "error",    dotColor: "#ef4444", bg: "#fee2e2", text: "#dc2626" },
};

export const TRANSACTION_CONFIG: Record<TransactionType, { label: string; color: string; bg: string; sign: "+" | "-" }> = {
  use:     { label: "เบิกใช้", color: "#be185d", bg: "#fce7f3", sign: "-" },
  receive: { label: "รับเข้า", color: "#15803d", bg: "#dcfce7", sign: "+" },
  adjust:  { label: "ปรับแก้", color: "#b45309", bg: "#fef3c7", sign: "-" },
};

export const CATEGORY_OPTIONS = ["แป้ง / นม / ไข่", "น้ำตาล / เนย", "ผลไม้ / ท็อปปิ้ง", "ช็อกโกแลต", "บรรจุภัณฑ์", "อื่นๆ"];

// --- Helpers ---

export function getStatus(ing: Ingredient): StockStatus {
  if (ing.currentQty <= 0)             return "out";
  if (ing.currentQty < ing.minQty)     return "low";
  return "ok";
}

export function stockPct(ing: Ingredient): number {
  if (ing.maxQty <= 0) return 0;
  return Math.min(100, Math.round((ing.currentQty / ing.maxQty) * 100));
}

export function progressColor(status: StockStatus): string {
  if (status === "out") return "#ef4444";
  if (status === "low") return "#f59e0b";
  return "#22c55e";
}

export function fmt(n: number): string {
  return `฿${n.toLocaleString()}`;
}

// --- Mock data ---

export const MOCK_INGREDIENTS: Ingredient[] = [
  { id:"1",  sku:"ING-001", name:"แป้งสาลีอเนกประสงค์", emoji:"🌾", emojiColor:"#fef3c7", category:"แป้ง / นม / ไข่",     unit:"กรัม",    currentQty:2400, minQty:500,  maxQty:5000, costPerUnit:0.04, supplier:"ตลาดสด A", updatedAt:"2024-06-19" },
  { id:"2",  sku:"ING-002", name:"นมสด",                 emoji:"🥛", emojiColor:"#dbeafe", category:"แป้ง / นม / ไข่",     unit:"มิลลิลิตร",currentQty:350,  minQty:500,  maxQty:2000, costPerUnit:0.05, supplier:"ซีพี",       updatedAt:"2024-06-18" },
  { id:"3",  sku:"ING-003", name:"ไข่ไก่",               emoji:"🥚", emojiColor:"#fef9c3", category:"แป้ง / นม / ไข่",     unit:"ฟอง",     currentQty:4,    minQty:12,   maxQty:60,   costPerUnit:5.00, supplier:"ตลาดสด A", updatedAt:"2024-06-18" },
  { id:"4",  sku:"ING-004", name:"เนยสด",                emoji:"🧈", emojiColor:"#fce7f3", category:"น้ำตาล / เนย",        unit:"กรัม",    currentQty:800,  minQty:200,  maxQty:2000, costPerUnit:0.18, supplier:"ซีพี",       updatedAt:"2024-06-18" },
  { id:"5",  sku:"ING-005", name:"มะนาว",                emoji:"🍋", emojiColor:"#d1fae5", category:"ผลไม้ / ท็อปปิ้ง",  unit:"ลูก",     currentQty:2,    minQty:5,    maxQty:30,   costPerUnit:3.00, supplier:"ตลาดสด B", updatedAt:"2024-06-17" },
  { id:"6",  sku:"ING-006", name:"ช็อกโกแลตดาร์ก",      emoji:"🍫", emojiColor:"#d1fae5", category:"ช็อกโกแลต",          unit:"กรัม",    currentQty:1200, minQty:300,  maxQty:3000, costPerUnit:0.25, supplier:"นำเข้า",   updatedAt:"2024-06-17" },
  { id:"7",  sku:"ING-007", name:"น้ำตาลทราย",           emoji:"🍬", emojiColor:"#fef9c3", category:"น้ำตาล / เนย",        unit:"กรัม",    currentQty:3000, minQty:500,  maxQty:5000, costPerUnit:0.03, supplier:"ตลาดสด A", updatedAt:"2024-06-16" },
  { id:"8",  sku:"ING-008", name:"สตรอว์เบอร์รีสด",     emoji:"🍓", emojiColor:"#fce7f3", category:"ผลไม้ / ท็อปปิ้ง",  unit:"กรัม",    currentQty:0,    minQty:200,  maxQty:1000, costPerUnit:0.15, supplier:"ตลาดสด B", updatedAt:"2024-06-15" },
  { id:"9",  sku:"ING-009", name:"วิปปิ้งครีม",          emoji:"🍦", emojiColor:"#ede9fe", category:"แป้ง / นม / ไข่",     unit:"มิลลิลิตร",currentQty:600,  minQty:200,  maxQty:2000, costPerUnit:0.12, supplier:"ซีพี",       updatedAt:"2024-06-16" },
  { id:"10", sku:"ING-010", name:"ยีสต์แห้ง",            emoji:"🫙", emojiColor:"#fef3c7", category:"แป้ง / นม / ไข่",     unit:"กรัม",    currentQty:80,   minQty:50,   maxQty:500,  costPerUnit:0.10, supplier:"ตลาดสด A", updatedAt:"2024-06-14" },
];

export const MOCK_TRANSACTIONS: StockTransaction[] = [
  { id:"1",  ingredientId:"2",  ingredientName:"นมสด",              ingredientEmoji:"🥛", emojiColor:"#dbeafe", type:"use",     qty:200, unit:"มิลลิลิตร",createdAt:"2024-06-19T10:24", poRef:"PO-2024-021", performedBy:"วิชัย",  note:"เบิกสำหรับเค้กวันเกิด" },
  { id:"2",  ingredientId:"1",  ingredientName:"แป้งสาลี",          ingredientEmoji:"🌾", emojiColor:"#fef3c7", type:"receive", qty:1000,unit:"กรัม",       createdAt:"2024-06-19T08:15", poRef:null,          performedBy:"กานดา", note:"รับเข้าสต็อก" },
  { id:"3",  ingredientId:"3",  ingredientName:"ไข่ไก่",            ingredientEmoji:"🥚", emojiColor:"#fef9c3", type:"use",     qty:6,   unit:"ฟอง",        createdAt:"2024-06-18T14:30", poRef:"PO-2024-020", performedBy:"วิชัย",  note:"เบิกสำหรับเค้กชาไทย" },
  { id:"4",  ingredientId:"4",  ingredientName:"เนยสด",             ingredientEmoji:"🧈", emojiColor:"#fce7f3", type:"adjust",  qty:50,  unit:"กรัม",       createdAt:"2024-06-18T09:00", poRef:null,          performedBy:"วิชัย",  note:"ปรับยอดนับสต็อก" },
  { id:"5",  ingredientId:"6",  ingredientName:"ช็อกโกแลตดาร์ก",   ingredientEmoji:"🍫", emojiColor:"#d1fae5", type:"receive", qty:500, unit:"กรัม",       createdAt:"2024-06-18T08:00", poRef:null,          performedBy:"กานดา", note:"รับเข้าสต็อก" },
  { id:"6",  ingredientId:"1",  ingredientName:"แป้งสาลี",          ingredientEmoji:"🌾", emojiColor:"#fef3c7", type:"use",     qty:350, unit:"กรัม",       createdAt:"2024-06-17T11:00", poRef:"PO-2024-019", performedBy:"กานดา", note:"เบิกสำหรับซาวโดว์" },
  { id:"7",  ingredientId:"7",  ingredientName:"น้ำตาลทราย",        ingredientEmoji:"🍬", emojiColor:"#fef9c3", type:"use",     qty:200, unit:"กรัม",       createdAt:"2024-06-17T10:00", poRef:"PO-2024-019", performedBy:"วิชัย",  note:"" },
  { id:"8",  ingredientId:"9",  ingredientName:"วิปปิ้งครีม",       ingredientEmoji:"🍦", emojiColor:"#ede9fe", type:"receive", qty:400, unit:"มิลลิลิตร",createdAt:"2024-06-16T09:00", poRef:null,          performedBy:"กานดา", note:"" },
  { id:"9",  ingredientId:"3",  ingredientName:"ไข่ไก่",            ingredientEmoji:"🥚", emojiColor:"#fef9c3", type:"use",     qty:4,   unit:"ฟอง",        createdAt:"2024-05-31T14:00", poRef:"PO-2024-015", performedBy:"วิชัย",  note:"" },
  { id:"10", ingredientId:"5",  ingredientName:"มะนาว",             ingredientEmoji:"🍋", emojiColor:"#d1fae5", type:"use",     qty:3,   unit:"ลูก",        createdAt:"2024-05-30T11:00", poRef:"PO-2024-014", performedBy:"กานดา", note:"" },
];