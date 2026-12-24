/**
 * Benford's Law expected probabilities for first digits (1-9)
 * Source: log10(1 + 1/d) where d is the digit
 */
const benfordProb: Record<string, number> = {};
for (let digit = 1; digit <= 9; digit++) {
  benfordProb[digit] = Math.log10(1 + 1 / digit);
}

/**
 * Range for generating Benford-distributed numbers
 * Numbers between 1 and 1000 follow Benford's law well
 */
const MIN_BENFORD_RANGE = 1;
const MAX_BENFORD_RANGE = 1000;

const generateRandomNumber = (minimum: number, maximum: number) =>
  Math.random() * (maximum - minimum) + minimum;

/**
 * Rejects the numbers that have no first significant digit
 * @param number - The number to check
 * @throws Error if the number is zero, negative, NaN, or infinite
 */
const validateNumber = (number: number): void => {
  if (!Number.isFinite(number)) {
    throw new Error('Number must be finite');
  }

  if (number <= 0) {
    throw new Error('Number must be positive and non-zero');
  }
};

/**
 * Extracts the first significant digit from a number
 * @param number - The number to extract the first digit from
 * @returns The first significant digit (1-9), or throws an error if invalid
 * @throws Error if the number is zero, negative, NaN, or infinite
 */
const getFirstDigit = (number: number): number => {
  validateNumber(number);

  // Scientific notation always starts with the first significant digit
  return parseInt(number.toExponential()[0], 10);
};

/**
 * Extracts the first two significant digits from a number
 * @param number - The number to extract the digits from
 * @returns The digits as a number (10-99): 25 for 0.0257, 70 for 7
 * @throws Error if the number is zero, negative, NaN, or infinite
 */
const getFirstTwoDigits = (number: number): number => {
  validateNumber(number);

  // Scientific notation is "2.57e-2", or "7e+0" when the other digits are zeros
  const [first, , second] = number.toExponential().split('e')[0];
  return parseInt(first + (second ?? '0'), 10);
};

/**
 * Generates a single random number that follows Benford's Law
 * Uses logarithmic distribution to ensure first digits follow Benford's Law
 * @returns A number between 1 and 1000 following Benford's Law
 */
export const generateBenfordLawNumber = (): number =>
  Math.exp(generateRandomNumber(Math.log(MIN_BENFORD_RANGE), Math.log(MAX_BENFORD_RANGE)));

/**
 * Generates an array of random numbers that follow Benford's Law
 * @param length - The number of random numbers to generate (must be > 0)
 * @returns An array of numbers following Benford's Law
 * @throws Error if length is not a positive integer
 */
export const generateBenfordLawNumbers = (length: number): number[] => {
  if (!Number.isInteger(length) || length <= 0) {
    throw new Error('Length must be a positive integer');
  }

  // Immutable approach: use Array.from instead of push
  return Array.from({ length }, () => generateBenfordLawNumber());
};

/**
 * Rejects what is not a distribution: it would make any dataset conform, as only
 * the digits it lists are compared
 * @param probabilities - Expected probability of each first digit
 * @throws Error if a value is not a probability or if they do not add up to 1
 */
const validateProbabilities = (probabilities: Record<string, number>): void => {
  const values = Object.values(probabilities);
  if (!values.every((value) => Number.isFinite(value) && value >= 0)) {
    throw new Error('Benford probabilities must be positive numbers or zero');
  }

  // Published tables are rounded: nine digits can add up to 0.05 more or less
  const total = values.reduce((sum, value) => sum + value, 0);
  if (Math.abs(total - 1) > 0.05) {
    throw new Error('Benford probabilities must add up to 1');
  }
};

/**
 * Analyzes a dataset to determine if it follows Benford's Law
 * @param numbers - Array of positive numbers to analyze
 * @param threshold - Maximum acceptable deviation from Benford's probabilities, included (default: 0.01)
 * @param benfordProbabilities - Expected probabilities for each first digit, 0 for the
 *   ones left out (default: standard Benford)
 * @returns Analysis results including whether the dataset follows Benford's Law
 * @throws Error if the array is empty or contains invalid numbers, or if the expected
 *   probabilities do not add up to 1
 */
