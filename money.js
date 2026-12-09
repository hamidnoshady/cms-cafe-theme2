/* Money, in the browser, byte-identical to `@eshobe/site-runtime` (`formatPrice`):
 * the amount in the currency's major units through `Intl.NumberFormat`, the unit
 * word after it, in the locale's own digits.
 *
 * Used only as a client-side estimate when the buyer adjusts quantities or add-ons
 * before submitting. The CMS recalculates all prices and totals on the server.
 * `tests/contract.test.mjs` asserts byte-identity against `@eshobe/site-runtime`.
 */
(function (global) {
  'use strict';

  var currencies = {
    EUR: { minorDigits: 2, unit: { en: '€', fa: 'یورو' } },
    IRR: { minorDigits: 0, unit: { en: 'IRR', fa: 'ریال' } },
    IRT: { minorDigits: 0, unit: { en: 'Toman', fa: 'تومان' } },
    USD: { minorDigits: 2, unit: { en: '$', fa: 'دلار' } }
  };

  function isCurrency(code) {
    return Object.prototype.hasOwnProperty.call(currencies, code);
  }

  function intlLocale(locale) {
    return locale === 'fa' ? 'fa-IR' : locale;
  }

  function scale(code) {
    return Math.pow(10, currencies[code].minorDigits);
  }

  function formatNumber(value, locale, options) {
    return new Intl.NumberFormat(intlLocale(locale), options).format(value);
  }

  function formatPrice(minor, code, locale, options) {
    if (typeof minor !== 'number' || !Number.isFinite(minor)) return '';
    if (!isCurrency(code)) return '';
    var currency = currencies[code];
    var amount = formatNumber(minor / scale(code), locale, {
      maximumFractionDigits: currency.minorDigits,
      minimumFractionDigits: currency.minorDigits
    });
    if (options && options.hideUnit) return amount;
    var unit = currency.unit[locale] || currency.unit.en;
    return amount + ' ' + unit;
  }

  function formatDelta(delta, code, locale) {
    if (!Number.isSafeInteger(delta) || delta === 0) return '';
    return (delta > 0 ? '+' : '−') + formatPrice(Math.abs(delta), code, locale);
  }

  global.eshobeMoney = { formatPrice: formatPrice, formatDelta: formatDelta, isCurrency: isCurrency };
})(typeof globalThis !== 'undefined' ? globalThis : this);
