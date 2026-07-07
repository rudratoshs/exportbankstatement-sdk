# Export Bank Statement — API clients

Official clients and tooling for the [Export Bank Statement API](https://www.exportbankstatement.com/docs/api). All of these track the OpenAPI 3 spec at `/api/v1/openapi.json`.

| Client | Path | Runtime | Dependencies |
|---|---|---|---|
| TypeScript / JavaScript | [`typescript/`](./typescript) | Node 18+ | none |
| Python | [`python/`](./python) | Python 3.8+ | none (standard library) |
| Postman collection | [`postman/`](./postman) | Postman | — |

## Quick links

- **TypeScript**: [`typescript/README.md`](./typescript/README.md) — `new ExportBankStatement({ apiKey }).convert(pdfBytes)`
- **Python**: [`python/README.md`](./python/README.md) — `Client(api_key).convert("statement.pdf")`
- **Postman**: import [`Export-Bank-Statement.postman_collection.json`](./postman/Export-Bank-Statement.postman_collection.json), set the `apiKey` and `baseUrl` variables.

Get a key (live or `ebs_test_` sandbox) in your [account](https://www.exportbankstatement.com/account). Sandbox keys return a fixed sample so you can integrate before going live — no quota, no real conversion.
