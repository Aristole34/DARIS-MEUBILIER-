import HomeExperience from "@/components/home-experience";
import {getProducts,getCategories} from "@/lib/catalog";
export const dynamic="force-dynamic";
export default async function Home(){
 const [products,categories]=await Promise.all([getProducts(),getCategories()]);
 return <HomeExperience products={products.map(p=>({slug:p.slug,name:p.name,category:p.category,categoryId:p.categoryId||"",price:p.price,subtitle:p.subtitle,image:p.image,featured:p.featured}))} categories={categories.filter(c=>products.some(p=>p.categoryId===c.id))}/>;
}
