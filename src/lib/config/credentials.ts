import { z } from "zod";

// Validate minimal Google Service Account JSON structure
const ServiceAccountSchema = z.object({
  type: z.string().min(1),
  project_id: z.string().min(1),
  private_key_id: z.string().min(1),
  private_key: z.string().min(1),
  client_email: z.string().email(),
  client_id: z.string().min(1),
  auth_uri: z.string().url(),
  token_uri: z.string().url(),
});

export type ServiceAccountCredentials = z.infer<typeof ServiceAccountSchema>;

export function parseServiceAccountCredentials(base64Json: string): ServiceAccountCredentials {
  const jsonStr = Buffer.from(base64Json, "base64").toString("utf-8");
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (err) {
    throw new Error(`Failed to parse service account JSON: ${String(err)}`);
  }
  const validated = ServiceAccountSchema.safeParse(parsed);
  if (!validated.success) {
    throw new Error(
      `Invalid service account credentials: ${validated.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ")}`
    );
  }
  return validated.data;
}
