import {getProducts} from "@/lib/catalog";
import {OakoryHome} from "@/components/oakory-storefront";
export const dynamic="force-dynamic";
export default async function Home(){
  const products=await getProducts();
  return <OakoryHome products={products}/>;
}