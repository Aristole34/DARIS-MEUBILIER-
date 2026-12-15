import { getProducts } from "@/lib/catalog";
import { OakoryFavorites } from "@/components/oakory-storefront";

export const dynamic = "force-dynamic";
export const metadata = { title: "Vos favoris", description: "Retrouvez les meubles que vous avez enregistrés." };

export default async function FavoritesPage() {
  const products = await getProducts();
  return <OakoryFavorites products={products}/>;
}
