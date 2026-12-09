export const slugify = (value) =>
  (value ?? '')
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\s_‌]+/g, '-')
    .replace(/[^\p{L}\p{M}\p{N}-]+/gu, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')

export const slugifyField = ({ valueToSlugify }) =>
  slugify(typeof valueToSlugify === 'string' ? valueToSlugify : '')

export const HOME_SLUG = 'home'

export const pagePath = (slug) =>
  !slug || slug === HOME_SLUG ? '/' : `/${slug}`

export const POSTS_SEGMENT = 'posts'
export const SEARCH_SEGMENT = 'search'
export const CHECKOUT_SEGMENT = 'checkout'
export const PRODUCTS_SEGMENT = 'products'

export const POSTS_BASE = `/${POSTS_SEGMENT}`
export const SEARCH_PATH = `/${SEARCH_SEGMENT}`
export const CHECKOUT_BASE = `/${CHECKOUT_SEGMENT}`
export const PRODUCTS_BASE = `/${PRODUCTS_SEGMENT}`

export const RESERVED_PAGE_SLUGS = [
  POSTS_SEGMENT,
  SEARCH_SEGMENT,
  CHECKOUT_SEGMENT,
]

export const postPath = (slug) =>
  slug ? `${POSTS_BASE}/${slug}` : POSTS_BASE

export const productPath = (slug) =>
  slug ? `${PRODUCTS_BASE}/${slug}` : PRODUCTS_BASE
