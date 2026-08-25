import User from "@/models/userModel";
import { createCrudController } from "@/lib/createCrudController";

// ไม่ส่ง field ที่อ่อนไหวกลับไปกับ GET (password ยังไม่ได้ hash ในโปรเจกต์นี้ด้วย — ยิ่งต้องกันไว้)
const userController = createCrudController(User, {
  excludeFields: [
    "password",
    "reset_password_token",
    "reset_password_token_expiry",
    "email_verify_token",
    "verification_token_expiry",
    "failed_login_attempts",
    "lockout_until",
  ],
  menuKey: "employees",
});

export const { getAll, getById, create, update, remove } = userController;
export default userController;
