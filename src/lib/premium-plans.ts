/**
 * Premium plans and their (placeholder) prices (docs/plan/premium.md). Until payments are wired in (phase 2), the
 * checkout grants Premium for the plan's length with no charge (`claim_premium` in the database).
 */
export type Plan = 'monthly' | 'yearly';

export const PLANS: Record<Plan, { name: string; price: string; per: string; length: string; months: number; badge?: string }> = {
  monthly: { name: 'Monthly', price: '$2.99', per: 'a month', length: '1 month', months: 1 },
  yearly: { name: 'Yearly', price: '$19.99', per: 'a year', length: '1 year', months: 12, badge: 'BEST VALUE · SAVE 44%' },
};

export const isPlan = (v: unknown): v is Plan => v === 'monthly' || v === 'yearly';
