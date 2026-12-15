"use server";
import {createClient} from "@/lib/supabase/server";
export type TrackedOrder={order_number:string;status:string;created_at:string;total_dzd:number|null;wilaya:string|null;commune:string|null;delivery_method:string;items:{name:string;quantity:number}[]};
export async function trackOrder(formData:FormData):Promise<{ok:boolean;message?:string;order?:TrackedOrder}>{
 const orderNumber=String(formData.get("order_number")||"").trim().toUpperCase();
 const phone=String(formData.get("phone")||"").replace(/[^0-9]/g,"");
 if(orderNumber.length<6||phone.length!==10)return {ok:false,message:"Entrez votre référence de commande et le numéro utilisé lors de l'achat."};
 const supabase=await createClient();
 const {data,error}=await supabase.rpc("track_daris_order",{p_order_number:orderNumber,p_phone:phone});
 if(error)return {ok:false,message:"Le suivi est momentanément indisponible. Réessayez plus tard."};
 if(!data)return {ok:false,message:"Aucune commande trouvée. Vérifiez la référence et le numéro de téléphone."};
 return {ok:true,order:data as TrackedOrder};
}
