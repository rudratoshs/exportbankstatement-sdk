/**
 * Official TypeScript/JavaScript client for the Export Bank Statement API.
 * Thin, zero-dependency (Node 18+ global fetch/FormData/Blob). Tracks the OpenAPI
 * spec at https://www.exportbankstatement.com/api/v1/openapi.json.
 */

export type ExportFormat = "json" | "csv" | "xlsx" | "ofx" | "qbo";

export interface Transaction {
  date: string;
  description: string;
  moneyIn: number;
  moneyOut: number;
  balance: number | null;
}

export interface Statement {
  account: string | null;
  openingBalance: number | null;
  closingBalance: number | null;
  reconciled: boolean;
  transactions: Transaction[];
}

export interface ConvertResponse {
  source: string;
  generatedAt: string;
  statementCount: number;
  reconciled: boolean;
  totals: { credits: number; debits: number; transactions: number };
  statements: Statement[];
}

export interface Account {
  plan: string;
  period: string;
  used: number;
  limit: number;
  remaining: number;
  reset: string;
}

/** A non-JSON format (csv/xlsx/ofx/qbo) is returned as raw bytes plus metadata. */
export interface FileResult {
  contentType: string;
  filename: string | null;
  bytes: Uint8Array;
  requestId: string | null;
}

/** Mirrors the API error envelope: { error, detail, requestId } + HTTP status. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly detail: string,
    readonly requestId: string | null,
  ) {
    super(`[${status} ${code}] ${detail}`);
    this.name = "ApiError";
  }
}

export interface ClientOptions {
  apiKey: string;
  baseUrl?: string;
  /** Inject a fetch implementation (defaults to global fetch). */
  fetch?: typeof fetch;
}

export interface ConvertOptions {
  format?: ExportFormat;
  /** ISO 4217 code for ofx/qbo, e.g. "GBP". */
  currency?: string;
  /** Set so retries don't convert or meter twice. */
  idempotencyKey?: string;
  filename?: string;
}

const DEFAULT_BASE_URL = "https://www.exportbankstatement.com/api/v1";

function parseFilename(cd: string | null): string | null {
  const m = cd ? /filename="([^"]+)"/.exec(cd) : null;
  return m ? m[1] : null;
}

export class ExportBankStatement {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: ClientOptions) {
    if (!options || !options.apiKey) throw new Error("ExportBankStatement: `apiKey` is required");
    this.apiKey = options.apiKey;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    if (typeof this.fetchImpl !== "function") {
      throw new Error("ExportBankStatement: no global fetch — use Node 18+ or pass `fetch`");
    }
  }

  /** Convert a statement PDF. Returns parsed JSON for `format: "json"` (default), or raw bytes otherwise. */
  convert(file: Blob | Uint8Array | ArrayBuffer | null, options?: ConvertOptions & { format?: "json" }): Promise<ConvertResponse>;
  convert(file: Blob | Uint8Array | ArrayBuffer | null, options: ConvertOptions & { format: Exclude<ExportFormat, "json"> }): Promise<FileResult>;
  async convert(file: Blob | Uint8Array | ArrayBuffer | null, options: ConvertOptions = {}): Promise<ConvertResponse | FileResult> {
    const qs = new URLSearchParams();
    if (options.format) qs.set("format", options.format);
    if (options.currency) qs.set("currency", options.currency);

    const headers: Record<string, string> = { Authorization: `Bearer ${this.apiKey}` };
    if (options.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey;

    const body = new FormData();
    const blob =
      file == null ? new Blob([], { type: "application/pdf" }) : file instanceof Blob ? file : new Blob([file as Uint8Array], { type: "application/pdf" });
    body.append("file", blob, options.filename ?? "statement.pdf");

    const res = await this.fetchImpl(`${this.baseUrl}/convert${qs.toString() ? `?${qs}` : ""}`, { method: "POST", headers, body });
    if (!res.ok) throw await toError(res);

    if ((options.format ?? "json") === "json") return (await res.json()) as ConvertResponse;
    return {
      contentType: res.headers.get("content-type") ?? "",
      filename: parseFilename(res.headers.get("content-disposition")),
      bytes: new Uint8Array(await res.arrayBuffer()),
      requestId: res.headers.get("x-request-id"),
    };
  }

  /** Plan, period, used, limit, remaining, reset for the calling key. */
  async account(): Promise<Account> {
    const res = await this.fetchImpl(`${this.baseUrl}/account`, { headers: { Authorization: `Bearer ${this.apiKey}` } });
    if (!res.ok) throw await toError(res);
    return (await res.json()) as Account;
  }
}

async function toError(res: Response): Promise<ApiError> {
  let body: { error?: string; detail?: string; requestId?: string } = {};
  try {
    body = (await res.json()) as typeof body;
  } catch {
    /* non-JSON error body */
  }
  return new ApiError(res.status, body.error ?? "error", body.detail ?? res.statusText, body.requestId ?? res.headers.get("x-request-id"));
}
