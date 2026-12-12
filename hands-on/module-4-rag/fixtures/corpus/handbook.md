# Acme Product Handbook

Internal reference for support and engineering. Facts in this handbook are the source of truth for customer questions.

## Refunds and Returns

Customers on the monthly plan may return items within 30 days of the purchase date. After day 30 the monthly return window closes and returns are accepted only as store credit. To start a return, open Settings, Billing, then Returns, and print the prepaid label.

Customers on the annual plan may cancel within 14 days for a full refund. After day 14, annual plans are refunded on a pro-rata basis for whole unused months. Refunds are sent to the original payment method within 5 to 10 business days. Gift card purchases are refunded as store credit, never to a bank account.

Return shipping is free for defective items. For change-of-mind returns the customer pays return postage, which is deducted from the refund when the prepaid label is not used. Items must be unused and in original packaging, except when the item arrived damaged.

## Shipping and Delivery

Standard shipping is free on orders over $75. Orders at or below $75 pay a $4.90 standard shipping fee. Standard delivery takes 3 to 5 business days after the order ships. Orders ship from our warehouse within 1 business day of payment clearing, Monday to Friday, excluding public holidays.

Express delivery arrives within 24 hours for $12. The express option is available only for orders placed before 14:00 UTC on business days. Weekend express orders ship on the next business day. Remote areas may take one additional day even on express.

Tracking numbers are emailed as soon as the carrier collects the parcel. If tracking shows no movement for 5 business days, support issues a replacement or a full refund without requiring the customer to file a claim first.

## Warranty

Every product includes a warranty that covers manufacturing defects for 24 months from the delivery date. The warranty does not cover accidental damage, liquid damage, or wear from commercial use. Warranty claims need the order number and photos of the defect.

The battery warranty lasts 12 months from the delivery date. Battery capacity below 80 percent within the first year is treated as a defect. Batteries are replaced, not repaired, and the replacement ships within 3 business days.

Accidental damage cover is available only through the ShieldCare add-on. ShieldCare costs $6 per month and must be added within 30 days of purchase. ShieldCare covers cracked screens and liquid damage, with a $49 excess per claim.

## Plans and Pricing

The monthly plan costs $12 per month, billed monthly, cancel at any time. The annual plan costs $120 per year and saves 17 percent versus paying monthly. Annual plans renew automatically unless cancelled before the renewal date.

The team plan costs $29 per user per month with a minimum of 5 seats. Team seats are billed monthly in advance and unused seats are credited at the next invoice. Enterprise pricing is custom and includes the 99.9 percent uptime SLA.

Prices exclude VAT where VAT applies. Nonprofit organisations receive a 20 percent discount on annual plans. Students receive the monthly plan at $6 per month with a verified student email address.

## Support Hours

Human support is available Monday to Friday, 09:00 to 17:00 UTC, by email and live chat. Critical production issues on Enterprise plans are answered within 1 hour at any time. Automated chat is available 24 hours a day, 7 days a week for order status questions.

Average first response time for standard tickets is under 4 business hours. Tickets marked urgent are answered within 2 business hours during support hours. Support is closed on public holidays in the United Kingdom and the United States.

## Authentication and SSO

Single sign-on supports SAML 2.0, Okta, and Microsoft Entra ID. Google and GitHub social login are available on all plans. SSO is enforced workspace-wide once an admin enables it, and password login can then be disabled.

SCIM provisioning is available on Team and Enterprise plans. SCIM deprovisioning disables the user account within 15 minutes. Session tokens expire after 12 hours of inactivity and must be renewed by signing in again.

## API Keys

API keys rotate every 90 days. Live keys are prefixed rk_live_ followed by 32 characters. Test keys are prefixed rk_test_ and never touch production data. A key can be revoked instantly from Settings, Developers, API Keys.

The previous key stays valid for 24 hours after rotation to allow a rolling deploy. API requests are limited to 600 requests per minute per key. Keys with the read-only scope cannot create or modify resources.

## Passwords and MFA

Passwords must be at least 12 characters long and must not appear in known breach lists. Multi-factor authentication is required for workspace admins. MFA is optional for standard members but strongly recommended.

Password reset links expire after 30 minutes. After 5 failed sign-in attempts the account is locked for 15 minutes. Recovery codes are shown once at setup and cannot be retrieved later.

## Data Retention

Backups are retained for 90 days and then permanently deleted. Application logs are retained for 24 months, while error logs are retained for 90 days. Deleted accounts are anonymised within 30 days of the deletion request.

Data export requests are fulfilled within 30 days as a ZIP archive. Exports include documents, invoices, and audit history. Support tickets are kept for 24 months after closure and then deleted.

## Uptime and Status

The public status page is published at status.acme.example. Enterprise plans include a 99.9 percent uptime SLA measured monthly. Service credits of 10 percent apply when uptime falls below 99.9 percent in a calendar month.

Planned maintenance is announced at least 7 days in advance on the status page. Maintenance windows run on Sundays between 02:00 and 04:00 UTC. Emergency maintenance is announced as soon as it is scheduled.
