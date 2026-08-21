import PreorderRoundItem from "@/models/preorderRoundItemModel";
import { createCrudController } from "@/lib/createCrudController";

const preorderRoundItemController = createCrudController(PreorderRoundItem);

export const { getAll, getById, create, update, remove } = preorderRoundItemController;
export default preorderRoundItemController;
