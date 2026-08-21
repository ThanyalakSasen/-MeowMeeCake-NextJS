// ==============================================
// Shared types สำหรับหน้าจัดการสูตร
// วางที่: lib/recipeTypes.ts
// ==============================================

export type RecipeCategory = "เนื้อเค้ก" | "ครีม" | "ไส้" | "ท็อปปิ้ง" | "แป้ง" | "อื่นๆ";

// --- วัตถุดิบใน recipe ---
export interface RecipeIngredient {
  ingredientId: string;
  name: string;
  emoji: string;
  qty: number;
  unit: string;
}

// --- Sub-recipe ที่ใช้ใน recipe ---
export interface RecipeSubRef {
  subRecipeId: string;
  name: string;
  qty: number;       // จำนวน batch ของ sub-recipe นี้
  unit: string;      // "batch" / "g" / "ml"
}

// --- ขั้นตอนการทำ ---
export interface RecipeStep {
  order: number;
  title: string;
  description: string;
  durationMinutes?: number;
}

// --- Sub-recipe ---
export interface SubRecipe {
  id: string;
  sku: string;
  name: string;
  category: RecipeCategory;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  yieldQty: number;
  yieldUnit: string;
  costPerBatch: number;
  usedInRecipeIds: string[];   // id ของ MainRecipe ที่ใช้ sub นี้
  updatedAt: string;
  note: string;
}

// --- สูตรหลัก (ผูกกับ Product) ---
export interface MainRecipe {
  id: string;
  name: string;
  productId: string;
  productName: string;
  productEmoji: string;
  productType: "ready" | "preorder";
  gradientFrom: string;
  gradientTo: string;
  subRecipeRefs: RecipeSubRef[];     // sub-recipe ที่ใช้
  ingredients: RecipeIngredient[];   // วัตถุดิบตรงที่ไม่ผ่าน sub
  steps: RecipeStep[];
  yieldQty: number;
  yieldUnit: string;
  costPerBatch: number;
  durationMinutes: number;
  updatedAt: string;
  note: string;
}

// --- Config ---
export const SUB_CATEGORY_COLORS: Record<RecipeCategory, { bg: string; text: string }> = {
  เนื้อเค้ก: { bg: "#fce7f3", text: "#be185d" },
  ครีม:      { bg: "#dbeafe", text: "#1d4ed8" },
  ไส้:       { bg: "#d1fae5", text: "#15803d" },
  ท็อปปิ้ง:  { bg: "#fef3c7", text: "#b45309" },
  แป้ง:      { bg: "#ede9fe", text: "#7c3aed" },
  อื่นๆ:     { bg: "#f1f5f9", text: "#64748b" },
};

export const SUB_RECIPE_CATEGORIES: RecipeCategory[] = ["เนื้อเค้ก", "ครีม", "ไส้", "ท็อปปิ้ง", "แป้ง", "อื่นๆ"];

