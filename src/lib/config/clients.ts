import { google } from "googleapis";
import { ClientConfigSchema, type ClientConfig } from "../../models/schemas";
import { getEnv } from "./env";
import { parseServiceAccountCredentials } from "./credentials";

const TRUTHY_VALUES = new Set(["true", "1", "yes", "y", "نعم"]);

export function truthy(value: string | undefined | null): boolean {
  if (value == null) return false;
  return TRUTHY_VALUES.has(value.trim().toLowerCase());
}

export function parseClientRow(headers: string[], row: string[]): ClientConfig | null {
  const record: Record<string, unknown> = {};
  for (let i = 0; i < headers.length; i++) {
    const key = headers[i]?.trim();
    const raw = row[i]?.trim();
    if (!key || !raw) continue;
    if (key === "enabled") {
      record[key] = truthy(raw);
    } else {
      record[key] = raw;
    }
  }
  if (!record["name"]) return null;
  const parsed = ClientConfigSchema.safeParse(record);
  if (!parsed.success) return null;
  return parsed.data;
}

export function findClient(clients: ClientConfig[], name: string): ClientConfig | null {
  const target = name.trim().toLowerCase();
  return clients.find((c) => c.name.trim().toLowerCase() === target) ?? null;
}

function sheetsClient() {
  const env = getEnv();
  const credentials = parseServiceAccountCredentials(env.GOOGLE_SERVICE_ACCOUNT_JSON);
  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
  });
  return google.sheets({ version: "v4", auth });
}

export async function loadClients(): Promise<ClientConfig[]> {
  const env = getEnv();
  const sheets = sheetsClient();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: env.CLIENTS_SHEET_ID,
    range: "clients",
  });
  const rows = (res.data.values ?? []) as string[][];
  if (rows.length === 0) return [];
  const headers = rows[0] ?? [];
  return rows.slice(1).map((r) => parseClientRow(headers, r)).filter((c): c is ClientConfig => c !== null);
}

export async function loadClient(name: string): Promise<ClientConfig | null> {
  const all = await loadClients();
  return findClient(all, name);
}
