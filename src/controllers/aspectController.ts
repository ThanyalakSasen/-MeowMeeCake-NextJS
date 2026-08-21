import Aspect from "@/models/aspectModel";
import { createCrudController } from "@/lib/createCrudController";

const aspectController = createCrudController(Aspect);

export const { getAll, getById, create, update, remove } = aspectController;
export default aspectController;
