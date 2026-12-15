"use client";
import {deleteProduct} from "@/app/admin/actions";
export default function DeleteProductButton({id,name}:{id:string;name:string}){
 return <form action={deleteProduct} className="admin-delete-product-form" onSubmit={(event)=>{if(!window.confirm("Supprimer définitivement le produit « "+name+" » ? Sa fiche produit, ses photos enregistrées et sa landing page seront supprimées. Cette action est irréversible."))event.preventDefault();}}>
  <input type="hidden" name="id" value={id}/>
  <button type="submit" className="admin-delete-product-button">Supprimer</button>
 </form>;
}
