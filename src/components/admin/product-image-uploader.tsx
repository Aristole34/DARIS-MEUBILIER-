"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type ProductImage = { id: string; image_url: string; is_primary?: boolean };

export default function ProductImageUploader({
  productId,
  productName,
  images = [],
}: {
  productId: string;
  productName: string;
  images?: ProductImage[];
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  async function upload() {
    const files = inputRef.current?.files;
    if (!files?.length) {
      setMessage("Choisissez d’abord une ou plusieurs images.");
      return;
    }
    const form = new FormData();
    form.append("productId", productId);
    Array.from(files).forEach(file => form.append("files", file));
    setBusy(true);
    setMessage("Téléversement et liaison des images en cours…");
    try {
      const response = await fetch("/api/admin/product-images", { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Impossible d’ajouter les images.");
      setMessage(result.images?.length + " image(s) ajoutée(s) à " + productName + ".");
      if (inputRef.current) inputRef.current.value = "";
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Erreur de téléversement.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(image: ProductImage) {
    if (!window.confirm("Retirer cette photo de " + productName + " ?")) return;
    setDeleting(image.id);
    setMessage("Suppression de la photo…");
    try {
      const response = await fetch("/api/admin/product-images/" + encodeURIComponent(image.id), { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Impossible de retirer cette photo.");
      setMessage(result.warning || "Photo retirée du produit.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Erreur pendant la suppression.");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="admin-image-uploader">
      <div>
        <b>Galerie photos · {images.length} image(s)</b>
        <p>JPG, PNG, WEBP ou AVIF · 10 Mo maximum par image · jusqu’à 12 à la fois.</p>
      </div>
      {images.length ? (
        <div className="admin-image-manager-grid">
          {images.map(image => (
            <article className="admin-image-manager-card" key={image.id}>
              <div className="admin-image-manager-preview">
                <Image src={image.image_url} alt={productName} fill sizes="140px" unoptimized/>
              </div>
              <div className="admin-image-manager-actions">
                {image.is_primary ? <small>Photo principale</small> : <small>Photo produit</small>}
                <button type="button" onClick={() => remove(image)} disabled={deleting === image.id || busy}>
                  {deleting === image.id ? "Suppression…" : "Retirer"}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="admin-hint">Aucune photo pour le moment. Vous pouvez enregistrer ce produit en brouillon puis ajouter ses photos plus tard.</p>
      )}
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple />
      <button className="btn" type="button" onClick={upload} disabled={busy || Boolean(deleting)}>{busy ? "Téléversement…" : "Téléverser et lier les images ↗"}</button>
      {message ? <p className="admin-image-upload-message" role="status">{message}</p> : null}
    </div>
  );
}
