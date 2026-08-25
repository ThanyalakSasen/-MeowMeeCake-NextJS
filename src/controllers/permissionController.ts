import PermissionModel from "@/models/permissionModel";
import { createCrudController } from "@/lib/createCrudController";

const permissionController = createCrudController(PermissionModel, {
  menuKey: "employees",
});

export const { getAll, getById, create, update, remove } = permissionController;
export default permissionController;
