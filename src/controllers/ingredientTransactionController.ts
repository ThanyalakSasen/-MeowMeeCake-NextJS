import IngredientTransaction from "@/models/ingredientTransactionModel";
import { createCrudController } from "@/lib/createCrudController";

const ingredientTransactionController = createCrudController(IngredientTransaction, {
  menuKey: "stock",
});

export const { getAll, getById, create, update, remove } = ingredientTransactionController;
export default ingredientTransactionController;
