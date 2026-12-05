import type { GalleryItem, ProductItem, SiteSettings } from '../types';

export const AUTHORIZED_ADMIN_EMAIL = (
  import.meta.env.VITE_ADMIN_EMAIL || 'mouryaji9893@gmail.com'
)
  .trim()
  .toLowerCase();


export const DEFAULT_WHATSAPP_NUMBER = '919893000000';

export const DEFAULT_WHATSAPP_MESSAGE =
  'Hello Sakshi! I visited SAK Glow & Wellness. I am interested in learning more about your business opportunity and wellness products. Please share more details.';

export const HERO_IMAGE_FALLBACK =
  '/src/assets/images/hero_wellness_workspace_1796297231428.jpg';

export const OPPORTUNITY_IMAGE_FALLBACK =
  '/src/assets/images/opportunity_digital_mentorship_1796297230910.jpg';

export const ABOUT_IMAGE_FALLBACK = HERO_IMAGE_FALLBACK;

export const LEGACY_STARTER_IDS = new Set([
  'aloe-botanical-drink',
  'radiance-aloe-serum',
  'soothing-personal-care-duo',
  'daily-wellness-elixir',
]);

export function isLegacyProductPlaceholder(url?: string): boolean {
  return Boolean(url && url.startsWith('/src/assets/images/product_'));
}

export function resolveProductImageUrl(url?: string): string {
  if (!url || isLegacyProductPlaceholder(url)) {
    return '';
  }
  return url;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  heroBannerUrl: HERO_IMAGE_FALLBACK,
  heroBannerStoragePath: '',
  opportunityImageUrl: OPPORTUNITY_IMAGE_FALLBACK,
  opportunityImageStoragePath: '',
  aboutImageUrl: ABOUT_IMAGE_FALLBACK,
  aboutImageStoragePath: '',
  whatsappNumber: DEFAULT_WHATSAPP_NUMBER,
};

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Chandigarh',
  'Puducherry',
];

