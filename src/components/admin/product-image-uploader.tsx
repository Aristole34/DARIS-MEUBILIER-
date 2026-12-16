"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

function validImageSignature(bytes: Uint8Array, mime: string) {
  if (mime === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === "image/png") return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (mime === "image/webp") return String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  if (mime === "image/avif") return String.fromCharCode(...bytes.slice(4, 12)).includes("ftyp") && /avif|avis/.test(String.fromCharCode(...bytes.slice(8, 16)));
  return false;
}

export default function ProductImageUploader({ productId, productName }: { productId: string; productName: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function upload() {
    const files = Array.from(inputRef.current?.files || []);
    if (!files.length) {
      setMessage("Choisissez d’abord une ou plusieurs images.");
      return;
    }
    if (files.length > 12) {
      setMessage("Vous pouvez ajouter 12 images au maximum par envoi.");
      return;
    }
    setBusy(true);
    setMessage("Téléversement direct vers le stockage sécurisé…");
    let supabase: ReturnType<typeof createClient> | null = null;
    const uploaded: { path: string; image_url: string }[] = [];
    let registrationStarted = false;
    let registrationResponseReceived = false;
    let registrationResponseOk = false;

    try {
      supabase = createClient();
      for (const file of files) {
        if (!(file.type in extensions) || file.size > MAX_FILE_SIZE) {
          throw new Error("Format non accepté ou image supérieure à 10 Mo.");
        }
        const signature = new Uint8Array(await file.slice(0, 16).arrayBuffer());
        if (!validImageSignature(signature, file.type)) throw new Error("Un fichier sélectionné n’est pas une image valide.");

        const path = productId + "/" + crypto.randomUUID() + "." + extensions[file.type];
        const { error } = await supabase.storage.from("daris-products").upload(path, file, {
          contentType: file.type,
          upsert: false,
          cacheControl: "31536000",
        });
        if (error) throw new Error("Échec du téléversement d’une image.");
        const { data } = supabase.storage.from("daris-products").getPublicUrl(path);
        uploaded.push({ path, image_url: data.publicUrl });
      }

      registrationStarted = true;
      const response = await fetch("/api/admin/product-images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, images: uploaded }),
      });
      registrationResponseReceived = true;
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "Impossible de lier les images au produit.");
      }
      registrationResponseOk = true;
      const result = await response.json();

      setMessage(result.images?.length + " image(s) ajoutée(s) à " + productName + ".");
      if (inputRef.current) inputRef.current.value = "";
      router.refresh();
    } catch (error) {
      if (supabase && uploaded.length && (!registrationStarted || (registrationResponseReceived && !registrationResponseOk))) {
        await supabase.storage.from("daris-products").remove(uploaded.map(image => image.path));
      }
      setMessage(error instanceof Error ? error.message : "Erreur de téléversement.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-image-uploader">
      <div>
        <b>Ajouter des photos à ce produit</b>
        <p>JPG, PNG, WEBP ou AVIF · 10 Mo maximum par image · jusqu’à 12 à la fois. Les fichiers sont envoyés directement vers Supabase.</p>
      </div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple disabled={busy}/>
      <button className="btn" type="button" onClick={upload} disabled={busy}>{busy ? "Téléversement…" : "Téléverser et lier les images ↗"}</button>
      {message ? <p className="admin-image-upload-message" role="status">{message}</p> : null}
    </div>
  );
}