export const processBenfordLaw = (
  numbers: number[],
  threshold = 0.01,
  benfordProbabilities = benfordProb,
): {
  isFollowingBenfordLaw: boolean;
  firstDigitCounts: Record<string, number>;
  firstDigitProbabilities: Record<string, number>;
  firstDigitAccuracies: Record<string, number>;
} => {
  // Validation
  if (!Array.isArray(numbers) || numbers.length === 0) {
    throw new Error('Numbers array must be non-empty');
  }

  if (!(threshold > 0 && threshold < 1)) {
    throw new Error('Threshold must be between 0 and 1');
  }

  validateProbabilities(benfordProbabilities);

  // Extract first digits (will throw if any number is invalid). Unlike map(),
  // Array.from() also visits the holes of a sparse array
  const firstDigits = Array.from(numbers, (number) => getFirstDigit(number));

  // Count occurrences of each first digit
  // Use mutable approach within function scope for performance
  const firstDigitCounts: Record<string, number> = {};
  for (const digit of firstDigits) {
    const key = String(digit);
    firstDigitCounts[key] = (firstDigitCounts[key] || 0) + 1;
  }

  // Calculate probabilities
  const totalCount = numbers.length;
  const firstDigitProbabilities: Record<string, number> = {};
  for (const [digit, count] of Object.entries(firstDigitCounts)) {
    firstDigitProbabilities[digit] = count / totalCount;
  }

  // Calculate accuracy (deviation from Benford's law)
  const firstDigitAccuracies: Record<string, number> = {};
  for (const [digit, probability] of Object.entries(firstDigitProbabilities)) {
    // A digit that the expected distribution leaves out is not expected at all
    const benfordProbability = benfordProbabilities[digit] ?? 0;
    firstDigitAccuracies[digit] = Math.abs(benfordProbability - probability);
  }

  // Check if dataset follows Benford's law: both the digits that appear and the
  // expected ones that do not (their probability is 0). The subtraction rounds:
  // 0.311 - 0.301 is a hair more than 0.01
  const isBenford =
    Object.values(firstDigitAccuracies).every(
      (deviation) => deviation <= threshold + Number.EPSILON,
    ) &&
    Object.entries(benfordProbabilities).every(
      ([digit, probability]) =>
        digit in firstDigitAccuracies || probability <= threshold,
    );

  return {
    isFollowingBenfordLaw: isBenford,
    firstDigitProbabilities,
    firstDigitCounts,
    firstDigitAccuracies,
  };
};

/**
 * Digits of a number that Benford's Law can be tested on
 * - `first`: the first significant digit (1-9)
 * - `second`: the second significant digit (0-9)
 * - `firstTwo`: the first two significant digits (10-99)
 */
export type BenfordDigits = 'first' | 'second' | 'firstTwo';

/**
 * Conformity to Benford's Law, from the mean absolute deviation
 */
export type BenfordConformity =
  | 'close'
  | 'acceptable'
  | 'marginal'
  | 'nonconforming';

/**
 * Result of {@link testBenfordLaw}
 */
export interface BenfordTestResult {
  /** One entry for every possible digit in ascending order, even if it never appears */
  digits: {
    digit: number;
    count: number;
    /** Share of the numbers that have this digit */
    probability: number;
    /** Probability given by Benford's Law */
    expected: number;
  }[];
  /** Pearson's chi-square statistic */
  chiSquare: number;
  /** Number of possible digits minus 1 */
  degreesOfFreedom: number;
  /** Probability of a chi-square at least this large if the data follows the law */
  pValue: number;
  /** Mean of the absolute differences between `probability` and `expected` */
  meanAbsoluteDeviation: number;
  /** Where `meanAbsoluteDeviation` falls in the ranges published by Nigrini */
  conformity: BenfordConformity;
}

/**
 * Sums the Benford probabilities of the pairs of first digits (10-99) that
 * have a given second digit
 */
const getSecondDigitProbability = (digit: number): number => {
  let probability = 0;
  for (let first = 1; first <= 9; first++) {
    probability += Math.log10(1 + 1 / (10 * first + digit));
  }
  return probability;
};

/**
 * What changes from one kind of digits to another. `limits` are the highest mean
 * absolute deviations for a close, acceptable and marginal conformity.
 * Source: Mark J. Nigrini, Benford's Law (Wiley, 2012), chapter 7
 */
const benfordTests: Record<
  BenfordDigits,
  {
    from: number;
    to: number;
    read: (number: number) => number;
    expect: (digit: number) => number;
    limits: [number, number, number];
  }
> = {
  first: {
    from: 1,
    to: 9,
    read: getFirstDigit,
    expect: (digit) => benfordProb[digit],
    limits: [0.006, 0.012, 0.015],
  },
  second: {
    from: 0,
    to: 9,
    read: (number) => getFirstTwoDigits(number) % 10,
    expect: getSecondDigitProbability,
    limits: [0.008, 0.01, 0.012],
  },
  firstTwo: {
    from: 10,
    to: 99,
    read: getFirstTwoDigits,
    expect: (digits) => Math.log10(1 + 1 / digits),
    limits: [0.0012, 0.0018, 0.0022],
  },
};

