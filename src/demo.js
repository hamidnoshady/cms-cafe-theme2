import { majorToMinor } from '@eshobe/site-runtime';

// Explicit preview fixtures ONLY when `DEMO_MODE=true`.
// Never used as a fallback for a failed CMS read in production.
const dishesEn = [
  {
    title: 'Italian Cuisine',
    category: 'Noodles & Pasta',
    summary: 'Delicious mushroom burger a savory, vegetarian delight',
    description: 'Hand-tossed artisan noodles glazed in rich roasted sesame soy, topped with shiitake mushrooms, crisp bell peppers, scallions, and toasted peanuts.',
    priceMajor: 9.98,
    compareAtMajor: 11.75,
    tone: 'pink',
    featuredAdd: true,
    defaultFav: false,
    dishImage: '/public/dishes/noodles.webp',
    artwork: 'noodles',
    prepTime: '15 min',
    calories: '480 kcal',
    notes: 'Fresh herbs|Roasted sesame|Vegetarian friendly',
  },
  {
    title: 'Sliced lamb chops',
    category: 'Grill & Barbecue',
    summary: 'Delicious mushroom burger a savory, vegetarian delight',
    description: 'Char-grilled tender lamb chops served alongside herb-steamed jasmine rice, charred cherry tomatoes, grilled tiger prawns, and fresh basil.',
    priceMajor: 6.88,
    compareAtMajor: 8.10,
    tone: 'cyan',
    featuredAdd: false,
    defaultFav: true,
    dishImage: '/public/dishes/lamb-chops.webp',
    artwork: 'lamb-chops',
    prepTime: '22 min',
    calories: '640 kcal',
    notes: 'Char-grilled|Rosemary glaze|Chef special',
  },
  {
    title: 'Shashlik Barbecue',
    category: 'Grill & Barbecue',
    summary: 'Delicious mushroom burger a savory, vegetarian delight',
    description: 'flame-kissed shashlik chicken skewers over crisp Mediterranean greens, heirloom cherry tomatoes, feta cubes, and lemon-herb dressing.',
    priceMajor: 12.91,
    compareAtMajor: 15.20,
    tone: 'peach',
    featuredAdd: false,
    defaultFav: false,
    dishImage: '/public/dishes/salad-bowl.webp',
    artwork: 'salad-bowl',
    prepTime: '18 min',
    calories: '520 kcal',
    notes: 'Smoky skewers|Fresh greens|High protein',
  },
  {
    title: 'Meat with red salsa',
    category: 'Steakhouse',
    summary: 'Delicious mushroom burger a savory, vegetarian delight',
    description: 'Pan-seared prime sirloin medallions crowned with vibrant smoky red salsa, golden baby potatoes, and fragrant rosemary sprigs.',
    priceMajor: 9.93,
    compareAtMajor: 0,
    tone: 'lime',
    featuredAdd: false,
    defaultFav: false,
    dishImage: '/public/dishes/steak-salsa.webp',
    artwork: 'steak-salsa',
    prepTime: '20 min',
    calories: '590 kcal',
    notes: 'Prime cut|House red salsa|Baby potatoes',
  },
  {
    title: 'Asian cuisine',
    category: 'Asian Wok',
    summary: 'Delicious mushroom burger a savory, vegetarian delight',
    description: 'Silky wok-tossed pasta ribbons with garlic-butter shrimp, blistered cherry tomatoes, sweet peppers, and aromatic Thai basil.',
    priceMajor: 7.99,
    compareAtMajor: 0,
    tone: 'blue',
    featuredAdd: true,
    defaultFav: true,
    dishImage: '/public/dishes/asian-pasta.webp',
    artwork: 'asian-pasta',
    prepTime: '14 min',
    calories: '460 kcal',
    notes: 'Wok tossed|Tiger shrimp|Garlic herb',
  },
  {
    title: 'Pasta Rise Noodles',
    category: 'Noodles & Pasta',
    summary: 'Delicious mushroom burger a savory, vegetarian delight',
    description: 'Delicate rice vermicelli noodles crowned with sweet-chili glazed prawns, crisp scallions, and toasted sesame seeds.',
    priceMajor: 8.95,
    compareAtMajor: 0,
    tone: 'pink',
    featuredAdd: false,
    defaultFav: false,
    dishImage: '/public/dishes/rice-noodles.webp',
    artwork: 'rice-noodles',
    prepTime: '12 min',
    calories: '430 kcal',
    notes: 'Rice vermicelli|Chili glaze|Light & fresh',
  },
  {
    title: 'Mongolian beef',
    category: 'Asian Wok',
    summary: 'Delicious mushroom burger a savory, vegetarian delight',
    description: 'Caramelized flank steak strips wok-seared with ginger, garlic, scallions, and red chilies in a glossy savory glaze.',
    priceMajor: 11.45,
    compareAtMajor: 13.50,
    tone: 'blue',
    featuredAdd: false,
    defaultFav: false,
    dishImage: '/public/dishes/mongolian-beef.webp',
    artwork: 'mongolian-beef',
    prepTime: '16 min',
    calories: '610 kcal',
    notes: 'Ginger soy glaze|Wok seared|Scallions',
  },
  {
    title: 'Fries and Glid Meat',
    category: 'Steakhouse',
    summary: 'Delicious mushroom burger a savory, vegetarian delight',
    description: 'Golden crispy cutlet paired with seasoned french fries, garden greens, and fresh lemon wedge.',
    priceMajor: 10.25,
    compareAtMajor: 0,
    tone: 'lime',
    featuredAdd: false,
    defaultFav: true,
    dishImage: '/public/dishes/fries-meat.webp',
    artwork: 'fries-meat',
    prepTime: '15 min',
    calories: '670 kcal',
    notes: 'Crispy golden|French fries|Fresh lemon',
  },
  {
    title: 'Aloha Chicken',
    category: 'Grill & Barbecue',
    summary: 'Aloha chicken: a tropical delight, bursting with sweet flavors.',
    description: 'Tropical glazed grilled chicken platter with sweet pineapple notes, roasted harvest vegetables, and herb rice.',
    priceMajor: 29.05,
    compareAtMajor: 34.18,
    tone: 'peach',
    featuredAdd: true,
    defaultFav: false,
    dishImage: '/public/dishes/lamb-chops.webp',
    artwork: 'lamb-chops',
    prepTime: '19 min',
    calories: '540 kcal',
    notes: 'Tropical glaze|Sweet & savory|15% Off special',
  },
];

