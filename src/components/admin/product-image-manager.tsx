"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";

type ProductImage = { id: string; image_url: string; is_primary?: boolean };

export default function ProductImageManager({ productName, images }: { productName: string; images: ProductImage[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  async function remove(image: ProductImage) {
    if (!window.confirm("Retirer cette photo de « " + productName + " » ?")) return;
    setBusyId(image.id);
    setMessage("Suppression de la photo…");
    try {
      const response = await fetch("/api/product-image/" + encodeURIComponent(image.id), { method: "DELETE" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Impossible de retirer cette photo.");
      setMessage(result.warning || "Photo retirée.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Erreur pendant la suppression.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="admin-existing-images">
      <b>Photos actuelles · {images.length}</b>
      {images.length ? (
        <div className="admin-existing-images-grid admin-image-manager-grid">
          {images.map(image => (
            <article className="admin-image-manager-card" key={image.id}>
              <div className="admin-product-thumb admin-image-manager-preview">
                <Image src={image.image_url} alt={productName} fill sizes="110px" unoptimized/>
              </div>
              <div className="admin-image-manager-actions">
                <small>{image.is_primary ? "Principale" : "Photo"}</small>
                <button type="button" disabled={busyId !== null} onClick={() => remove(image)}>
                  {busyId === image.id ? "Suppression…" : "Retirer"}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : <p className="admin-hint">Aucune photo pour le moment.</p>}
      {message ? <p className="admin-image-upload-message" role="status">{message}</p> : null}
    </div>
  );
}
