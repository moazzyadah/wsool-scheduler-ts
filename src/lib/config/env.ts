import { z } from "zod";

const EnvSchema = z.object({
  WEBHOOK_AUTH_USER: z.string().min(1),
  WEBHOOK_AUTH_PASS: z.string().min(1),
  ANTHROPIC_API_KEY: z.string().min(1),
  S3_ENDPOINT: z.string().url(),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  S3_BUCKET: z.string().min(1),
  S3_REGION: z.string().min(1),
  S3_PUBLIC_BASE_URL: z.string().url(),
  METRICOOL_API_TOKEN: z.string().min(1),
  NCA_TOOLKIT_URL: z.string().url(),
  CLIENTS_SHEET_ID: z.string().min(1),
  GOOGLE_SERVICE_ACCOUNT_JSON: z.string().min(1),
  EVOLUTION_API_URL: z.string().url(),
  EVOLUTION_API_KEY: z.string().min(1),
  EVOLUTION_INSTANCE: z.string().min(1),
  NOTIFY_WHATSAPP_NUMBER: z.string().min(1),
});

export type Env = z.infer<typeof EnvSchema>;

let cached: Env | null = null;

export function getEnv(opts: { fresh?: boolean } = {}): Env {
  if (cached && !opts.fresh) return cached;
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(
      `Invalid environment:\n${parsed.error.issues
        .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
        .join("\n")}`
    );
  }
  cached = parsed.data;
  return cached;
}
