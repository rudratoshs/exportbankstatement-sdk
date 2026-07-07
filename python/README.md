# export-bank-statement (Python)

Thin, dependency-free Python client for the [Export Bank Statement API](https://www.exportbankstatement.com/docs/api). Standard library only — Python 3.8+.

## Usage

```python
import os, uuid
from export_bank_statement import Client, ApiError

ebs = Client(api_key=os.environ["EBS_API_KEY"])

# JSON (default) — pass a path or raw bytes
result = ebs.convert("statement.pdf", idempotency_key=str(uuid.uuid4()))
print(result["reconciled"], result["totals"])

# A file format (csv | xlsx | ofx | qbo) → raw bytes + metadata
ofx = ebs.convert("statement.pdf", format="ofx", currency="GBP")
with open(ofx["filename"] or "statement.ofx", "wb") as f:
    f.write(ofx["bytes"])

# Plan & usage
print(ebs.account())
```

## Sandbox

Use a `ebs_test_…` key to integrate before going live — `convert()` returns a fixed sample (no real conversion, no quota, no PDF needed):

```python
sandbox = Client(api_key="ebs_test_…")
print(sandbox.convert())  # deterministic sample
```

## Errors

Failures raise `ApiError` with `status`, `code`, `detail`, and `request_id`:

```python
try:
    ebs.convert(b"...", format="ofx")
except ApiError as e:
    print(e.status, e.code, e.detail, e.request_id)
```

Tracks the OpenAPI spec at `/api/v1/openapi.json`.
