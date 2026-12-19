export const PRO_MONTHLY_BASE = 3;
export const PRO_BILLING_MONTHS = 12;
export const PRO_ANNUAL_BASE = PRO_MONTHLY_BASE * PRO_BILLING_MONTHS; // $36.00

export interface StreakDiscountTier {
  id: string;
  months: number;
  minDays: number;
  discountPercent: number;
  label: string;
}

export const STREAK_DISCOUNT_TIERS: StreakDiscountTier[] = [
  { id: '0m', months: 0, minDays: 0, discountPercent: 0, label: 'Standard' },
  { id: '3m', months: 3, minDays: 90, discountPercent: 5, label: '3 months' },
  { id: '6m', months: 6, minDays: 180, discountPercent: 7, label: '6 months' },
  { id: '9m', months: 9, minDays: 270, discountPercent: 10, label: '9 months' },
  { id: '12m', months: 12, minDays: 365, discountPercent: 20, label: '12 months' },
];

export interface AnnualPricingBreakdown {
  baseAnnual: number;
  discountPercent: number;
  discountAmount: number;
  finalAnnual: number;
  effectiveMonthly: number;
  activeTier: StreakDiscountTier;
  nextTier: StreakDiscountTier | null;
  daysToNext: number;
  progressToNext: number; // 0..100
}

export function getPricingForTier(tier: StreakDiscountTier) {
  const discountAmount = Number(((PRO_ANNUAL_BASE * tier.discountPercent) / 100).toFixed(2));
  const finalAnnual = Number((PRO_ANNUAL_BASE - discountAmount).toFixed(2));
  const effectiveMonthly = Number((finalAnnual / PRO_BILLING_MONTHS).toFixed(2));
  return {
    baseAnnual: PRO_ANNUAL_BASE,
    discountPercent: tier.discountPercent,
    discountAmount,
    finalAnnual,
    effectiveMonthly,
  };
}

export function calculateStreakPricing(streakDays: number): AnnualPricingBreakdown {
  let activeIndex = 0;
  for (let i = 0; i < STREAK_DISCOUNT_TIERS.length; i++) {
    if (streakDays >= STREAK_DISCOUNT_TIERS[i].minDays) {
      activeIndex = i;
    }
  }
  const activeTier = STREAK_DISCOUNT_TIERS[activeIndex];
  const nextTier =
    activeIndex < STREAK_DISCOUNT_TIERS.length - 1
      ? STREAK_DISCOUNT_TIERS[activeIndex + 1]
      : null;

  const daysToNext = nextTier ? Math.max(0, nextTier.minDays - streakDays) : 0;
  const progressToNext = nextTier
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(
            ((streakDays - activeTier.minDays) / (nextTier.minDays - activeTier.minDays)) * 100,
          ),
        ),
      )
    : 100;

  return {
    ...getPricingForTier(activeTier),
    activeTier,
    nextTier,
    daysToNext,
    progressToNext,
  };
}
