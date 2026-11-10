import { Product, CategorySlug } from '@/src/types/product';
import { PRODUCTS } from '@/src/data/products';
import fs from 'fs';
import path from 'path';

/**
 * Service to manage products from Google Sheets CSV, local JSON file, or fallback array.
 */

const GOOGLE_SHEETS_CSV_URL =
  process.env.NEXT_PUBLIC_GOOGLE_SHEETS_CSV_URL ||
  process.env.GOOGLE_SHEETS_CSV_URL ||
  '';

const JSON_FILE_PATH = path.join(process.cwd(), 'src', 'data', 'products.json');

/**
 * Reads products from local JSON file if exists
 */
export function getLocalJsonProducts(): Product[] | null {
  try {
    if (fs.existsSync(JSON_FILE_PATH)) {
      const data = fs.readFileSync(JSON_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as Product[];
      }
    }
  } catch (err) {
    console.error('Error reading products.json:', err);
  }
  return null;
}

/**
 * Writes products array to local JSON file
 */
export function saveLocalJsonProducts(products: Product[]): boolean {
  try {
    const dir = path.dirname(JSON_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(JSON_FILE_PATH, JSON.stringify(products, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Error writing products.json:', err);
    return false;
  }
}

/**
 * Parses CSV text into array of object key-values
 */
function parseCSV(csvText: string): Record<string, string>[] {
  const lines = csvText.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length === 0) return [];

  const parseLine = (line: string): string[] => {
    const values: string[] = [];
    let insideQuote = false;
    let currentValue = '';

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (insideQuote && line[i + 1] === '"') {
          currentValue += '"';
          i++;
        } else {
          insideQuote = !insideQuote;
        }
      } else if (char === ',' && !insideQuote) {
        values.push(currentValue.trim());
        currentValue = '';
      } else {
        currentValue += char;
      }
    }
    values.push(currentValue.trim());
    return values;
  };

  const headers = parseLine(lines[0]).map((h) => h.toLowerCase().trim());
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const rowValues = parseLine(lines[i]);
    if (rowValues.length < headers.length) continue;

    const rowObj: Record<string, string> = {};
    headers.forEach((header, idx) => {
      rowObj[header] = rowValues[idx] || '';
    });
    rows.push(rowObj);
  }

  return rows;
}

/**
 * Converts CSV rows to Product[] array with safety checks
 */
function mapRowsToProducts(rows: Record<string, string>[]): Product[] {
  const defaultList = getLocalJsonProducts() || PRODUCTS;

  return rows.map((row, idx) => {
    const fallbackProduct = defaultList[idx] || defaultList[0];

    const parseNum = (val: string, fallback: number): number => {
      const cleaned = val ? val.replace(/[^0-9.]/g, '') : '';
      const num = parseFloat(cleaned);
      return isNaN(num) ? fallback : num;
    };

    const parseBool = (val: string, fallback: boolean): boolean => {
      if (!val) return fallback;
      const lower = val.toLowerCase().trim();
      return lower === 'true' || lower === '1' || lower === 'ya';
    };

    const id = parseNum(row.id, fallbackProduct.id || idx + 1);
    const name = row.name || fallbackProduct.name;
    const slug = row.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const price = parseNum(row.price, fallbackProduct.price);
    const originalPrice = row.originalprice ? parseNum(row.originalprice, fallbackProduct.originalPrice || price) : fallbackProduct.originalPrice;
    const category = (row.category as CategorySlug) || fallbackProduct.category;
    const categoryName = row.categoryname || fallbackProduct.categoryName;
    const unit = row.unit || fallbackProduct.unit;
    const image = row.image || fallbackProduct.image;
    const stock = parseNum(row.stock, fallbackProduct.stock);
    const featured = parseBool(row.featured, fallbackProduct.featured);
    const isNew = row.isnew !== undefined ? parseBool(row.isnew, !!fallbackProduct.isNew) : fallbackProduct.isNew;
    const rating = parseNum(row.rating, fallbackProduct.rating);
    const reviewsCount = parseNum(row.reviewscount, fallbackProduct.reviewsCount);
    const origin = row.origin || fallbackProduct.origin;
    const description = row.description || fallbackProduct.description;

    return {
      id,
      name,
      slug,
      description,
      price,
      originalPrice,
      category,
      categoryName,
      unit,
      image,
      stock,
      featured,
      isNew,
      rating,
      reviewsCount,
      origin,
      nutrition: fallbackProduct.nutrition,
    };
  });
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1';

/**
 * Fetches products dynamically. Priority order:
 * 1. Go Backend & PostgreSQL (if running)
 * 2. Google Sheets CSV (if URL set)
 * 3. src/data/products.json file
 * 4. src/data/products.ts TypeScript fallback
 */
export async function getProducts(): Promise<Product[]> {
  // 1. Prioritas Utama: Go Backend & PostgreSQL
  try {
    const res = await fetch(`${API_URL}/products`, {
      next: { revalidate: 10 },
      signal: AbortSignal.timeout(2000), // Timeout 2 detik agar tidak memperlambat jika backend belum aktif
    });
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json.data) && json.data.length > 0) {
        return json.data as Product[];
      }
    }
  } catch {
    // Backend offline / connecting, fallback ke opsi berikutnya
  }

  // 2. Google Sheets CSV (jika disetel)
  if (GOOGLE_SHEETS_CSV_URL) {
    try {
      const res = await fetch(GOOGLE_SHEETS_CSV_URL, {
        next: { revalidate: 60 },
      });

      if (res.ok) {
        const csvText = await res.text();
        const rows = parseCSV(csvText);
        if (rows.length > 0) {
          return mapRowsToProducts(rows);
        }
      }
    } catch (err) {
      console.error('Error fetching Google Sheets CSV:', err);
    }
  }

  // 3. File local products.json
  const localJson = getLocalJsonProducts();
  if (localJson && localJson.length > 0) {
    return localJson;
  }

  // 4. Fallback statis
  return PRODUCTS;
}

/**
 * Helper to get a single product by slug
 */
export async function getProductBySlug(slug: string): Promise<Product | undefined> {
  const products = await getProducts();
  return products.find((p) => p.slug === slug);
}
