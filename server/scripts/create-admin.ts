/** Creates the first admin from ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD. There is no HTTP route that can do this. */
import mongoose from "mongoose";
import { createStaffAccount } from "../src/auth.js";
import { UserModel } from "../src/models/user.js";
import { operatorSchema } from "../src/lib/schemas.js";

const input = operatorSchema.pick({ name: true, email: true, password: true }).safeParse({
  name: process.env.ADMIN_NAME ?? "Admin",
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
});

if (!input.success) {
  for (const issue of input.error.issues) console.error(`ADMIN_${String(issue.path[0]).toUpperCase()}: ${issue.message}`);
  process.exitCode = 1;
} else if (await UserModel.exists({ email: input.data.email })) {
  console.log(`${input.data.email} already has an account. Nothing changed.`);
} else {
  await createStaffAccount({ ...input.data, role: "admin" });
  console.log(`Admin ${input.data.email} created.`);
}
await mongoose.disconnect();
