import PreorderItem from "@/models/preorderItemModel";
import { createCrudController } from "@/lib/createCrudController";

const preorderItemController = createCrudController(PreorderItem);

export const { getAll, getById, create, update, remove } = preorderItemController;
export default preorderItemController;
