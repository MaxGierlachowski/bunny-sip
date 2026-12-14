import Purchases from 'react-native-purchases'

jest.mock('react-native-purchases', () => ({
  __esModule: true,
  default: {
    getOfferings: jest.fn(),
    checkTrialOrIntroductoryPriceEligibility: jest.fn(),
    INTRO_ELIGIBILITY_STATUS: { INTRO_ELIGIBILITY_STATUS_UNKNOWN: 0, INTRO_ELIGIBILITY_STATUS_INELIGIBLE: 1, INTRO_ELIGIBILITY_STATUS_ELIGIBLE: 2 },
  },
}))

// jest.setup maps @/lib/purchases to the web fake; this tests the real RevenueCat module.
const { plans } = jest.requireActual<typeof import('../purchases')>('../purchases')
const P = jest.mocked(Purchases)

const pkg = (identifier: string, price: number) => ({
  product: { identifier, price, priceString: `${price} €`, pricePerMonthString: null, introPrice: { price: 0, periodNumberOfUnits: 1, periodUnit: 'WEEK' } },
})

beforeEach(() => {
  P.getOfferings.mockResolvedValue({ current: { annual: pkg('plus_yearly', 29.99), monthly: pkg('plus_monthly', 4.99) } } as never)
})

test('iOS: who already had a trial gets the plans without one; unknown keeps it', async () => {
  P.checkTrialOrIntroductoryPriceEligibility.mockResolvedValue({ plus_yearly: { status: 1 }, plus_monthly: { status: 0 } } as never)
  const offers = await plans()
  expect(P.checkTrialOrIntroductoryPriceEligibility).toHaveBeenCalledWith(['plus_yearly', 'plus_monthly'])
  expect(offers.map((o) => [o.plan, o.trialDays, o.value])).toEqual([
    ['yearly', 0, 29.99],
    ['monthly', 7, 4.99],
  ])
})

test('a failed eligibility check keeps the trials', async () => {
  P.checkTrialOrIntroductoryPriceEligibility.mockRejectedValue(new Error('offline'))
  expect((await plans()).map((o) => o.trialDays)).toEqual([7, 7])
})
