import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { Document, Packer, Paragraph } from "docx";

import { POST } from "../../src/app/api/extract/route.js";
import { analyzeRequest } from "../../src/engine/analyze.js";

const LINES = [
  "We need an e-commerce website for young professionals.",
  "Pages: home, shop, about, contact.",
  "Budget is INR 80000. Deadline is 30 June 2026.",
];
const PASTED = LINES.join("\n");

const MIME = {
  txt: "text/plain",
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

let pdfBytes;
let docxBytes;
let emptyPdfBytes;

beforeAll(async () => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage();
  LINES.forEach((line, index) =>
    page.drawText(line, { x: 40, y: 760 - index * 20, size: 11, font })
  );
  pdfBytes = await pdf.save();

  const blank = await PDFDocument.create();
  blank.addPage();
  emptyPdfBytes = await blank.save();

  docxBytes = await Packer.toBuffer(
    new Document({ sections: [{ children: LINES.map((line) => new Paragraph(line)) }] })
  );
});

async function upload(bytes, name, type) {
  const form = new FormData();
  form.append("file", new File([bytes], name, { type }));
  const response = await POST(new Request("http://localhost/api/extract", { method: "POST", body: form }));
  return { status: response.status, data: await response.json() };
}

function labelsAndQuotes(text) {
  return analyzeRequest(text).items.map((item) => ({
    fieldId: item.fieldId,
    label: item.label,
    value: item.value,
    quotes: item.evidence.map((entry) => entry.quote),
  }));
}

describe("POST /api/extract", () => {
  it("extracts TXT (with BOM and CRLF) and gives the same analysis as a paste", async () => {
    const bytes = new TextEncoder().encode("﻿" + LINES.join("\r\n"));
    const { status, data } = await upload(bytes, "request.txt", MIME.txt);
    expect(status).toBe(200);
    expect(data.text).toBe(PASTED);
    expect(data.fileName).toBe("request.txt");
    expect(data.charCount).toBe(PASTED.length);
    expect(labelsAndQuotes(data.text)).toEqual(labelsAndQuotes(PASTED));
  });

  it("extracts PDF text and gives the same labels and quotes as a paste", async () => {
    const { status, data } = await upload(pdfBytes, "request.pdf", MIME.pdf);
    expect(status).toBe(200);
    expect(labelsAndQuotes(data.text)).toEqual(labelsAndQuotes(PASTED));
  });

  it("extracts DOCX text and gives the same labels and quotes as a paste", async () => {
    const { status, data } = await upload(docxBytes, "request.docx", MIME.docx);
    expect(status).toBe(200);
    expect(labelsAndQuotes(data.text)).toEqual(labelsAndQuotes(PASTED));
  });

  it("returns long text untruncated with its character count", async () => {
    const long = "We need a website. ".repeat(200);
    const { status, data } = await upload(new TextEncoder().encode(long), "long.txt", MIME.txt);
    expect(status).toBe(200);
    expect(data.charCount).toBe(long.trim().length);
    expect(data.text.length).toBe(long.trim().length);
  });

  it("rejects an empty file", async () => {
    const { status, data } = await upload(new Uint8Array(), "empty.txt", MIME.txt);
    expect(status).toBe(422);
    expect(data.error).toMatch(/empty/i);
  });

  it("rejects a PDF with no selectable text", async () => {
    const { status, data } = await upload(emptyPdfBytes, "scan.pdf", MIME.pdf);
    expect(status).toBe(422);
    expect(data.error).toMatch(/no selectable text/i);
  });

  it("rejects a corrupt PDF", async () => {
    const bytes = new TextEncoder().encode("%PDF-1.7\nthis is not really a pdf");
    const { status, data } = await upload(bytes, "broken.pdf", MIME.pdf);
    expect(status).toBe(422);
    expect(data.error).toMatch(/could not be read/i);
  });

  it("rejects a password-protected PDF", async () => {
    // tests/fixtures/files/encrypted.pdf: AES-128, user password "secret".
    const bytes = readFileSync("tests/fixtures/files/encrypted.pdf");
    const { status, data } = await upload(bytes, "locked.pdf", MIME.pdf);
    expect(status).toBe(422);
    expect(data.error).toMatch(/password-protected/i);
  });

  it("rejects a corrupt DOCX", async () => {
    const bytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3, 4, 5]);
    const { status, data } = await upload(bytes, "broken.docx", MIME.docx);
    expect(status).toBe(422);
    expect(data.error).toMatch(/could not be read/i);
  });

  it("rejects an unsupported type", async () => {
    const { status, data } = await upload(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), "photo.png", "image/png");
    expect(status).toBe(415);
    expect(data.error).toMatch(/TXT, PDF or DOCX/);
  });

  it("rejects a file whose content does not match its extension", async () => {
    const { status } = await upload(new TextEncoder().encode("plain text"), "fake.pdf", MIME.pdf);
    expect(status).toBe(415);
  });

  it("rejects a file over 2 MB", async () => {
    const big = new Uint8Array(2 * 1024 * 1024 + 1).fill(65);
    const { status, data } = await upload(big, "big.txt", MIME.txt);
    expect(status).toBe(413);
    expect(data.error).toMatch(/2 MB/);
  });

  it("rejects a request without a file", async () => {
    const response = await POST(
      new Request("http://localhost/api/extract", { method: "POST", body: new FormData() })
    );
    expect(response.status).toBe(400);
  });
});
