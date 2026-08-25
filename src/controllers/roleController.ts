import RoleModel from "@/models/roleModel";
import { createCrudController } from "@/lib/createCrudController";

const roleController = createCrudController(RoleModel, {
  menuKey: "employees",
});

export const { getAll, getById, create, update, remove } = roleController;
export default roleController;
