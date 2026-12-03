import { useMemo, useState } from 'react';
import { Check, Eye, MessageCircle, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { resolveProductImageUrl } from '../data/defaults';
import { buildWhatsAppUrl } from '../lib/firebase';
import type { ProductItem } from '../types';
import { ResilientImage } from './ResilientImage';

interface ProductShowcaseProps {
  products: ProductItem[];
  loading: boolean;
  whatsappNumber: string;
}

type FilterCategory =
  | 'All Products'
  | 'Skincare'
  | 'Wellness'
  | 'Oral Care'
  | 'Other';

const CATEGORIES: FilterCategory[] = [
  'All Products',
  'Skincare',
  'Wellness',
  'Oral Care',
  'Other',
];

function matchesFilter(product: ProductItem, filter: FilterCategory): boolean {
  if (filter === 'All Products') return true;
  if (filter === 'Other') {
    return (
      product.category === 'Other' || product.category === 'Personal Care'
    );
  }
  if (filter === 'Wellness') {
    return (
      product.category === 'Wellness' ||
      product.category === 'Aloe Vera Products'
    );
  }
  return product.category === filter;
}

export function ProductShowcase({
  products,
  loading,
  whatsappNumber,
}: ProductShowcaseProps) {
  const [selectedCategory, setSelectedCategory] =
    useState<FilterCategory>('All Products');
  const [activeProduct, setActiveProduct] = useState<ProductItem | null>(null);
  const [activeGalleryImage, setActiveGalleryImage] = useState<string>('');

  const filteredProducts = useMemo(() => {
    const activeOnly = products.filter((p) => p.isActive);
    return activeOnly.filter((p) => matchesFilter(p, selectedCategory));
  }, [products, selectedCategory]);

  const openDetails = (product: ProductItem) => {
    setActiveProduct(product);
    const cleanMain = resolveProductImageUrl(product.imageUrl);
    const cleanGallery = (product.galleryUrls || [])
      .map(resolveProductImageUrl)
      .filter(Boolean);
    setActiveGalleryImage(cleanMain || cleanGallery[0] || '');
  };

  return (
    <section
      id="products"
      className="py-16 sm:py-24 bg-[#FAF7F2] border-b border-[#2C1E16]/10"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-[#96722E] uppercase mb-2">
              Original Forever Living Collection
            </p>
            <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#2C1E16] text-balance">
              Explore Our Forever Living Products
            </h2>
            <p className="text-sm sm:text-base text-[#5C4738] mt-3 max-w-2xl leading-relaxed">
              Verified product information across Skincare, Wellness, and Oral
              Care—displayed with our original product photographs in uncropped
              full proportions.
            </p>
          </div>

          {/* Interactive Category Filter Tabs */}
          <div
            role="tablist"
            aria-label="Product categories"
            className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#F3ECE1] border border-[#2C1E16]/12 rounded-xl self-start lg:self-auto"
          >
            {CATEGORIES.map((category) => {
              const isSelected = selectedCategory === category;
              return (
                <button
                  key={category}
                  role="tab"
                  aria-selected={isSelected}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-[#2C1E16] text-[#FAF7F2] shadow-xs'
                      : 'text-[#5C4738] hover:text-[#2C1E16]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <div
                key={item}
                className="rounded-2xl bg-[#F3ECE1] border border-[#2C1E16]/8 overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-[#EAE0D0]" />
                <div className="p-6 space-y-3">
                  <div className="h-3 w-24 bg-[#EAE0D0] rounded" />
                  <div className="h-6 w-48 bg-[#EAE0D0] rounded" />
                  <div className="h-12 w-full bg-[#EAE0D0] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-2xl bg-[#F3ECE1] border border-[#2C1E16]/10 p-12 text-center">
            <h3 className="font-editorial text-2xl font-semibold text-[#2C1E16] mb-2">
              No products in {selectedCategory} yet
            </h3>
            <p className="text-sm text-[#5C4738] mb-5">
              Select another category or view all products to explore our full
              Forever Living showcase.
            </p>
            <button
              type="button"
              onClick={() => setSelectedCategory('All Products')}
              className="px-5 py-2.5 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-xs font-semibold cursor-pointer"
            >
              Show All Products
            </button>
          </div>
        ) : (
          <motion.div
            layout
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7"
          >
            <AnimatePresence mode="popLayout">
              {filteredProducts.map((product, index) => {
                const productMessage = `Hello Sakshi! I visited SAK Glow & Wellness and would like information about "${product.name}" (${product.category}). Please share more details.`;

                return (
                  <motion.article
                    key={product.id}
                    layout
                    initial={{ opacity: 0, y: 16, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{
                      duration: 0.35,
                      delay: index * 0.04,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="group flex flex-col rounded-2xl bg-[#F3ECE1]/70 border border-[#2C1E16]/12 overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:border-[#C9A45C]/70 hover:shadow-[0_20px_44px_-24px_rgba(44,30,22,0.22)]"
                  >
                    {/* Uncropped 4:3 Studio Frame preserving labels and packaging */}
                    <div className="aspect-[4/3] bg-white border-b border-[#2C1E16]/8 p-3 sm:p-4 flex items-center justify-center overflow-hidden">
                      <ResilientImage
                        src={product.imageUrl}
                        alt={product.name}
                        fallbackTitle={product.name}
                        fit="contain"
                        isProductSlot
                        emptyLabel={`${product.category} · Original Photo`}
                        className="transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </div>

                    <div className="flex-1 flex flex-col justify-between p-6">
                      <div className="space-y-3">
                        <div>
                          <p className="text-xs font-semibold tracking-wide text-[#96722E] uppercase mb-1">
                            {product.category}
                          </p>
                          <h3 className="font-editorial text-2xl font-semibold text-[#2C1E16] leading-snug">
                            {product.name}
                          </h3>
                        </div>

                        <p className="text-sm text-[#5C4738] leading-relaxed">
                          {product.shortDescription}
                        </p>

                        {product.features && product.features.length > 0 && (
                          <ul className="space-y-1.5 pt-1">
                            {product.features.slice(0, 3).map((feat) => (
                              <li
                                key={feat}
                                className="flex items-start gap-2 text-xs text-[#2C1E16]/90 leading-snug"
                              >
                                <Check className="w-3.5 h-3.5 text-[#96722E] shrink-0 mt-0.5" />
                                <span>{feat}</span>
                              </li>
                            ))}
                          </ul>
                        )}

                        {product.ingredients && (
                          <p className="text-xs text-[#5C4738] leading-relaxed pt-2 border-t border-[#2C1E16]/8 line-clamp-2">
                            <strong className="text-[#2C1E16]">
                              Key Ingredients:
                            </strong>{' '}
                            {product.ingredients}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 pt-4 mt-5 border-t border-[#2C1E16]/10">
                        <button
                          type="button"
                          onClick={() => openDetails(product)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#2C1E16]/20 bg-[#FAF7F2] text-[#2C1E16] text-xs font-semibold hover:bg-[#EAE0D0] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#96722E]" />
                          <span>View Details</span>
                        </button>

                        <a
                          href={buildWhatsAppUrl(whatsappNumber, productMessage)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-xs font-semibold hover:bg-[#3F2B20] transition-colors whitespace-nowrap"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-[#C9A45C]" />
                          <span>WhatsApp</span>
                        </a>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </motion.div>
        )}
      </div>

      {/* Product Details Modal */}
      <AnimatePresence>
        {activeProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#2C1E16]/55 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setActiveProduct(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-[#FAF7F2] border border-[#2C1E16]/15 rounded-2xl shadow-2xl"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#2C1E16]/10 sticky top-0 bg-[#FAF7F2]/95 backdrop-blur-sm z-10">
                <p className="text-xs font-semibold tracking-wider text-[#96722E] uppercase">
                  {activeProduct.category}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveProduct(null)}
                  aria-label="Close product details"
                  className="w-9 h-9 rounded-lg border border-[#2C1E16]/15 flex items-center justify-center text-[#2C1E16] hover:bg-[#F3ECE1] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-7">
                <div className="md:col-span-6 space-y-3">
                  <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#2C1E16]/10 bg-white p-3 flex items-center justify-center">
                    <ResilientImage
                      src={activeGalleryImage || activeProduct.imageUrl}
                      alt={activeProduct.name}
                      fallbackTitle={activeProduct.name}
                      fit="contain"
                      isProductSlot
                    />
                  </div>

                  {(() => {
                    const thumbs = Array.from(
                      new Set(
                        [
                          resolveProductImageUrl(activeProduct.imageUrl),
                          ...(activeProduct.galleryUrls || []).map(
                            resolveProductImageUrl,
                          ),
                        ].filter(Boolean),
                      ),
                    );
                    if (thumbs.length <= 1) return null;
                    return (
                      <div className="flex items-center gap-2 overflow-x-auto pb-1">
                        {thumbs.map((url, idx) => (
                          <button
                            key={`${url}-${idx}`}
                            type="button"
                            onClick={() => setActiveGalleryImage(url)}
                            className={`w-16 h-14 rounded-lg overflow-hidden border bg-white p-1 flex items-center justify-center shrink-0 cursor-pointer transition-all ${
                              activeGalleryImage === url
                                ? 'border-[#96722E] ring-2 ring-[#C9A45C]/40'
                                : 'border-[#2C1E16]/15 opacity-75 hover:opacity-100'
                            }`}
                          >
                            <ResilientImage
                              src={url}
                              alt={`${activeProduct.name} view ${idx + 1}`}
                              fit="contain"
                              isProductSlot
                            />
                          </button>
                        ))}
                      </div>
                    );
                  })()}
                </div>

                <div className="md:col-span-6 flex flex-col justify-between space-y-5">
                  <div className="space-y-4">
                    <h3 className="font-editorial text-3xl font-semibold text-[#2C1E16]">
                      {activeProduct.name}
                    </h3>
                    <p className="text-sm text-[#5C4738] leading-relaxed">
                      {activeProduct.fullDescription}
                    </p>

                    {activeProduct.features &&
                      activeProduct.features.length > 0 && (
                        <div className="rounded-xl bg-[#F3ECE1] border border-[#2C1E16]/10 p-4">
                          <p className="text-xs font-semibold text-[#2C1E16] mb-2">
                            Key Product Features
                          </p>
                          <ul className="space-y-1.5">
                            {activeProduct.features.map((feat) => (
                              <li
                                key={feat}
                                className="flex items-start gap-2 text-xs text-[#5C4738]"
                              >
                                <Check className="w-3.5 h-3.5 text-[#96722E] shrink-0 mt-0.5" />
                                <span>{feat}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                    {activeProduct.ingredients && (
                      <div className="rounded-xl bg-[#F3ECE1]/70 border border-[#2C1E16]/10 p-4">
                        <p className="text-xs font-semibold text-[#2C1E16] mb-1">
                          Visible Ingredients
                        </p>
                        <p className="text-xs text-[#5C4738] leading-relaxed">
                          {activeProduct.ingredients}
                        </p>
                      </div>
                    )}

                    {activeProduct.usageNotes && (
                      <div className="rounded-xl bg-[#F3ECE1]/70 border border-[#2C1E16]/10 p-4">
                        <p className="text-xs font-semibold text-[#2C1E16] mb-1">
                          General Usage Information
                        </p>
                        <p className="text-xs text-[#5C4738] leading-relaxed">
                          {activeProduct.usageNotes}
                        </p>
                      </div>
                    )}

                    <p className="text-[11px] text-[#5C4738]/85 leading-relaxed">
                      Informational overview shared by SAK Glow &amp; Wellness.
                      Products are not intended to diagnose, treat, cure, or
                      prevent any disease.
                    </p>
                  </div>

                  <a
                    href={buildWhatsAppUrl(
                      whatsappNumber,
                      `Hello Sakshi! I visited SAK Glow & Wellness and would like more details about "${activeProduct.name}" (${activeProduct.category}).`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#2C1E16] text-[#FAF7F2] text-sm font-semibold hover:bg-[#3F2B20] transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 text-[#C9A45C]" />
                    <span>Enquire on WhatsApp</span>
                  </a>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
