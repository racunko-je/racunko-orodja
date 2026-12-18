/**
 * Pure 2026 Slovenian normirani s.p. tax & contributions calculator (ZDoh-2 / ZPZR / ZPIZ-2 / FURS 2026).
 *
 * Informativni izračun, ni davčno svetovanje. An estimate, not tax advice.
 *
 * Rules effective from January 1, 2026 (ZPZR & ZPIZ-2):
 * - Polni normirani s.p. (insured as self-employed for at least 75 % of the minimum annual hours):
 *   - 80% normirani odhodki up to 60.000 EUR revenue (max 48.000 EUR); 0% above 60.000 EUR
 *   - Progressive tax rate on davčna osnova: 20% up to 72.000 EUR, 35% above 72.000 EUR
 *   - 2-year average revenue exit threshold: 120.000 EUR
 *   - ZPIZ-2 (145. člen) insurance base from previous-year revenue:
 *     ((previousYearTaxProfit + previousYearContributions) * 0.75) / monthsActive
 *     clamped between 60% PP (1.521,62 EUR) and 350% PP (8.876,11 EUR), where PP_2025 = 2.536,03 EUR
 *   - Minimal monthly contributions (from March 2026, base 1.521,62 EUR, per FURS sheets):
 *     651,04 EUR standard; 465,78 EUR year 1 (−50% PIZ); 539,89 EUR year 2 (−30% PIZ).
 *     FURS sheets for 2026: January 614,83 EUR (old 2024 base), February 648,85 EUR (old OZP).
 *
 * - Popoldanski normirani s.p.:
 *   - 80% normirani odhodki from 0 to 12.500 EUR
 *   - 40% normirani odhodki from 12.500 to 30.000 EUR (max total 17.000 EUR)
 *   - 0% normirani odhodki above 30.000 EUR
 *   - Progressive tax rate on davčna osnova: 20% up to 33.000 EUR, 35% above 33.000 EUR
 *   - 2-year average revenue exit threshold: 50.000 EUR
 *   - Flat monthly contributions (from April 2026): 113,01 EUR (Jan–Mar 2026: 110,11 EUR)
 *     = ZZ 40,90 + injury 13,63 + long-term care 6,43 + PIZ 52,05 (49,15 until 31 March)
 *
 * - ZDDV-1 VAT threshold (from Jan 1, 2025): 60.000 EUR calendar-year revenue
 *   (66.000 EUR immediate registration threshold with 10% tolerance).
 */

export type NormiranecType = "polni" | "popoldanski";
export type FirstTimeRelief = "none" | "year1" | "year2";

export const NORMIRANCI_2026 = {
  ddvThresholdEur: 60_000,
  ddvImmediateThresholdEur: 66_000,
  taxRateLow: 0.2,
  taxRateHigh: 0.35,
  zpiz2026: {
    averageGrossWage2025: 2536.03,
    minInsuranceBase: 1521.62,
    maxInsuranceBase: 8876.11,
    profitReductionFactor: 0.75,
    pizRate: 0.2435,
    zzRate: 0.1345,
    longTermCareRate: 0.02,
    parentalCareRate: 0.002,
    employmentRate: 0.002,
    fixedOzp: 39.36,
    /**
     * Rates as itemised on the FURS monthly sheets for samozaposleni (SZ_MM_2026.xlsx).
     * FURS rounds every line to the cent before adding them up.
     */
    lineRates: {
      pizInsured: 0.155,
      pizEmployer: 0.0885,
      zzInsured: 0.0636,
      zzEmployer: 0.0656,
      workInjury: 0.0053,
      longTermCare: 0.02,
      parentalInsured: 0.001,
      parentalEmployer: 0.001,
      employmentInsured: 0.0014,
      employmentEmployer: 0.0006,
    },
  },
  polni: {
    deductionRevenueCap: 60_000,
    deductionRate: 0.8,
    maxDeduction: 48_000,
    progressiveTaxBaseThreshold: 72_000,
    exitTwoYearAvgThreshold: 120_000,
    monthlyContributionsDefault: 651.04,
    monthlyContributionsYear1: 465.78,
    monthlyContributionsYear2: 539.89,
  },
  popoldanski: {
    tier1Cap: 12_500,
    tier1Rate: 0.8,
    tier2Cap: 30_000,
    tier2Rate: 0.4,
    maxDeduction: 17_000,
    progressiveTaxBaseThreshold: 33_000,
    exitTwoYearAvgThreshold: 50_000,
    monthlyContributionsDefault: 113.01,
  },
} as const;

