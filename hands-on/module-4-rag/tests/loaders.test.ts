import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadHtmlFile, loadMarkdownFile, loadPdfFile, parseHtmlSections, parseMarkdownSections } from "../src/ingest/loaders.js";

const corpusDir = join(process.cwd(), "fixtures", "corpus");

describe("markdown loader (D2)", () => {
  it("splits on headings and keeps heading metadata", () => {
    const { title, sections } = parseMarkdownSections("# My Handbook\n\nIntro text.\n\n## Refunds\n\nBody about refunds.\n\n## Shipping\n\nBody about shipping.");
    expect(title).toBe("My Handbook");
    expect(sections.map((s) => s.heading)).toContain("Refunds");
    expect(sections.find((s) => s.heading === "Refunds")!.body).toContain("Body about refunds.");
  });

  it("loads the fixture handbook into section docs", async () => {
    const docs = await loadMarkdownFile(join(corpusDir, "handbook.md"));
    expect(docs.length).toBeGreaterThanOrEqual(8);
    expect(docs[0]!.metadata.docType).toBe("markdown");
    expect(docs.some((d) => d.text.includes("return items within 30 days"))).toBe(true);
  });
});

describe("html loader (D2)", () => {
  it("strips nav/cookie boilerplate", () => {
    const { sections } = parseHtmlSections(
      "<html><body><nav>Menu Home Pricing</nav><div class='cookie-banner'>Accept cookies</div><h1>Guide</h1><h2>Billing</h2><p>Real content here.</p><footer>Copyright footer</footer></body></html>",
    );
    const all = sections.map((s) => s.body).join("\n");
    expect(all).toContain("Real content here.");
    expect(all).not.toContain("Accept cookies");
    expect(all).not.toContain("Copyright footer");
  });

  it("loads the fixture billing guide without boilerplate", async () => {
    const docs = await loadHtmlFile(join(corpusDir, "billing-guide.html"));
    const all = docs.map((d) => d.text).join("\n");
    expect(all).toContain("PAY-402");
    expect(all).not.toContain("Accept all cookies");
    expect(all).not.toContain("Subscribe to the Acme newsletter");
    expect(docs.some((d) => d.metadata.section === "Billing Error Codes")).toBe(true);
  });
});

describe("pdf loader (D2)", () => {
  it("extracts a text layer from the generated policy PDF", async () => {
    const docs = await loadPdfFile(join(corpusDir, "policy.pdf"));
    expect(docs.length).toBe(2);
    const all = docs.map((d) => d.text).join("\n");
    expect(all).toContain("AES-256");
    expect(all).toContain("Frankfurt");
    expect(docs[0]!.metadata.docType).toBe("pdf");
  }, 30_000);
});
