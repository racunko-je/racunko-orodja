import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  calculateNormiranec2026,
  calculatePolniContributionsFromBase,
  calculateZavarovalnaOsnova2026,
  getDefaultMonthlyContributions,
  NORMIRANCI_2026,
} from "../src/normiranci.ts";

describe("polni normiranec: 60.000 EUR deduction cap", () => {
  it("recognises 80 % expenses up to 60.000 EUR (4 % effective tax)", () => {
    const res = calculateNormiranec2026({
      annualRevenueEur: 60_000,
      type: "polni",
    });
    assert.equal(res.recognizedExpenses, 48_000);
    assert.equal(res.taxBase, 12_000);
    assert.equal(res.annualIncomeTax, 2_400);
    assert.equal(res.monthlyTaxAdvance, 200);
    assert.equal(res.effectiveIncomeTaxRatePct, 4);
    assert.equal(res.exceedsDeductionCap, false);
    assert.equal(res.exceedsDdvThreshold, false);
  });

  it("caps expenses at 48.000 EUR just above 60.000 EUR and flags DDV", () => {
    const res = calculateNormiranec2026({
      annualRevenueEur: 60_001,
      type: "polni",
    });
    assert.equal(res.recognizedExpenses, 48_000);
    assert.equal(res.taxBase, 12_001);
    assert.equal(res.exceedsDeductionCap, true);
    assert.equal(res.exceedsDdvThreshold, true);
  });
});

describe("polni normiranec: 72.000 EUR tax base and 120.000 EUR exit threshold", () => {
  it("stays in the 20 % bracket at exactly 72.000 EUR tax base (120.000 EUR revenue)", () => {
    const res = calculateNormiranec2026({
      annualRevenueEur: 120_000,
      type: "polni",
    });
    assert.equal(res.taxBase, 72_000);
    assert.equal(res.taxLowBracket, 14_400);
    assert.equal(res.taxHighBracket, 0);
    assert.equal(res.inHigherTaxBracket, false);
    assert.equal(res.exceedsExitThreshold, false);
    assert.equal(res.progressiveTaxBaseThreshold, 72_000);
    assert.equal(res.exitThreshold, 120_000);
  });

  it("taxes the excess at 35 % and flags the exit threshold above 120.000 EUR", () => {
    const res = calculateNormiranec2026({
      annualRevenueEur: 120_100,
      type: "polni",
    });
    assert.equal(res.taxBase, 72_100);
    assert.equal(res.taxLowBracket, 14_400);
    assert.equal(res.taxHighBracket, 35);
    assert.equal(res.annualIncomeTax, 14_435);
    assert.equal(res.inHigherTaxBracket, true);
    assert.equal(res.exceedsExitThreshold, true);
  });

  it("computes 130.000 EUR end to end", () => {
    const res = calculateNormiranec2026({
      annualRevenueEur: 130_000,
      type: "polni",
    });
    assert.equal(res.taxBase, 82_000);
    assert.equal(res.annualIncomeTax, 17_900);
    assert.equal(res.monthlyContributions, 651.04);
    assert.equal(res.annualContributions, 7812.48);
    assert.equal(res.totalAnnualBurden, 25712.48);
    assert.equal(res.netAnnualIncome, 104287.52);
  });
});

