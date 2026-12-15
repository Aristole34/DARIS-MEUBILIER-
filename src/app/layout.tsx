import type {Metadata} from "next";
import Link from "next/link";
import ContactDock from "@/components/contact-dock";
import CartIndicator from "@/components/cart-indicator";
import { Search, Heart } from "lucide-react";
import {OakoryBottomNav} from "@/components/oakory-storefront";
import "./globals.css";
export const metadata:Metadata={title:{default:"DARIS — Furniture for living",template:"%s | DARIS"},description:"Mobilier contemporain, pièces choisies et commande simple partout en Algérie. DARIS Furniture."};
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="fr"><body>
  <header className="header">
   <Link href="/" className="brand" aria-label="DARIS — accueil"><span className="brand-mark">d.</span><span>DARIS <small>FURNITURE</small></span></Link>
   <nav aria-label="Navigation principale"><Link href="/boutique">Boutique</Link><Link href="/#collections">Collections</Link><Link href="/comment-commander">Comment commander</Link><Link href="/#atelier">Notre approche</Link></nav>
   <div className="header-actions"><Link href="/boutique" className="header-search" aria-label="Rechercher"><Search size={18}/></Link><Link href="/favoris" className="header-search" aria-label="Favoris"><Heart size={18}/></Link><CartIndicator/></div>
  </header>
  <main>{children}</main>
  <footer className="footer">
   <div className="brand"><span className="brand-mark">d.</span><span>DARIS <small>FURNITURE</small></span></div>
   <p>Des pièces choisies pour habiter le quotidien.</p>
   <div><Link href="/boutique">Boutique</Link><Link href="/panier">Mon panier</Link><Link href="/comment-commander">Guide de commande</Link><Link href="/#atelier">Notre approche</Link></div>
   <small>© {new Date().getFullYear()} DARIS Furniture · Algérie</small>
  </footer>
  <OakoryBottomNav/>
  <ContactDock/>
 </body></html>;
}