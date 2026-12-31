import type { Types } from "mongoose";
import { Notification } from "../models/notification.js";
import { UserModel } from "../models/user.js";

type Message = { type: string; title: string; message: string; link?: string };
type Id = Types.ObjectId | string | null | undefined;

/** A failed notification must never undo the action that triggered it, so errors are logged and swallowed. */
export async function notify(userIds: Id | Id[], message: Message) {
  const ids = (Array.isArray(userIds) ? userIds : [userIds]).filter(Boolean);
  if (!ids.length) return;
  try {
    await Notification.insertMany(ids.map((userId) => ({ userId, ...message })));
  } catch (error) {
    console.error("Could not save notification", message.type, error);
  }
}

export async function notifyAdmins(message: Message) {
  const admins = await UserModel.find({ role: "admin", isActive: { $ne: false } }, "_id").lean();
  await notify(admins.map((a) => a._id), message);
}
