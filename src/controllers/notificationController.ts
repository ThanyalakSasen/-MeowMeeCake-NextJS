import Notification from "@/models/notificationModel";
import { createCrudController } from "@/lib/createCrudController";

const notificationController = createCrudController(Notification);

export const { getAll, getById, create, update, remove } = notificationController;
export default notificationController;