export interface ZavarovalnaOsnovaInput {
  previousYearRevenueEur: number;
  previousYearContributionsEur?: number;
  previousYearMonthsActive?: number;
  firstTimeRelief?: FirstTimeRelief;
}

export interface ZavarovalnaOsnovaResult {
  previousYearRevenue: number;
  previousYearRecognizedExpenses: number;
  previousYearTaxProfit: number;
  previousYearContributionsUsed: number;
  monthsActive: number;
  rawMonthlyBase: number;
  insuranceBase: number;
  isAboveMinBase: boolean;
  isAtMaxBase: boolean;
  monthlyContributions: number;
}

export interface NormiranecPreviousYearInput {
  revenueEur: number;
  annualContributionsEur?: number;
  monthsActive?: number;
}

export interface NormiranecCalculationInput {
  annualRevenueEur: number;
  type: NormiranecType;
  firstTimeRelief?: FirstTimeRelief;
  customMonthlyContributions?: number | null;
  previousYear?: NormiranecPreviousYearInput | null;
}

export interface NormiranecCalculationResult {
  annualRevenue: number;
  recognizedExpenses: number;
  taxBase: number;
  taxLowBracket: number;
  taxHighBracket: number;
  annualIncomeTax: number;
  monthlyTaxAdvance: number;
  monthlyContributions: number;
  annualContributions: number;
  totalAnnualBurden: number;
  netAnnualIncome: number;
  netMonthlyIncome: number;
  effectiveIncomeTaxRatePct: number;
  effectiveTotalBurdenPct: number;
  exceedsDdvThreshold: boolean;
  exceedsDeductionCap: boolean;
  exceedsExitThreshold: boolean;
  inHigherTaxBracket: boolean;
  exitThreshold: number;
  deductionCap: number;
  progressiveTaxBaseThreshold: number;
  insuranceBaseDetails: ZavarovalnaOsnovaResult | null;
}

function round2(value: number): number {
  const sign = value < 0 ? -1 : 1;
  return (sign * Math.round((Math.abs(value) + Number.EPSILON) * 100)) / 100;
}

/**
 * Computes 2026 monthly social security contributions for a full-time (polni) s.p.
 * from a monthly insurance base (`zavarovalna osnova`) the way the FURS monthly sheets do:
 * each insured and employer line is rounded to the cent, then OZP (39,36 EUR from March 2026)
 * is added. First-time relief reduces the PIZ total by 50 % (year 1) or 30 % (year 2).
 */
export function calculatePolniContributionsFromBase(
  insuranceBase: number,
  firstTimeRelief: FirstTimeRelief = "none"
): number {
  const base = Math.max(0, Number.isFinite(insuranceBase) ? insuranceBase : 0);
  const { fixedOzp, lineRates: r } = NORMIRANCI_2026.zpiz2026;
  const line = (rate: number): number => round2(base * rate);

  const fullPiz = round2(line(r.pizInsured) + line(r.pizEmployer));
  let pizExemption = 0;
  if (firstTimeRelief === "year1") {
    pizExemption = round2(fullPiz * 0.5);
  } else if (firstTimeRelief === "year2") {
    pizExemption = round2(fullPiz * 0.3);
  }
  const payablePiz = round2(fullPiz - pizExemption);

  const others =
    line(r.zzInsured) +
    line(r.zzEmployer) +
    line(r.workInjury) +
    line(r.longTermCare) +
    line(r.parentalInsured) +
    line(r.parentalEmployer) +
    line(r.employmentInsured) +
    line(r.employmentEmployer);

  return round2(payablePiz + others + fixedOzp);
}