// --- Mock Sub-recipes ---
export const MOCK_SUB_RECIPES: SubRecipe[] = [
  {
    id: "SUB-001", sku: "SUB-001", name: "เนื้อเค้กช็อกโกแลต", category: "เนื้อเค้ก",
    ingredients: [
      { ingredientId:"ING-001", name:"แป้งสาลี",  emoji:"🌾", qty:200, unit:"g"  },
      { ingredientId:"ING-003", name:"ไข่ไก่",    emoji:"🥚", qty:3,   unit:"ฟอง"},
      { ingredientId:"ING-004", name:"เนยสด",     emoji:"🧈", qty:100, unit:"g"  },
      { ingredientId:"ING-006", name:"ผงโกโก้",   emoji:"🍫", qty:40,  unit:"g"  },
      { ingredientId:"ING-007", name:"น้ำตาลทราย",emoji:"🍬", qty:150, unit:"g"  },
      { ingredientId:"ING-002", name:"นมสด",      emoji:"🥛", qty:120, unit:"ml" },
      { ingredientId:"ING-009", name:"ผงฟู",       emoji:"🫙", qty:5,   unit:"g"  },
      { ingredientId:"ING-010", name:"เกลือ",      emoji:"🧂", qty:2,   unit:"g"  },
    ],
    steps: [
      { order:1, title:"ร่อนแป้ง", description:"ร่อนแป้ง ผงโกโก้ ผงฟู เกลือเข้าด้วยกัน", durationMinutes:5 },
      { order:2, title:"ตีเนย", description:"ตีเนยกับน้ำตาลจนฟูขาว", durationMinutes:8 },
      { order:3, title:"ใส่ไข่", description:"ใส่ไข่ทีละฟองตีจนเข้ากัน", durationMinutes:5 },
      { order:4, title:"ผสมแป้ง", description:"ใส่แป้งสลับนม คนเบามือ", durationMinutes:5 },
    ],
    yieldQty: 1, yieldUnit: "batch", costPerBatch: 55, usedInRecipeIds: ["RCP-001"], updatedAt: "2024-06-15", note: "",
  },
  {
    id: "SUB-002", sku: "SUB-002", name: "เนื้อเค้กวานิลลา", category: "เนื้อเค้ก",
    ingredients: [
      { ingredientId:"ING-001", name:"แป้งสาลี",    emoji:"🌾", qty:180, unit:"g"  },
      { ingredientId:"ING-003", name:"ไข่ไก่",      emoji:"🥚", qty:3,   unit:"ฟอง"},
      { ingredientId:"ING-004", name:"เนยสด",       emoji:"🧈", qty:90,  unit:"g"  },
      { ingredientId:"ING-007", name:"น้ำตาลทราย",  emoji:"🍬", qty:130, unit:"g"  },
      { ingredientId:"ING-002", name:"นมสด",        emoji:"🥛", qty:100, unit:"ml" },
      { ingredientId:"ING-011", name:"กลิ่นวานิลลา",emoji:"🫙", qty:5,   unit:"ml" },
      { ingredientId:"ING-009", name:"ผงฟู",         emoji:"🫙", qty:5,   unit:"g"  },
    ],
    steps: [
      { order:1, title:"ร่อนแป้ง", description:"ร่อนแป้งกับผงฟู", durationMinutes:5 },
      { order:2, title:"ตีเนย", description:"ตีเนยกับน้ำตาลจนฟู", durationMinutes:8 },
      { order:3, title:"ผสมทุกอย่าง", description:"ใส่ไข่ กลิ่นวานิลลา แล้วใส่แป้งสลับนม", durationMinutes:8 },
    ],
    yieldQty: 12, yieldUnit: "ชิ้น", costPerBatch: 18, usedInRecipeIds: ["RCP-003", "RCP-004"], updatedAt: "2024-06-10", note: "",
  },
  {
    id: "SUB-003", sku: "SUB-003", name: "ครีมช็อกโกแลต", category: "ครีม",
    ingredients: [
      { ingredientId:"ING-006", name:"ช็อกโกแลตดาร์ก", emoji:"🍫", qty:150, unit:"g"  },
      { ingredientId:"ING-009", name:"วิปปิ้งครีม",     emoji:"🍦", qty:100, unit:"ml" },
      { ingredientId:"ING-004", name:"เนยสด",            emoji:"🧈", qty:30,  unit:"g"  },
      { ingredientId:"ING-007", name:"น้ำตาลทราย",       emoji:"🍬", qty:20,  unit:"g"  },
      { ingredientId:"ING-002", name:"นมสด",              emoji:"🥛", qty:50,  unit:"ml" },
    ],
    steps: [
      { order:1, title:"ละลายช็อกโกแลต", description:"ละลายช็อกโกแลตกับวิปปิ้งครีมด้วยวิธี double boiler", durationMinutes:10 },
      { order:2, title:"ใส่เนยและน้ำตาล", description:"คนให้เข้ากันจนเนียน", durationMinutes:5 },
      { order:3, title:"พักให้เย็น", description:"แช่เย็น 30 นาทีก่อนใช้", durationMinutes:30 },
    ],
    yieldQty: 300, yieldUnit: "g", costPerBatch: 32, usedInRecipeIds: ["RCP-001"], updatedAt: "2024-06-15", note: "",
  },
  {
    id: "SUB-004", sku: "SUB-004", name: "ครีมวานิลลา", category: "ครีม",
    ingredients: [
      { ingredientId:"ING-009", name:"วิปปิ้งครีม",  emoji:"🍦", qty:200, unit:"ml" },
      { ingredientId:"ING-007", name:"น้ำตาลทราย",   emoji:"🍬", qty:30,  unit:"g"  },
      { ingredientId:"ING-011", name:"กลิ่นวานิลลา", emoji:"🫙", qty:3,   unit:"ml" },
      { ingredientId:"ING-008", name:"ครีมชีส",       emoji:"🧀", qty:50,  unit:"g"  },
    ],
    steps: [
      { order:1, title:"ตีวิปปิ้งครีม", description:"ตีครีมกับน้ำตาลจนตั้งยอด", durationMinutes:8 },
      { order:2, title:"ใส่กลิ่นวานิลลา", description:"ผสมกลิ่นวานิลลาและครีมชีส", durationMinutes:3 },
    ],
    yieldQty: 200, yieldUnit: "g", costPerBatch: 22, usedInRecipeIds: ["RCP-003", "RCP-004", "RCP-002"], updatedAt: "2024-06-10", note: "",
  },
  {
    id: "SUB-005", sku: "SUB-005", name: "เนื้อเค้กปอนด์", category: "เนื้อเค้ก",
    ingredients: [
      { ingredientId:"ING-001", name:"แป้งสาลี",  emoji:"🌾", qty:250, unit:"g"  },
      { ingredientId:"ING-003", name:"ไข่ไก่",    emoji:"🥚", qty:4,   unit:"ฟอง"},
      { ingredientId:"ING-004", name:"เนยสด",     emoji:"🧈", qty:200, unit:"g"  },
      { ingredientId:"ING-007", name:"น้ำตาลทราย",emoji:"🍬", qty:200, unit:"g"  },
      { ingredientId:"ING-002", name:"นมสด",      emoji:"🥛", qty:50,  unit:"ml" },
      { ingredientId:"ING-009", name:"ผงฟู",       emoji:"🫙", qty:3,   unit:"g"  },
    ],
    steps: [
      { order:1, title:"ตีเนย", description:"ตีเนยกับน้ำตาลจนขาวฟู ประมาณ 10 นาที", durationMinutes:10 },
      { order:2, title:"ใส่ไข่", description:"ใส่ไข่ทีละฟองตีจนเข้ากัน", durationMinutes:5 },
      { order:3, title:"ผสมแป้ง", description:"ใส่แป้งและนมสลับกัน", durationMinutes:5 },
      { order:4, title:"อบ 170°C", description:"อบนาน 50-60 นาที", durationMinutes:55 },
    ],
    yieldQty: 1, yieldUnit: "ก้อน", costPerBatch: 65, usedInRecipeIds: ["RCP-005", "RCP-006"], updatedAt: "2024-06-12", note: "",
  },
  {
    id: "SUB-006", sku: "SUB-006", name: "แป้งซาวโดว์ Starter", category: "แป้ง",
    ingredients: [
      { ingredientId:"ING-001", name:"แป้งสาลี",    emoji:"🌾", qty:100, unit:"g"  },
      { ingredientId:"ING-012", name:"น้ำเปล่า",    emoji:"💧", qty:100, unit:"ml" },
      { ingredientId:"ING-010", name:"ยีสต์แห้ง",   emoji:"🫙", qty:1,   unit:"g"  },
    ],
    steps: [
      { order:1, title:"ผสม Starter", description:"ผสมแป้ง น้ำ ยีสต์แห้ง คนให้เข้ากัน", durationMinutes:5 },
      { order:2, title:"หมักในอุณหภูมิห้อง", description:"หมัก 8-12 ชั่วโมงที่อุณหภูมิห้อง", durationMinutes:480 },
    ],
    yieldQty: 200, yieldUnit: "g", costPerBatch: 8, usedInRecipeIds: ["RCP-007", "RCP-008"], updatedAt: "2024-06-08", note: "ต้อง refresh ทุก 24 ชม.",
  },
  {
    id: "SUB-007", sku: "SUB-007", name: "ไส้สตรอว์เบอร์รี", category: "ไส้",
    ingredients: [
      { ingredientId:"ING-005", name:"สตรอว์เบอร์รีสด",emoji:"🍓", qty:200, unit:"g"  },
      { ingredientId:"ING-007", name:"น้ำตาลทราย",     emoji:"🍬", qty:80,  unit:"g"  },
      { ingredientId:"ING-013", name:"เจลาติน",         emoji:"🫙", qty:5,   unit:"g"  },
    ],
    steps: [
      { order:1, title:"ต้มสตรอว์เบอร์รี", description:"ต้มกับน้ำตาลจนข้น", durationMinutes:15 },
      { order:2, title:"ใส่เจลาติน", description:"ละลายเจลาตินในน้ำแล้วใส่", durationMinutes:5 },
      { order:3, title:"พักให้เย็น", description:"แช่เย็นจนเซ็ตตัว", durationMinutes:60 },
    ],
    yieldQty: 250, yieldUnit: "g", costPerBatch: 28, usedInRecipeIds: ["RCP-002"], updatedAt: "2024-06-11", note: "",
  },
];

