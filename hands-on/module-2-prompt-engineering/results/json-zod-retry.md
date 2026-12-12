# D18 — JSON + Zod retry (strict schema, max 2 attempts)

- Accuracy: **3/3** valid-and-correct records

| Text | Expected | Got | Attempts | Correct |
|------|----------|-----|----------|---------|
| Widget Pro costs 49 dollars and is in stock. | `{"name":"Widget Pro","price":49,"inStock":true}` | `{"name":"Widget Pro","price":49,"inStock":true}` | 1 | yes |
| Gadget Mini is out of stock and costs 25 dollars. | `{"name":"Gadget Mini","price":25,"inStock":false}` | `{"name":"Gadget Mini","price":25,"inStock":false}` | 1 | yes |
| The Mystery Box is in stock, but its price is not listed. | `{"name":"The Mystery Box","price":null,"inStock":true}` | `{"name":"The Mystery Box","price":null,"inStock":true}` | 1 | yes |
