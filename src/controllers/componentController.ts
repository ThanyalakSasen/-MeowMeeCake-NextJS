import Component from "@/models/componentModel";
import { createCrudController } from "@/lib/createCrudController";

const componentController = createCrudController(Component);

export const { getAll, getById, create, update, remove } = componentController;
export default componentController;
