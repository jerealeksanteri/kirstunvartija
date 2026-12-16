import { describe, expect, it } from 'vitest';
import { formatIban, isValidBic, isValidIban } from './iban';

describe('IBAN', () => {
  it.each(['FI21 1234 5600 0007 85', 'fi2112345600000785', 'SE45 5000 0000 0583 9825 7466'])('accepts %j', (iban) => {
    expect(isValidIban(iban)).toBe(true);
  });

  it.each([
    ['FI21 1234 5600 0007 86', 'wrong checksum'],
    ['FI21 1234 5600 0007', 'wrong length for FI'],
    ['1234567890', 'no country code'],
    ['', 'empty'],
  ])('rejects %j (%s)', (iban) => {
    expect(isValidIban(iban)).toBe(false);
  });

  it('formats in groups of four', () => {
    expect(formatIban('fi2112345600000785')).toBe('FI21 1234 5600 0007 85');
  });
});

describe('BIC', () => {
  it.each(['OKOYFIHH', 'nddafihh', 'DABAFIHHXXX'])('accepts %j', (bic) => {
    expect(isValidBic(bic)).toBe(true);
  });

  it.each(['OKOY', 'OKOYFIHHX', '1234FIHH'])('rejects %j', (bic) => {
    expect(isValidBic(bic)).toBe(false);
  });
});
