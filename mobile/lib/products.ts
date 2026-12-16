import { categories, products, type CategoryId, type Offer, type Product } from '@/mocks/products';

export function getCategory(id: CategoryId) {
  return categories.find((c) => c.id === id);
}

export function getProduct(id: string): Product | undefined {
  return products.find((p) => p.id === id);
}

/** En düşük fiyatlı teklif. Teklifi olmayan ürün olmaz (mock veride en az 1 teklif var). */
export function lowestOffer(product: Product): Offer {
  return product.offers.reduce((min, offer) => (offer.price < min.price ? offer : min));
}

/** Kategori ve en yüksek bütçeye göre filtreler; en iyi F/P puanı en üstte. */
export function filterProducts(params: { categoryId?: CategoryId; maxBudget?: number }): Product[] {
  return products
    .filter((p) => !params.categoryId || p.categoryId === params.categoryId)
    .filter((p) => !params.maxBudget || lowestOffer(p).price <= params.maxBudget)
    .sort((a, b) => b.score - a.score);
}