describe("popoldanski normiranec", () => {
  it("applies 80 % up to 12.500 EUR", () => {
    const res = calculateNormiranec2026({
      annualRevenueEur: 12_500,
      type: "popoldanski",
    });
    assert.equal(res.recognizedExpenses, 10_000);
    assert.equal(res.annualIncomeTax, 500);
  });

  it("applies 40 % between 12.500 and 30.000 EUR", () => {
    const at20k = calculateNormiranec2026({
      annualRevenueEur: 20_000,
      type: "popoldanski",
    });
    assert.equal(at20k.recognizedExpenses, 13_000);
    assert.equal(at20k.taxBase, 7_000);

    const at30k = calculateNormiranec2026({
      annualRevenueEur: 30_000,
      type: "popoldanski",
    });
    assert.equal(at30k.recognizedExpenses, 17_000);
    assert.equal(at30k.exceedsDeductionCap, false);
  });

  it("keeps the 17.000 EUR maximum and switches to 35 % above 33.000 EUR tax base", () => {
    const at50k = calculateNormiranec2026({
      annualRevenueEur: 50_000,
      type: "popoldanski",
    });
    assert.equal(at50k.recognizedExpenses, 17_000);
    assert.equal(at50k.taxBase, 33_000);
    assert.equal(at50k.annualIncomeTax, 6_600);
    assert.equal(at50k.inHigherTaxBracket, false);
    assert.equal(at50k.exceedsExitThreshold, false);

    const above = calculateNormiranec2026({
      annualRevenueEur: 50_001,
      type: "popoldanski",
    });
    assert.equal(above.taxHighBracket, 0.35);
    assert.equal(above.annualIncomeTax, 6600.35);
    assert.equal(above.inHigherTaxBracket, true);
    assert.equal(above.exceedsExitThreshold, true);
  });

  it("uses flat contributions and ignores relief and previous year", () => {
    const res = calculateNormiranec2026({
      annualRevenueEur: 25_000,
      type: "popoldanski",
      firstTimeRelief: "year1",
      previousYear: { revenueEur: 85_000 },
    });
    assert.equal(res.monthlyContributions, 113.01);
    assert.equal(res.insuranceBaseDetails, null);
  });
});

describe("first-year relief (ZPIZ-2)", () => {
  it("returns the published minimum contributions per relief year", () => {
    assert.equal(getDefaultMonthlyContributions("polni"), 651.04);
    assert.equal(getDefaultMonthlyContributions("polni", "year1"), 465.78);
    assert.equal(getDefaultMonthlyContributions("polni", "year2"), 539.89);
    assert.equal(
      getDefaultMonthlyContributions("popoldanski", "year1"),
      113.01
    );
  });

  it("reproduces the minimum contributions from the minimum base, component by component", () => {
    const minBase = NORMIRANCI_2026.zpiz2026.minInsuranceBase;
    assert.equal(calculatePolniContributionsFromBase(minBase), 651.04);
    assert.equal(calculatePolniContributionsFromBase(minBase, "year1"), 465.78);
    assert.equal(calculatePolniContributionsFromBase(minBase, "year2"), 539.89);
  });

  it("matches the FURS March 2026 sheet at the minimum and maximum base", () => {
    // SZ_03_2026.xlsx: PRISPEVKI SKUPAJ 651,04 (1.521,62) and 3.607,57 (8.876,11)
    assert.equal(calculatePolniContributionsFromBase(1521.62), 651.04);
    assert.equal(
      calculatePolniContributionsFromBase(
        NORMIRANCI_2026.zpiz2026.maxInsuranceBase
      ),
      3607.57
    );
  });

  it("rounds every insured and employer line separately, like FURS", () => {
    // 2.775: PIZ 430,13 + 245,59; ZZ 176,49 + 182,04; injury 14,71; DO 55,50;
    // parental 2,78 + 2,78; employment 3,89 + 1,67; OZP 39,36
    assert.equal(calculatePolniContributionsFromBase(2775), 1154.94);
  });

  it("reduces only PIZ: 50 % in year 1, 30 % in year 2", () => {
    const base = 2775;
    const fullPiz = 675.72;
    const none = calculatePolniContributionsFromBase(base);
    const year1 = calculatePolniContributionsFromBase(base, "year1");
    const year2 = calculatePolniContributionsFromBase(base, "year2");
    assert.equal(none, 1154.94);
    assert.equal(year2, 952.22);
    assert.ok(Math.abs(none - year1 - fullPiz * 0.5) <= 0.011);
    assert.ok(Math.abs(none - year2 - fullPiz * 0.3) <= 0.011);
  });
});

