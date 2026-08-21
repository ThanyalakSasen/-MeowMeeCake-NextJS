import mongoose from "mongoose";

const ingredientTransactionSchema = new mongoose.Schema(
  {
    ingredient_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ingredients",
      required: true,
    },
    type: {
      // use = เบิกใช้ (ลดสต็อก), receive = รับเข้า (เพิ่มสต็อก), adjust = ปรับยอดนับสต็อก
      type: String,
      enum: ["use", "receive", "adjust"],
      required: true,
    },
    qty: {
      type: Number,
      required: true,
      min: 0,
    },
    unit_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Units",
      required: true,
    },
    note: {
      type: String,
      default: "",
    },
    po_ref: {
      // อ้างอิงใบสั่งซื้อ (ถ้ามี) — ยังไม่มี PurchaseOrder model แยก จึงเก็บเป็นเลขที่อ้างอิงแบบข้อความไปก่อน
      type: String,
      default: null,
    },
    performed_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
      required: true,
    },
    deleted_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
  }
);

ingredientTransactionSchema.index({ ingredient_id: 1, created_at: -1 });
ingredientTransactionSchema.index({ type: 1 });
ingredientTransactionSchema.index({ deleted_at: 1 });

const IngredientTransaction =
  mongoose.models.IngredientTransactions ||
  mongoose.model("IngredientTransactions", ingredientTransactionSchema);

export default IngredientTransaction;
