export const isHexColor = (value) =>
  typeof value === 'string' && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(value)

const RADIUS = { lg: '1rem', md: '0.625rem', none: '0', sm: '0.25rem' }

const INK = 'oklch(14.5% 0 0deg)'
const PAPER = 'oklch(98.5% 0 0deg)'

const readableOn = (hex) => {
  const full =
    hex.length === 4
      ? hex
          .slice(1)
          .split('')
          .map((c) => c + c)
          .join('')
      : hex.slice(1)

  const channel = (offset) => {
    const srgb = parseInt(full.slice(offset, offset + 2), 16) / 255

    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
  }

  const luminance = 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4)

  return luminance > 0.179 ? INK : PAPER
}

const pair = (name, value) =>
  isHexColor(value) ? `--${name}:${value};--${name}-foreground:${readableOn(value)};` : ''

const decl = (name, value) =>
  isHexColor(value) ? `--${name}:${value};` : ''

export const themeCss = (theme) => {
  if (!theme) return ''

  const radius = RADIUS[theme.radius ?? 'md'] ?? RADIUS.md
  const leading =
    typeof theme.lineHeight === 'number' &&
    Number.isFinite(theme.lineHeight) &&
    theme.lineHeight >= 1.4 &&
    theme.lineHeight <= 2.4
      ? theme.lineHeight
      : 1.8

  const brand = `${pair('primary', theme.primary)}${pair('accent', theme.accent)}--radius:${radius};--line-height:${leading};`
  const paper = `${decl('background', theme.background)}${decl('foreground', theme.foreground)}`

  return `body{${brand}}${paper ? `html:not([data-theme='dark']) body{${paper}}` : ''}`
}