/**
 * Computes the 2026 monthly insurance base (`zavarovalna osnova`) and resulting monthly
 * social security contributions under Article 145 of ZPIZ-2 for a full-time normirani s.p.
 * based on previous-year revenue, paid social contributions, and active months.
 */
export function calculateZavarovalnaOsnova2026({
  previousYearRevenueEur,
  previousYearContributionsEur,
  previousYearMonthsActive,
  firstTimeRelief = "none",
}: ZavarovalnaOsnovaInput): ZavarovalnaOsnovaResult {
  const rev = Math.max(
    0,
    Number.isFinite(previousYearRevenueEur) ? previousYearRevenueEur : 0
  );
  const { deductionRevenueCap, deductionRate } = NORMIRANCI_2026.polni;
  const { minInsuranceBase, maxInsuranceBase, profitReductionFactor } =
    NORMIRANCI_2026.zpiz2026;

  const eligibleRev = Math.min(rev, deductionRevenueCap);
  const previousYearRecognizedExpenses = round2(eligibleRev * deductionRate);
  const previousYearTaxProfit = round2(
    Math.max(0, rev - eligibleRev * deductionRate)
  );

  const rawContribs =
    previousYearContributionsEur != null &&
    Number.isFinite(previousYearContributionsEur)
      ? previousYearContributionsEur
      : 7_200;
  const contributionsAddedBack = round2(Math.max(0, rawContribs));

  const rawMonths =
    previousYearMonthsActive != null &&
    Number.isFinite(previousYearMonthsActive)
      ? previousYearMonthsActive
      : 12;
  const months = Math.min(12, Math.max(1, Math.round(rawMonths)));

  const annualBasisBeforeReduction = round2(
    previousYearTaxProfit + contributionsAddedBack
  );
  const rawMonthlyBase = round2(
    (annualBasisBeforeReduction * profitReductionFactor) / months
  );
  const clampedBase = round2(
    Math.min(maxInsuranceBase, Math.max(minInsuranceBase, rawMonthlyBase))
  );

  const monthlyContributions = calculatePolniContributionsFromBase(
    clampedBase,
    firstTimeRelief
  );

  return {
    previousYearRevenue: round2(rev),
    previousYearRecognizedExpenses,
    previousYearTaxProfit,
    previousYearContributionsUsed: contributionsAddedBack,
    monthsActive: months,
    rawMonthlyBase,
    insuranceBase: clampedBase,
    isAboveMinBase: rawMonthlyBase > minInsuranceBase,
    isAtMaxBase: rawMonthlyBase >= maxInsuranceBase,
    monthlyContributions,
  };
}

export function getDefaultMonthlyContributions(
  type: NormiranecType,
  firstTimeRelief: FirstTimeRelief = "none"
): number {
  if (type === "popoldanski") {
    return NORMIRANCI_2026.popoldanski.monthlyContributionsDefault;
  }
  if (firstTimeRelief === "year1") {
    return NORMIRANCI_2026.polni.monthlyContributionsYear1;
  }
  if (firstTimeRelief === "year2") {
    return NORMIRANCI_2026.polni.monthlyContributionsYear2;
  }
  return NORMIRANCI_2026.polni.monthlyContributionsDefault;
}