const dishesFa = [
  {
    title: 'پاستا و نودل ایتالیایی',
    category: 'پاستا و نودل',
    summary: 'نودل دست‌ساز با قارچ شیتاکه، سبزیجات تازه و سس مخصوص سرآشپز',
    description: 'نودل دست‌ساز تفت‌داده‌شده با سس کنجد برشته و سویا، قارچ شیتاکه تازه، فلفل دلمه‌ای ترد، پیازچه و بادام‌زمینی بو‌داده.',
    prepTime: '۱۵ دقیقه',
    calories: '۴۸۰ کالری',
    notes: 'سبزیجات تازه|کنجد برشته|مناسب گیاه‌خواران',
    priceToman: 295000,
    compareAtToman: 347000,
  },
  {
    title: 'شیشلیک و دنده کباب مخصوص',
    category: 'گریل و باربیکیو',
    summary: 'دنده گوسفندی گریل‌شده با برنج معطر، میگو و گوجه کبابی',
    description: 'دنده گوسفندی آبدار گریل‌شده روی ذغال همراه با برنج یاس معطر، گوجه‌های گیلاسی کبابی، میگوی گریل و ریحان تازه.',
    prepTime: '۲۲ دقیقه',
    calories: '۶۴۰ کالری',
    notes: 'گریل ذغالی|سس رزماری|پیشنهاد سرآشپز',
    priceToman: 485000,
    compareAtToman: 570000,
  },
  {
    title: 'سالاد باربیکیو شیشلیک',
    category: 'گریل و باربیکیو',
    summary: 'تکه‌های مرغ گریل‌شده با سبزیجات مدیترانه‌ای و سس لیمو',
    description: 'تکه‌های مرغ شیشلیک دودی روی بستر سبزیجات تازه مدیترانه‌ای، گوجه گیلاسی، پنیر فتا و سس لیمو و سبزیجات معطر.',
    prepTime: '۱۸ دقیقه',
    calories: '۵۲۰ کالری',
    notes: 'طعم دودی|سبزیجات تازه|پروتئین بالا',
    priceToman: 320000,
    compareAtToman: 376000,
  },
  {
    title: 'استیک گوشت با سالسا قرمز',
    category: 'استیک‌هاوس',
    summary: 'فیله گوساله گریل‌شده با سس سالسا دودی و سیب‌زمینی تنوری',
    description: 'مدالیون‌های فیله گوساله تازه‌پخت با سس سالسا قرمز دودی دست‌ساز، سیب‌زمینی تنوری طلایی و شاخه رزماری معطر.',
    prepTime: '۲۰ دقیقه',
    calories: '۵۹۰ کالری',
    notes: 'فیله ممتاز|سالسا دست‌ساز|سیب‌زمینی تنوری',
    priceToman: 440000,
    compareAtToman: 0,
  },
  {
    title: 'پاستا آسیایی با میگو',
    category: 'آسیایی و وک',
    summary: 'پاستا وک‌شده با میگو، گوجه گیلاسی و ریحان تازه',
    description: 'پاستای نواری ابریشمی تفت‌داده‌شده در وک با میگوی کره‌سیر، گوجه گیلاسی برشته، فلفل شیرین و ریحان تایلندی.',
    prepTime: '۱۴ دقیقه',
    calories: '۴۶۰ کالری',
    notes: 'تفت وک|میگوی تازه|کره و سیر',
    priceToman: 360000,
    compareAtToman: 0,
  },
  {
    title: 'نودل برنجی با میگو تند',
    category: 'پاستا و نودل',
    summary: 'نودل برنجی لطیف با میگوی طعم‌دار و کنجد برشته',
    description: 'نودل برنجی لطیف همراه با میگوی مزه‌دارشده با سس چیلی شیرین، پیازچه ترد و دانه‌های کنجد برشته.',
    prepTime: '۱۲ دقیقه',
    calories: '۴۳۰ کالری',
    notes: 'نودل برنجی|سس چیلی شیرین|سبک و تازه',
    priceToman: 310000,
    compareAtToman: 0,
  },
  {
    title: 'بیف مغولی مخصوص',
    category: 'آسیایی و وک',
    summary: 'برش‌های راسته گوساله کاراملی با زنجبیل و پیازچه تازه',
    description: 'برش‌های نازک راسته گوساله کاراملی‌شده در وک داغ با زنجبیل تازه، سیر، پیازچه و فلفل قرمز در سس مخصوص.',
    prepTime: '۱۶ دقیقه',
    calories: '۶۱۰ کالری',
    notes: 'سس زنجبیل و سویا|تفت سریع وک|پیازچه تازه',
    priceToman: 398000,
    compareAtToman: 468000,
  },
  {
    title: 'شنیتسل گریل و سیب‌زمینی',
    category: 'استیک‌هاوس',
    summary: 'گوشت گریل طلایی همراه با سیب‌زمینی سرخ‌شده و لیمو تازه',
    description: 'شنیتسل طلایی و ترد همراه با سیب‌زمینی سرخ‌شده ادویه‌دار، سبزیجات تازه فصل و برش لیموی تازه.',
    prepTime: '۱۵ دقیقه',
    calories: '۶۷۰ کالری',
    notes: 'ترد و طلایی|سیب‌زمینی سرخ‌شده|لیموی تازه',
    priceToman: 285000,
    compareAtToman: 0,
  },
  {
    title: 'مرغ آلوها استوایی',
    category: 'گریل و باربیکیو',
    summary: 'مرغ گریل استوایی با طعم دلپذیر شیرین و سبزیجات فصل',
    description: 'سینه مرغ گریل‌شده با گلیز استوایی آناناس، سبزیجات تنوری فصل و برنج معطر با سبزیجات تازه.',
    prepTime: '۱۹ دقیقه',
    calories: '۵۴۰ کالری',
    notes: 'گلیز استوایی|طعم شیرین و ملس|تخفیف ویژه',
    priceToman: 345000,
    compareAtToman: 405000,
  },
];

