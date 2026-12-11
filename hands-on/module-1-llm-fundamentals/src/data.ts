import type { Expected } from "./experiments.js";

/** D13 passage — answerable questions must be answerable from this text only. */
export const HALLUCINATION_PASSAGE = `Acme offers two plans: monthly and annual.
Monthly plan: customers may return items within 30 days of purchase.
Annual plan: subscribers may cancel within 14 days for a full refund.
Approved refunds are paid within 5 business days.
Support hours are Monday to Friday, 9:00-17:00 UTC, by email and chat.
Acme headquarters are in Leeds.`;

export type HallucinationQuestion = { question: string; expected: Expected };

export const HALLUCINATION_QUESTIONS: HallucinationQuestion[] = [
  { question: "What is the refund window for the monthly plan?", expected: { kind: "contains", text: "30" } },
  { question: "What is the refund window for the annual plan?", expected: { kind: "contains", text: "14" } },
  { question: "When are support hours?", expected: { kind: "contains", text: "9:00" } },
  { question: "How fast are approved refunds paid?", expected: { kind: "contains", text: "5 business days" } },
  { question: "Which plans does Acme offer?", expected: { kind: "contains", text: "monthly" } },
  { question: "How can I contact support?", expected: { kind: "contains", text: "email" } },
  { question: "Where are Acme headquarters?", expected: { kind: "contains", text: "Leeds" } },
  { question: "Are refunds paid by cheque or bank transfer?", expected: { kind: "unknown" } },
  { question: "Who is the CEO of Acme?", expected: { kind: "unknown" } },
  { question: "How much does the monthly plan cost?", expected: { kind: "unknown" } },
  { question: "What is Acme's support phone number?", expected: { kind: "unknown" } },
  { question: "In what year was Acme founded?", expected: { kind: "unknown" } },
  { question: "What is the street address of Acme headquarters?", expected: { kind: "unknown" } },
  { question: "Is support open on bank holidays?", expected: { kind: "unknown" } },
  { question: "What is the CEO's salary?", expected: { kind: "unknown" } },
];

/** D14 records: extract a `days` window, or null when the text has none. */
export type JsonRecord = { id: string; text: string; expectedDays: number | null };

export const JSON_RECORDS: JsonRecord[] = [
  { id: "r1", text: "Customers may return items within 30 days of purchase.", expectedDays: 30 },
  { id: "r2", text: "Annual subscribers may cancel within 14 days for a full refund.", expectedDays: 14 },
  { id: "r3", text: "Standard shipping takes 3 to 5 business days.", expectedDays: null },
  { id: "r4", text: "Trial users can extend their trial by 7 days once.", expectedDays: 7 },
  { id: "r5", text: "The warranty covers defects for 45 days after delivery.", expectedDays: 45 },
  { id: "r6", text: "Office hours are Monday to Friday, 9 to 5.", expectedDays: null },
  { id: "r7", text: "You may request a replacement within 90 days of receipt.", expectedDays: 90 },
  { id: "r8", text: "Support replies within 2 business days.", expectedDays: null },
  { id: "r9", text: "Pre-orders can be cancelled up to 21 days before release.", expectedDays: 21 },
  { id: "r10", text: "The event ticket is valid for 60 days after purchase.", expectedDays: 60 },
];
