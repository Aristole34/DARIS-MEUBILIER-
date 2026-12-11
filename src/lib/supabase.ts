import { createClient } from "@supabase/supabase-js";
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const supabase=url&&key?createClient(url,key):null;
export type Product={id:string;name:string;slug:string;short_description:string|null;description:string|null;price:number;compare_at_price:number|null;stock_quantity:number;featured:boolean;status:"draft"|"published"|"archived";category_id:string|null;specifications:Record<string,unknown>;product_images?:{id:string;image_url:string;alt_text:string|null;is_primary:boolean;sort_order:number}[]};
export type Category={id:string;name:string;slug:string;description:string|null;image_url:string|null};
export const money=(v:number)=>new Intl.NumberFormat("fr-DZ",{style:"currency",currency:"DZD",maximumFractionDigits:0}).format(v);