describe("ZPIZ-2 145. člen insurance base from the previous year", () => {
  it("clamps to 60 % of the average wage at 60.000 EUR", () => {
    const res = calculateZavarovalnaOsnova2026({
      previousYearRevenueEur: 60_000,
      previousYearContributionsEur: 7_400,
      previousYearMonthsActive: 12,
    });
    assert.equal(res.previousYearTaxProfit, 12_000);
    assert.equal(res.rawMonthlyBase, 1212.5);
    assert.equal(res.insuranceBase, 1521.62);
    assert.equal(res.isAboveMinBase, false);
    assert.equal(res.monthlyContributions, 651.04);
  });

  it("adds back the contributions actually paid", () => {
    const res = calculateZavarovalnaOsnova2026({
      previousYearRevenueEur: 85_000,
      previousYearContributionsEur: 7_400,
    });
    // (37.000 + 7.400) * 0.75 / 12
    assert.equal(res.previousYearContributionsUsed, 7_400);
    assert.equal(res.insuranceBase, 2775);
    assert.equal(res.monthlyContributions, 1154.94);
  });

  it("assumes 7.200 EUR contributions and 12 months when not given", () => {
    const res = calculateZavarovalnaOsnova2026({
      previousYearRevenueEur: 85_000,
    });
    // (37.000 + 7.200) * 0.75 / 12
    assert.equal(res.previousYearContributionsUsed, 7_200);
    assert.equal(res.monthsActive, 12);
    assert.equal(res.insuranceBase, 2762.5);
    assert.equal(
      res.monthlyContributions,
      calculatePolniContributionsFromBase(2762.5)
    );
  });

  it("spreads over the active months and clamps months to 1..12", () => {
    const partial = calculateZavarovalnaOsnova2026({
      previousYearRevenueEur: 50_000,
      previousYearContributionsEur: 3_700,
      previousYearMonthsActive: 6,
    });
    assert.equal(partial.rawMonthlyBase, 1712.5);

    assert.equal(
      calculateZavarovalnaOsnova2026({
        previousYearRevenueEur: 50_000,
        previousYearMonthsActive: 0,
      }).monthsActive,
      1
    );
  });

  it("treats negative contributions as zero", () => {
    const res = calculateZavarovalnaOsnova2026({
      previousYearRevenueEur: 100_000,
      previousYearContributionsEur: -500,
    });
    assert.equal(res.previousYearContributionsUsed, 0);
    // 52.000 * 0.75 / 12
    assert.equal(res.insuranceBase, 3250);
  });

  it("caps at 350 % of the average wage", () => {
    const res = calculateZavarovalnaOsnova2026({
      previousYearRevenueEur: 220_000,
      previousYearContributionsEur: 12_000,
      previousYearMonthsActive: 18,
    });
    assert.equal(res.monthsActive, 12);
    assert.equal(res.insuranceBase, 8876.11);
    assert.equal(res.isAtMaxBase, true);
  });

  it("feeds into the annual calculation unless contributions are overridden", () => {
    const previousYear = {
      revenueEur: 85_000,
      annualContributionsEur: 7_400,
      monthsActive: 12,
    };
    const res = calculateNormiranec2026({
      annualRevenueEur: 90_000,
      type: "polni",
      previousYear,
    });
    assert.equal(res.insuranceBaseDetails?.insuranceBase, 2775);
    assert.equal(res.annualContributions, 13859.28);

    const custom = calculateNormiranec2026({
      annualRevenueEur: 90_000,
      type: "polni",
      customMonthlyContributions: 0,
      previousYear,
    });
    assert.equal(custom.monthlyContributions, 0);

    const negative = calculateNormiranec2026({
      annualRevenueEur: 90_000,
      type: "polni",
      customMonthlyContributions: -1,
    });
    assert.equal(negative.monthlyContributions, 651.04);
  });
});

describe("input hygiene", () => {
  it("treats negative and non-finite revenue as zero", () => {
    for (const annualRevenueEur of [-500, Number.NaN, Infinity]) {
      const res = calculateNormiranec2026({ annualRevenueEur, type: "polni" });
      assert.equal(res.annualRevenue, 0);
      assert.equal(res.annualIncomeTax, 0);
      assert.equal(res.effectiveTotalBurdenPct, 0);
    }
  });
});
