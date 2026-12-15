import { getProducts } from "@/lib/catalog";
import EditorialHome from "@/components/editorial-home";

export const dynamic = "force-dynamic";

export default async function Home() {
  const products = await getProducts();
  return <EditorialHome products={products} />;
}
