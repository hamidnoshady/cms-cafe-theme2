/**
 * The only place dates and numbers are formatted.
 */

import { currencies, minorToMajor } from './money.js'

const intlLocale = (locale) => (locale === 'fa' ? 'fa-IR' : locale)

const PLATFORM_TIME_ZONE = 'Asia/Tehran'

const dateTimeFormatCache = new Map()
const numberFormatCache = new Map()

export const formatDate = (date, locale, options = { dateStyle: 'long' }) => {
  if (date === null || date === undefined || date === '') return ''

  const cacheKey = `${locale}-${JSON.stringify(options)}`
  let formatter = dateTimeFormatCache.get(cacheKey)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(intlLocale(locale), {
      calendar: locale === 'fa' ? 'persian' : undefined,
      timeZone: PLATFORM_TIME_ZONE,
      ...options,
    })
    dateTimeFormatCache.set(cacheKey, formatter)
  }

  return formatter.format(new Date(date))
}

export const formatNumber = (value, locale, options) => {
  const cacheKey = `${locale}-${JSON.stringify(options || {})}`
  let formatter = numberFormatCache.get(cacheKey)
  if (!formatter) {
    formatter = new Intl.NumberFormat(intlLocale(locale), options)
    numberFormatCache.set(cacheKey, formatter)
  }
  return formatter.format(value)
}

export { toLocaleDigits } from './digits.js'

export const formatPrice = (minor, code, locale, options = {}) => {
  if (typeof minor !== 'number' || !Number.isFinite(minor)) return ''

  const currency = currencies[code]
  const amount = formatNumber(minorToMajor(minor, code), locale, {
    maximumFractionDigits: currency.minorDigits,
    minimumFractionDigits: currency.minorDigits,
  })

  if (options.hideUnit) return amount

  const unit = currency.unit[locale] ?? currency.unit.en

  return `${amount} ${unit}`
}
