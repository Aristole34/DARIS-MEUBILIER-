import {getProducts} from "@/lib/catalog";
import {OakoryShop} from "@/components/oakory-storefront";
export const dynamic="force-dynamic";
export const metadata={title:"Boutique",description:"Découvrez la collection DARIS."};
export default async function Boutique(){
  const products=await getProducts();
  return <OakoryShop products={products}/>;
}