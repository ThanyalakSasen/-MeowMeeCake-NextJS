import CartItem from "@/models/cartItemModel";
import { createCrudController } from "@/lib/createCrudController";

const cartItemController = createCrudController(CartItem);

export const { getAll, getById, create, update, remove } = cartItemController;
export default cartItemController;
