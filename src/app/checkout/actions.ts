"use server";
import {randomUUID} from "crypto";
import {redirect} from "next/navigation";
import {pool} from "@/lib/db";
export async function submitOrder(formData:FormData){
 const name=String(formData.get("customer_name")||"").trim();
 const phone=String(formData.get("phone")||"").trim();
 const wilaya=String(formData.get("wilaya")||"").trim();
 const commune=String(formData.get("commune")||"").trim();
 const address=String(formData.get("address")||"").trim();
 const notes=String(formData.get("notes")||"").trim();
 const slug=String(formData.get("product_slug")||"").trim();
 const quantity=Number(formData.get("quantity")||1);
 const method=String(formData.get("delivery_method")||"home");
 if(!name||name.length<2||!/^0[567][0-9]{8}$/.test(phone)||!wilaya||!commune||!slug||!Number.isInteger(quantity)||quantity<1||quantity>20||(method!=="home"&&method!=="stopdesk")||(method==="home"&&address.length<3))redirect("/checkout?error=invalid");
 if(!process.env.DATABASE_URL)redirect("/checkout?error=setup");
 const client=await pool.connect();
 let orderNumber="";
 let failure="";
 try{
  await client.query("BEGIN");
  const productResult=await client.query("select id,name,price_dzd,stock from public.products where slug=$1 and is_published=true for update",[slug]);
  const product=productResult.rows[0];
  if(!product)throw new Error("PRODUCT_UNAVAILABLE");
  if(Number(product.stock)<quantity)throw new Error("INSUFFICIENT_STOCK");
  const rateResult=await client.query("select price_dzd from public.delivery_rates where wilaya_name=$1 and delivery_method=$2 and active=true and is_confirmed=true limit 1",[wilaya,method]);
  const delivery=rateResult.rows[0]?Number(rateResult.rows[0].price_dzd):null;
  const subtotal=Number(product.price_dzd)*quantity;
  const total=delivery===null?null:subtotal+delivery;
  orderNumber="DAR-"+randomUUID().replace(/-/g,"").slice(0,10).toUpperCase();
  const orderResult=await client.query("insert into public.orders(order_number,customer_name,phone,wilaya,commune,address,delivery_method,subtotal_dzd,delivery_dzd,total_dzd,status,notes) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id",[orderNumber,name,phone,wilaya,commune,address,method,subtotal,delivery,total,delivery===null?"needs_delivery_quote":"pending",notes||null]);
  await client.query("insert into public.order_items(order_id,product_id,product_name,quantity,unit_price_dzd) values($1,$2,$3,$4,$5)",[orderResult.rows[0].id,product.id,product.name,quantity,Number(product.price_dzd)]);
  await client.query("update public.products set stock=stock-$1,updated_at=now() where id=$2",[quantity,product.id]);
  await client.query("COMMIT");
 }catch(error){
  await client.query("ROLLBACK");
  const message=error instanceof Error?error.message:"";
  failure=message.includes("INSUFFICIENT_STOCK")?"stock":message.includes("PRODUCT_UNAVAILABLE")?"unavailable":"submit";
 }finally{client.release();}
 if(failure)redirect("/checkout?error="+failure);
 redirect("/checkout/success?order="+encodeURIComponent(orderNumber));
}
