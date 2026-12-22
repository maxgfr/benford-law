import { processBenfordLaw, testBenfordLaw } from '../benford';

const powersOfTwo = Array.from({ length: 1000 }, (_, n) => 2 ** n);

// 1 to 9 or 10 to 99, each one `times` times
const uniform = (from: number, to: number, times: number): number[] =>
  Array.from(
    { length: (to - from + 1) * times },
    (_, i) => from + (i % (to - from + 1)),
  );

const relativeError = (actual: number, expected: number): number =>
  Math.abs(actual - expected) / expected;

describe('testBenfordLaw', () => {
  it('should test the first digit by default', () => {
    // Expected values computed with SciPy (scipy.stats.chisquare)
    const result = testBenfordLaw(powersOfTwo);
    expect(result.digits.map(({ digit }) => digit)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
    expect(result.digits.map(({ count }) => count)).toEqual([
      301, 176, 125, 97, 79, 69, 56, 52, 45,
    ]);
    expect(result.digits[0].probability).toBe(0.301);
    expect(result.digits[0].expected).toBe(Math.log10(2));
    expect(result.chiSquare).toBeCloseTo(0.15855057629204392, 12);
    expect(result.degreesOfFreedom).toBe(8);
    expect(result.pValue).toBeCloseTo(0.9999984553375978, 12);
    expect(result.meanAbsoluteDeviation).toBeCloseTo(0.0006782085123664767, 15);
    expect(result.conformity).toBe('close');
    expect(testBenfordLaw(powersOfTwo, 'first')).toEqual(result);
  });

  it('should test the second digit', () => {
    const result = testBenfordLaw(powersOfTwo, 'second');
    expect(result.digits.map(({ count }) => count)).toEqual([
      124, 112, 109, 108, 98, 95, 94, 91, 83, 86,
    ]);
    // Published probabilities of the second digit
    expect(
      result.digits.map(({ digit, expected }) => [digit, expected.toFixed(3)]),
    ).toEqual([
      [0, '0.120'],
      [1, '0.114'],
      [2, '0.109'],
      [3, '0.104'],
      [4, '0.100'],
      [5, '0.097'],
      [6, '0.093'],
      [7, '0.090'],
      [8, '0.088'],
      [9, '0.085'],
    ]);
    expect(result.chiSquare).toBeCloseTo(0.6581543107279869, 12);
    expect(result.degreesOfFreedom).toBe(9);
    expect(result.pValue).toBeCloseTo(0.9999016895366883, 12);
    expect(result.conformity).toBe('close');
  });

  it('should test the first two digits', () => {
    const result = testBenfordLaw(powersOfTwo, 'firstTwo');
    expect(result.digits).toHaveLength(90);
    expect(result.digits[0].digit).toBe(10);
    expect(result.digits[89].digit).toBe(99);
    expect(result.chiSquare).toBeCloseTo(5.457575486438816, 12);
    expect(result.degreesOfFreedom).toBe(89);
    expect(result.pValue).toBeCloseTo(1, 12);
    expect(result.conformity).toBe('close');
  });

  // Expected values computed with 40 digits (mpmath)
  it.each([
    ['first', uniform(1, 9, 10), 36.15284636209622, 1.64641150130197e-5],
    ['first', uniform(1, 9, 100), 361.5284636209622, 3.129717968678409e-73],
    ['first', uniform(1, 9, 380), 1373.8081617596563, 2.604853122379055e-291],
    ['first', [9], 20.854345326782834, 0.007544578437249096],
    ['second', uniform(10, 99, 1), 1.0667379134539954, 0.9992676777581146],
    ['second', uniform(10, 99, 20), 21.33475826907991, 0.011244179102102467],
    ['firstTwo', uniform(10, 99, 1), 36.6372711254053, 0.9999998367466174],
    ['firstTwo', uniform(10, 99, 5), 183.1863556270265, 1.7109467795936705e-8],
  ] as const)(
    'should stay accurate for the %s digits in both tails',
    (digits, numbers, chiSquare, pValue) => {
      const result = testBenfordLaw([...numbers], digits);
      expect(relativeError(result.chiSquare, chiSquare)).toBeLessThan(1e-13);
      expect(relativeError(result.pValue, pValue)).toBeLessThan(1e-12);
    },
  );

  it('should lose digits below 1e-307, as documented', () => {
    // 1.38e-322, computed with 80 digits: a double only has multiples of 5e-324
    const { pValue } = testBenfordLaw(uniform(1, 9, 420));
    expect(Math.abs(pValue - 1.38e-322)).toBeLessThanOrEqual(
      2 * Number.MIN_VALUE,
    );
  });

  it('should return a p-value of 0 when it is below the smallest double', () => {
    expect(testBenfordLaw(new Array(1000).fill(9)).pValue).toBe(0);
  });

  it('should list the digits that never appear', () => {
    const { digits } = testBenfordLaw([1, 1, 2]);
    expect(digits).toHaveLength(9);
    expect(digits[8]).toEqual({
      digit: 9,
      count: 0,
      probability: 0,
      expected: Math.log10(10 / 9),
    });
    // The shape of processBenfordLaw does not change
    expect(processBenfordLaw([1, 1, 2]).firstDigitCounts).toEqual({
      '1': 2,
      '2': 1,
    });
  });

  it('should grade the mean absolute deviation with the published ranges', () => {
    const counts = testBenfordLaw(
      Array.from({ length: 10000 }, (_, i) => 10 ** ((i + 0.5) / 10000)),
    ).digits.map(({ count }) => count);
    // Moving m numbers from 1 to 9 gives a deviation of about 2m / 9 / 10000
    const grade = (moved: number) =>
      testBenfordLaw(
        counts.flatMap((count, i) => {
          const change = i === 0 ? -moved : i === 8 ? moved : 0;
          return new Array<number>(count + change).fill(i + 1);
        }),
      ).conformity;
    expect([0, 260, 280, 530, 550, 670, 690].map(grade)).toEqual([
      'close',
      'close',
      'acceptable',
      'acceptable',
      'marginal',
      'marginal',
      'nonconforming',
    ]);
  });

  it('should read the digits of any positive number', () => {
    const read = (number: number) =>
      testBenfordLaw([number], 'firstTwo').digits.find(({ count }) => count)
        ?.digit;
    expect(read(7)).toBe(70);
    expect(read(0.0257)).toBe(25);
    expect(read(1.05)).toBe(10);
    expect(read(99.99)).toBe(99);
    expect(read(1e21)).toBe(10);
    expect(read(Number.MAX_VALUE)).toBe(17);
    expect(read(Number.MIN_VALUE)).toBe(50); // 5e-324
    expect(testBenfordLaw([305], 'second').digits[0].count).toBe(1);
  });

  it('should reject invalid inputs', () => {
    expect(() => testBenfordLaw([])).toThrow('Numbers array must be non-empty');
    expect(() => testBenfordLaw([1, NaN], 'second')).toThrow(
      'Number must be finite',
    );
    expect(() => testBenfordLaw([1, Infinity])).toThrow(
      'Number must be finite',
    );
    expect(() => testBenfordLaw([1, 0], 'firstTwo')).toThrow(
      'Number must be positive and non-zero',
    );
    expect(() => testBenfordLaw([-1])).toThrow(
      'Number must be positive and non-zero',
    );
    expect(() => testBenfordLaw([1], 'third' as 'first')).toThrow(
      "Digits must be 'first', 'second' or 'firstTwo'",
    );
  });
});
