import OrderItem from "@/models/orderItemModel";
import { createCrudController } from "@/lib/createCrudController";

const orderItemController = createCrudController(OrderItem, {
  menuKey: "orders",
});

export const { getAll, getById, create, update, remove } = orderItemController;
export default orderItemController;