export function calculateNormiranec2026(
  input: NormiranecCalculationInput
): NormiranecCalculationResult {
  const annualRevenue = Math.max(
    0,
    Number.isFinite(input.annualRevenueEur) ? input.annualRevenueEur : 0
  );

  let recognizedExpenses = 0;
  let progressiveTaxBaseThreshold: number;
  let exitThreshold: number;
  let deductionCap: number;

  if (input.type === "polni") {
    deductionCap = NORMIRANCI_2026.polni.deductionRevenueCap;
    progressiveTaxBaseThreshold =
      NORMIRANCI_2026.polni.progressiveTaxBaseThreshold;
    exitThreshold = NORMIRANCI_2026.polni.exitTwoYearAvgThreshold;

    const eligibleRevenue = Math.min(annualRevenue, deductionCap);
    recognizedExpenses = eligibleRevenue * NORMIRANCI_2026.polni.deductionRate;
  } else {
    deductionCap = NORMIRANCI_2026.popoldanski.tier2Cap;
    progressiveTaxBaseThreshold =
      NORMIRANCI_2026.popoldanski.progressiveTaxBaseThreshold;
    exitThreshold = NORMIRANCI_2026.popoldanski.exitTwoYearAvgThreshold;

    const tier1Revenue = Math.min(
      annualRevenue,
      NORMIRANCI_2026.popoldanski.tier1Cap
    );
    const tier2Revenue = Math.max(
      0,
      Math.min(annualRevenue, NORMIRANCI_2026.popoldanski.tier2Cap) -
        NORMIRANCI_2026.popoldanski.tier1Cap
    );
    recognizedExpenses =
      tier1Revenue * NORMIRANCI_2026.popoldanski.tier1Rate +
      tier2Revenue * NORMIRANCI_2026.popoldanski.tier2Rate;
  }

  recognizedExpenses = round2(recognizedExpenses);
  const taxBase = round2(Math.max(0, annualRevenue - recognizedExpenses));

  const lowBase = Math.min(taxBase, progressiveTaxBaseThreshold);
  const highBase = Math.max(0, taxBase - progressiveTaxBaseThreshold);

  const taxLowBracket = round2(lowBase * NORMIRANCI_2026.taxRateLow);
  const taxHighBracket = round2(highBase * NORMIRANCI_2026.taxRateHigh);
  const annualIncomeTax = round2(taxLowBracket + taxHighBracket);
  const monthlyTaxAdvance = round2(annualIncomeTax / 12);

  const insuranceBaseDetails: ZavarovalnaOsnovaResult | null =
    input.type === "polni" && input.previousYear != null
      ? calculateZavarovalnaOsnova2026({
          previousYearRevenueEur: input.previousYear.revenueEur,
          previousYearContributionsEur:
            input.previousYear.annualContributionsEur,
          previousYearMonthsActive: input.previousYear.monthsActive,
          firstTimeRelief: input.firstTimeRelief,
        })
      : null;

  const hasCustomMonthlyContributions =
    input.customMonthlyContributions != null &&
    Number.isFinite(input.customMonthlyContributions) &&
    input.customMonthlyContributions >= 0;

  const monthlyContributions = round2(
    hasCustomMonthlyContributions
      ? input.customMonthlyContributions!
      : insuranceBaseDetails != null
        ? insuranceBaseDetails.monthlyContributions
        : getDefaultMonthlyContributions(input.type, input.firstTimeRelief)
  );

  const annualContributions = round2(monthlyContributions * 12);
  const totalAnnualBurden = round2(annualIncomeTax + annualContributions);
  const netAnnualIncome = round2(annualRevenue - totalAnnualBurden);
  const netMonthlyIncome = round2(netAnnualIncome / 12);

  const effectiveIncomeTaxRatePct =
    annualRevenue > 0 ? round2((annualIncomeTax / annualRevenue) * 100) : 0;
  const effectiveTotalBurdenPct =
    annualRevenue > 0 ? round2((totalAnnualBurden / annualRevenue) * 100) : 0;

  return {
    annualRevenue: round2(annualRevenue),
    recognizedExpenses,
    taxBase,
    taxLowBracket,
    taxHighBracket,
    annualIncomeTax,
    monthlyTaxAdvance,
    monthlyContributions,
    annualContributions,
    totalAnnualBurden,
    netAnnualIncome,
    netMonthlyIncome,
    effectiveIncomeTaxRatePct,
    effectiveTotalBurdenPct,
    exceedsDdvThreshold: annualRevenue > NORMIRANCI_2026.ddvThresholdEur,
    exceedsDeductionCap: annualRevenue > deductionCap,
    exceedsExitThreshold: annualRevenue > exitThreshold,
    inHigherTaxBracket: highBase > 0,
    exitThreshold,
    deductionCap,
    progressiveTaxBaseThreshold,
    insuranceBaseDetails,
  };
}