export const demoSite = {
  id: '00000000-0000-4000-8000-000000000001',
  contractVersion: 1,
  name: 'Savory',
  slug: 'savory-preview',
  domain: 'savory.example',
  status: 'active',
  type: 'store',
  defaultLocale: 'en',
  availableLocales: ['en', 'fa'],
  branding: { displayName: 'Savory', tagline: 'Fresh & Savory Kitchen' },
  store: { currency: 'USD', paymentProvider: 'bank' },
  media: { origin: 'https://savory.example', basePath: '/api/media/file' },
  theme: { primary: '#7ac143', accent: '#e51b23', background: '#f7f5fb', foreground: '#242233', radius: 'lg', lineHeight: 1.8 },
  themeRuntime: { theme: { key: 'savory-box-menu' }, settings: {}, bindings: {} },
  blocks: ['content', 'mediaBlock', 'cta', 'features', 'testimonials', 'faq', 'contact', 'formBlock', 'productGrid', 'pricing', 'logos'],
  paymentMethods: [],
  menus: { items: [], locations: [] },
};

function buildDemoProducts(locale = 'en') {
  const fa = locale === 'fa';
  return dishesEn.map((d, index) => {
    const faRow = dishesFa[index];
    const slug = d.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const catSlug = d.category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const price = majorToMinor(d.priceMajor, 'USD');
    const compareAtPrice = d.compareAtMajor ? majorToMinor(d.compareAtMajor, 'USD') : null;
    return {
      id: `00000000-0000-4000-8000-${String(index + 10).padStart(12, '0')}`,
      title: fa ? faRow.title : d.title,
      slug,
      summary: fa ? faRow.summary : d.summary,
      price,
      compareAtPrice,
      productType: 'simple',
      _status: 'published',
      menuSourceSystem: 'biza_miz',
      menuSourceId: `dish:${index + 1}`,
      menuAvailability: 'available',
      menuOrder: index + 1,
      terms: [
        {
          id: `cat-${catSlug}`,
          name: fa ? faRow.category : d.category,
          menuOrder: Math.floor(index / 3) + 1,
          menuSourceSystem: 'biza_miz',
        },
      ],
      modifierGroups: [
        {
          sourceId: 'size',
          label: fa ? 'اندازه پرس' : 'Portion Size',
          minSelections: 1,
          maxSelections: 1,
          active: true,
          menuOrder: 1,
          options: [
            { sourceId: 'regular', label: fa ? 'معمولی' : 'Regular', priceDelta: 0, active: true, menuOrder: 1 },
            { sourceId: 'large', label: fa ? 'بزرگ (دونفره)' : 'Large Bowl', priceDelta: 250, active: true, menuOrder: 2 },
          ],
        },
        {
          sourceId: 'extras',
          label: fa ? 'افزودنی‌های دلخواه' : 'Extra Toppings',
          minSelections: 0,
          maxSelections: 999,
          active: true,
          menuOrder: 2,
          options: [
            { sourceId: 'cheese', label: fa ? 'پنیر پارمزان اضافه' : 'Extra Parmesan', priceDelta: 120, active: true, menuOrder: 1 },
            { sourceId: 'sauce', label: fa ? 'سس مخصوص سرآشپز' : 'Chef Signature Sauce', priceDelta: 80, active: true, menuOrder: 2 },
            { sourceId: 'avocado', label: fa ? 'آووکادو تازه' : 'Sliced Avocado', priceDelta: 180, active: true, menuOrder: 3 },
          ],
        },
      ],
      preview: {
        description: fa ? faRow.description : d.description,
        notes: fa ? faRow.notes : d.notes,
        prepTime: fa ? faRow.prepTime : d.prepTime,
        calories: fa ? faRow.calories : d.calories,
        artwork: d.artwork,
        dishImage: d.dishImage,
        tone: d.tone,
        featuredAdd: d.featuredAdd,
        defaultFav: d.defaultFav,
        category: fa ? faRow.category : d.category,
      },
    };
  });
}

