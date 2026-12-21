import { Link } from "wouter";
import { ShieldCheck, Lock, CheckCircle, Mail, Globe2 } from "lucide-react";
import { AutoText } from "@/components/auto-text";
import { AdsterraBanner728x90, AdsterraNativeBanner } from "@/components/adsterra-ad";

export function Footer() {
  return (
    <>
      <div className="container mx-auto px-4 max-w-6xl">
        <AdsterraBanner728x90 />
        <AdsterraNativeBanner />
      </div>
      <footer className="bg-slate-900 text-slate-300 border-t border-slate-800 pt-12 pb-8 mt-auto">
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-slate-800">

          {/* Brand & Contact Details */}
          <div className="space-y-4 md:col-span-1">
            <Link href="/" className="inline-flex items-center gap-2 font-display text-2xl font-extrabold text-white tracking-tight">
              lavoro<span className="text-amber-400">8</span>.com
            </Link>
            <p className="text-xs text-slate-400 leading-relaxed">
              <AutoText>La piattaforma europea di offerte di lavoro per magazzinieri, logistica, rider, ristorazione, hotel e operai. Candidatura 100% gratuita per tutti i lavoratori.</AutoText>
            </p>
            <div className="pt-2 text-xs text-slate-400 space-y-1.5">
              <div className="flex items-center gap-1.5 text-slate-300">
                <Globe2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span><AutoText>Attivo in 24 paesi europei · 23 lingue</AutoText></span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-300">
                <Mail className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <a href="mailto:info@lavoro8.com" className="hover:text-white transition-colors">info@lavoro8.com</a>
              </div>
              <div className="flex items-center gap-1.5 text-slate-300">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <a href="mailto:privacy@lavoro8.com" className="hover:text-white transition-colors">privacy@lavoro8.com</a>
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white uppercase tracking-wider">
              <AutoText>Cerca Lavoro</AutoText>
            </h4>
            <ul className="space-y-2 text-xs">
              <li><Link href="/jobs" className="hover:text-amber-400 transition-colors"><AutoText>Tutte le Offerte di Lavoro</AutoText></Link></li>
              <li><Link href="/jobs?category=Magazzino" className="hover:text-amber-400 transition-colors"><AutoText>Offerte Magazzino e Logistica</AutoText></Link></li>
              <li><Link href="/jobs?category=Rider" className="hover:text-amber-400 transition-colors"><AutoText>Offerte Rider e Consegne</AutoText></Link></li>
              <li><Link href="/jobs?category=Ristorante" className="hover:text-amber-400 transition-colors"><AutoText>Ristorazione e Hotel</AutoText></Link></li>
              <li><Link href="/jobs?country=IT" className="hover:text-amber-400 transition-colors"><AutoText>Lavoro in Italia</AutoText> 🇮🇹</Link></li>
              <li><Link href="/jobs?country=DE" className="hover:text-amber-400 transition-colors"><AutoText>Lavoro in Germania</AutoText> 🇩🇪</Link></li>
              <li><Link href="/jobs?country=CH" className="hover:text-amber-400 transition-colors"><AutoText>Lavoro in Svizzera</AutoText> 🇨🇭</Link></li>
            </ul>
          </div>

          {/* Business & Resources */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white uppercase tracking-wider">
              <AutoText>Risorse e Aziende</AutoText>
            </h4>
            <ul className="space-y-2 text-xs">
              <li><Link href="/pubblica" className="hover:text-amber-400 transition-colors"><AutoText>Pubblica Annuncio di Lavoro</AutoText></Link></li>
              <li><Link href="/aziende" className="hover:text-amber-400 transition-colors"><AutoText>Servizi per le Aziende</AutoText></Link></li>
              <li><Link href="/pricing" className="hover:text-amber-400 transition-colors"><AutoText>Piani e Listino Prezzi</AutoText></Link></li>
              <li><Link href="/crea-cv" className="hover:text-amber-400 transition-colors"><AutoText>Crea CV Europass Gratis</AutoText></Link></li>
              <li><Link href="/blog" className="hover:text-amber-400 transition-colors"><AutoText>Blog e Guide al Lavoro</AutoText></Link></li>
              <li><Link href="/faq" className="hover:text-amber-400 transition-colors"><AutoText>Domande Frequenti (FAQ)</AutoText></Link></li>
            </ul>
          </div>

          {/* Trust, Compliance & Legal */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white uppercase tracking-wider">
              <AutoText>Sicurezza e Note Legali</AutoText>
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/trust-safety" className="text-amber-400 font-semibold hover:underline flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" /> <AutoText>Sicurezza e Trasparenza</AutoText>
                </Link>
              </li>
              <li><Link href="/privacy-policy" className="hover:text-amber-400 transition-colors"><AutoText>Informativa Privacy (GDPR)</AutoText></Link></li>
              <li><Link href="/terms" className="hover:text-amber-400 transition-colors"><AutoText>Termini e Condizioni di Servizio</AutoText></Link></li>
              <li><Link href="/cookie-policy" className="hover:text-amber-400 transition-colors"><AutoText>Politica sui Cookie</AutoText></Link></li>
              <li><Link href="/refunds" className="hover:text-amber-400 transition-colors"><AutoText>Politica di Rimborso</AutoText></Link></li>
              <li><Link href="/about" className="hover:text-amber-400 transition-colors"><AutoText>Chi Siamo</AutoText></Link></li>
              <li><Link href="/contact" className="hover:text-amber-400 transition-colors"><AutoText>Contatti e Supporto</AutoText></Link></li>
            </ul>

            <div className="pt-2">
              <div className="bg-slate-800/80 border border-slate-700/60 rounded-xl p-3 text-[11px] space-y-1.5">
                <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <AutoText>Conforme GDPR UE 2016/679</AutoText>
                </div>
                <p className="text-slate-400 leading-snug">
                  <AutoText>Tutte le candidature sono trasmesse in modo sicuro (HTTPS). Candidarsi è sempre gratuito per il lavoratore.</AutoText>
                </p>
              </div>
            </div>
          </div>

        </div>

        {/* Footer Bottom Bar */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} lavoro8.com — <AutoText>Tutti i diritti riservati.</AutoText></p>
          <div className="flex items-center gap-4 text-slate-400">
            <span className="flex items-center gap-1"><Lock className="w-3 h-3 text-emerald-400" /> <AutoText>Connessione Sicura SSL</AutoText></span>
            <span>·</span>
            <span className="flex items-center gap-1"><CheckCircle className="w-3 h-3 text-emerald-400" /> <AutoText>Servizio Gratuito per Candidati</AutoText></span>
          </div>
        </div>
      </div>
    </footer>
    </>
  );
}
