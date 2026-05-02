'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'

const faqs = [
  {
    q: 'Mes données restent en France ?',
    a: "Oui, et c'est non-négociable pour nous. Tout est hébergé chez OVH à Roubaix, rien ne sort de l'Union européenne. On est conformes RGPD, certifiés ISO 27001, et vos données clients n'alimentent aucun modèle tiers.",
  },
  {
    q: 'Je dois changer de logiciel comptable ?',
    a: "Pas du tout. Vous faites un export CSV de votre balance depuis Sage, Pennylane, QuickBooks, EBP ou Cegid — et vous nous l'envoyez. On reconnaît les colonnes automatiquement. Des connecteurs directs arrivent courant 2026, pour ceux qui veulent zéro manipulation.",
  },
  {
    q: "L'IA peut envoyer des courriers sans que je le sache ?",
    a: "Jamais pour un courrier recommandé — on attend toujours votre feu vert avant d'envoyer quelque chose d'aussi engageant. Pour les emails et SMS, c'est vous qui choisissez : validation manuelle à chaque étape, ou pilotage automatique si vous faites confiance au système.",
  },
  {
    q: "Les messages ressemblent à quelque chose que j'aurais écrit ?",
    a: "C'est exactement l'objectif. Vous pouvez configurer votre style maison : vouvoiement ou tutoiement, signature personnalisée, formules habituelles. L'IA s'adapte. Et chaque message est prévisualisable avant envoi — vous corrigez si vous voulez, mais vous le ferez rarement.",
  },
  {
    q: 'Et si un client me répond pour contester ?',
    a: "L'IA détecte la réponse, suspend automatiquement la séquence et vous alerte. Vous prenez la main. On ne laisse jamais un algorithme gérer une conversation tendue — c'est à vous de jouer, et on vous laisse toute la place pour ça.",
  },
  {
    q: "C'est long à mettre en place ?",
    a: "Honnêtement, comptez 20 minutes. Vous créez votre compte, vous importez un CSV, vous configurez 3 règles basiques. C'est tout. Les premières relances peuvent partir le jour même si vous le souhaitez.",
  },
]

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [pauseOn, setPauseOn] = useState(false)

  function toggleFaq(i: number) {
    setOpenFaq(prev => (prev === i ? null : i))
  }

  useEffect(() => {
    const nav = document.getElementById('nav')
    function handleScroll() {
      nav?.classList.toggle('scrolled', window.scrollY > 20)
      const scrollY = window.scrollY + 120
      document.querySelectorAll('section[id]').forEach(sec => {
        const el = sec as HTMLElement
        if (scrollY >= el.offsetTop && scrollY < el.offsetTop + el.offsetHeight) {
          document.querySelectorAll('.nav-links a').forEach(a => {
            a.classList.toggle('active', a.getAttribute('href') === '#' + sec.id)
          })
        }
      })
    }
    window.addEventListener('scroll', handleScroll, { passive: true })

    const revealObserver = new IntersectionObserver(
      entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); revealObserver.unobserve(e.target) } }),
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
    )
    document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el))
    document.querySelectorAll('.hero .reveal').forEach(el => setTimeout(() => el.classList.add('visible'), 80))

    const countObserver = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return
        const el = e.target as HTMLElement
        const target = parseInt(el.dataset.target || '0')
        const suffix = el.dataset.suffix || ''
        let startTime: number | null = null
        function step(ts: number) {
          if (!startTime) startTime = ts
          const progress = Math.min((ts - startTime) / 1400, 1)
          const ease = 1 - Math.pow(1 - progress, 3)
          el.innerHTML = Math.round(ease * target) + '<em>' + suffix + '</em>'
          if (progress < 1) requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
        countObserver.unobserve(el)
      })
    }, { threshold: 0.5 })
    document.querySelectorAll('.stat .num[data-target]').forEach(el => countObserver.observe(el))

    const g1 = document.getElementById('g1')
    if (g1) {
      const gaugeObserver = new IntersectionObserver(entries => {
        entries.forEach(e => {
          if (!e.isIntersecting) return
          const el1 = document.getElementById('g1')
          const el2 = document.getElementById('g2')
          if (el1) el1.style.width = '68%'
          if (el2) el2.style.width = '12%'
          gaugeObserver.disconnect()
        })
      }, { threshold: 0.3 })
      gaugeObserver.observe(g1)
    }

    return () => {
      window.removeEventListener('scroll', handleScroll)
      revealObserver.disconnect()
      countObserver.disconnect()
    }
  }, [])

  return (
    <div className="landing-root">
      {/* NAV */}
      <header className="nav" id="nav">
        <div className="container nav-row">
          <a href="#" className="brand">
            <span className="brand-mark">R</span>
            <span>Relances<span style={{ color: 'var(--muted-landing)', fontWeight: 400 }}>·Impayées</span></span>
          </a>
          <nav className="nav-links" aria-label="Navigation principale">
            <a href="#produit">Produit</a>
            <a href="#flux">Comment ça marche</a>
            <a href="#agents">Agents IA</a>
            <a href="#dashboard">Dashboard</a>
            <a href="#tarifs">Tarifs</a>
          </nav>
          <div className="nav-cta">
            <Link href="/login" className="btn btn-sm" style={{ color: 'var(--muted-landing)' }}>Connexion</Link>
            <Link href="/login" className="btn btn-primary btn-sm">Essai gratuit <span className="arrow-r">→</span></Link>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="hero" id="hero">
        <div className="container hero-grid">
          <div>
            <div className="hero-tag reveal">
              <span className="dot">✓</span>
              <span><b>RGPD · ISO 27001</b> · Hébergé en France · Sans carte bancaire</span>
            </div>
            <h1 className="h-display reveal reveal-delay-1">
              Vous avez<br />
              travaillé,<br />
              <em>maintenant<br />faites-vous payer.</em>
            </h1>
            <p className="lead reveal reveal-delay-2" style={{ marginTop: '28px', maxWidth: '50ch' }}>
              Relancer un client qui ne paie pas, c&apos;est inconfortable, chronophage, et souvent inutile si on attend trop. On a construit un outil qui le fait à votre place — avec le bon ton, au bon moment, sur le bon canal. Sans que vous ayez à décrocher le téléphone.
            </p>
            <div className="hero-cta-row reveal reveal-delay-3">
              <Link href="/login" className="btn btn-primary" style={{ padding: '15px 26px', fontSize: '15px' }}>Essayer 14 jours sans engagement <span className="arrow-r">→</span></Link>
              <a href="#dashboard" className="btn btn-ghost" style={{ fontSize: '15px' }}>Voir comment ça marche</a>
            </div>
            <div className="hero-meta reveal reveal-delay-4">
              <span>★★★★★ <b>4,9/5</b> · 412 avis clients</span>
              <span className="hero-meta-sep"></span>
              <span><b>+1&nbsp;800</b> PME utilisent l&apos;outil</span>
              <span className="hero-meta-sep"></span>
              <span>DSO réduit de <b>37 jours</b> en moyenne</span>
            </div>
          </div>

          <div className="hero-card-wrap reveal reveal-delay-2">
            <div className="hero-invoice">
              <div className="stamp">⚠ J+47 retard</div>
              <div className="hero-invoice-head">
                <div>
                  <h4>Facture FAC-2026-0184</h4>
                  <div className="muted small">Émise le 28 février 2026</div>
                </div>
                <div className="mono small muted" style={{ fontSize: '11px' }}>Bistrot du Marais</div>
              </div>
              <div className="hero-invoice-row"><span className="label">Client</span><span className="val">Atelier Bléché SAS</span></div>
              <div className="hero-invoice-row"><span className="label">Échéance</span><span className="val">14 mars 2026</span></div>
              <div className="hero-invoice-row"><span className="label">Score risque</span><span className="val" style={{ color: 'var(--red)' }}>0,68 — élevé</span></div>
              <div className="hero-invoice-row"><span className="label">Étape</span><span className="val" style={{ color: 'var(--amber)' }}>Courrier AR · J+45</span></div>
              <div className="hero-invoice-total">
                <span className="lbl">Montant dû</span>
                <span className="amt">4&nbsp;280,00&nbsp;€</span>
              </div>
            </div>
            <div className="hero-thread">
              <div className="who">
                <span className="pulse-dot"></span>
                Rédacteur Agent · il y a 2 min
              </div>
              <div>
                «&nbsp;Bonjour Madame Bléché, je me permets de revenir au sujet de la facture <b>FAC-2026-0184</b> d&apos;un montant de <b>4&nbsp;280,00&nbsp;€</b>, demeurée impayée depuis le 14 mars. Pourriez-vous m&apos;indiquer une date prévisionnelle de règlement&nbsp;?&nbsp;»
              </div>
            </div>
          </div>
        </div>

        <div className="container">
          <div className="logo-strip reveal">
            <span className="lbl">Des entreprises comme la vôtre, qui ont arrêté de courir</span>
            <div className="logos">
              <span className="logo">Atelier Bléché</span>
              <span className="logo sans">PARQUET&amp;CO</span>
              <span className="logo">Maison Vidal</span>
              <span className="logo mono">/STUDIO·KAYA</span>
              <span className="logo sans" style={{ fontStyle: 'italic' }}>Fournil Cardinal</span>
              <span className="logo">Veridis Audit</span>
            </div>
          </div>
        </div>
      </section>

      {/* STATS */}
      <section className="stats" id="stats">
        <div className="container">
          <div className="section-head">
            <div className="reveal">
              <div className="eyebrow">Ce que vous vivez peut-être</div>
              <h2 className="h-section" style={{ marginTop: '16px', color: 'var(--paper)' }}>Un impayé, ça commence toujours par « il va payer ».</h2>
            </div>
            <p className="lead reveal reveal-delay-1" style={{ color: 'rgba(246,241,232,0.65)' }}>Puis les semaines passent. Vous envoyez un email poli. Pas de réponse. Vous en renvoyez un autre, un peu gêné. Toujours rien. Et pendant ce temps, votre trésorerie attend. Ce n&apos;est pas un problème de volonté — c&apos;est un problème de système.</p>
          </div>
          <div className="stats-grid">
            <div className="stat reveal">
              <span className="num" data-target="25" data-suffix="%">0</span>
              <div className="lbl">des faillites de PME ont un retard de paiement parmi les causes principales.</div>
              <div className="src">— Banque de France</div>
            </div>
            <div className="stat reveal reveal-delay-1">
              <span className="num" data-target="56" data-suffix="j">0</span>
              <div className="lbl">jours : c&apos;est le délai moyen entre la facture et l&apos;encaissement réel, en France.</div>
              <div className="src">— Altares 2025</div>
            </div>
            <div className="stat reveal reveal-delay-2">
              <span className="num" data-target="8" data-suffix="h">0</span>
              <div className="lbl">par semaine perdues à relancer — du temps que vous n&apos;avez pas.</div>
              <div className="src">— OpinionWay</div>
            </div>
            <div className="stat reveal reveal-delay-3">
              <span className="num" data-target="19" data-suffix="Mds">0</span>
              <div className="lbl">d&apos;euros bloqués chaque année dans les PME françaises — de l&apos;argent qui leur appartient.</div>
              <div className="src">— Médiateur des entreprises</div>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="produit">
        <div className="container">
          <div className="section-head">
            <div className="reveal">
              <div className="eyebrow">Comment ça marche</div>
              <h2 className="h-section" style={{ marginTop: '16px' }}>Vingt minutes pour configurer.<br /><em>Ensuite, ça tourne seul.</em></h2>
            </div>
            <p className="lead reveal reveal-delay-1">Vous faites le tour une fois : vos factures, vos règles, vos préférences. Après ça, vous ouvrez le dashboard de temps en temps pour voir que tout va bien — et valider les courriers recommandés quand c&apos;est nécessaire.</p>
          </div>
          <div className="steps reveal">
            <div className="step">
              <div className="n"><span>01 / Import</span><div className="icon">↓</div></div>
              <h4>Exportez depuis votre compta</h4>
              <p>Un simple CSV depuis Sage, Pennylane, QuickBooks ou Cegid suffit. On reconnaît les colonnes automatiquement — pas besoin de vous adapter à nous.</p>
            </div>
            <div className="step">
              <div className="n"><span>02 / Règles</span><div className="icon">⚙</div></div>
              <h4>Dites-nous comment vous voulez relancer</h4>
              <p>J+7 un email doux, J+15 un SMS direct, J+30 une mise en demeure, J+45 un recommandé. Vous décidez du rythme — on suit vos règles.</p>
            </div>
            <div className="step">
              <div className="n"><span>03 / Pilotage</span><div className="icon">●</div></div>
              <h4>Laissez l&apos;IA travailler</h4>
              <p>L&apos;orchestrateur surveille vos factures en continu. Quand une échéance arrive, il analyse le dossier, rédige le message et l&apos;envoie. Vous ne faites rien.</p>
            </div>
            <div className="step">
              <div className="n"><span>04 / Validation</span><div className="icon">✓</div></div>
              <h4>Vous gardez le contrôle sur l&apos;essentiel</h4>
              <p>Avant d&apos;envoyer un courrier recommandé, on vous montre le document et on attend votre accord. C&apos;est l&apos;étape la plus engageante — elle mérite votre regard.</p>
            </div>
          </div>
        </div>
      </section>

      {/* TIMELINE */}
      <section id="flux" className="timeline-section">
        <div className="container">
          <div className="section-head">
            <div className="reveal">
              <div className="eyebrow">Une facture impayée en pratique</div>
              <h2 className="h-section" style={{ marginTop: '16px' }}>Ce que vous n&apos;aurez<br /><em>plus jamais à écrire.</em></h2>
            </div>
            <p className="lead reveal reveal-delay-1">Voici ce qui se passe concrètement quand un client ne paie pas à l&apos;échéance. Chaque message ci-dessous est rédigé par l&apos;IA, adapté au profil du client, envoyé automatiquement — sans que vous n&apos;ayez à lever le petit doigt.</p>
          </div>
          <div className="timeline-flow">
            <div className="tfl-item reveal">
              <div className="tfl-day"><div className="tfl-num">J+7</div><div className="tfl-bullet green">@</div></div>
              <div className="tfl-content">
                <div className="tfl-header">
                  <h4>Un rappel amical</h4>
                  <div className="tfl-canal"><span className="badge green"><span className="dot"></span>Email</span></div>
                </div>
                <p>Le client paie d&apos;habitude bien ? L&apos;IA le sait. Elle envoie un rappel bienveillant — le genre de message que vous auriez écrit vous-même un bon jour, quand vous n&apos;êtes pas à cran.</p>
                <div className="tfl-preview">
                  « Bonjour Monsieur Mercier, j&apos;espère que vous allez bien. Je me permets de vous rappeler la facture FAC-26-0184 d&apos;un montant de 2&nbsp;940&nbsp;€, arrivée à échéance le 14 mars. Auriez-vous un délai prévu pour le règlement&nbsp;? »
                </div>
              </div>
            </div>
            <div className="tfl-item reveal reveal-delay-1">
              <div className="tfl-day"><div className="tfl-num">J+15</div><div className="tfl-bullet blue">◌</div></div>
              <div className="tfl-content">
                <div className="tfl-header">
                  <h4>Un SMS, court et clair</h4>
                  <div className="tfl-canal"><span className="badge blue"><span className="dot"></span>SMS</span></div>
                </div>
                <p>L&apos;email a été ouvert mais personne n&apos;a répondu. L&apos;IA le note et passe au SMS : un lien direct vers la facture, un ton factuel. Pas d&apos;agressivité — juste de la clarté.</p>
                <div className="tfl-preview">
                  « [Bistrot du Marais] Rappel : facture N°FAC-26-0184 de 2&nbsp;940&nbsp;€ impayée depuis 15 j. Règlement urgent : bit.ly/fac184 — Merci »
                </div>
              </div>
            </div>
            <div className="tfl-item reveal reveal-delay-1">
              <div className="tfl-day"><div className="tfl-num">J+30</div><div className="tfl-bullet amber">⚠</div></div>
              <div className="tfl-content">
                <div className="tfl-header">
                  <h4>Une mise en demeure formelle</h4>
                  <div className="tfl-canal"><span className="badge amber"><span className="dot"></span>Email</span></div>
                </div>
                <p>Un mois sans réponse. Le ton change. L&apos;IA rédige une mise en demeure formelle avec l&apos;indemnité légale de 40&nbsp;€ et les pénalités de retard. Conforme à la loi LME, rédigé proprement.</p>
                <div className="tfl-preview">
                  « Par la présente, nous vous mettons en demeure de régler la somme de 2&nbsp;940&nbsp;€ augmentée de l&apos;indemnité forfaitaire de recouvrement de 40&nbsp;€ (art. L.441-10 C.com.), sous 8 jours… »
                </div>
              </div>
            </div>
            <div className="tfl-item reveal reveal-delay-2">
              <div className="tfl-day"><div className="tfl-num">J+45</div><div className="tfl-bullet red">✉</div></div>
              <div className="tfl-content">
                <div className="tfl-header">
                  <h4>Le recommandé — avec votre accord</h4>
                  <div className="tfl-canal"><span className="badge red"><span className="dot"></span>Courrier AR</span></div>
                </div>
                <p>C&apos;est l&apos;étape sérieuse. Le PDF est prêt — mais on attend votre feu vert avant tout envoi. Une fois validé, le courrier part avec une preuve de réception opposable en justice. Vous gardez le dernier mot.</p>
                <div className="tfl-preview alert">
                  ⚠ EN ATTENTE DE VOTRE VALIDATION — Courrier AR · FAC-26-0184 · 2&nbsp;940&nbsp;€ · Valider ou Refuser dans le dashboard
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* AGENTS */}
      <section id="agents" className="agents-section">
        <div className="container">
          <div className="section-head">
            <div className="reveal">
              <div className="eyebrow">Sous le capot</div>
              <h2 className="h-section" style={{ marginTop: '16px' }}>Six agents IA.<br />Chacun fait<br /><em>une chose très bien.</em></h2>
            </div>
            <p className="lead reveal reveal-delay-1">On aurait pu faire un seul grand modèle qui fait tout. On a préféré six agents spécialisés, chacun expert dans son domaine, coordonnés par un orchestrateur central. Résultat : chaque message est meilleur, chaque décision est plus précise.</p>
          </div>
          <div className="agents-grid">
            <div className="agent-card highlight reveal">
              <div className="agent-head">
                <div className="agent-avatar">O</div>
                <div className="agent-status"><span className="dot"></span>Actif · 142 décisions/h</div>
              </div>
              <h3 className="agent-name">Orchestrateur</h3>
              <div className="agent-role">Le chef d&apos;orchestre · Claude Sonnet 4.5</div>
              <p className="agent-desc" style={{ maxWidth: '60ch' }}>C&apos;est lui qui réfléchit à votre place. Il regarde chaque facture, connaît l&apos;historique du client, sait depuis combien de temps la dette traîne — et décide quoi faire, quand et comment. Il ne dort pas, ne s&apos;énerve pas, et n&apos;oublie jamais une échéance.</p>
              <div className="agent-tools">
                <span>analyse_contexte</span><span>choix_canal</span><span>planification</span><span>delegation</span><span>claude-sonnet-4-5</span><span>postgresql</span>
              </div>
            </div>
            <div className="agent-card reveal reveal-delay-1">
              <div className="agent-head"><div className="agent-avatar">A</div><div className="agent-status"><span className="dot"></span>Actif</div></div>
              <h3 className="agent-name">Analyse</h3>
              <div className="agent-role">Lit l&apos;historique · Évalue le risque</div>
              <p className="agent-desc">Il connaît tous vos clients par cœur. Bon payeur habituellement ? Il le sait. Mauvaise habitude depuis 3 mois ? Il le sait aussi. Un chiffre de 0 à 1 résume tout.</p>
              <div className="agent-tools"><span>score_risque</span><span>resume_historique</span><span>heuristiques</span></div>
            </div>
            <div className="agent-card reveal reveal-delay-2">
              <div className="agent-head"><div className="agent-avatar" style={{ fontStyle: 'normal' }}>✎</div><div className="agent-status"><span className="dot"></span>Actif</div></div>
              <h3 className="agent-name">Rédacteur</h3>
              <div className="agent-role">Écrit à votre place · Claude API</div>
              <p className="agent-desc">C&apos;est lui qui rédige. Il ne copie-colle pas un template — il écrit un vrai message, contextualisé, avec le bon registre. Vous pouvez relire avant envoi, mais vous n&apos;aurez presque jamais envie de corriger.</p>
              <div className="agent-tools"><span>email</span><span>sms</span><span>courrier_ar</span><span>templates</span></div>
            </div>
            <div className="agent-card reveal reveal-delay-1">
              <div className="agent-head"><div className="agent-avatar" style={{ fontStyle: 'normal' }}>@</div><div className="agent-status"><span className="dot"></span>23 envois</div></div>
              <h3 className="agent-name">Email</h3>
              <div className="agent-role">Envoie · Suit · Réagit</div>
              <p className="agent-desc">Il expédie, vérifie que l&apos;email est arrivé, surveille s&apos;il a été ouvert. Si l&apos;adresse est invalide, il le signale aussitôt et escalade vers le SMS.</p>
              <div className="agent-tools"><span>brevo</span><span>sendgrid</span><span>tracking</span><span>bounce</span></div>
            </div>
            <div className="agent-card reveal reveal-delay-2">
              <div className="agent-head"><div className="agent-avatar" style={{ fontStyle: 'normal' }}>◌</div><div className="agent-status"><span className="dot"></span>7 envois</div></div>
              <h3 className="agent-name">SMS</h3>
              <div className="agent-role">Court · Direct · Livré</div>
              <p className="agent-desc">Un SMS, c&apos;est lu dans les 3 minutes. Il envoie, confirme la livraison, et réessaie si le message n&apos;est pas passé. Simple, efficace.</p>
              <div className="agent-tools"><span>twilio</span><span>brevo_sms</span><span>retry_24h</span></div>
            </div>
            <div className="agent-card reveal reveal-delay-3">
              <div className="agent-head">
                <div className="agent-avatar" style={{ fontStyle: 'normal' }}>✉</div>
                <div className="agent-status" style={{ color: 'var(--amber)' }}><span className="dot" style={{ background: 'var(--amber)', animation: 'none' }}></span>Validation requise</div>
              </div>
              <h3 className="agent-name">Courrier</h3>
              <div className="agent-role">Le dernier recours · AR24 · Maileva</div>
              <p className="agent-desc">Il prépare le PDF et attend votre accord. Rien ne part sans que vous l&apos;ayez lu. Une fois validé, c&apos;est lui qui envoie — et la preuve de réception a une vraie valeur juridique.</p>
              <div className="agent-tools"><span>ar24</span><span>maileva</span><span>weasyprint</span><span>eideas</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* DASHBOARD */}
      <section id="dashboard" className="product">
        <div className="container">
          <div className="section-head">
            <div className="reveal">
              <div className="eyebrow">Le tableau de bord</div>
              <h2 className="h-section" style={{ marginTop: '16px' }}>Un coup d&apos;œil le matin.<br /><em>C&apos;est tout ce qu&apos;on vous demande.</em></h2>
            </div>
            <p className="lead reveal reveal-delay-1" style={{ color: 'rgba(246,241,232,0.65)' }}>Vous ouvrez le dashboard, vous voyez ce qui se passe, vous validez ce qui doit l&apos;être. Cinq minutes. Ensuite vous pouvez faire votre vrai travail — on gère le reste.</p>
          </div>
          <div className="app reveal">
            <aside className="app-side">
              <div className="app-brand"><span className="brand-mark">R</span>Relances</div>
              <div className="app-pme">
                <div>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: '10px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--muted-landing)' }}>PME active</div>
                  <div className="name">Bistrot du Marais</div>
                </div>
                <span style={{ color: 'var(--muted-landing)' }}>⌄</span>
              </div>
              <nav className="app-nav">
                <a className="active">▦&nbsp; Dashboard</a>
                <a>$&nbsp; Factures</a>
                <a>◐&nbsp; Clients</a>
                <a>✉&nbsp; Relances <span className="badge-count">7</span></a>
                <a>⚙&nbsp; Règles</a>
                <span className="label-group">Rapports</span>
                <a>↗&nbsp; Recouvrement</a>
                <a>⏱&nbsp; Délai moyen</a>
                <span className="label-group">Compte</span>
                <a>⚙&nbsp; Paramètres</a>
              </nav>
            </aside>
            <main className="app-main">
              <div className="app-topbar">
                <div>
                  <h3>Bonjour Camille.</h3>
                  <div className="sub"><span className="sub-dot"></span> Tout roule · 7 courriers attendent votre validation</div>
                </div>
                <div className="app-toolbar">
                  <div className="app-search">⌕&nbsp; Rechercher…</div>
                  <button className="btn btn-primary btn-sm">+ Importer CSV</button>
                </div>
              </div>
              <div className="kpis">
                <div className="kpi"><div className="lbl">Factures impayées</div><div className="val">38</div><div className="delta down">↓ 12 vs. sem. dernière</div></div>
                <div className="kpi"><div className="lbl">Montant en retard</div><div className="val" style={{ fontSize: '30px', marginTop: '10px' }}>82&nbsp;410&nbsp;€</div><div className="delta down">↓ 14,2 %</div></div>
                <div className="kpi"><div className="lbl">Courriers à valider</div><div className="val" style={{ color: 'var(--amber)' }}>7</div><div className="delta" style={{ color: 'var(--muted-landing)' }}>→ file d&apos;attente</div></div>
                <div className="kpi kpi-dark"><div className="lbl">Taux de recouvrement</div><div className="val">87,4 <small style={{ fontFamily: 'var(--sans)', fontSize: '20px', opacity: 0.55 }}>%</small></div><div className="delta up">↑ 5,1 pts ce trimestre</div></div>
              </div>
              <div className="app-row">
                <div className="panel">
                  <div className="panel-head"><h5>Top 5 retards</h5><div className="meta">38 ouvertes · tri retard</div></div>
                  <table className="tbl">
                    <thead><tr><th>Facture</th><th>Client</th><th className="right">Montant</th><th className="right">Retard</th><th>Étape</th></tr></thead>
                    <tbody>
                      <tr>
                        <td className="num-col">FAC-26-0184</td>
                        <td><div className="client"><span className="avatar" style={{ background: '#7B5E3C' }}>AB</span>Atelier Bléché</div></td>
                        <td className="right num-col">4&nbsp;280&nbsp;€</td>
                        <td className="right num-col" style={{ color: 'var(--red)', fontWeight: 700 }}>+47 j</td>
                        <td><span className="badge red"><span className="dot"></span>Courrier AR</span></td>
                      </tr>
                      <tr>
                        <td className="num-col">FAC-26-0162</td>
                        <td><div className="client"><span className="avatar" style={{ background: '#1E4D8C' }}>PC</span>Parquet &amp; Co</div></td>
                        <td className="right num-col">2&nbsp;940&nbsp;€</td>
                        <td className="right num-col" style={{ color: 'var(--red)', fontWeight: 700 }}>+38 j</td>
                        <td><span className="badge amber"><span className="dot"></span>Mise en demeure</span></td>
                      </tr>
                      <tr>
                        <td className="num-col">FAC-26-0149</td>
                        <td><div className="client"><span className="avatar" style={{ background: '#1A8A56' }}>MV</span>Maison Vidal</div></td>
                        <td className="right num-col">1&nbsp;680&nbsp;€</td>
                        <td className="right num-col" style={{ color: 'var(--amber)', fontWeight: 700 }}>+22 j</td>
                        <td><span className="badge amber"><span className="dot"></span>SMS rappel</span></td>
                      </tr>
                      <tr>
                        <td className="num-col">FAC-26-0141</td>
                        <td><div className="client"><span className="avatar" style={{ background: '#B8412A' }}>SK</span>Studio Kaya</div></td>
                        <td className="right num-col">920&nbsp;€</td>
                        <td className="right num-col" style={{ color: 'var(--amber)', fontWeight: 700 }}>+18 j</td>
                        <td><span className="badge blue"><span className="dot"></span>Email ferme</span></td>
                      </tr>
                      <tr>
                        <td className="num-col">FAC-26-0138</td>
                        <td><div className="client"><span className="avatar" style={{ background: '#5B6470' }}>FC</span>Fournil Cardinal</div></td>
                        <td className="right num-col">560&nbsp;€</td>
                        <td className="right num-col" style={{ fontWeight: 700 }}>+9 j</td>
                        <td><span className="badge gray"><span className="dot"></span>Email cordial</span></td>
                      </tr>
                    </tbody>
                  </table>
                  <div className="mini-chart" style={{ borderTop: '1px solid var(--line)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--muted-landing)', fontFamily: 'var(--mono)', marginBottom: '10px', letterSpacing: '.1em', textTransform: 'uppercase' }}>Recouvrement — 8 semaines</div>
                    <div className="chart-bars">
                      <div className="chart-bar" style={{ height: '38%', background: 'var(--paper-3)' }}><div className="tip">S-8 · 58 %</div></div>
                      <div className="chart-bar" style={{ height: '44%', background: 'var(--paper-3)' }}><div className="tip">S-7 · 63 %</div></div>
                      <div className="chart-bar" style={{ height: '52%', background: 'var(--paper-3)' }}><div className="tip">S-6 · 70 %</div></div>
                      <div className="chart-bar" style={{ height: '58%', background: 'var(--paper-3)' }}><div className="tip">S-5 · 74 %</div></div>
                      <div className="chart-bar" style={{ height: '65%', background: 'rgba(26,138,86,0.25)' }}><div className="tip">S-4 · 79 %</div></div>
                      <div className="chart-bar" style={{ height: '72%', background: 'rgba(26,138,86,0.35)' }}><div className="tip">S-3 · 81 %</div></div>
                      <div className="chart-bar" style={{ height: '80%', background: 'rgba(26,138,86,0.5)' }}><div className="tip">S-2 · 84 %</div></div>
                      <div className="chart-bar" style={{ height: '92%', background: 'var(--green)' }}><div className="tip">Cette sem. · 87 %</div></div>
                    </div>
                    <div className="chart-labels">
                      <span>S-8</span><span>S-7</span><span>S-6</span><span>S-5</span><span>S-4</span><span>S-3</span><span>S-2</span><span>Sem.</span>
                    </div>
                  </div>
                </div>
                <div className="panel">
                  <div className="panel-head"><h5>Activité en direct</h5><div className="meta">Aujourd&apos;hui</div></div>
                  <div className="timeline">
                    <div className="tl-item">
                      <div className="tl-bullet green">✓</div>
                      <div><div className="tl-title">Atelier Bléché a payé FAC-26-0177</div><div className="tl-sub">2&nbsp;140&nbsp;€ · canal gagnant : SMS</div></div>
                      <div className="tl-time">14:22</div>
                    </div>
                    <div className="tl-item">
                      <div className="tl-bullet amber">⚠</div>
                      <div><div className="tl-title">Courrier AR en attente</div><div className="tl-sub">FAC-26-0184 · 4&nbsp;280&nbsp;€</div></div>
                      <div className="tl-time">13:48</div>
                    </div>
                    <div className="tl-item">
                      <div className="tl-bullet" style={{ background: 'var(--blue-soft)', color: 'var(--blue)', borderColor: 'rgba(30,77,140,.25)' }}>@</div>
                      <div><div className="tl-title">Email ferme → Studio Kaya</div><div className="tl-sub">Ouvert il y a 6 min · pas de réponse</div></div>
                      <div className="tl-time">11:30</div>
                    </div>
                    <div className="tl-item">
                      <div className="tl-bullet" style={{ background: 'var(--blue-soft)', color: 'var(--blue)', borderColor: 'rgba(30,77,140,.25)' }}>◌</div>
                      <div><div className="tl-title">SMS livré à Maison Vidal</div><div className="tl-sub">Lien cliqué · règlement attendu</div></div>
                      <div className="tl-time">10:11</div>
                    </div>
                    <div className="tl-item">
                      <div className="tl-bullet red">!</div>
                      <div><div className="tl-title">Bounce email — Parquet &amp; Co</div><div className="tl-sub">Adresse invalide · escalade SMS</div></div>
                      <div className="tl-time">09:54</div>
                    </div>
                    <div className="tl-item">
                      <div className="tl-bullet green">✓</div>
                      <div><div className="tl-title">Veridis Audit a payé FAC-26-0156</div><div className="tl-sub">3&nbsp;120&nbsp;€ · 1 seule relance email</div></div>
                      <div className="tl-time">09:02</div>
                    </div>
                  </div>
                </div>
              </div>
            </main>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section>
        <div className="container">
          <div className="section-head">
            <div className="reveal">
              <div className="eyebrow">Ce qu&apos;on a mis dedans</div>
              <h2 className="h-section" style={{ marginTop: '16px' }}>Fait avec des gens<br />qui ont vécu ce problème. <em>De l&apos;intérieur.</em></h2>
            </div>
            <p className="lead reveal reveal-delay-1">On a passé six mois à interviewer des dirigeants, des comptables et des chargés de recouvrement. On a compris que le vrai problème, ce n&apos;est pas la technologie — c&apos;est d&apos;oser relancer sans abîmer la relation. C&apos;est exactement ce qu&apos;on résout.</p>
          </div>
          <div className="features">
            <div className="f-card reveal" style={{ gridRow: 'span 2' }}>
              <div className="eyebrow">Email · SMS · Courrier AR</div>
              <h4>Le bon canal selon la situation.</h4>
              <p>Un rappel par email pour commencer. Un SMS si pas de réponse. Un recommandé si ça devient sérieux. L&apos;IA choisit — vous n&apos;avez pas à y penser.</p>
              <div className="f-visual">
                <div className="channels">
                  <div className="channel"><div className="ico">@</div><div className="name">Email</div><div className="desc">Brevo, SendGrid<br />Tracking ouverture</div></div>
                  <div className="channel"><div className="ico">◌</div><div className="name">SMS</div><div className="desc">Twilio, Brevo<br />Livraison certifiée</div></div>
                  <div className="channel"><div className="ico">✉</div><div className="name">Courrier AR</div><div className="desc">AR24, Maileva<br />Valeur juridique</div></div>
                </div>
              </div>
            </div>
            <div className="f-card reveal reveal-delay-1">
              <div className="eyebrow">Ni trop doux, ni trop agressif</div>
              <h4>Votre meilleur relanceur ne s&apos;énerve jamais.</h4>
              <p>Bon client qui oublie ? On est indulgent. Mauvais payeur chronique ? On durcit le ton. L&apos;IA règle ça toute seule, en fonction du profil et de l&apos;historique.</p>
              <div className="f-visual">
                <div>
                  <span className="tone-pill"><span className="swatch" style={{ background: 'var(--green)' }}></span>Cordial</span>
                  <span className="tone-pill"><span className="swatch" style={{ background: 'var(--blue)' }}></span>Rappel ferme</span>
                  <span className="tone-pill"><span className="swatch" style={{ background: 'var(--amber)' }}></span>Mise en demeure</span>
                  <span className="tone-pill"><span className="swatch" style={{ background: 'var(--red)' }}></span>Procédure</span>
                </div>
              </div>
            </div>
            <div className="f-card reveal reveal-delay-2">
              <div className="eyebrow">Vous connaissez vos clients. L&apos;IA aussi.</div>
              <h4>Un chiffre qui dit ce qu&apos;on n&apos;ose pas formuler.</h4>
              <p>0,12 : ce client paie toujours, c&apos;est un oubli. 0,68 : méfiance, il a déjà fait ça trois fois. Le score parle à votre place.</p>
              <div className="f-visual">
                <div className="gauge-wrap">
                  <div className="gauge-row"><span>Atelier Bléché</span><b>0,68 — élevé</b></div>
                  <div className="gauge"><div className="fill" id="g1" style={{ width: 0 }}></div></div>
                  <div className="gauge-row" style={{ marginTop: '12px' }}><span>Veridis Audit</span><b>0,12 — faible</b></div>
                  <div className="gauge"><div className="fill" id="g2" style={{ width: 0, background: 'linear-gradient(90deg, var(--green), #34b27a)' }}></div></div>
                </div>
              </div>
            </div>
            <div className="f-card reveal reveal-delay-1">
              <div className="eyebrow">Parce que parfois, c&apos;est plus compliqué</div>
              <h4>Un litige ? Un accord en cours ? On met pause.</h4>
              <p>Vous connaissez votre client mieux que l&apos;IA. Si la situation l&apos;exige, vous suspendez les relances en un clic — sans perdre l&apos;historique ni les prochaines étapes.</p>
              <div className="f-visual">
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', padding: '14px', background: 'var(--paper)', border: '1px solid var(--line)', borderRadius: '11px', width: '100%' }}>
                  <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'linear-gradient(135deg,#c8b88a,#8a6f3a)', display: 'grid', placeItems: 'center', color: 'white', fontWeight: 700, flexShrink: 0 }}>PC</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '13px' }}>Parquet &amp; Co</div>
                    <div style={{ fontSize: '11px', color: 'var(--muted-landing)' }}>Litige en cours · pause depuis 4 jours</div>
                  </div>
                  <div
                    style={{ width: '36px', height: '20px', background: pauseOn ? 'var(--green)' : 'var(--ink)', borderRadius: '999px', position: 'relative', flexShrink: 0, cursor: 'pointer', transition: 'background .2s' }}
                    onClick={() => setPauseOn(p => !p)}
                  >
                    <div style={{ position: 'absolute', top: '2px', left: pauseOn ? '18px' : '2px', width: '16px', height: '16px', background: 'white', borderRadius: '50%', transition: 'left .2s' }} />
                  </div>
                </div>
              </div>
            </div>
            <div className="f-card reveal" style={{ gridColumn: 'span 2' }}>
              <div className="eyebrow">Pas de surprise légale</div>
              <h4>La loi française, intégrée dès le départ.</h4>
              <p>Mentions obligatoires, indemnité de 40&nbsp;€ calculée automatiquement, pénalités de retard conformes à la LME, courrier recommandé avec preuve opposable en justice. Vous êtes couvert — sans avoir à y penser.</p>
              <div className="f-visual">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '10px', width: '100%', marginTop: '8px' }}>
                  {[['Loi', 'LME 2008'], ['Données', 'RGPD & CNIL'], ['Preuve', 'eIDAS qualifié'], ['Hébergement', 'OVH Roubaix']].map(([label, value]) => (
                    <div key={label} style={{ border: '1px solid var(--line)', borderRadius: '11px', padding: '14px', background: 'var(--paper)' }}>
                      <div style={{ fontFamily: 'var(--mono)', fontSize: '10px', letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--muted-landing)' }}>{label}</div>
                      <div style={{ fontWeight: 600, fontSize: '14px', marginTop: '6px' }}>{value}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* TESTIMONIAL */}
      <section style={{ background: 'var(--paper)' }}>
        <div className="container">
          <div className="quote">
            <div className="reveal">
              <div className="eyebrow" style={{ marginBottom: '28px' }}>Ce que dit Camille, 6 mois après</div>
              <p className="kbd">Avant, ma comptable passait deux jours par mois à appeler des clients gênés de ne pas payer. C&apos;était usant pour elle, et souvent inutile. Maintenant elle ne le fait plus. Et on attend beaucoup moins longtemps pour être payé.</p>
              <div className="who">
                <div className="avatar-l">CR</div>
                <div>
                  <div className="name">Camille Renard</div>
                  <div className="title">Directrice générale · Atelier Bléché — 42 personnes, Lyon</div>
                </div>
              </div>
            </div>
            <div className="metrics reveal reveal-delay-1">
              <div className="m-eyebrow">Chiffres réels · 6 mois après le démarrage</div>
              <div className="row"><span className="k">DSO moyen</span><span className="v">31 j <em>vs. 68 j avant</em></span></div>
              <div className="row"><span className="k">Taux de recouvrement à 60 j</span><span className="v">94,2 % <em>vs. 71 %</em></span></div>
              <div className="row"><span className="k">Temps passé à relancer</span><span className="v">12 min/sem <em>vs. 8 h</em></span></div>
              <div className="row"><span className="k">Trésorerie débloquée</span><span className="v">+184 k€</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section id="tarifs" style={{ background: 'var(--paper-2)' }}>
        <div className="container">
          <div className="section-head">
            <div className="reveal">
              <div className="eyebrow">Tarifs</div>
              <h2 className="h-section" style={{ marginTop: '16px' }}>Vous payez moins<br />que ce que vous récupérez.<br /><em>De très loin.</em></h2>
            </div>
            <p className="lead reveal reveal-delay-1">Pas de frais d&apos;installation, pas d&apos;engagement annuel forcé. Si ça ne vous convient pas, vous partez. Mais d&apos;après nos clients, ça convient.</p>
          </div>
          <div className="pricing-grid">
            <div className="price reveal">
              <span className="price-eyebrow">Démarrage</span>
              <h3 className="price-name">Atelier</h3>
              <p className="muted small">Vous gérez quelques factures par mois et vous voulez juste que ça parte automatiquement.</p>
              <div className="price-num">49&nbsp;€<small>/mois HT</small></div>
              <ul>
                <li className="li">Jusqu&apos;à 50 factures/mois</li>
                <li className="li">Email illimité (Brevo inclus)</li>
                <li className="li">Import CSV universel</li>
                <li className="li">3 règles de relance</li>
                <li className="li">Support email sous 24 h</li>
              </ul>
              <Link href="/login" className="btn btn-ghost">Démarrer l&apos;essai gratuit</Link>
            </div>
            <div className="price featured reveal reveal-delay-1">
              <span className="badge popular">Le plus choisi</span>
              <span className="price-eyebrow">Recommandé</span>
              <h3 className="price-name">Maison</h3>
              <p className="muted small">Vous avez un volume régulier, plusieurs clients, et vous voulez que toute la chaîne soit automatisée.</p>
              <div className="price-num">149&nbsp;€<small>/mois HT</small></div>
              <ul>
                <li className="li">Jusqu&apos;à 500 factures/mois</li>
                <li className="li">Email + SMS + Courrier AR</li>
                <li className="li">Règles illimitées + multi-tenant</li>
                <li className="li">Score de risque IA</li>
                <li className="li">Connecteurs Sage, Pennylane, Cegid</li>
                <li className="li">Support prioritaire sous 4 h</li>
              </ul>
              <Link href="/login" className="btn btn-primary">Démarrer — 14 jours offerts</Link>
            </div>
            <div className="price reveal reveal-delay-2">
              <span className="price-eyebrow">Sur-mesure</span>
              <h3 className="price-name">Manufacture</h3>
              <p className="muted small">Plusieurs entités, un volume important, ou des contraintes que les plans standards ne couvrent pas.</p>
              <div className="price-num" style={{ fontSize: '36px', marginTop: '6px' }}>Sur devis</div>
              <ul>
                <li className="li">Volume illimité</li>
                <li className="li">Multi-entités &amp; SSO SAML</li>
                <li className="li">SLA contractuel 99,95 %</li>
                <li className="li">Connecteur ERP dédié</li>
                <li className="li">Account manager nommé</li>
                <li className="li">OVH SecNumCloud isolé</li>
              </ul>
              <a href="#" className="btn btn-ghost">On s&apos;appelle ?</a>
            </div>
          </div>
          <p className="small muted" style={{ textAlign: 'center', marginTop: '28px' }}>SMS à 0,08&nbsp;€ l&apos;unité · Courrier recommandé à 4,90&nbsp;€ tout compris (impression + envoi + AR). Vous résiliez quand vous voulez, en deux clics, sans avoir à appeler personne.</p>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq">
        <div className="container">
          <div className="faq">
            <div className="reveal">
              <div className="eyebrow">FAQ</div>
              <h2 className="h-section" style={{ marginTop: '16px' }}>Les questions qu&apos;on nous pose le plus souvent.</h2>
              <p className="lead" style={{ marginTop: '20px' }}>Vous ne trouvez pas ce que vous cherchez ? Écrivez à <b>bonjour@relances-impayes.fr</b> — une vraie personne vous répond sous 4 heures ouvrées.</p>
            </div>
            <div className="faq-list reveal reveal-delay-1">
              {faqs.map((faq, i) => (
                <div key={i} className={`faq-item${openFaq === i ? ' open' : ''}`}>
                  <button className="faq-q" onClick={() => toggleFaq(i)}>
                    {faq.q}<span className="plus">+</span>
                  </button>
                  <div className="faq-a">{faq.a}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <div className="cta-wrap" id="cta">
        <div className="container">
          <div className="cta reveal">
            <div className="cta-grid"></div>
            <div className="cta-orb cta-orb-1"></div>
            <div className="cta-orb cta-orb-2"></div>
            <div style={{ position: 'relative' }}>
              <div className="eyebrow" style={{ color: 'rgba(246,241,232,0.35)', marginBottom: '22px' }}>Une dernière chose</div>
              <h2 className="h-display">
                Cet argent<br />vous appartient.<br /><em>Allez le chercher.</em>
              </h2>
              <p className="lead" style={{ color: 'rgba(246,241,232,0.58)', margin: '22px auto 0', maxWidth: '48ch' }}>14 jours gratuits, sans carte bancaire. 20 minutes pour démarrer. Et si ça ne vous convient pas, vous partez sans rien devoir à personne.</p>
              <div className="cta-btns">
                <Link href="/login" className="btn btn-primary" style={{ fontSize: '15px', padding: '15px 28px' }}>Je veux récupérer mes factures <span className="arrow-r">→</span></Link>
                <a href="#dashboard" className="btn btn-ghost" style={{ fontSize: '15px' }}>Me montrer une démo</a>
              </div>
              <p className="small" style={{ color: 'rgba(246,241,232,0.28)', marginTop: '28px' }}>★★★★★ 4,9/5 · 412 avis · +1&nbsp;800 PME · Hébergé en France · Sans engagement</p>
            </div>
          </div>
        </div>
      </div>

      {/* FOOTER */}
      <footer>
        <div className="container">
          <div className="footer-grid">
            <div>
              <div className="brand" style={{ marginBottom: '18px' }}><span className="brand-mark">R</span><span>Relances<span style={{ color: 'var(--muted-landing)', fontWeight: 400 }}>·Impayées</span></span></div>
              <p>On aide les PME françaises à récupérer leurs factures impayées — sans s&apos;énerver, sans abîmer les relations, et sans y passer des heures.</p>
              <div style={{ display: 'flex', gap: '10px', marginTop: '22px' }}>
                <a href="#" className="btn btn-ghost btn-sm" style={{ fontSize: '12px', padding: '7px 14px' }}>LinkedIn</a>
                <a href="#" className="btn btn-ghost btn-sm" style={{ fontSize: '12px', padding: '7px 14px' }}>X / Twitter</a>
              </div>
            </div>
            <div>
              <h6>Produit</h6>
              <ul>
                <li><a href="#produit">Comment ça marche</a></li>
                <li><a href="#agents">Agents IA</a></li>
                <li><a href="#dashboard">Dashboard</a></li>
                <li><a href="#tarifs">Tarifs</a></li>
                <li><a href="#">Changelog</a></li>
              </ul>
            </div>
            <div>
              <h6>Ressources</h6>
              <ul>
                <li><a href="#">Documentation</a></li>
                <li><a href="#">API</a></li>
                <li><a href="#faq">FAQ</a></li>
                <li><a href="#">Blog</a></li>
                <li><a href="#">Status</a></li>
              </ul>
            </div>
            <div>
              <h6>Légal</h6>
              <ul>
                <li><a href="#">CGU</a></li>
                <li><a href="#">Politique RGPD</a></li>
                <li><a href="#">Mentions légales</a></li>
                <li><a href="#">Sécurité</a></li>
                <li><a href="#">Contact</a></li>
              </ul>
            </div>
          </div>
          <div className="footer-bot">
            <span>© 2026 Relances·Impayées — tous droits réservés.</span>
            <div className="footer-links">
              <a href="#">CGU</a>
              <a href="#">RGPD</a>
              <a href="#">Mentions légales</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
