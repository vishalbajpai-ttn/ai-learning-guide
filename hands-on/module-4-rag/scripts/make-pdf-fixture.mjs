// Generates fixtures/corpus/policy.pdf — a minimal, valid two-page PDF with a
// text layer, built by hand (correct xref offsets computed below). No deps.
// Run: node scripts/make-pdf-fixture.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PAGES = [
  [
    "Acme Security and Privacy Policy",
    "",
    "Personal data is encrypted with AES-256 at rest. All traffic is",
    "encrypted with TLS 1.3 in transit. Encryption keys are rotated",
    "every 12 months and stored in a dedicated key management service.",
    "",
    "We never train models on customer documents. Customer documents",
    "are processed only to provide the service that the customer",
    "requested. No customer content is used for advertising or",
    "product training.",
    "",
    "Security incidents affecting customer data are notified to",
    "customers within 72 hours of confirmation. An independent",
    "penetration test is performed once a year. Findings rated",
    "critical are remediated within 14 days.",
    "",
    "Access to production systems requires hardware security keys",
    "for all engineers. Production access is granted just in time",
    "and expires after 4 hours. Every production session is logged.",
  ],
  [
    "Retention and Accessibility",
    "",
    "Application logs are retained for 24 months. Error logs are",
    "retained for 90 days. Support call recordings are deleted",
    "after 30 days. Backups follow the handbook retention schedule.",
    "",
    "The subprocessor list is reviewed quarterly and published on",
    "the status page. EU customer data is stored in the Frankfurt",
    "region unless the customer enables global replication.",
    "",
    "Our web applications conform to WCAG 2.2 level AA.",
    "Accessibility statements are reviewed every 6 months.",
    "Assistive technology support is tested with every major release.",
    "",
    "Customers may request a copy of their data at any time. Data",
    "subject requests are completed within 30 days. Verified",
    "requests are answered by the privacy team, not by automated",
    "systems.",
  ],
];

function escapePdfText(line) {
  return line.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function contentStream(lines) {
  const ops = ["BT", "/F1 11 Tf", "56 720 Td", "14 TL"];
  for (const line of lines) {
    ops.push(line === "" ? "T*" : `(${escapePdfText(line)}) Tj`, "T*");
  }
  ops.push("ET");
  return ops.join("\n");
}

// Object layout: 1=Catalog, 2=Pages, per page: odd=Page, even=Content, last=Font.
const fontId = 3 + PAGES.length * 2;
const objects = new Map();
objects.set(1, "<< /Type /Catalog /Pages 2 0 R >>");
const kidIds = PAGES.map((_, i) => 3 + i * 2);
objects.set(2, `<< /Type /Pages /Kids [${kidIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${PAGES.length} >>`);
PAGES.forEach((lines, i) => {
  const pageId = 3 + i * 2;
  const contentId = pageId + 1;
  objects.set(
    pageId,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >>`,
  );
  const stream = contentStream(lines);
  objects.set(contentId, `<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`);
});
objects.set(fontId, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");

let pdf = "%PDF-1.4\n";
const offsets = new Map();
for (const [id, body] of [...objects.entries()].sort((a, b) => a[0] - b[0])) {
  offsets.set(id, Buffer.byteLength(pdf, "latin1"));
  pdf += `${id} 0 obj\n${body}\nendobj\n`;
}
const xrefStart = Buffer.byteLength(pdf, "latin1");
const maxId = fontId;
pdf += `xref\n0 ${maxId + 1}\n0000000000 65535 f \n`;
for (let id = 1; id <= maxId; id++) {
  pdf += `${String(offsets.get(id)).padStart(10, "0")} 00000 n \n`;
}
pdf += `trailer\n<< /Size ${maxId + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "fixtures", "corpus", "policy.pdf");
writeFileSync(out, pdf, "latin1");
process.stdout.write(`Wrote ${out} (${Buffer.byteLength(pdf, "latin1")} bytes, ${PAGES.length} pages)\n`);
