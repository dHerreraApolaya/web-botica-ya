import type { CheckoutContext, CheckoutStep } from '../domain/Sales';
import { validContact, validFulfillment, validGuestContact } from '../utils/checkout.util';

const COMPLETE: Record<CheckoutStep, (context: CheckoutContext) => boolean> = {
  account: ({ signedIn, contact }) =>
    signedIn ? validContact(contact) : validGuestContact(contact),
  fulfillment: ({ fulfillment }) => validFulfillment(fulfillment),
  review: () => true,
};
export const CHECKOUT_STEPS: readonly CheckoutStep[] = ['account', 'fulfillment', 'review'];
export const earliestIncompleteStep = (context: CheckoutContext): CheckoutStep =>
  CHECKOUT_STEPS.find((step) => !COMPLETE[step](context)) ?? 'review';
export const accessibleStep = (
  requested: string | undefined,
  context: CheckoutContext
): CheckoutStep => {
  const first = earliestIncompleteStep(context);
  const requestedIndex = CHECKOUT_STEPS.indexOf(requested as CheckoutStep);
  if (requestedIndex < 0 || requestedIndex > CHECKOUT_STEPS.indexOf(first)) return first;
  return requested as CheckoutStep;
};
