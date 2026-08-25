import ProductionItem from "@/models/productionItemModel";
import { createCrudController } from "@/lib/createCrudController";

const productionItemController = createCrudController(ProductionItem, {
  menuKey: "production",
});

export const { getAll, getById, create, update, remove } = productionItemController;
export default productionItemController;
