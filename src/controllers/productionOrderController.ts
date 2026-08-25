import ProductionOrder from "@/models/productionOrderModel";
import { createCrudController } from "@/lib/createCrudController";

const productionOrderController = createCrudController(ProductionOrder, {
  menuKey: "production",
});

export const { getAll, getById, create, update, remove } = productionOrderController;
export default productionOrderController;
