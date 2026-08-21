import PreorderRound from "@/models/preorderRoundModel";
import { createCrudController } from "@/lib/createCrudController";

const preorderRoundController = createCrudController(PreorderRound);

export const { getAll, getById, create, update, remove } = preorderRoundController;
export default preorderRoundController;
