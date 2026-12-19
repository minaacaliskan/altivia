import {
  categories as mockCategories,
  products as mockProducts,
  type Category,
  type CategoryId,
  type Offer,
  type Product,
} from '@/mocks/products';

// Katalog açılışta bir kez yüklenir (bkz. CatalogGate). Supabase yoksa ya da ulaşılamazsa demo veri kullanılır.
export type CatalogSource = 'supabase' | 'demo';
type Catalog = { categories: Category[]; products: Product[]; source: CatalogSource };

let catalog: Catalog = { categories: mockCategories, products: mockProducts, source: 'demo' };

export function setCatalog(next: Catalog) {
  catalog = next;
}

export function getCatalogSource(): CatalogSource {
  return catalog.source;
}

export function getCategories(): Category[] {
  return catalog.categories;
}

export function getCategory(id: CategoryId) {
  return catalog.categories.find((c) => c.id === id);
}

/** Yüklü katalogdaki tüm ürünler (ör. veri kaynakları özetinde). */
export function getProducts(): Product[] {
  return catalog.products;
}

export function getProduct(id: string): Product | undefined {
  return catalog.products.find((p) => p.id === id);
}

/** En düşük fiyatlı teklif. Teklifi olmayan ürün katalogda tutulmaz (catalog.ts eler). */
export function lowestOffer(product: Product): Offer {
  return product.offers.reduce((min, offer) => (offer.price < min.price ? offer : min));
}

/** Kategori ve en yüksek bütçeye göre filtreler; en iyi F/P puanı en üstte. */
export function filterProducts(params: { categoryId?: CategoryId; maxBudget?: number }): Product[] {
  return catalog.products
    .filter((p) => !params.categoryId || p.categoryId === params.categoryId)
    .filter((p) => !params.maxBudget || lowestOffer(p).price <= params.maxBudget)
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
}
