"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

export default function ProductImageUploader({ productId, productName }: { productId: string; productName: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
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

  return (
    <div className="admin-image-uploader">
      <div>
        <b>Ajouter des photos à ce produit</b>
        <p>JPG, PNG, WEBP ou AVIF · 10 Mo maximum par image · jusqu’à 12 à la fois.</p>
      </div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple />
      <button className="btn" type="button" onClick={upload} disabled={busy}>{busy ? "Téléversement…" : "Téléverser et lier les images ↗"}</button>
      {message ? <p className="admin-image-upload-message" role="status">{message}</p> : null}
    </div>
  );
}
