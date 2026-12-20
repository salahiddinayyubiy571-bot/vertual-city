export const TREASURY_ACCOUNT_ID = 'treasury_namangan';
export const DEFAULT_TAX_RATE_PERCENT = 10;
export const P2P_FEE_PERCENT = 1;

export interface TaxSplit {
  gross: number;
  tax: number;
  net: number;
}

/** Barcha soliq va foiz hisob-kitoblari faqat serverda butun son bilan bajariladi */
export function calculateTaxSplit(grossAmount: number, taxRatePercent: number): TaxSplit {
  const safeGross = Math.max(0, Math.trunc(grossAmount));
  const clampedRate = Math.min(50, Math.max(0, Math.trunc(taxRatePercent)));
  const tax = Math.floor((safeGross * clampedRate) / 100);
  return {
    gross: safeGross,
    tax,
    net: safeGross - tax,
  };
}
