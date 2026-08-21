import Recipe from "@/models/recipeModel";
import { createCrudController } from "@/lib/createCrudController";

const recipeController = createCrudController(Recipe);

export const { getAll, getById, create, update, remove } = recipeController;
export default recipeController;
