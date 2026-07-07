# @exportbankstatement/sdk

Thin, zero-dependency TypeScript/JavaScript client for the [Export Bank Statement API](https://www.exportbankstatement.com/docs/api). Requires Node 18+ (uses the global `fetch`/`FormData`/`Blob`). Ships as TypeScript source — compile with `tsc`, or run directly with `tsx`/Bun/Deno.

## Usage

```ts
import { readFile } from "node:fs/promises";
import { ExportBankStatement, ApiError } from "@exportbankstatement/sdk";

const ebs = new ExportBankStatement({ apiKey: process.env.EBS_API_KEY! });

// JSON (default)
const result = await ebs.convert(await readFile("statement.pdf"), { idempotencyKey: crypto.randomUUID() });
console.log(result.reconciled, result.totals);

// A file format (csv | xlsx | ofx | qbo) → raw bytes + metadata
const ofx = await ebs.convert(await readFile("statement.pdf"), { format: "ofx", currency: "GBP" });
await writeFile(ofx.filename ?? "statement.ofx", ofx.bytes);

// Plan & usage
console.log(await ebs.account());
```

## Sandbox

Use a `ebs_test_…` key to integrate before going live — `convert()` returns a fixed sample statement (no real conversion, no quota, no PDF needed):

```ts
const sandbox = new ExportBankStatement({ apiKey: "ebs_test_…" });
console.log(await sandbox.convert(null)); // deterministic sample
```

## Errors

Failures throw `ApiError` with `status`, `code`, `detail`, and `requestId` (mirrors the API's error envelope):

```ts
try {
  await ebs.convert(buf, { format: "ofx" });
} catch (e) {
  if (e instanceof ApiError) console.error(e.status, e.code, e.detail, e.requestId);
}
```

The client tracks the OpenAPI spec at `/api/v1/openapi.json`. See the [API quickstart](https://www.exportbankstatement.com/docs/api).
