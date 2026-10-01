import { NextRequest, NextResponse } from 'next/server';
import { getProducts, saveLocalJsonProducts, getLocalJsonProducts } from '@/src/services/productService';
import { Product } from '@/src/types/product';
import { PRODUCTS } from '@/src/data/products';

export const dynamic = 'force-dynamic';

// GET: Return all products
export async function GET() {
  try {
    const products = await getProducts();
    return NextResponse.json({
      success: true,
      count: products.length,
      data: products,
    });
  } catch (error) {
    console.error('API Error GET /api/products:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch products' },
      { status: 500 }
    );
  }
}

// POST: Add new product
export async function POST(req: NextRequest) {
  try {
    const newProduct: Partial<Product> = await req.json();

    if (!newProduct.name || !newProduct.price) {
      return NextResponse.json(
        { success: false, error: 'Name and price are required' },
        { status: 400 }
      );
    }

    const currentList = getLocalJsonProducts() || (await getProducts()) || [...PRODUCTS];
    
    // Generate unique ID
    const maxId = currentList.reduce((max, p) => Math.max(max, p.id || 0), 0);
    const id = maxId + 1;
    const slug = newProduct.slug || newProduct.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

    const createdProduct: Product = {
      id,
      name: newProduct.name,
      slug,
      description: newProduct.description || '',
      price: Number(newProduct.price),
      originalPrice: newProduct.originalPrice ? Number(newProduct.originalPrice) : undefined,
      category: newProduct.category || 'sayuran',
      categoryName: newProduct.categoryName || 'Sayuran Segar',
      unit: newProduct.unit || '250 gram',
      image: newProduct.image || 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80',
      stock: Number(newProduct.stock ?? 50),
      featured: !!newProduct.featured,
      isNew: newProduct.isNew !== undefined ? !!newProduct.isNew : true,
      rating: newProduct.rating || 5.0,
      reviewsCount: newProduct.reviewsCount || 1,
      origin: newProduct.origin || 'Lokal',
    };

    const updatedList = [createdProduct, ...currentList];
    saveLocalJsonProducts(updatedList);

    return NextResponse.json({
      success: true,
      message: 'Product added successfully',
      data: createdProduct,
      allProducts: updatedList,
    });
  } catch (error) {
    console.error('API Error POST /api/products:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to add product' },
      { status: 500 }
    );
  }
}

// PUT: Update existing product or replace entire list
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();

    // If array passed, replace whole list
    if (Array.isArray(body)) {
      saveLocalJsonProducts(body as Product[]);
      return NextResponse.json({
        success: true,
        message: 'Products list updated successfully',
        data: body,
      });
    }

    // Otherwise update single product by ID
    const updatedProduct: Product = body;
    if (!updatedProduct.id) {
      return NextResponse.json(
        { success: false, error: 'Product ID is required' },
        { status: 400 }
      );
    }

    const currentList = getLocalJsonProducts() || (await getProducts()) || [...PRODUCTS];
    const index = currentList.findIndex((p) => p.id === updatedProduct.id);

    if (index === -1) {
      return NextResponse.json(
        { success: false, error: 'Product not found' },
        { status: 404 }
      );
    }

    currentList[index] = {
      ...currentList[index],
      ...updatedProduct,
      price: Number(updatedProduct.price),
      originalPrice: updatedProduct.originalPrice ? Number(updatedProduct.originalPrice) : undefined,
      stock: Number(updatedProduct.stock),
    };

    saveLocalJsonProducts(currentList);

    return NextResponse.json({
      success: true,
      message: 'Product updated successfully',
      data: currentList[index],
      allProducts: currentList,
    });
  } catch (error) {
    console.error('API Error PUT /api/products:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update product' },
      { status: 500 }
    );
  }
}

// DELETE: Delete product by ID
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const idParam = searchParams.get('id');

    if (!idParam) {
      return NextResponse.json(
        { success: false, error: 'Product ID parameter is required' },
        { status: 400 }
      );
    }

    const id = Number(idParam);
    const currentList = getLocalJsonProducts() || (await getProducts()) || [...PRODUCTS];
    const filtered = currentList.filter((p) => p.id !== id);

    saveLocalJsonProducts(filtered);

    return NextResponse.json({
      success: true,
      message: 'Product deleted successfully',
      data: filtered,
    });
  } catch (error) {
    console.error('API Error DELETE /api/products:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete product' },
      { status: 500 }
    );
  }
}
