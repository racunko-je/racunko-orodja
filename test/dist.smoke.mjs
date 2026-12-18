// Imports the built package by name, the way consumers do.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as all from "racunko-orodja";
import { calculateNormiranec2026 } from "racunko-orodja/normiranci";
import { buildUpnQrPayload } from "racunko-orodja/upn-qr";

test("built entry points resolve", () => {
  assert.equal(typeof all.buildUpnReference, "function");
  assert.equal(
    calculateNormiranec2026({ annualRevenueEur: 60_000, type: "polni" })
      .annualIncomeTax,
    2_400
  );
  assert.ok(
    buildUpnQrPayload({
      amountEur: 1,
      invoiceNumber: "R-1",
      recipientIban: "SI56191000000123438",
      recipientName: "A",
      recipientAddress: "B",
      recipientCityLine: "C",
    })
  );
});
