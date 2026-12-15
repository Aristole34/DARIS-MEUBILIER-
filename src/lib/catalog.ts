import { createClient } from "@/lib/supabase/server";

export type Product = {
  id?: string; slug: string; name: string; category: string; price: number;
  subtitle: string; description: string; image: string; images: string[];
  material: string; dimensions: string; colors: string[]; featured?: boolean; demo?: boolean;
};

export async function getProducts(): Promise<Product[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    console.error("DARIS catalog: Supabase public environment variables are missing.");
    return [];
  }
  try {
    const supabase = await createClient();
    const { data: rows, error } = await supabase.from("products")
      .select("id,name,slug,description,short_description,price_dzd,featured,category_id,specifications")
      .eq("is_published", true).order("created_at", { ascending: false });
    if (error) {
      console.error("DARIS catalog products query failed:", error.message);
      return [];
    }
    if (!rows?.length) return [];

    const productIds: string[] = rows.map((row: any) => row.id as string);
    const categoryIds: string[] = [...new Set(rows.map((row: any) => row.category_id as string).filter(Boolean))];
    const [{ data: imageRows, error: imageError }, { data: categoryRows, error: categoryError }] = await Promise.all([
      supabase.from("product_images").select("id,product_id,image_url,sort_order")
        .in("product_id", productIds).order("sort_order", { ascending: true }),
      categoryIds.length ? supabase.from("categories").select("id,name").in("id", categoryIds)
        : Promise.resolve({ data: [], error: null } as any),
    ]);
    if (imageError) console.error("DARIS catalog images query failed:", imageError.message);
    if (categoryError) console.error("DARIS catalog categories query failed:", categoryError.message);

    const imagesByProduct = new Map<string, { id: string; url: string }[]>();
    for (const item of imageRows || []) {
      if (!item.image_url) continue;
      const current = imagesByProduct.get(item.product_id as string) || [];
      current.push({ id: item.id as string, url: item.image_url as string });
      imagesByProduct.set(item.product_id as string, current);
    }
    const categoryById = new Map<string, string>(
      (categoryRows || []).map((item: any) => [item.id as string, item.name as string] as [string, string])
    );
    return rows.map((row: any): Product => {
      const images = imagesByProduct.get(row.id as string) || [];
      const specs = row.specifications || {};
      const category: string = categoryById.get(row.category_id as string) || "Mobilier";
      return {
        id: row.id as string, slug: row.slug as string, name: row.name as string, category,
        price: Number(row.price_dzd || 0),
        subtitle: (row.short_description || category) as string,
        description: (row.description || "") as string, image: images[0] ? "/api/product-image/" + images[0].id : "", images: images.map((item) => "/api/product-image/" + item.id),
        material: (specs.material || "À confirmer") as string,
        dimensions: (specs.dimensions || "À confirmer") as string,
        colors: Array.isArray(specs.colors) ? specs.colors : [],
        featured: Boolean(row.featured), demo: false,
      };
    });
  } catch (error) {
    console.error("DARIS catalog unexpected error:", error);
    return [];
  }
}

export const formatDZD = (value: number) =>
  new Intl.NumberFormat("fr-DZ", { style: "currency", currency: "DZD", maximumFractionDigits: 0 }).format(value);
export const formatProductPrice = (product: Product) => formatDZD(product.price);
