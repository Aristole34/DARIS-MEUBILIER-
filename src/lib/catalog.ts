import {createClient} from "@/lib/supabase/server";
export type Product={id?:string;slug:string;name:string;category:string;price:number;subtitle:string;description:string;image:string;material:string;dimensions:string;colors:string[];featured?:boolean;demo?:boolean};
export async function getProducts():Promise<Product[]>{
 if(!process.env.NEXT_PUBLIC_SUPABASE_URL||!(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY))return [];
 try{
  const supabase=await createClient();
  const {data,error}=await supabase.from("products").select("id,name,slug,description,short_description,price_dzd,featured,product_images(image_url,sort_order),categories(name)").eq("is_published",true).order("created_at",{ascending:false});
  if(error||!data)return [];
  return data.map((row:any)=>({id:row.id,slug:row.slug,name:row.name,category:row.categories?.name||"Mobilier",price:Number(row.price_dzd),subtitle:row.short_description||row.categories?.name||"Collection DARIS",description:row.description||"",image:[...(row.product_images||[])].sort((a:any,b:any)=>a.sort_order-b.sort_order)[0]?.image_url||"",material:"À confirmer",dimensions:"À confirmer",colors:[],featured:Boolean(row.featured),demo:false})).filter((p:Product)=>p.image&&p.price>=0);
 }catch{return [];}
}
export const formatDZD=(value:number)=>new Intl.NumberFormat("fr-DZ",{style:"currency",currency:"DZD",maximumFractionDigits:0}).format(value);
export const formatProductPrice=(product:Product)=>formatDZD(product.price);