export const DEFAULT_PRODUCTS: ProductItem[] = [
  {
    id: 'flp-aloe-vera-gel',
    name: 'Forever Aloe Vera Gel',
    category: 'Wellness',
    shortDescription:
      'Stabilized inner-leaf aloe vera gel beverage made with 99.7% pure inner-leaf aloe vera gel to support daily hydration and digestive comfort.',
    fullDescription:
      'Forever Aloe Vera Gel delivers stabilized inner-leaf aloe vera gel crafted with 99.7% pure aloe vera inner leaf gel, Vitamin C, and citric acid. Designed as a daily botanical wellness drink to complement hydration, everyday digestion, and balanced nutrition.',
    features: [
      'Made with 99.7% pure inner-leaf aloe vera gel',
      'Supports healthy digestion and everyday hydration',
      'Includes Vitamin C to complement daily wellness routines',
    ],
    ingredients:
      'Pure Inner-Leaf Aloe Vera Gel (99.7%), Vitamin C, Citric Acid.',
    usageNotes:
      'Shake gently before pouring. Store in a cool, dry place and refrigerate after opening. Not intended to diagnose, treat, cure, or prevent any disease.',
    imageUrl: '/assets/aistudio/alovera_jel_1b2c7c23.jpeg',
    imageStoragePath: '',
    galleryUrls: ['/assets/aistudio/alovera_jel_1b2c7c23.jpeg'],
    galleryStoragePaths: [],
    displayOrder: 1,
    isActive: true,
  },
  {
    id: 'flp-tulsi-van-honey',
    name: 'Forever Tulsi Van Honey',
    category: 'Wellness',
    shortDescription:
      'Natural honey blend combining honeydew honey and blossom honey (500g) for warm drinks, meals, and everyday natural sweetness.',
    fullDescription:
      'Forever Tulsi Van Honey is a natural honey blend made with honeydew honey and blossom honey (Net Weight 500g). It serves as a versatile, naturally sweet alternative to refined sugar for herbal teas, warm milk, and daily recipes.',
    features: [
      'Blend of natural honeydew honey and blossom honey (500g)',
      'Versatile natural sweetener for warm milk, tea, and foods',
      'Provides quick natural energy through natural sugars',
    ],
    ingredients: 'Natural Honey (Blend of Honeydew Honey & Blossom Honey).',
    usageNotes:
      'Add to warm milk, tea, or breakfast recipes. Honey is a natural form of sugar—enjoy in moderation.',
    imageUrl: '/assets/aistudio/bee_833a8af9.jpeg',
    imageStoragePath: '',
    galleryUrls: ['/assets/aistudio/bee_833a8af9.jpeg'],
    galleryStoragePaths: [],
    displayOrder: 2,
    isActive: true,
  },
  {
    id: 'flp-c-plus',
    name: 'Forever C Plus',
    category: 'Wellness',
    shortDescription:
      'Vegetarian nutraceutical tablet formulation (100 N tablets) crafted with Amla Extract and Hesperidin for daily nutritional support.',
    fullDescription:
      'Forever C Plus is a vegetarian-friendly nutraceutical tablet supplement containing 100 tablets (100 N x 1.3 g), formulated with Amla Extract and Hesperidin to complement balanced everyday nutrition.',
    features: [
      'Formulated with Amla Extract and Hesperidin',
      '100 N vegetarian nutraceutical tablets (1.3 g each)',
      'Convenient daily addition to a balanced nutrition routine',
    ],
    ingredients: 'Amla Extract, Hesperidin (Nutraceutical tablet formulation).',
    usageNotes:
      'Use as directed on the product packaging alongside balanced meals. Nutraceutical supplement—not intended to diagnose, treat, cure, or prevent any disease.',
    imageUrl: '/assets/aistudio/c_medicin_4d7ff2e4.jpeg',
    imageStoragePath: '',
    galleryUrls: ['/assets/aistudio/c_medicin_4d7ff2e4.jpeg'],
    galleryStoragePaths: [],
    displayOrder: 3,
    isActive: true,
  },
  {
    id: 'flp-radiance-face-wash',
    name: 'Radiance by Forever Face Wash',
    category: 'Skincare',
    shortDescription:
      'Sulphate-free, paraben-free facial cleanser (100 ml) enriched with Aloe Vera, Licorice, and Bamboo extracts for clean, refreshed skin.',
    fullDescription:
      'Radiance by Forever Face Wash is a gentle aloe vera and herbal-based facial cleanser formulated for all skin types. Dermatologically tested and free from sulphates and parabens, it removes daily dirt and impurities while keeping skin feeling soft and hydrated.',
    features: [
      'Sulphate-free, paraben-free & dermatologically tested (100 ml)',
      'Enriched with Aloe Vera, Licorice, and Bamboo extracts',
      'Gently removes dirt and impurities without harsh dryness',
    ],
    ingredients:
      'Purified Water, Aloe Vera Extract (Aloe Barbadensis), Licorice Extract (Glycyrrhiza Glabra), Bamboo Extract, Glycerin, Carrot Extract, Rose Extract.',
    usageNotes:
      'Wet your face, work up a gentle lather with sufficient quantity, massage lightly for a few seconds, and rinse off with water. Follow with moisturizer.',
    imageUrl: '/assets/aistudio/facewash_4a936ff1.jpeg',
    imageStoragePath: '',
    galleryUrls: ['/assets/aistudio/facewash_4a936ff1.jpeg'],
    galleryStoragePaths: [],
    displayOrder: 4,
    isActive: true,
  },
  {
    id: 'flp-radiance-moisturiser',
    name: 'Radiance by Forever Moisturiser',
    category: 'Skincare',
    shortDescription:
      'Lightweight, dermatologically tested daily moisturizer (100 mL) with Aloe Vera, Moringa Oil, and Cica for soft, hydrated skin.',
    fullDescription:
      'Radiance by Forever Moisturiser is a gentle aloe vera and moringa oil based facial moisturizer. Free from sulphates, parabens, and mineral oil, its lightweight formula hydrates and nourishes skin for a smooth, supple look.',
    features: [
      'Sulphate-free, paraben-free & mineral-oil-free (100 mL)',
      'Formulated with Aloe Vera, Moringa Oil, and Cica (Centella Asiatica)',
      'Lightweight daily hydration that absorbs smoothly without heaviness',
    ],
    ingredients:
      'Purified Water, Glycerin, Aloe Vera Extract (Aloe Barbadensis), Moringa Oil (Moringa Oleifera), Centella Asiatica (Cica) Extract, Hydrolyzed Jojoba Esters, Jojoba Oil, Wheatgerm Oil, Allantoin.',
    usageNotes:
      'Take sufficient quantity and massage onto clean face using circular motions until absorbed. Use within six months after opening.',
    imageUrl: '/assets/aistudio/moisturisor_b2a90d7c.jpeg',
    imageStoragePath: '',
    galleryUrls: ['/assets/aistudio/moisturisor_b2a90d7c.jpeg'],
    galleryStoragePaths: [],
    displayOrder: 5,
    isActive: true,
  },
  {
    id: 'flp-bright-toothgel',
    name: 'Forever Bright Toothgel',
    category: 'Oral Care',
    shortDescription:
      'Fluoride-free aloe vera based herbal toothgel (130 g) with Bee Propolis and natural mint flavour for clean teeth and fresh breath.',
    fullDescription:
      'Forever Bright Toothgel combines stabilized Aloe Vera Gel and Bee Propolis in a gentle, fluoride-free formula. Infused with natural peppermint and spearmint flavour, it cleans teeth effectively while helping soothe gums and keep breath fresh.',
    features: [
      'Fluoride-free herbal toothgel with Aloe Vera & Bee Propolis (130 g)',
      'Natural peppermint and spearmint flavour for lasting fresh breath',
      'Gentle daily formula supporting clean teeth and healthy-feeling gums',
    ],
    ingredients:
      'Aloe Barbadensis Leaf Juice (Stabilized Aloe Vera Gel), Bee Propolis Extract, Hydrated Silica, Glycerin, Sorbitol, Natural Peppermint & Spearmint Flavour.',
    usageNotes:
      'Brush teeth after meals for clean teeth and fresh breath. For best results, brush at least twice daily.',
    imageUrl: '/assets/aistudio/toothjel_5545856d.jpeg',
    imageStoragePath: '',
    galleryUrls: ['/assets/aistudio/toothjel_5545856d.jpeg'],
    galleryStoragePaths: [],
    displayOrder: 6,
    isActive: true,
  },
];

