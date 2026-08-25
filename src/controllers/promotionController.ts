import PromotionModel from "@/models/promotionModel";
import { createCrudController } from "@/lib/createCrudController";

const promotionController = createCrudController(PromotionModel, {
  menuKey: "promotions",
});

export const { getAll, getById, create, update, remove } = promotionController;
export default promotionController;
