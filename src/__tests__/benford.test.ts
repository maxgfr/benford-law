import {
  processBenfordLaw,
  generateBenfordLawNumbers,
  generateBenfordLawNumber,
} from '../benford';

describe('benford', () => {
  describe('generateBenfordLawNumber', () => {
    it('should generate a number greater or equal than 1', () => {
      const number = generateBenfordLawNumber();
      expect(number).toBeGreaterThanOrEqual(1);
    });

    it('should generate a number less than or equal to 1000', () => {
      const number = generateBenfordLawNumber();
      expect(number).toBeLessThanOrEqual(1000);
    });

    it('should generate finite numbers', () => {
      const number = generateBenfordLawNumber();
      expect(Number.isFinite(number)).toBe(true);
    });
  });

  describe('generateBenfordLawNumbers', () => {
    it('should generate an array of 5000 entries', () => {
      const numbers = generateBenfordLawNumbers(5000);
      expect(numbers).toHaveLength(5000);
    });

    it('should generate an array of 1 entry', () => {
      const numbers = generateBenfordLawNumbers(1);
      expect(numbers).toHaveLength(1);
    });

    it('should throw error for zero length', () => {
      expect(() => generateBenfordLawNumbers(0)).toThrow('Length must be a positive integer');
    });

    it('should throw error for negative length', () => {
      expect(() => generateBenfordLawNumbers(-5)).toThrow('Length must be a positive integer');
    });

    it('should throw error for non-integer length', () => {
      expect(() => generateBenfordLawNumbers(5.5)).toThrow('Length must be a positive integer');
    });

    it('should generate all positive numbers', () => {
      const numbers = generateBenfordLawNumbers(100);
      expect(numbers.every(n => n > 0)).toBe(true);
    });
  });

  describe('processBenfordLaw', () => {
    it('should return false for uniform distribution', () => {
      const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9];
      const benfordLaw = processBenfordLaw(numbers);
      expect(benfordLaw.isFollowingBenfordLaw).toBe(false);
      expect(benfordLaw.firstDigitProbabilities).toEqual({
        '1': 0.1111111111111111,
        '2': 0.1111111111111111,
        '3': 0.1111111111111111,
        '4': 0.1111111111111111,
        '5': 0.1111111111111111,
        '6': 0.1111111111111111,
        '7': 0.1111111111111111,
        '8': 0.1111111111111111,
        '9': 0.1111111111111111,
      });
      expect(benfordLaw.firstDigitCounts).toEqual({
        '1': 1,
        '2': 1,
        '3': 1,
        '4': 1,
        '5': 1,
        '6': 1,
        '7': 1,
        '8': 1,
        '9': 1,
      });
    });

    it('should return true for Benford-distributed numbers', () => {
      const numbers = generateBenfordLawNumbers(500);
      const benfordLaw = processBenfordLaw(numbers, 0.1);
      expect(benfordLaw.isFollowingBenfordLaw).toBe(true);
    });

    it('should return true with default accuracy for large dataset', () => {
      const numbers = generateBenfordLawNumbers(50000);
      const benfordLaw = processBenfordLaw(numbers);
      expect(benfordLaw.isFollowingBenfordLaw).toBe(true);
    });

    it('should throw error for empty array', () => {
      expect(() => processBenfordLaw([])).toThrow('Numbers array must be non-empty');
    });

    it('should throw error for negative numbers', () => {
      expect(() => processBenfordLaw([-1, 2, 3])).toThrow('Number must be positive and non-zero');
    });

    it('should throw error for zero', () => {
      expect(() => processBenfordLaw([0, 1, 2])).toThrow('Number must be positive and non-zero');
    });

    it('should throw error for NaN', () => {
      expect(() => processBenfordLaw([NaN, 1, 2])).toThrow('Number must be finite');
    });

    it('should throw error for Infinity', () => {
      expect(() => processBenfordLaw([Infinity, 1, 2])).toThrow('Number must be finite');
    });

    it('should throw error for invalid threshold (zero)', () => {
      expect(() => processBenfordLaw([1, 2, 3], 0)).toThrow('Threshold must be between 0 and 1');
    });

    it('should throw error for invalid threshold (>= 1)', () => {
      expect(() => processBenfordLaw([1, 2, 3], 1)).toThrow('Threshold must be between 0 and 1');
    });

    it('should throw error for invalid threshold (negative)', () => {
      expect(() => processBenfordLaw([1, 2, 3], -0.1)).toThrow('Threshold must be between 0 and 1');
    });

    it('should throw error for invalid threshold (NaN)', () => {
      expect(() => processBenfordLaw([1, 2, 3], NaN)).toThrow('Threshold must be between 0 and 1');
    });

    it('should reject missing values', () => {
      const numbers = Array.from({ length: 1000 }, (_, i) => 2 ** i);
      expect(processBenfordLaw(numbers).isFollowingBenfordLaw).toBe(true);
      delete numbers[5];
      expect(() => processBenfordLaw(numbers)).toThrow('Number must be finite');
      expect(() => processBenfordLaw(new Array(3))).toThrow('Number must be finite');
    });

    it('should accept a deviation equal to the threshold', () => {
      // The only digit is 1, and log10(2) of them are expected
      const deviation = 1 - Math.log10(2);
      expect(processBenfordLaw([1], deviation).isFollowingBenfordLaw).toBe(true);
      expect(processBenfordLaw([1], deviation - 1e-15).isFollowingBenfordLaw).toBe(false);
      // The same limit for a digit that never appears
      const expected = { 1: 0.75, 2: 0.25 };
      expect(processBenfordLaw([1], 0.25, expected).isFollowingBenfordLaw).toBe(true);
      expect(processBenfordLaw([1], 0.24, expected).isFollowingBenfordLaw).toBe(false);
    });

    it('should accept a deviation of exactly 1% with the published table', () => {
      const table = { 1: 0.301, 2: 0.176, 3: 0.125, 4: 0.097, 5: 0.079, 6: 0.067, 7: 0.058, 8: 0.051, 9: 0.046 };
      // Out of 1000 numbers, 311 start with 1: that is 0.301 + 0.01
      const dataset = (counts: number[]) => counts.flatMap((count, i) => new Array(count).fill(i + 1));
      const atTheLimit = processBenfordLaw(dataset([311, 176, 125, 97, 79, 67, 58, 51, 36]), 0.01, table);
      expect(atTheLimit.isFollowingBenfordLaw).toBe(true);
      const above = processBenfordLaw(dataset([312, 175, 125, 97, 79, 67, 58, 51, 36]), 0.01, table);
      expect(above.isFollowingBenfordLaw).toBe(false);
    });

    it.each([
      ['an empty one', {}],
      ['an incomplete one', { 1: 0.5 }],
      ['the table without its first digit', { 2: 0.176, 3: 0.125, 4: 0.097, 5: 0.079, 6: 0.067, 7: 0.058, 8: 0.051, 9: 0.046 }],
      ['percentages', { 1: 50, 2: 50 }],
    ])('should reject expected probabilities that do not add up to 1: %s', (_, expected) => {
      expect(() => processBenfordLaw([1, 9], 0.01, expected)).toThrow(
        'Benford probabilities must add up to 1',
      );
    });

    it('should reject expected values that are not probabilities', () => {
      [{ 1: NaN }, { 1: 1.5, 2: -0.5 }, { 1: '1' }, { 1: null }].forEach((expected) => {
        expect(() =>
          processBenfordLaw([1], 0.01, expected as Record<string, number>),
        ).toThrow('Benford probabilities must be positive numbers or zero');
      });
    });

    it('should accept the published tables, which are rounded', () => {
      const numbers = Array.from({ length: 1000 }, (_, i) => 2 ** i);
      [
        [0.301, 0.176, 0.125, 0.097, 0.079, 0.067, 0.058, 0.051, 0.046],
        [0.3, 0.18, 0.12, 0.1, 0.08, 0.07, 0.06, 0.05, 0.05],
      ].forEach((table) => {
        const expected = Object.fromEntries(table.map((value, i) => [i + 1, value]));
        expect(processBenfordLaw(numbers, 0.01, expected).isFollowingBenfordLaw).toBe(true);
      });
    });

    it('should not expect the digits left out of the distribution', () => {
      const result = processBenfordLaw([1, 2, 9, 9], 0.1, { 1: 0.5, 2: 0.5 });
      expect(result.isFollowingBenfordLaw).toBe(false);
      expect(result.firstDigitAccuracies).toEqual({ 1: 0.25, 2: 0.25, 9: 0.5 });
      // Digits 1 and 2 are close enough, not the 9s
      const numbers = [...new Array(9).fill(1), ...new Array(9).fill(2), 9, 9];
      expect(processBenfordLaw(numbers, 0.06, { 1: 0.5, 2: 0.5 }).isFollowingBenfordLaw).toBe(false);
      expect(processBenfordLaw(numbers, 0.1, { 1: 0.5, 2: 0.5 }).isFollowingBenfordLaw).toBe(true);
    });

    it('should compare with the exact Benford probabilities', () => {
      // log-spaced numbers over one decade follow the law exactly
      const length = 100000;
      const numbers = Array.from({ length }, (_, i) => 10 ** ((i + 0.5) / length));
      const benfordLaw = processBenfordLaw(numbers, 0.0001);
      expect(benfordLaw.isFollowingBenfordLaw).toBe(true);
      expect(benfordLaw.firstDigitAccuracies['9']).toBeLessThan(0.0001);
    });

    it('should handle decimal numbers correctly', () => {
      const numbers = [1.5, 2.7, 3.9, 4.1, 5.2];
      const benfordLaw = processBenfordLaw(numbers);
      expect(benfordLaw.firstDigitCounts).toEqual({
        '1': 1,
        '2': 1,
        '3': 1,
        '4': 1,
        '5': 1,
      });
    });

    it('should handle decimal numbers less than 1', () => {
      const numbers = [0.5, 0.7, 0.9];
      const benfordLaw = processBenfordLaw(numbers);
      // 0.5 -> first significant digit is 5
      // 0.7 -> first significant digit is 7
      // 0.9 -> first significant digit is 9
      expect(benfordLaw.firstDigitCounts).toEqual({
        '5': 1,
        '7': 1,
        '9': 1,
      });
    });

    it('should read the first significant digit of any positive number', () => {
      const numbers = [];
      for (let exponent = -307; exponent <= 307; exponent++) {
        for (let digit = 1; digit <= 9; digit++) {
          numbers.push({ number: Number(`${digit}e${exponent}`), digit });
        }
      }
      numbers.push({ number: Number.MIN_VALUE, digit: 5 }); // 5e-324

      const misread = numbers.filter(
        ({ number, digit }) =>
          processBenfordLaw([number]).firstDigitCounts[digit] !== 1,
      );
      expect(misread).toEqual([]);
    });

    it('should handle large numbers', () => {
      const numbers = [123456, 234567, 345678];
      const benfordLaw = processBenfordLaw(numbers);
      expect(benfordLaw.firstDigitCounts).toEqual({
        '1': 1,
        '2': 1,
        '3': 1,
      });
    });

    it('should calculate accuracies correctly', () => {
      const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9];
      const benfordLaw = processBenfordLaw(numbers);

      // All digits have probability 1/9 ≈ 0.111
      // Accuracy for '1' should be |0.301 - 0.111| = 0.19
      expect(benfordLaw.firstDigitAccuracies['1']).toBeCloseTo(0.19, 2);
    });
  });
});