// --- Mock Main Recipes ---
export const MOCK_MAIN_RECIPES: MainRecipe[] = [
  {
    id: "RCP-001", name: "สูตรเค้กช็อกโกแลตชั้น",
    productId: "CK-001", productName: "เค้กช็อกโกแลตชั้น", productEmoji: "🎂",
    productType: "ready", gradientFrom: "#fce7f3", gradientTo: "#f9a8d4",
    subRecipeRefs: [
      { subRecipeId:"SUB-001", name:"เนื้อเค้กช็อกโกแลต", qty:1, unit:"batch" },
      { subRecipeId:"SUB-003", name:"ครีมช็อกโกแลต",      qty:1, unit:"batch" },
    ],
    ingredients: [
      { ingredientId:"ING-001", name:"แป้งสาลี", emoji:"🌾", qty:120, unit:"g" },
      { ingredientId:"ING-006", name:"ผงโกโก้",  emoji:"🍫", qty:30,  unit:"g" },
      { ingredientId:"ING-002", name:"นมสด",      emoji:"🥛", qty:80,  unit:"ml"},
    ],
    steps: [
      { order:1, title:"เตรียมเนื้อเค้ก", description:"ใช้ Sub-recipe เนื้อเค้กช็อกโกแลต อบที่ 180°C 30 นาที", durationMinutes:45 },
      { order:2, title:"อบที่ 180°C",      description:"อบนาน 30 นาทีจนขึ้นฟู", durationMinutes:30 },
      { order:3, title:"ทำครีมช็อกโกแลต", description:"ใช้ Sub-recipe ครีมช็อกโกแลต", durationMinutes:20 },
      { order:4, title:"ประกอบเค้ก",      description:"วางชั้นเค้กสลับครีม 3 ชั้น", durationMinutes:15 },
      { order:5, title:"ตกแต่งและแช่เย็น",description:"แช่เย็นอย่างน้อย 30 นาทีก่อนเสิร์ฟ", durationMinutes:30 },
    ],
    yieldQty: 1, yieldUnit: "ชิ้น", costPerBatch: 95, durationMinutes: 150, updatedAt: "2024-06-15", note: "",
  },
  {
    id: "RCP-002", name: "สูตรเค้กสตรอว์เบอร์รีครีม",
    productId: "CK-002", productName: "เค้กสตรอว์เบอร์รีครีม", productEmoji: "🎂",
    productType: "ready", gradientFrom: "#fce7f3", gradientTo: "#fbcfe8",
    subRecipeRefs: [
      { subRecipeId:"SUB-002", name:"เนื้อเค้กวานิลลา", qty:1, unit:"batch" },
      { subRecipeId:"SUB-004", name:"ครีมวานิลลา",       qty:1, unit:"batch" },
      { subRecipeId:"SUB-007", name:"ไส้สตรอว์เบอร์รี", qty:1, unit:"batch" },
    ],
    ingredients: [],
    steps: [
      { order:1, title:"เตรียมทุก Sub-recipe",  description:"เนื้อเค้กวานิลลา + ครีมวานิลลา + ไส้สตรอว์เบอร์รี", durationMinutes:60 },
      { order:2, title:"ประกอบและตกแต่ง",     description:"ชั้นเค้ก > ไส้ > ครีม สลับกัน 3 ชั้น", durationMinutes:20 },
    ],
    yieldQty: 1, yieldUnit: "ชิ้น", costPerBatch: 75, durationMinutes: 100, updatedAt: "2024-06-13", note: "",
  },
  {
    id: "RCP-003", name: "สูตรคัพเค้กวานิลลาครีม",
    productId: "CP-001", productName: "คัพเค้กวานิลลาครีม", productEmoji: "🧁",
    productType: "ready", gradientFrom: "#fef9c3", gradientTo: "#fcd34d",
    subRecipeRefs: [
      { subRecipeId:"SUB-002", name:"เนื้อเค้กวานิลลา", qty:1, unit:"batch" },
      { subRecipeId:"SUB-004", name:"ครีมวานิลลา",       qty:1, unit:"batch" },
    ],
    ingredients: [],
    steps: [
      { order:1, title:"เตรียม + อบเนื้อเค้ก", description:"ใช้ Sub-recipe เนื้อเค้กวานิลลา อบ 170°C 20 นาที", durationMinutes:35 },
      { order:2, title:"บีบครีม",               description:"บีบครีมวานิลลาลงบนคัพเค้กที่เย็นแล้ว", durationMinutes:10 },
    ],
    yieldQty: 12, yieldUnit: "ชิ้น", costPerBatch: 42, durationMinutes: 60, updatedAt: "2024-06-10", note: "",
  },
  {
    id: "RCP-004", name: "สูตรเค้กวันเกิด Custom",
    productId: "CK-003", productName: "เค้กวันเกิด Custom", productEmoji: "🎂",
    productType: "preorder", gradientFrom: "#ede9fe", gradientTo: "#c4b5fd",
    subRecipeRefs: [
      { subRecipeId:"SUB-002", name:"เนื้อเค้กวานิลลา", qty:2, unit:"batch" },
      { subRecipeId:"SUB-004", name:"ครีมวานิลลา",       qty:2, unit:"batch" },
    ],
    ingredients: [
      { ingredientId:"ING-014", name:"น้ำตาลฟองดองท์", emoji:"🍬", qty:300, unit:"g" },
      { ingredientId:"ING-015", name:"สีผสมอาหาร",      emoji:"🎨", qty:10,  unit:"g" },
    ],
    steps: [
      { order:1, title:"เตรียมเนื้อเค้กและครีม", description:"ทำ Sub-recipe ทั้ง 2 แบบ × 2 batch", durationMinutes:80 },
      { order:2, title:"ประกอบเค้ก",              description:"ประกอบเค้ก 4 ชั้น", durationMinutes:20 },
      { order:3, title:"ตกแต่ง Custom",            description:"ตกแต่งตามออเดอร์ลูกค้า", durationMinutes:60 },
    ],
    yieldQty: 1, yieldUnit: "ชิ้น", costPerBatch: 140, durationMinutes: 300, updatedAt: "2024-06-14", note: "ต้องรับออเดอร์ล่วงหน้า 5 วัน",
  },
  {
    id: "RCP-005", name: "สูตรเค้กปอนด์เลมอน",
    productId: "PD-001", productName: "เค้กปอนด์เลมอน", productEmoji: "🍰",
    productType: "preorder", gradientFrom: "#dbeafe", gradientTo: "#93c5fd",
    subRecipeRefs: [{ subRecipeId:"SUB-005", name:"เนื้อเค้กปอนด์", qty:1, unit:"batch" }],
    ingredients: [
      { ingredientId:"ING-005", name:"น้ำมะนาว", emoji:"🍋", qty:45, unit:"ml" },
      { ingredientId:"ING-016", name:"ผิวมะนาว", emoji:"🍋", qty:5,  unit:"g"  },
      { ingredientId:"ING-007", name:"น้ำตาลเคลือบ",emoji:"🍬",qty:50,unit:"g" },
    ],
    steps: [
      { order:1, title:"ทำเนื้อเค้กปอนด์", description:"ใช้ Sub-recipe เนื้อเค้กปอนด์", durationMinutes:70 },
      { order:2, title:"ทำน้ำเคลือบเลมอน",  description:"ผสมน้ำมะนาวกับน้ำตาล", durationMinutes:5 },
      { order:3, title:"เคลือบเค้ก",          description:"ราดน้ำเคลือบขณะเค้กยังอุ่น", durationMinutes:5 },
    ],
    yieldQty: 1, yieldUnit: "ก้อน", costPerBatch: 78, durationMinutes: 90, updatedAt: "2024-06-12", note: "",
  },
];

export const MOCK_PRODUCTS_WITHOUT_RECIPE = [
  { id: "SD-001", name: "ซาวโดว์ออริจินัล",   emoji: "🫓", productType: "preorder" as const },
  { id: "CP-002", name: "คัพเค้กมัทฉะ",       emoji: "🧁", productType: "ready"    as const },
  { id: "BR-001", name: "ขนมปังโฮลวีต",       emoji: "🍞", productType: "ready"    as const },
];