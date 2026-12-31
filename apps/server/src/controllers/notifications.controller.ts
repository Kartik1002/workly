// The person's own notifications.

import {
  type ApiSuccessResponse,
  idSchema,
  listNotificationsQuerySchema,
  type NotificationPage,
  type UnreadCount,
  updateNotificationInputSchema,
} from "@workly/shared";
import type { Request, Response } from "express";

import { getActor } from "../middlewares/authenticate.js";
import * as notificationsService from "../services/notifications.service.js";
import { parseInput } from "../validators/parse-input.js";

export async function listNotifications(req: Request, res: Response<ApiSuccessResponse<NotificationPage>>): Promise<void> {
  res.json({ data: await notificationsService.listNotifications(getActor(req), parseInput(listNotificationsQuerySchema, req.query)) });
}

export async function getUnreadCount(req: Request, res: Response<ApiSuccessResponse<UnreadCount>>): Promise<void> {
  res.json({ data: { count: await notificationsService.countUnread(getActor(req)) } });
}

export async function updateNotification(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  const id = parseInput(idSchema, req.params.notificationId);
  const { isRead } = parseInput(updateNotificationInputSchema, req.body);
  await notificationsService.setNotificationRead(getActor(req), id, isRead);
  res.json({ data: null });
}

export async function markAllRead(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  await notificationsService.markAllNotificationsRead(getActor(req));
  res.json({ data: null });
}