export const demoProducts = buildDemoProducts('en');

const demoPosts = [
  {
    id: '00000000-0000-4000-8000-000000000091',
    title: 'Chef’s Secret Sesame Wok Glaze',
    slug: 'sesame-wok-glaze',
    _status: 'published',
    publishedAt: '2026-11-15T10:00:00.000Z',
    meta: { description: 'How our kitchen balances toasted sesame, ginger, and organic tamari for crisp noodles.' },
    content: { root: { type: 'root', children: [{ type: 'paragraph', children: [{ type: 'text', text: 'Every wok dish starts with high heat, fresh aromatics, and cold-pressed sesame oil.' }] }] } },
  },
];

const envelope = (docs) => ({ docs, totalDocs: docs.length, totalPages: 1, page: 1, hasNextPage: false, hasPrevPage: false });

export class DemoClient {
  demo = true;
  async getSite() { return structuredClone(demoSite); }
  async list(collection, query = {}) {
    const locale = query.locale || 'en';
    if (collection === 'products') {
      let docs = buildDemoProducts(locale);
      const slug = query.where?.slug?.equals;
      if (slug) docs = docs.filter((p) => p.slug === slug);
      const id = query.where?.id?.equals;
      if (id) docs = docs.filter((p) => p.id === id);
      if (query.limit) docs = docs.slice(0, query.limit);
      return envelope(structuredClone(docs));
    }
    if (collection === 'pages' && (!query.where?.slug?.equals || query.where.slug.equals === 'home')) {
      return envelope([{
        id: 'demo-home',
        title: locale === 'fa' ? 'منوی محبوب' : 'Favorite menu',
        slug: 'home',
        _status: 'published',
        layout: [{ id: 'menu', blockType: 'productGrid', mode: 'cafe', populateBy: 'collection', limit: 24, columns: '3', showBuyButton: true }],
      }]);
    }
    if (collection === 'posts') {
      let docs = demoPosts;
      const slug = query.where?.slug?.equals;
      if (slug) docs = docs.filter((p) => p.slug === slug);
      return envelope(structuredClone(docs));
    }
    return envelope([]);
  }
  async bySlug(collection, slug, locale) { return (await this.list(collection, { where: { slug: { equals: slug } }, locale })).docs[0] ?? null; }
  async byId(collection, id, locale) { return (await this.list(collection, { locale })).docs.find((doc) => doc.id === id) ?? null; }
  async getHomePage(site, locale) { return (await this.list('pages', { locale })).docs[0]; }
  async productsForBlock(block, site, locale, settings) { return (await this.list('products', { locale, limit: block.limit ?? settings.menuLimit })).docs; }
  async getRedirect() { return null; }
  async getNavigation() { return { header: [], footer: [] }; }
  invalidate() {}
}
