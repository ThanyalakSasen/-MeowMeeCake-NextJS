import PromotionUsagesModel from "@/models/promotionUsagesModel";
import { createCrudController } from "@/lib/createCrudController";

const promotionUsagesController = createCrudController(PromotionUsagesModel);

export const { getAll, getById, create, update, remove } = promotionUsagesController;
export default promotionUsagesController;