export const DEFAULT_GALLERY: GalleryItem[] = [
  {
    id: 'gallery-home-studio',
    title: 'Calm Work-From-Home Workspace',
    caption:
      'Build digital communication and customer networking skills from your own schedule.',
    category: 'Business',
    imageUrl: HERO_IMAGE_FALLBACK,
    displayOrder: 1,
  },
  {
    id: 'gallery-mentorship',
    title: 'Guided Digital Learning',
    caption:
      'Step-by-step mentorship focused on product knowledge and ethical outreach.',
    category: 'Lifestyle',
    imageUrl: OPPORTUNITY_IMAGE_FALLBACK,
    displayOrder: 2,
  },
  {
    id: 'gallery-aloe-collection',
    title: 'Forever Aloe Vera Gel',
    caption:
      '99.7% pure inner-leaf aloe vera gel crafted for daily hydration and digestive comfort.',
    category: 'Wellness',
    imageUrl: '/assets/aistudio/alovera_jel_1b2c7c23.jpeg',
    displayOrder: 3,
  },
  {
    id: 'gallery-skincare-ritual',
    title: 'Radiance by Forever Skincare',
    caption:
      'Sulphate-free, paraben-free botanical cleansing and lightweight daily moisturisation.',
    category: 'Skincare',
    imageUrl: '/assets/aistudio/moisturisor_b2a90d7c.jpeg',
    displayOrder: 4,
  },
];
