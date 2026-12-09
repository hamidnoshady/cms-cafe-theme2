const ALL = ['business', 'portfolio', 'store']

const library = [
  { slug: 'content', siteTypes: ALL },
  { slug: 'mediaBlock', siteTypes: ALL },
  { slug: 'cta', siteTypes: ALL },
  { slug: 'features', siteTypes: ALL },
  { slug: 'testimonials', siteTypes: ALL },
  { slug: 'faq', siteTypes: ALL },
  { slug: 'contact', siteTypes: ALL },
  { slug: 'formBlock', siteTypes: ALL },
  { slug: 'productGrid', siteTypes: ['store'] },
  { slug: 'gallery', siteTypes: ['portfolio', 'business'] },
  { slug: 'team', siteTypes: ['business', 'portfolio'] },
  { slug: 'pricing', siteTypes: ['business', 'store'] },
  { slug: 'logos', siteTypes: ['business', 'store'] },
  { slug: 'archive', siteTypes: ['business', 'portfolio'] },
]

export const siteBlocks = library.map(({ slug }) => slug)

export const blockSlugsForSiteType = (type) =>
  library.filter(({ siteTypes }) => !type || siteTypes.includes(type)).map(({ slug }) => slug)
