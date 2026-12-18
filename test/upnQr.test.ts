import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildUpnQrPayload,
  buildUpnQrReference,
  buildUpnReference,
  encodeIso88592,
  normalizeIban,
  type UpnQrInput,
} from "../src/upnQr.ts";

const base: UpnQrInput = {
  amountEur: 1234.56,
  invoiceNumber: "R-2026-042",
  dueDate: "2026-05-15",
  recipientIban: "SI56 1910 0000 0123 438",
  recipientName: "Podjetje d.o.o.",
  recipientAddress: "Slovenska cesta 1",
  recipientCityLine: "1000 Ljubljana",
};

function fields(input: Partial<UpnQrInput>): string[] {
  const payload = buildUpnQrPayload({ ...base, ...input });
  assert.ok(payload);
  return payload.split("\n");
}

describe("SI00 references", () => {
  it("builds SI00 from up to three digit groups of the invoice number", () => {
    assert.equal(buildUpnReference("R-2026-001"), "SI00 2026-001");
    assert.equal(buildUpnReference("DOB-2026-014"), "SI00 2026-014");
    assert.equal(buildUpnReference("A1-B2-C3-D4"), "SI00 1-2-3");
    assert.equal(buildUpnQrReference("R-2026-001"), "SI002026-001");
  });

  it("never ends the reference with a hyphen after truncation", () => {
    assert.equal(
      buildUpnReference("R-1234567890123456789-12"),
      "SI00 1234567890123456789"
    );
  });

  it("falls back to SI99 when there are no digits", () => {
    assert.equal(buildUpnReference("NO-DIGITS"), "SI99");
    assert.equal(buildUpnQrReference(""), "SI99");
  });

  it("keeps the reference body to 20 characters", () => {
    const ref = buildUpnReference("R-123456789012-345678901234");
    assert.equal(ref, "SI00 123456789012-3456789");
    assert.equal(ref.length - "SI00 ".length, 20);
  });
});

describe("ISO-8859-2 encoding", () => {
  it("encodes Slovenian and neighbouring letters as single bytes", () => {
    assert.deepEqual(
      Array.from(encodeIso88592("ČŠŽčšžĐđ")),
      [0xc8, 0xa9, 0xae, 0xe8, 0xb9, 0xbe, 0xd0, 0xf0]
    );
  });

  it("passes ASCII through and degrades other characters", () => {
    assert.deepEqual(Array.from(encodeIso88592("Ab1\n")), [65, 98, 49, 10]);
    assert.deepEqual(Array.from(encodeIso88592("ñ")), [0x6e]);
    assert.deepEqual(Array.from(encodeIso88592("€")), [0x3f]);
  });
});

describe("UPN QR payload", () => {
  it("has 19 fields, a control sum and a trailing LF", () => {
    const payload = buildUpnQrPayload(base);
    assert.ok(payload?.endsWith("\n"));
    const lines = fields({});
    assert.equal(lines.length, 21);
    assert.equal(lines[20], "");
    assert.equal(lines[0], "UPNQR");
    assert.equal(lines[8], "00000123456");
    assert.equal(lines[11], "GDSV");
    assert.equal(lines[12], "Plačilo računa R-2026-042");
    assert.equal(lines[13], "15.05.2026");
    assert.equal(lines[14], "SI56191000000123438");
    assert.equal(lines[15], "SI002026-042");
  });

  it("counts the control sum in ISO-8859-2 bytes, LFs included", () => {
    const lines = fields({ recipientName: "Žiga Čuk s.p." });
    // Every character here is one Latin-2 byte, so code points == bytes.
    const expected = lines
      .slice(0, 19)
      .reduce((sum, line) => sum + [...line].length + 1, 0);
    assert.equal(lines[19], String(expected).padStart(3, "0"));
    assert.equal(lines[19].length, 3);
  });

  it("pads the amount to 11 digits in cents", () => {
    assert.equal(fields({ amountEur: 0.1 + 0.2 })[8], "00000000030");
    assert.equal(fields({ amountEur: 999_999_999.99 })[8], "99999999999");
  });

  it("truncates text fields to their maximum lengths and flattens line breaks", () => {
    const long = "X".repeat(50);
    const lines = fields({
      payerName: "Kupec\r\nd.o.o.",
      payerAddress: long,
      recipientName: long,
      recipientAddress: long,
      recipientCityLine: long,
      purpose: long,
    });
    assert.equal(lines[5], "Kupec d.o.o.");
    for (const i of [6, 16, 17, 18]) assert.equal(lines[i].length, 33);
    assert.equal(lines[12].length, 42);
  });

  it("leaves the due date empty unless it is YYYY-MM-DD", () => {
    assert.equal(fields({ dueDate: "15.5.2026" })[13], "");
    assert.equal(fields({ dueDate: null })[13], "");
  });

  it("accepts a custom reference and purpose code", () => {
    const lines = fields({
      recipientReference: "SI121234",
      purposeCode: "OTHR",
    });
    assert.equal(lines[15], "SI121234");
    assert.equal(lines[11], "OTHR");
  });

  it("rejects input that cannot make a valid payload", () => {
    const rejected: Partial<UpnQrInput>[] = [
      { amountEur: 0 },
      { amountEur: -250 },
      { amountEur: Number.NaN },
      { recipientIban: "SHORT" },
      { recipientIban: "" },
      { recipientReference: "SI00 2026" },
      { recipientReference: "si002026" },
      { recipientReference: "SI00" + "1".repeat(23) },
      { purposeCode: "gdsv" },
      { purposeCode: "GDS" },
    ];
    for (const input of rejected)
      assert.equal(buildUpnQrPayload({ ...base, ...input }), null);
  });
});

describe("ZBS technical standard UPN QR v1.1, Annex 1 example", () => {
  // The English edition prints control sum 183 next to a translated purpose;
  // 183 is the sum for the original Slovenian purpose used here.
  it("reproduces the published control sum", () => {
    const lines = fields({
      amountEur: 81.05,
      dueDate: null,
      purposeCode: "COST",
      purpose: "Plačilo obveznosti 10/2016",
      payerName: "Janez Novak",
      payerAddress: "Dunajska 1",
      payerCityLine: "1000 Ljubljana",
      recipientIban: "SI56051008010486080",
      recipientReference: "SI0598765432100",
      recipientName: "Novo podjetje d.o.o.",
      recipientAddress: "Lepa cesta 15",
      recipientCityLine: "3698 Loški Potok",
    });
    assert.equal(lines[8], "00000008105");
    assert.equal(lines[19], "183");
  });
});

describe("normalizeIban", () => {
  it("strips whitespace and upper-cases", () => {
    assert.equal(
      normalizeIban("si56 1910 0000 0123 438"),
      "SI56191000000123438"
    );
    assert.equal(normalizeIban(null), "");
    assert.equal(normalizeIban(undefined), "");
  });
});
