"use client";
import {deleteOrder} from "@/app/admin/actions";
export default function DeleteOrderButton({id,number}:{id:string;number:string}){
 return <form action={deleteOrder} className="admin-delete-order-form" onSubmit={(event)=>{if(!window.confirm("Supprimer définitivement la commande "+number+" ? Cette action est irréversible."))event.preventDefault();}}>
  <input type="hidden" name="id" value={id}/>
  <button type="submit" className="admin-delete-order-button">Supprimer</button>
 </form>;
}
