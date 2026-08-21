import SentimentResultModel from "@/models/sentimentResultModel";
import { createCrudController } from "@/lib/createCrudController";

// หมายเหตุ: model นี้ตั้ง timestamps เป็น { createdAt: "analyzed_at" } (ไม่ใช่ "created_at" แบบ model อื่น)
const sentimentResultController = createCrudController(SentimentResultModel, {
  sortField: "analyzed_at",
});

export const { getAll, getById, create, update, remove } = sentimentResultController;
export default sentimentResultController;
