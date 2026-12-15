"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";

type Product = { slug: string; name: string; price: number; image: string; subtitle: string };
type Item = { slug: string; quantity: number; selected_options?: { color?: string } };
const itemKey = (item: Item) => item.slug + "::" + (item.selected_options?.color || "");
const money = (value: number) => new Intl.NumberFormat("fr-DZ", { style: "currency", currency: "DZD", maximumFractionDigits: 0 }).format(value);

function readItems(): Item[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem("daris-cart") || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter((item): item is Item =>
      Boolean(item && typeof item.slug === "string" && item.slug.length > 0 &&
      Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= 20)
    );
  } catch {
    return [];
  }
}

export default function CartView({ products }: { products: Product[] }) {
  const [items, setItems] = useState<Item[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const load = () => {
      setItems(readItems());
      setReady(true);
    };
    load();
    window.addEventListener("daris-cart-updated", load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener("daris-cart-updated", load);
      window.removeEventListener("storage", load);
    };
  }, []);

  const rows = useMemo(() => items.map(item => ({
    ...item,
    product: products.find(product => product.slug === item.slug),
  })), [items, products]);
  const total = rows.reduce((sum, row) => sum + (row.product ? row.product.price * row.quantity : 0), 0);
  const unavailableCount = rows.filter(row => !row.product).length;

  function save(next: Item[]) {
    setItems(next);
    localStorage.setItem("daris-cart", JSON.stringify(next));
    window.dispatchEvent(new Event("daris-cart-updated"));
  }

  if (!ready) return <section className="shell admin-wrap"><p>Chargement du panier…</p></section>;

  return (
    <section className="shell cart-page">
      <div className="catalog-top">
        <div>
          <p className="eyebrow">DARIS / VOTRE SÉLECTION</p>
          <h1>Votre panier.</h1>
          <p>Vérifiez vos pièces avant de transmettre votre commande.</p>
        </div>
        <Link href="/boutique">Continuer vos achats ↗</Link>
      </div>

      {!rows.length ? (
        <div className="empty-state">
          <h2>Votre panier est vide.</h2>
          <p>Explorez la collection et ajoutez vos pièces préférées.</p>
          <Link className="btn" href="/boutique">Découvrir la boutique ↗</Link>
        </div>
      ) : (
        <>
          {unavailableCount > 0 ? (
            <p className="form-error" role="alert">
              {unavailableCount} article(s) ne sont plus disponibles dans le catalogue. Retirez-les avant de commander.
            </p>
          ) : null}
          <div className="cart-list">
            {rows.map(row => {
              const key = itemKey(row);
              const available = Boolean(row.product);
              return (
                <article className="cart-row" key={key}>
                  <div className="cart-thumb">
                    {row.product?.image ? (
                      <Image src={row.product.image} alt={row.product.name} fill sizes="120px" unoptimized/>
                    ) : (
                      <span className="cart-thumb-fallback">DARIS</span>
                    )}
                  </div>
                  <div className="cart-info">
                    <h3>{row.product?.name || "Produit indisponible"}</h3>
                    <p>{row.product?.subtitle || "Cette référence n’est plus publiée."}{row.selected_options?.color ? " · " + row.selected_options.color : ""}</p>
                    {row.product ? <b>{money(row.product.price)}</b> : <small>Retirez cet article pour continuer.</small>}
                  </div>
                  <div className="cart-qty" aria-label="Quantité">
                    <button type="button" disabled={!available} aria-label="Diminuer la quantité" onClick={() => save(items.map(item => itemKey(item) === key ? { ...item, quantity: Math.max(1, item.quantity - 1) } : item))}>−</button>
                    <span>{row.quantity}</span>
                    <button type="button" disabled={!available} aria-label="Augmenter la quantité" onClick={() => save(items.map(item => itemKey(item) === key ? { ...item, quantity: Math.min(20, item.quantity + 1) } : item))}>+</button>
                  </div>
                  <b>{row.product ? money(row.product.price * row.quantity) : "—"}</b>
                  <button className="remove-item" type="button" onClick={() => save(items.filter(item => itemKey(item) !== key))}>Retirer</button>
                </article>
              );
            })}
          </div>
          <div className="cart-summary">
            <div><span>Sous-total</span><strong>{money(total)}</strong></div>
            <p>Les frais de livraison seront calculés selon la wilaya et le mode de livraison, uniquement si le tarif est confirmé.</p>
            {unavailableCount > 0 ? (
              <button className="btn" type="button" disabled>Retirez les articles indisponibles</button>
            ) : (
              <Link className="btn" href="/checkout?cart=1">Finaliser ma commande ↗</Link>
            )}
          </div>
        </>
      )}
    </section>
  );
}
