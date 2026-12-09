/**
 * Money, in the currency a site actually sells in.
 */

import { toAsciiDigits } from './digits.js'

export const currencies = {
  EUR: { code: 'EUR', minorDigits: 2, unit: { en: '€', fa: 'یورو' } },
  IRR: { code: 'IRR', minorDigits: 0, unit: { en: 'IRR', fa: 'ریال' } },
  IRT: { code: 'IRT', minorDigits: 0, unit: { en: 'Toman', fa: 'تومان' } },
  USD: { code: 'USD', minorDigits: 2, unit: { en: '$', fa: 'دلار' } },
}

export const currencyCodes = Object.keys(currencies)

export const isCurrencyCode = (value) =>
  typeof value === 'string' && currencyCodes.includes(value)

/** `۱ تومان = ۱۰ ریال`, in minor units — the only conversion the platform does. */
export const tomanToRial = (tomanMinor) => tomanMinor * 10

export const rialToToman = (rialMinor) => {
  if (rialMinor % 10 !== 0) {
    throw new RangeError('قیمت ریالی باید مضرب ۱۰ باشد (هر تومان ۱۰ ریال است).')
  }

  return rialMinor / 10
}

/** Minor units of `code` for a whole number of major units — `12` → `1200` for USD. */
export const majorToMinor = (major, code) => {
  const { minorDigits } = currencies[code]

  return Math.round(major * 10 ** minorDigits)
}

export const minorToMajor = (minor, code) =>
  minor / 10 ** currencies[code].minorDigits

const HAS_DIGITS = /[۰-۹٠-٩0-9]/

export const parsePrice = (input, code) => {
  const text =
    typeof input === 'number'
      ? String(input)
      : typeof input === 'string'
        ? input
        : undefined

  if (text === undefined || !HAS_DIGITS.test(text)) return null

  const normalized = toAsciiDigits(text)
    .replace(/\u066b/g, '.')
    .replace(/[٬،\s\u00a0\u202f]/g, '')
    .replace(/[^0-9.]/g, '')

  if (!/^\d+(\.\d+)?$/.test(normalized)) return null

  const minor = Number(normalized) * 10 ** currencies[code].minorDigits

  return Number.isInteger(minor) ? minor : null
}

/** Field-validation shape: `true` or a Persian message, for a `number` price field. */
export const validatePriceMinor = (value) => {
  if (value === null || value === undefined || value === '') return true
  const n = Number(value)

  return Number.isInteger(n) && n >= 0
    ? true
    : 'قیمت باید عدد صحیح و غیرمنفی باشد (بر حسب واحد پول سایت، نه ریال).'
}
