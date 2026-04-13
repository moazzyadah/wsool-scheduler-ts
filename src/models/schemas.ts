import { z } from "zod";

export const WebhookPayloadSchema = z.object({
  clientName: z.string().min(1),
  postText: z.string(),
  mediaUrl: z.string().url().optional(),
  mediaUrls: z.array(z.string().url()).optional(),
  scheduledTime: z.string().optional(),
  platforms: z.array(z.string()).min(1),
  extra: z.record(z.unknown()).optional(),
});
export type WebhookPayload = z.infer<typeof WebhookPayloadSchema>;

export const ClientConfigSchema = z.object({
  name: z.string().min(1),
  timezone: z.string().default("UTC"),
  metricoolBlogId: z.string().optional(),
  metricoolUserId: z.string().optional(),
  xApiKey: z.string().optional(),
  xApiSecret: z.string().optional(),
  xAccessToken: z.string().optional(),
  xAccessSecret: z.string().optional(),
  telegramBotToken: z.string().optional(),
  telegramChatId: z.string().optional(),
  sheetLogId: z.string().optional(),
  sheetLogTab: z.string().optional(),
  enabled: z.boolean().default(true),
});
export type ClientConfig = z.infer<typeof ClientConfigSchema>;

export const MediaAssetSchema = z.object({
  filename: z.string(),
  mimeType: z.string(),
  url: z.string().url(),
  sizeBytes: z.number().int().nonnegative(),
});
export type MediaAsset = z.infer<typeof MediaAssetSchema>;

export const AIOutputSchema = z.object({
  facebookCaption: z.string().default(""),
  instagramCaption: z.string().default(""),
  tiktokCaption: z.string().default(""),
  linkedinCaption: z.string().default(""),
  xCaption: z.string().default(""),
  telegramCaption: z.string().default(""),
  hashtags: z.array(z.string()).default([]),
  totalTokens: z.number().int().nonnegative().default(0),
});
export type AIOutput = z.infer<typeof AIOutputSchema>;

export const PublishResultSchema = z.object({
  platform: z.string(),
  success: z.boolean(),
  url: z.string().optional(),
  error: z.string().optional(),
  timestamp: z.coerce.date().default(() => new Date()),
});
export type PublishResult = z.infer<typeof PublishResultSchema>;
