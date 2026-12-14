# MCP client results (D64/D66/D67)

## listTools 

```text
list_collections, query, read_file, grep
```

## list_collections {} 

```text
Collections: corpus_v1
```

## query {"query":"refund window","topK":3} 

```text
[handbook.md:refunds-and-returns:0] (Acme Product Handbook - Refunds and Returns) Customers on the monthly plan may return items within 30 days of the purchase date. After day 30 the monthly return window closes and returns are accepted only as store credit. To start a return, open Settings, Billing, then Returns, and print the prepaid label. Customers on the annual plan may cancel within 14 days for a full refund. After day 14, annual plans are refunded on a pro-rata basis for...

[billing-guide.html:failed-payments-and-grace-period:0] (Acme Billing Guide - Failed Payments and Grace Period) Failed card payments are retried up to 3 times over 7 days before the workspace is restricted. The grace period is 10 days after the invoice due date. During the grace period all features remain available and no late fee is charged. If payment still fails after the grace period, the workspace becomes read-only until the balance is cleared. Data is never deleted during a payment restriction. Restor...

[billing-guide.html:billing-error-codes:0] (Acme Billing Guide - Billing Error Codes) Error PAY-402 means the card was declined for insufficient funds. Error PAY-410 means the card on file has expired and must be replaced before the next retry. Error PAY-429 means the payment gateway rate limit was reached; wait 60 seconds and retry. The standard product SKU WIDGET-PRO-49 is Widget Pro priced at $49. The add-on SKU SHIELDCARE-06 enables ShieldCare accidental damage cover in the sto...
```

## read_file {"path":"fixtures/sample.md"} 

```text
# Sample fixture document

Demo file for the MCP read_file and grep tools (D64/D67).

## Refunds

Customers may return items within 30 days of the purchase date.
Monthly plans renew on the first of each month.

## Support

Human support is available Monday to Friday, 09:00 to 17:00 UTC.

```

## grep {"pattern":"30 days"} 

```text
fixtures/notes/research.md:3: - The monthly return window is 30 days from purchase.
fixtures/sample.md:7: Customers may return items within 30 days of the purchase date.
```

## read_file {"path":"../module-6-mcp/.env.example"} — REJECTED (expected for allowlist probes)

```text
Refusing to read a secret-looking file: ../module-6-mcp/.env.example
```

## query {"query":"anything","collection":"not-allowlisted"} — REJECTED (expected for allowlist probes)

```text
Collection "not-allowlisted" is not allowlisted. Allowed: corpus_v1.
```

## readResource corpus://collections 

```text
{
  "collections": [
    "corpus_v1"
  ]
}
```
