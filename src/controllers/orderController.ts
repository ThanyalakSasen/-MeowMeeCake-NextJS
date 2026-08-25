import Order from "@/models/orderModel";
import { createCrudController } from "@/lib/createCrudController";

const orderController = createCrudController(Order, {
  menuKey: "orders",
});

export const { getAll, getById, create, update, remove } = orderController;
export default orderController;
