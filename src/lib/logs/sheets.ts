import { google } from "googleapis";
import { getEnv } from "../config/env";
import type { PublishResult } from "../../models/schemas";

export function columnLetter(n: number): string {
  let s = "";
  let x = n;
  while (x > 0) {
    const r = (x - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    x = Math.floor((x - 1) / 26);
  }
  return s;
}

export function buildLogRow(input: {
  clientName: string;
  postText: string;
  results: PublishResult[];
}): string[] {
  const ts = input.results[0]?.timestamp ?? new Date();
  const platformMap: Record<string, string> = {};
  for (const r of input.results) {
    platformMap[r.platform] = r.success ? (r.url ?? "") : `ERROR: ${r.error ?? ""}`;
  }
  return [
    ts.toISOString(),
    input.clientName,
    input.postText,
    platformMap.facebook ?? "",
    platformMap.instagram ?? "",
    platformMap.tiktok ?? "",
    platformMap.linkedin ?? "",
    platformMap.x ?? "",
    platformMap.telegram ?? "",
  ];
}

function sheetsClient() {
  const env = getEnv();
  const credentials = JSON.parse(Buffer.from(env.GOOGLE_SERVICE_ACCOUNT_JSON, "base64").toString("utf-8"));
  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  return google.sheets({ version: "v4", auth });
}

export async function appendLogRow(sheetId: string, tab: string, row: string[]): Promise<void> {
  const sheets = sheetsClient();
  await sheets.spreadsheets.values.append({
    spreadsheetId: sheetId,
    range: tab,
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [row] },
  });
}