/**
 * Upper tail of the chi-square distribution, Q(a, x) = Γ(a, x) / Γ(a) with
 * a = degreesOfFreedom / 2 and x = chiSquare / 2
 * @param chiSquare - The statistic (>= 0)
 * @param degreesOfFreedom - A positive integer
 * @returns The probability of a value of at least chiSquare
 */
const getChiSquarePValue = (
  chiSquare: number,
  degreesOfFreedom: number,
): number => {
  const a = degreesOfFreedom / 2;
  const x = chiSquare / 2;

  // Γ(a) = (a - 1)(a - 2)... down to Γ(1) = 1 or Γ(1/2) = √π
  let logGamma = Number.isInteger(a) ? 0 : Math.log(Math.PI) / 2;
  for (let factor = a - 1; factor > 0; factor--) {
    logGamma += Math.log(factor);
  }
  const density = Math.exp(a * Math.log(x) - x - logGamma);

  if (x < a + 1) {
    // Power series of the lower tail
    let term = 1 / a;
    let sum = term;
    for (let n = 1; term > sum * Number.EPSILON; n++) {
      term *= x / (a + n);
      sum += term;
    }
    return 1 - density * sum;
  }

  // Continued fraction of the upper tail, with the modified Lentz method
  let b = x + 1 - a;
  let c = Infinity;
  let d = 1 / b;
  let fraction = d;
  let change = 0;
  for (let n = 1; Math.abs(change - 1) > 1e-15; n++) {
    const numerator = n * (a - n);
    b += 2;
    d = 1 / (b + numerator * d);
    c = b + numerator / c;
    change = c * d;
    fraction *= change;
  }
  return density * fraction;
};

/**
 * Tests a dataset against Benford's Law with two standard measures:
 * - Pearson's chi-square test. A small `pValue` (commonly under 0.05) means the
 *   data is unlikely to follow the law. It needs enough numbers to be valid
 *   (about 110 for `first`, 60 for `second`, 1150 for `firstTwo`, so that each
 *   digit is expected at least 5 times), and it rejects even tiny deviations
 *   when there are very many numbers.
 * - The mean absolute deviation, which does not depend on the number of values,
 *   and its `conformity` in the ranges published by Mark J. Nigrini.
 *
 * Digits are read from the shortest decimal form of a number and completed with
 * zeros: the second digit of 7 is 0, as in 7.0.
 *
 * @param numbers - Array of positive numbers to analyze
 * @param digits - Digits to test: 'first' (default), 'second' or 'firstTwo'
 * @returns The digit distribution and the results of both measures
 * @throws Error if the array is empty or contains invalid numbers
 */
export const testBenfordLaw = (
  numbers: number[],
  digits: BenfordDigits = 'first',
): BenfordTestResult => {
  if (!Array.isArray(numbers) || numbers.length === 0) {
    throw new Error('Numbers array must be non-empty');
  }

  if (!['first', 'second', 'firstTwo'].includes(digits)) {
    throw new Error("Digits must be 'first', 'second' or 'firstTwo'");
  }

  const { from, to, read, expect, limits } = benfordTests[digits];
  const counts = new Array<number>(to - from + 1).fill(0);
  for (const number of numbers) {
    counts[read(number) - from]++;
  }

  const distribution = counts.map((count, index) => ({
    digit: from + index,
    count,
    probability: count / numbers.length,
    expected: expect(from + index),
  }));

  let chiSquare = 0;
  let totalDeviation = 0;
  for (const { probability, expected } of distribution) {
    const deviation = Math.abs(probability - expected);
    chiSquare += (numbers.length * deviation * deviation) / expected;
    totalDeviation += deviation;
  }
  const degreesOfFreedom = counts.length - 1;
  const meanAbsoluteDeviation = totalDeviation / counts.length;

  let conformity: BenfordConformity = 'nonconforming';
  if (meanAbsoluteDeviation <= limits[0]) {
    conformity = 'close';
  } else if (meanAbsoluteDeviation <= limits[1]) {
    conformity = 'acceptable';
  } else if (meanAbsoluteDeviation <= limits[2]) {
    conformity = 'marginal';
  }

  return {
    digits: distribution,
    chiSquare,
    degreesOfFreedom,
    pValue: getChiSquarePValue(chiSquare, degreesOfFreedom),
    meanAbsoluteDeviation,
    conformity,
  };
};
