/* ============================================================
   MBC La Montagne Basket Club — V5 interactions
   ============================================================ */
(function () {
  'use strict';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let navOpen = false;
  let lightboxOpen = false;

  function syncBodyLock() {
    var root = document.documentElement;
    /* La visionneuse se verrouille sur la RACINE, comme le menu (html.mn-open) :
       <html> est en overflow-x:clip, c'est donc son overflow, et non celui du
       body, qui passe a la fenetre. body{overflow:hidden} seul laissait la page
       defiler derriere la visionneuse ouverte (molette, fleches, doigt). La
       barre est mesuree avant d'etre retiree — sauf si le menu l'a deja fait :
       elle vaudrait alors 0. */
    if (lightboxOpen && !navOpen && !root.classList.contains('lb-open')) root.style.setProperty('--mn-sbw', (window.innerWidth - root.clientWidth) + 'px');
    root.classList.toggle('lb-open', lightboxOpen);
    /* Plus de body{overflow:hidden} (25/09/2026) : le verrou est sur <html>
       (html.mn-open / html.lb-open). Posé EN PLUS sur le body, il en faisait
       un conteneur de défilement — <html> n'étant plus « visible », le body ne
       transmet plus son overflow à la fenêtre — et l'en-tête sticky des pages
       intérieures se collait en haut du DOCUMENT : menu ouvert au milieu d'une
       page, le bouton « Fermer » et le logo sortaient de l'écran (sur
       téléphone, plus moyen de fermer le menu), et rendre le focus au bouton
       faisait sauter la page de 458 px. */
  }

  /* ---- Menu plein écran (V176) ----
     Un seul état, porté par data-nav sur #menu : tout le mouvement est en CSS
     (voir V176 dans style.css). Ce bloc ne fait que l'état et l'accessibilité :
     inert quand c'est fermé (ni focus ni lecteur d'écran), focus sur le premier
     lien à l'ouverture, retour au bouton à la fermeture, Échap, voile cliquable,
     Tab piégé dans le menu ouvert. */
  const menu = document.getElementById('menu');
  const menuBtn = document.getElementById('menuBtn');
  function setNav(open) {
    if (!menu || !menuBtn) return;
    var wasOpen = navOpen;
    navOpen = Boolean(open);
    if (navOpen === wasOpen) return;
    menu.setAttribute('data-nav', navOpen ? 'open' : 'closed');
    if (navOpen) menu.removeAttribute('inert');
    else { menu.setAttribute('inert', ''); menu.removeAttribute('data-forme'); }
    /* Largeur de la barre de défilement, mesurée AVANT de la retirer : la page
       et la barre du haut la récupèrent, sinon elles sauteraient de 15 px vers
       la droite à l'ouverture (voir V176). 0 sur mobile et sur Mac. */
    if (navOpen) document.documentElement.style.setProperty('--mn-sbw', (window.innerWidth - document.documentElement.clientWidth) + 'px');
    document.documentElement.classList.toggle('mn-open', navOpen);
    menuBtn.setAttribute('aria-expanded', String(navOpen));
    menuBtn.setAttribute('aria-label', navOpen ? 'Fermer le menu' : 'Ouvrir le menu');
    syncBodyLock();
    if (navOpen) {
      /* preventScroll : à cet instant le lien est encore descendu dans son
         <li> masqué ; sans l'option, le focus ferait défiler le <li>. */
      var first = menu.querySelector('.mn__lien');
      if (first) first.focus({ preventScroll: true });
    } else if (document.activeElement && menu.contains(document.activeElement)) {
      /* preventScroll : sur les pages intérieures (en-tête sticky), rendre le
         focus au bouton faisait remonter la page de 458 px à la fermeture par
         Échap — le lecteur perdait sa place (revue V195, 25/09/2026). Le
         bouton reste visible : .site-header.hide:focus-within réaffiche
         l'en-tête. */
      menuBtn.focus({ preventScroll: true });
    }
  }
  if (menu && menuBtn) {
    menuBtn.addEventListener('click', function () { setNav(!navOpen); });
    menu.querySelectorAll('a, [data-mn-close]').forEach(function (el) {
      el.addEventListener('click', function () { setNav(false); });
    });
    var brand = document.querySelector('.site-header .brand');
    if (brand) brand.addEventListener('click', function () { setNav(false); });
    document.addEventListener('keydown', function (e) {
      if (!navOpen) return;
      if (e.key === 'Escape') { setNav(false); return; }
      if (e.key !== 'Tab') return;
      var items = [menuBtn].concat(Array.prototype.slice.call(menu.querySelectorAll('a')));
      var first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    /* Survol ou focus d'une entrée : son motif s'allume dans le fond du
       panneau ; --j échelonne l'arrivée de ses pièces (80 ms d'écart). */
    menu.querySelectorAll('.mn__it[data-forme]').forEach(function (li) {
      var f = li.getAttribute('data-forme');
      function on() { menu.setAttribute('data-forme', f); }
      function off() { if (menu.getAttribute('data-forme') === f) menu.removeAttribute('data-forme'); }
      li.addEventListener('mouseenter', on);
      li.addEventListener('mouseleave', off);
      li.addEventListener('focusin', on);
      li.addEventListener('focusout', off);
    });
    menu.querySelectorAll('.mn__forme').forEach(function (svg) {
      Array.prototype.forEach.call(svg.children, function (el, j) { el.style.setProperty('--j', j); });
    });
  }

  /* ---- Header + scroll bar + floating CTA ---- */
  const header = document.querySelector('.site-header');
  const scrollBar = document.getElementById('scrollBar');
  const floatCta = document.getElementById('floatCta');
  let lastY = window.scrollY;
  let scrollTicking = false;
  let footerVisible = false;

  /* Masque le bouton flottant dès que le footer est visible, afin de
     ne jamais recouvrir le crédit / la signature en bas de page. */
  const footerEl = document.querySelector('.site-footer, .seo-foot');
  if (footerEl && floatCta && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      footerVisible = entries[0].isIntersecting;
      if (footerVisible) floatCta.classList.remove('show');
    }, { rootMargin: '0px 0px -40px 0px' }).observe(footerEl);
  }
  /* Sur l'accueil, dès 561 px de large (là où la barre du haut porte son propre
     « Je m'inscris »), la barre ne se masque en descente qu'une fois le hero
     sorti de l'écran. Avec la parallaxe du hero (V177 dans style.css), le
     libellé du bouton du hero passe sous le bandeau du match vers 425 px de
     défilement à 1440 × 860 : masquée à 400 px, la barre ouvrait un trou sans
     aucun « Je m'inscris » lisible ~250 px plus tôt qu'avant, et sur tablette la
     barre flottante n'arrive qu'à 600 px. Le seuil vaut pour tout l'accueil,
     parallaxe active ou non. Sous 561 px (téléphone) : 400 px, inchangé. */
  const heroEcran = document.getElementById('hero');
  function seuilMasque() {
    return (heroEcran && window.innerWidth >= 561) ? Math.max(400, heroEcran.offsetHeight) : 400;
  }
  function updateScroll() {
    const y = window.scrollY;
    if (header) header.classList.toggle('scrolled', y > 30);
    if (header && !navOpen) {
      if (y > lastY && y > seuilMasque()) header.classList.add('hide'); else header.classList.remove('hide');
    }
    lastY = y;
    if (scrollBar) {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      scrollBar.style.width = (h > 0 ? (y / h) * 100 : 0) + '%';
    }
    if (floatCta) floatCta.classList.toggle('show', y > 600 && !footerVisible);
    scrollTicking = false;
  }
  function onScroll() {
    if (!scrollTicking) {
      window.requestAnimationFrame(updateScroll);
      scrollTicking = true;
    }
  }
  updateScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---- Hero intro ---- */
  const hero = document.getElementById('hero');
  if (hero) requestAnimationFrame(function () { setTimeout(function () { hero.classList.add('in'); }, 80); });

  /* ---- Hero : effets permanents suspendus hors champ ----
     Le hero n'a pas la classe .section : il echappe au
     content-visibility:auto pose sur les sections, et ses boucles
     continuent de tourner pendant les ~4000 px ou on ne le regarde
     pas. La plus couteuse anime background-position sous un flou de
     44 px — une peinture, que rien ne peut promouvoir en calque.
     Un seul observateur, seuil 0, et surtout PAS d'unobserve : il
     doit continuer a basculer dans les deux sens. Deux callbacks par
     traversee, rien de plus. Sous reduceMotion on ne l'installe meme
     pas, chaque effet du hero ayant deja son propre garde-fou. */
  if (hero && !reduceMotion && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      hero.classList.toggle('is-idle', !entries[0].isIntersecting);
    }, { threshold: 0 }).observe(hero);
  }


  /* ---- Scroll reveal ---- */
  const reveals = document.querySelectorAll('.reveal');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    reveals.forEach(function (el) { el.classList.add('in'); });
  } else {
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add('in'); io.unobserve(entry.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    reveals.forEach(function (el) {
      const parent = el.parentElement;
      if (parent && parent.classList.contains('cat-grid')) {
        const idx = Array.prototype.indexOf.call(parent.children, el);
        el.style.transitionDelay = Math.min(idx, 6) * 90 + 'ms';
      }
      io.observe(el);
    });

    /* Le filet du BAS DE PAGE (18/09/2026).
       Le rootMargin ampute la racine de 8 % en bas. Un .reveal qui vit dans ces
       derniers pixels du document n'y entre donc JAMAIS, même page défilée à
       fond : il garde son état de départ — opacité 0, décalage, et surtout
       filter:blur(6px) au-delà de 760 px de large (style.css l. 1500).
       Vécu : la cartouche de signature du pied est à 22 px du bas du document et
       fait 66 px de haut. À 1080 px de fenêtre, les 8 % valent 86 px et il ne
       reste que 3,4 % du bloc dans la racine, pour un seuil de 12 %. Le pied
       était donc flouté sur tout écran de plus de ~1000 px de haut — et sur
       aucun banc, qui mesurent à 900.
       On révèle seulement ce qui est RÉELLEMENT à l'écran à ce moment-là : pas
       de révélation en masse de blocs que le visiteur n'a pas encore atteints. */
    const finDePage = function () {
      const doc = document.documentElement;
      if (window.innerHeight + window.scrollY < doc.scrollHeight - 2) return;
      let reste = false;
      reveals.forEach(function (el) {
        if (el.classList.contains('in')) return;
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) { el.classList.add('in'); io.unobserve(el); }
        else reste = true;
      });
      if (!reste) window.removeEventListener('scroll', finDePage);
    };
    window.addEventListener('scroll', finDePage, { passive: true });
    window.addEventListener('resize', finDePage, { passive: true });
    finDePage();
  }

  /* ---- Counters (numeric only) ---- */
  const counters = document.querySelectorAll('[data-count]');
  function animateCount(el) {
    const target = parseInt(el.getAttribute('data-count'), 10);
    if (reduceMotion) { el.textContent = target; return; }
    /* data-count-delay : laisse la colonne finir son entree avant de compter.
       Sans ce decalage le chiffre a deja atteint sa valeur quand l'oeil arrive
       dessus, et l'animation ne sert a rien. */
    const retard = parseInt(el.getAttribute('data-count-delay'), 10) || 0;
    const dur = 1500;
    el.textContent = '0';
    window.setTimeout(function () {
      const start = performance.now();
      function tick(now) {
        const p = Math.min((now - start) / dur, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(target * eased);
        if (p < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }, retard);
  }
  if ('IntersectionObserver' in window && counters.length) {
    const cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { animateCount(e.target); cio.unobserve(e.target); } });
    }, { threshold: 0.6 });
    counters.forEach(function (c) { cio.observe(c); });
  } else { counters.forEach(animateCount); }

  /* ---- Poster / one-page lightbox ---- */
  const lightboxTriggers = document.querySelectorAll('[data-lightbox-src]');
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxViewport = lightbox ? lightbox.querySelector('.lightbox__viewport') : null;
  if (lightboxTriggers.length && lightbox && lightboxImg && lightboxViewport) {
    /* Contrôles (fermer + zoom) générés en JS → absents du HTML statique parsé.
       Lightbox fermée : tout reste sous inert + aria-hidden sur #lightbox. */
    const lightboxClose = document.createElement('button');
    lightboxClose.type = 'button';
    lightboxClose.className = 'lightbox__close';
    lightboxClose.setAttribute('aria-label', 'Fermer');
    lightboxClose.innerHTML = '&times;';
    lightbox.insertBefore(lightboxClose, lightbox.firstChild);

    const toolbar = document.createElement('div');
    toolbar.className = 'lightbox__toolbar';
    toolbar.setAttribute('aria-label', 'Contrôles de zoom');
    const zoomOut = document.createElement('button');
    zoomOut.type = 'button'; zoomOut.setAttribute('aria-label', 'Réduire le zoom'); zoomOut.textContent = '−';
    const zoomLabel = document.createElement('span'); zoomLabel.textContent = '100%';
    const zoomIn = document.createElement('button');
    zoomIn.type = 'button'; zoomIn.setAttribute('aria-label', 'Augmenter le zoom'); zoomIn.textContent = '+';
    const zoomReset = document.createElement('button');
    zoomReset.type = 'button'; zoomReset.setAttribute('aria-label', 'Réinitialiser le zoom'); zoomReset.textContent = 'Reset';
    toolbar.append(zoomOut, zoomLabel, zoomIn, zoomReset);
    const lightboxStage = lightbox.querySelector('.lightbox__stage');
    if (lightboxStage) lightboxStage.insertBefore(toolbar, lightboxStage.firstChild);

    let zoom = 1;
    let lastFocused = null;
    const minZoom = 0.75;
    const maxZoom = 2.5;

    function applyZoom() {
      lightboxImg.style.transform = 'scale(' + zoom + ')';
      lightboxImg.style.transformOrigin = 'center top';
      if (zoomLabel) zoomLabel.textContent = Math.round(zoom * 100) + '%';
      lightbox.classList.toggle('is-zoomed', zoom > 1.01);
    }

    function setZoom(nextZoom) {
      zoom = Math.max(minZoom, Math.min(maxZoom, nextZoom));
      applyZoom();
    }

    /* ---- Photos en série (V186) ----
       Un déclencheur qui porte data-lightbox-group ouvre la visionneuse en
       MODE PHOTO : la photo entière à l'écran (une affiche, elle, s'ouvre en
       pleine largeur et se fait défiler), un compteur à la place de la barre
       de zoom, deux flèches, les touches ← → et le balayage du doigt vers la
       photo voisine du même groupe. Sans groupe, rien ne change. */
    const precedent = document.createElement('button');
    precedent.type = 'button';
    precedent.className = 'lightbox__nav lightbox__nav--prev';
    precedent.setAttribute('aria-label', 'Photo précédente');
    precedent.innerHTML = '&lsaquo;';
    const suivant = document.createElement('button');
    suivant.type = 'button';
    suivant.className = 'lightbox__nav lightbox__nav--next';
    suivant.setAttribute('aria-label', 'Photo suivante');
    suivant.innerHTML = '&rsaquo;';
    const compteur = document.createElement('p');
    compteur.className = 'lightbox__count';
    compteur.id = 'lightboxCount';
    compteur.setAttribute('aria-live', 'polite');
    precedent.hidden = true;
    suivant.hidden = true;
    lightbox.append(precedent, suivant, compteur);
    const dimsAffiche = [lightboxImg.getAttribute('width'), lightboxImg.getAttribute('height')];
    let serie = [];
    let rang = 0;
    let photo = false;

    function montrer(trigger) {
      const fallback = trigger.getAttribute('data-lightbox-fallback');
      const vignette = trigger.querySelector('img');
      zoom = 1;
      lightboxImg.onerror = fallback ? function () {
        lightboxImg.onerror = null;
        lightboxImg.src = fallback;
      } : null;
      /* Le rapport de la vignette est posé AVANT le chargement : sans lui, la
         photo prendrait un instant celui de l'affiche (1148 × 1370). */
      const dims = (photo && vignette) ? [vignette.getAttribute('width'), vignette.getAttribute('height')] : dimsAffiche;
      if (dims[0] && dims[1]) {
        lightboxImg.setAttribute('width', dims[0]);
        lightboxImg.setAttribute('height', dims[1]);
      }
      /* En mode photo, la feuille CALCULE la boîte de l'image d'après ce
         rapport (--lb-r) : elle a donc sa taille avant d'être chargée. */
      if (photo && dims[0] && dims[1]) lightboxImg.style.setProperty('--lb-r', (dims[0] / dims[1]).toFixed(4));
      else lightboxImg.style.removeProperty('--lb-r');
      /* L'image porte loading="lazy" dans le HTML (inutile tant que la
         visionneuse est fermee) ; ouverte, elle n'est la que pour etre vue. */
      lightboxImg.loading = 'eager';
      lightboxImg.src = trigger.getAttribute('data-lightbox-src');
      lightboxImg.alt = trigger.getAttribute('data-lightbox-alt') || (vignette && vignette.alt) || 'Document MBC agrandi';
      lightboxViewport.scrollTop = 0;
      lightboxViewport.scrollLeft = 0;
      applyZoom();
      compteur.textContent = '';
      if (serie.length > 1) {
        const vu = document.createElement('span');
        vu.setAttribute('aria-hidden', 'true');
        vu.textContent = (rang + 1) + ' / ' + serie.length;
        const dit = document.createElement('span');
        dit.className = 'sr-only';
        dit.textContent = 'Photo ' + (rang + 1) + ' sur ' + serie.length + ' : ' + lightboxImg.alt;
        compteur.append(vu, dit);
        /* les deux voisines se chargent pendant qu'on regarde celle-ci : ← et
           le balayage vers la droite visent la précédente */
        new Image().src = serie[(rang + 1) % serie.length].getAttribute('data-lightbox-src');
        if (serie.length > 2) new Image().src = serie[(rang - 1 + serie.length) % serie.length].getAttribute('data-lightbox-src');
      }
    }

    function openLb(trigger) {
      const groupe = trigger.getAttribute('data-lightbox-group');
      photo = !!groupe;
      serie = groupe
        ? Array.prototype.filter.call(lightboxTriggers, function (t) { return t.getAttribute('data-lightbox-group') === groupe; })
        : [trigger];
      /* V197 : dans la galerie collante de #matchs, l'ordre du DOM est celui
         des colonnes (gauche, collée, droite). data-lightbox-rang, écrit par
         build-galerie-match.py, rend aux flèches l'ordre de la soirée. */
      if (serie.length > 1 && serie.every(function (t) { return t.hasAttribute('data-lightbox-rang'); })) {
        serie.sort(function (x, y) { return x.getAttribute('data-lightbox-rang') - y.getAttribute('data-lightbox-rang'); });
      }
      rang = Math.max(0, serie.indexOf(trigger));
      lightbox.classList.toggle('lightbox--photo', photo);
      lightbox.setAttribute('aria-label', trigger.getAttribute('data-lightbox-label') || 'Affiche agrandie');
      precedent.hidden = suivant.hidden = serie.length < 2;
      /* Au focus sur « Fermer », le lecteur d'écran lit le nom du dialogue puis
         sa description : « Photo 3 sur 10 : <alt> ». La région aria-live n'y
         suffit pas : remplie avant que le dialogue ne s'affiche, elle n'est pas
         annoncée à l'ouverture. */
      if (serie.length > 1) lightbox.setAttribute('aria-describedby', compteur.id);
      else lightbox.removeAttribute('aria-describedby');
      lastFocused = document.activeElement;
      montrer(trigger);
      lightbox.classList.add('show');
      lightbox.setAttribute('aria-hidden', 'false');
      lightbox.removeAttribute('inert');
      lightboxOpen = true;
      syncBodyLock();
      lightboxClose.focus({ preventScroll: true });
    }

    function aller(pas) {
      if (serie.length < 2) return;
      rang = (rang + pas + serie.length) % serie.length;
      montrer(serie[rang]);
    }

    function closeLb() {
      lightbox.classList.remove('show', 'is-zoomed');
      lightbox.setAttribute('aria-hidden', 'true');
      lightbox.setAttribute('inert', '');
      lightboxOpen = false;
      syncBodyLock();
      zoom = 1;
      applyZoom();
      /* Après avoir parcouru une série, le focus revient sur la photo qu'on
         regardait, pas sur celle qui a ouvert la visionneuse — et la bande
         défile jusqu'à elle si besoin. */
      const retour = serie.length > 1 ? serie[rang] : lastFocused;
      if (retour && typeof retour.focus === 'function') retour.focus({ preventScroll: true });
      if (serie.length > 1 && retour.scrollIntoView) retour.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    lightboxTriggers.forEach(function (trigger) {
      trigger.addEventListener('click', function () {
        openLb(trigger);
      });
      trigger.addEventListener('keydown', function (e) {
        if (trigger.tagName === 'BUTTON') return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openLb(trigger);
        }
      });
    });

    if (zoomIn) zoomIn.addEventListener('click', function () { setZoom(zoom + 0.25); });
    if (zoomOut) zoomOut.addEventListener('click', function () { setZoom(zoom - 0.25); });
    if (zoomReset) zoomReset.addEventListener('click', function () {
      setZoom(1);
      lightboxViewport.scrollTop = 0;
      lightboxViewport.scrollLeft = 0;
    });
    precedent.addEventListener('click', function () { aller(-1); });
    suivant.addEventListener('click', function () { aller(1); });
    /* Balayage du doigt : horizontal franc (plus de 50 px, et nettement plus
       que le vertical), et seulement sans zoom. */
    let x0 = null;
    let y0 = 0;
    lightbox.addEventListener('touchstart', function (e) {
      x0 = (serie.length > 1 && zoom <= 1.01 && e.touches.length === 1) ? e.touches[0].clientX : null;
      if (x0 !== null) y0 = e.touches[0].clientY;
    }, { passive: true });
    lightbox.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      const dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) aller(dx < 0 ? 1 : -1);
    }, { passive: true });
    lightboxClose.addEventListener('click', closeLb);
    /* En mode photo la scène prend toute la largeur : un clic à côté de la
       photo tombe sur elle ou sur son cadre, pas sur le fond. */
    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox || (photo && (e.target === lightboxViewport || e.target === lightboxStage))) closeLb();
    });
    document.addEventListener('keydown', function (e) {
      if (!lightbox.classList.contains('show')) return;
      if (e.key === 'Escape') closeLb();
      if (e.key === 'Tab') {
        /* seulement ce qui est affiché : les flèches d'une affiche seule et la
           barre de zoom en mode photo sont là, mais masquées */
        const focusables = Array.prototype.slice.call(lightbox.querySelectorAll('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])'))
          .filter(function (el) { return el.getClientRects().length > 0; });
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
      if (serie.length > 1 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        e.preventDefault();
        aller(e.key === 'ArrowRight' ? 1 : -1);
      }
      /* le zoom au clavier est celui des affiches : en mode photo, sa barre
         est masquée et la photo tient déjà tout l'écran */
      if (!photo && (e.key === '+' || e.key === '=') && (e.ctrlKey || e.metaKey || e.altKey)) {
        e.preventDefault();
        setZoom(zoom + 0.25);
      }
      if (!photo && e.key === '-' && (e.ctrlKey || e.metaKey || e.altKey)) {
        e.preventDefault();
        setZoom(zoom - 0.25);
      }
      if (!photo && e.key === '0' && (e.ctrlKey || e.metaKey || e.altKey)) {
        e.preventDefault();
        setZoom(1);
      }
    });
  }

  /* ---- Contact form (mailto) ---- */
  const form = document.getElementById('contactForm');
  const feedback = document.getElementById('formFeedback');
  if (form && feedback) {
    /* Le script prend la main : il coupe alors la validation native, qu'il
       remplace par la sienne (messages en francais, focus sur le champ fautif,
       annonce aux lecteurs d'ecran). Tant qu'il ne tourne pas, c'est celle du
       navigateur qui protege l'utilisateur — d'ou l'absence de novalidate dans
       le HTML. */
    form.noValidate = true;
    const nomEl = form.nom, emailEl = form.email;
    function setFieldError(el, on) {
      if (!el) return;
      if (on) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', 'formFeedback'); }
      else { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); }
    }
    /* l'erreur se lève dès que l'utilisateur corrige le champ */
    [nomEl, emailEl].forEach(function (el) {
      if (el) el.addEventListener('input', function () { setFieldError(el, false); });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const nom = form.nom.value.trim();
      const email = form.email.value.trim();
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      /* Un seul message est affiche a la fois : seul le champ qu'il CONCERNE
         doit le prendre pour description. Les deux le prenaient, si bien qu'un
         lecteur d'ecran annoncait « Email — Merci d'indiquer votre nom et
         prenom » quand les deux champs etaient vides. */
      setFieldError(nomEl, !nom);
      setFieldError(emailEl, nom && !emailOk);
      if (!nom || !emailOk) {
        feedback.textContent = !nom
          ? 'Merci d’indiquer votre nom et prénom.'
          : 'Merci d’indiquer un email valide (ex. prenom@email.com).';
        feedback.className = 'form-feedback err';
        feedback.setAttribute('role', 'alert');
        feedback.setAttribute('aria-live', 'assertive');
        const firstInvalid = !nom ? nomEl : emailEl;
        if (firstInvalid && firstInvalid.focus) firstInvalid.focus();
        return;
      }
      feedback.setAttribute('role', 'status');
      feedback.setAttribute('aria-live', 'polite');
      const subject = encodeURIComponent('Contact MBC — ' + nom);
      const body = encodeURIComponent([
        'Nom : ' + nom, 'Email : ' + email,
        'Téléphone : ' + ((form.tel && form.tel.value.trim()) || '—'),
        'Catégorie : ' + ((form.cat && form.cat.value) || '—'), '', (form.msg && form.msg.value.trim()) || ''
      ].join('\n'));
      const waHref = 'https://wa.me/262692556458?text=' + body;
      const altLinks = '<a href="' + waHref + '" target="_blank" rel="noopener">WhatsApp</a> ou par email : ' +
        '<a href="mailto:contact@mbc974.com">contact@mbc974.com</a>';

      /* Envoi réel si un endpoint (Formspree / Web3Forms) est renseigné dans data-endpoint sur le <form>.
         Tant que data-endpoint est vide, on reste sur le repli mailto ci-dessous. */
      const endpoint = (form.getAttribute('data-endpoint') || '').trim();
      if (endpoint && window.fetch) {
        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        feedback.textContent = 'Envoi en cours…';
        feedback.className = 'form-feedback';
        fetch(endpoint, { method: 'POST', body: new FormData(form), headers: { 'Accept': 'application/json' } })
          .then(function (res) {
            if (!res.ok) throw new Error('HTTP ' + res.status);
            feedback.textContent = 'Merci ! Votre demande a bien été envoyée — le club vous répond sous 48 h.';
            feedback.className = 'form-feedback ok';
            form.reset();
            /* La mesure d'audience ecoute cet evenement, et lui seul : compter
               l'evenement « submit » revenait a compter les tentatives, y
               compris celles refusees par la validation du navigateur. */
            form.dispatchEvent(new CustomEvent('mbc:contact-ok'));
          })
          .catch(function () {
            feedback.innerHTML = 'L\u2019envoi a échoué. Contactez-nous directement sur ' + altLinks + '.';
            feedback.className = 'form-feedback err';
          })
          .then(function () { if (submitBtn) submitBtn.disabled = false; });
        return;
      }

      /* Repli mailto — message honnête : l'ouverture d'une messagerie n'est pas garantie,
         on affiche donc systématiquement les alternatives directes (WhatsApp / email). */
      feedback.innerHTML = 'Votre messagerie va s\u2019ouvrir pour finaliser l\u2019envoi. ' +
        'Si elle ne s\u2019ouvre pas, contactez-nous directement sur ' + altLinks + '.';
      feedback.className = 'form-feedback ok';
      window.location.href = 'mailto:contact@mbc974.com?subject=' + subject + '&body=' + body;
    });
  }

  /* ---- Footer year ---- */
  const legal = document.querySelector('.footer__legal');
  if (legal) {
    const y = new Date().getFullYear();
    if (y > 2026) legal.textContent = legal.textContent.replace('© 2026', '© 2026–' + y);
  }

  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---- CTA majeurs : halo lumineux qui suit le curseur (desktop uniquement) ---- */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll('.btn--primary').forEach(function (btn) {
      btn.addEventListener('pointermove', function (e) {
        const r = btn.getBoundingClientRect();
        btn.style.setProperty('--bx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
        btn.style.setProperty('--by', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
      });
    });
  }

  /* ---- Cartes "spotlight" : halo qui suit le curseur (formules partenaires) ---- */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll('.pack').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
        card.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
      });
    });
  }

})();


/* ============================================================
   Roster "L'équipe MBC" — rail horizontal du staff
   ------------------------------------------------------------
   Le défilement lui-même est NATIF (overflow-x + CSS scroll-snap) : il
   fonctionne au doigt, au trackpad, à la molette shift et au clavier même
   si ce script ne s'exécute pas. On n'ajoute ici que ce que le CSS ne sait
   pas faire : le drag à la souris, les deux flèches précédent / suivant et
   la barre de progression. Aucun autoplay — l'utilisateur pilote.
   ============================================================ */
(function () {
  'use strict';
  var vp   = document.getElementById('rosterViewport');
  var bar  = document.getElementById('rosterBar');
  var prev = document.getElementById('rosterPrev');
  var next = document.getElementById('rosterNext');
  if (!vp || !bar || !prev || !next) return;

  var track = vp.querySelector('.roster__track');
  var items = track ? Array.prototype.slice.call(track.children) : [];
  if (items.length < 2) return;

  // flèches + barre restent invisibles tant que ce module n'a pas démarré
  var section = vp.closest ? vp.closest('.staff') : null;
  if (section) section.classList.add('roster-ready');

  var reduce = window.matchMedia('(prefers-reduced-motion:reduce)').matches;
  var behavior = reduce ? 'auto' : 'smooth';

  function maxScroll() { return vp.scrollWidth - vp.clientWidth; }

  // Position de défilement qui amène chaque carte au bord du rail. Mesurée au
  // pixel réel (les largeurs sont fractionnaires : calc() sur une fraction de
  // carte), sinon un multiple de « largeur + gouttière » dérive de 1 à 2 px.
  function offsets() {
    var pad = parseFloat(getComputedStyle(vp).paddingLeft) || 0;
    var origin = vp.getBoundingClientRect().left + pad;
    var sl = vp.scrollLeft;
    var max = maxScroll();
    return items.map(function (el) {
      return Math.max(0, Math.min(max, sl + (el.getBoundingClientRect().left - origin)));
    });
  }
  function nearestIndex(list) {
    var sl = vp.scrollLeft, best = 0, bd = Infinity;
    for (var i = 0; i < list.length; i++) {
      var d = Math.abs(list[i] - sl);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function goToIndex(i) {
    var list = offsets();
    i = Math.max(0, Math.min(list.length - 1, i));
    vp.scrollTo({ left: list[i], behavior: behavior });
  }

  /* ---- barre de progression + état désactivé des flèches ---- */
  var raf = null, railW = 0, thumbW = 0;

  function setDisabled(btn, state) {
    if (btn.disabled === state) return;
    // ne pas laisser le focus clavier tomber dans le vide en fin de rail
    if (state && document.activeElement === btn) {
      (btn === prev ? next : prev).focus();
    }
    btn.disabled = state;
  }

  function paint() {
    var max = maxScroll();
    // Sur grand écran les six cartes tiennent sur la ligne : il n'y a plus rien
    // à faire défiler, donc plus de raison d'afficher flèches ni barre.
    var scrollable = max > 2;
    if (section) section.classList.toggle('roster-static', !scrollable);
    var p = scrollable ? Math.min(1, Math.max(0, vp.scrollLeft / max)) : 0;
    bar.style.transform = 'translateX(' + ((railW - thumbW) * p).toFixed(1) + 'px)';
    setDisabled(prev, !scrollable || p <= 0.002);
    setDisabled(next, !scrollable || p >= 0.998);
  }

  function measure() {
    railW = bar.parentNode.clientWidth;
    // longueur du curseur = part du rail visible, avec un minimum lisible
    var ratio = vp.scrollWidth > 0 ? vp.clientWidth / vp.scrollWidth : 1;
    thumbW = Math.round(railW * Math.max(0.16, Math.min(1, ratio)));
    bar.style.width = thumbW + 'px';
    paint();
  }

  vp.addEventListener('scroll', function () {
    if (raf) return;
    raf = window.requestAnimationFrame(function () { raf = null; paint(); });
  }, { passive: true });

  /* ---- flèches + clavier ---- */
  function go(dir) { goToIndex(nearestIndex(offsets()) + dir); }
  prev.addEventListener('click', function () { go(-1); });
  next.addEventListener('click', function () { go(1); });

  vp.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    else if (e.key === 'Home') { e.preventDefault(); vp.scrollTo({ left: 0, behavior: behavior }); }
    else if (e.key === 'End') { e.preventDefault(); vp.scrollTo({ left: maxScroll(), behavior: behavior }); }
  });

  /* ---- drag à la souris (le tactile garde le scroll natif, plus fluide) ---- */
  var dragging = false, moved = false, startX = 0, startLeft = 0, pid = null;

  vp.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    if (maxScroll() < 1) return;
    dragging = true; moved = false;
    startX = e.clientX; startLeft = vp.scrollLeft; pid = e.pointerId;
    vp.classList.add('is-dragging');
  });

  vp.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    var dx = e.clientX - startX;
    if (!moved) {
      if (Math.abs(dx) < 3) return;   // simple clic : on ne détourne rien
      moved = true;
      try { vp.setPointerCapture(pid); } catch (err) {}
    }
    e.preventDefault();
    vp.scrollLeft = startLeft - dx;
  });

  function endDrag() {
    if (!dragging) return;
    dragging = false;
    vp.classList.remove('is-dragging');
    if (pid !== null) { try { vp.releasePointerCapture(pid); } catch (err) {} pid = null; }
    if (!moved) return;
    // le snap CSS vient d'être réactivé : on cale nous-mêmes sur la carte la
    // plus proche pour que l'arrêt soit net plutôt que subi.
    goToIndex(nearestIndex(offsets()));
  }
  vp.addEventListener('pointerup', endDrag);
  vp.addEventListener('pointercancel', endDrag);
  vp.addEventListener('lostpointercapture', endDrag);
  // pas de fantôme de drag natif sur les portraits
  vp.addEventListener('dragstart', function (e) { e.preventDefault(); });

  /* ---- mesures ---- */
  if ('ResizeObserver' in window) {
    new ResizeObserver(function () { measure(); }).observe(vp);
  } else {
    window.addEventListener('resize', measure);
  }
  window.addEventListener('load', measure);
  measure();
})();

/* ============================================================
   Spotlight glow MBC autour des cartes (adaptation native de
   spotlight-card) : le liseré suit le curseur dans la carte survolée.
   ============================================================ */
(function () {
  'use strict';
  if (window.matchMedia('(hover:none)').matches) return;
  // Tous les éléments rectangulaires qui reçoivent le liseré lumineux.
  /* .pack et .visi ne vivent que sur la page sponsors, qui ne charge pas ce
     fichier : ils ne coutent rien ici et documentent l'intention. En
     revanche .hero-offer, .tarifs, .cal-venue, .solidaire et .social-card
     ont ete retires du site — les citer laissait croire a des composants
     qui n'existent plus. */
  var SEL = '.adh-bento__card,.cat,.visi,' +
            '.contact-form,.contact-info,.pack,.p-pillar,' +
            '.team__photo,.sponsor-card,.btn--ghost';
  var targets = Array.prototype.slice.call(document.querySelectorAll(SEL));
  if (!targets.length) return;
  // glow = élément enfant injecté (pas de pseudo -> aucun conflit, marche partout)
  targets.forEach(function (el) {
    if (el.querySelector(':scope > .spotglow__fx')) return;
    el.classList.add('spotglow');
    var fx = document.createElement('i');
    fx.className = 'spotglow__fx';
    fx.setAttribute('aria-hidden', 'true');
    el.appendChild(fx);
  });

  // Un seul handler délégué (rAF) : éclaire l'élément bordé sous le curseur.
  var raf = null, cx = 0, cy = 0, src = null;
  document.addEventListener('pointermove', function (e) {
    cx = e.clientX; cy = e.clientY; src = e.target;
    if (raf) return;
    raf = window.requestAnimationFrame(function () {
      raf = null;
      var el = (src && src.closest) ? src.closest('.spotglow') : null;
      if (!el) return;
      var r = el.getBoundingClientRect();
      if (!r.width) return;
      el.style.setProperty('--smx', (cx - r.left).toFixed(0) + 'px');
      el.style.setProperty('--smy', (cy - r.top).toFixed(0) + 'px');
      el.style.setProperty('--smxp', Math.max(0, Math.min(1, (cx - r.left) / r.width)).toFixed(3));
    });
  }, { passive: true });
})();

/* ============================================================
   Mesure d'audience
   ============================================================
   Les evenements GA4 vivent dans consent.js, charge sur TOUTES les pages
   (celui-ci ne l'est que sur la home et adhesion.html). Un seul ecouteur
   delegue y suffit, et il ne lit que des URL de destination.
   Le formulaire de contact fait exception : lui seul sait s'il a REUSSI,
   il emet donc « mbc:contact-ok » et consent.js n'a rien a deviner. */

/* ============================================================
   PWA — enregistrement du service worker (/sw.js).
   Rend le site installable sur l'écran d'accueil + consultable
   hors-ligne. Silencieux : aucune erreur visible si indisponible.
   ============================================================ */
(function () {
  'use strict';
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js').catch(function () {});
  });
})();

/* ============================================================
   Micro-parallaxe du mot de fond « KARTIÉ » (section quartier).
   Relative à la traversée de la SECTION, pas au scrollY global :
   l'amplitude reste bornée à ±12 px quelle que soit la hauteur
   de la page. Désactivée au clavier/réduction de mouvement et
   sous 900 px de large.
   ============================================================ */
(function () {
  var word = document.querySelector('.lp-word');
  if (!word) return;
  var section = word.closest('.local-proof');
  if (!section) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!window.matchMedia('(min-width: 900px)').matches) return;

  var AMPLITUDE = 12;   /* soit 24 px sur toute la traversee */
  var ticking = false;
  var visible = false;

  function update() {
    var r = section.getBoundingClientRect();
    var span = r.height + window.innerHeight;
    if (span > 0) {
      /* -1 quand la section arrive par le bas, +1 quand elle sort par le haut */
      var p = 1 - ((r.bottom) / span) * 2;
      if (p < -1) p = -1; else if (p > 1) p = 1;
      word.style.setProperty('--lp-shift', (p * AMPLITUDE).toFixed(1) + 'px');
    }
    ticking = false;
  }
  function onScroll() {
    if (!visible || ticking) return;
    ticking = true;
    window.requestAnimationFrame(update);
  }
  /* on ne calcule que si la section est a l'ecran */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) update();
    }, { rootMargin: '120px' }).observe(section);
  } else {
    visible = true;
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
})();

/* ============================================================
   Selecteur d'age
   ------------------------------------------------------------
   Les six panneaux sont dans le HTML : sans JS, le premier est
   ouvert et les autres restent lisibles. Le script ne fait que
   basculer l'affichage, avec la navigation clavier attendue
   d'un groupe d'onglets (fleches, Home, Fin).
   ============================================================ */
(function () {
  var box = document.getElementById('age-selector');
  if (!box) return;
  var tabs = [].slice.call(box.querySelectorAll('.age__tab'));
  var panels = [].slice.call(box.querySelectorAll('.age__panel'));
  if (!tabs.length || tabs.length !== panels.length) return;

  tabs.forEach(function (t, i) { t.setAttribute('tabindex', i === 0 ? '0' : '-1'); });

  function show(i, focus) {
    tabs.forEach(function (t, k) {
      var on = k === i;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.setAttribute('tabindex', on ? '0' : '-1');
      panels[k].hidden = !on;
      panels[k].classList.toggle('is-on', on);
    });
    if (focus) tabs[i].focus();
  }

  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { show(i); });
    t.addEventListener('keydown', function (e) {
      var k = e.key, n = null;
      if (k === 'ArrowRight' || k === 'ArrowDown') n = (i + 1) % tabs.length;
      else if (k === 'ArrowLeft' || k === 'ArrowUp') n = (i - 1 + tabs.length) % tabs.length;
      else if (k === 'Home') n = 0;
      else if (k === 'End') n = tabs.length - 1;
      if (n === null) return;
      e.preventDefault();
      show(n, true);
    });
  });
})();

/* ============================================================
   Carte : injection a la demande
   ------------------------------------------------------------
   L'iframe Google Maps n'est creee qu'au clic sur la facade.
   Avant : ~700 Ko de scripts tiers et des cookies Google poses
   a chaque visite pour une carte que peu de gens manipulent.
   ============================================================ */
(function () {
  var f = document.getElementById('mapFacade');
  if (!f) return;
  f.addEventListener('click', function () {
    var url = f.getAttribute('data-embed');
    if (!url) return;
    var wrap = f.parentNode;
    var fr = document.createElement('iframe');
    fr.title = 'Carte — Gymnase de La Montagne, Saint-Denis, La Réunion';
    fr.src = url;
    fr.loading = 'lazy';
    fr.referrerPolicy = 'no-referrer-when-downgrade';
    fr.setAttribute('allowfullscreen', '');
    fr.setAttribute('sandbox',
      'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms');
    wrap.classList.add('is-loaded');
    f.replaceWith(fr);
    try { fr.focus(); } catch (e) {}
  }, { once: true });
})();

/* ============================================================
   Vidéo tierce : injection à la demande (V183)
   ------------------------------------------------------------
   Même principe que la carte, pour le reportage de Réunion la 1ère
   repris dans les actualités : le lecteur Facebook n'est créé qu'au
   clic sur la façade (.vid-facade, écrite par build-actus.py).
   Chargé d'office, il pèse plus d'un mégaoctet de scripts tiers et
   dépose ses cookies avant tout geste du visiteur — ce que la page
   de confidentialité promet de ne pas faire. La largeur du lecteur
   est mesurée au clic : le plugin de Facebook cadre la vidéo sur ce
   paramètre, pas sur la taille de l'iframe.
   ============================================================ */
(function () {
  var facades = document.querySelectorAll('.vid-facade[data-embed]');
  if (!facades.length) return;
  Array.prototype.forEach.call(facades, function (f) {
    f.addEventListener('click', function () {
      var url = f.getAttribute('data-embed');
      if (!url) return;
      var wrap = f.parentNode;
      var w = Math.max(220, Math.round(wrap.getBoundingClientRect().width || f.offsetWidth || 560));
      var fr = document.createElement('iframe');
      fr.title = f.getAttribute('data-titre') || 'Vidéo';
      fr.src = url + (url.indexOf('?') > -1 ? '&' : '?') + 'width=' + w + '&autoplay=true';
      fr.referrerPolicy = 'strict-origin-when-cross-origin';
      fr.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; web-share; fullscreen');
      fr.setAttribute('allowfullscreen', '');
      fr.setAttribute('scrolling', 'no');
      fr.setAttribute('sandbox',
        'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation');
      wrap.classList.add('is-loaded');
      f.replaceWith(fr);
      try { fr.focus(); } catch (e) {}
    }, { once: true });
  });
})();

/* ============================================================
   L'heure de La Réunion, pour tout le monde
   ------------------------------------------------------------
   Trois modules de ce fichier décidaient qu'une rencontre était
   passée avec un `new Date('2026-09-11T20:30:00')` — une chaîne
   SANS fuseau, que le navigateur lit donc dans le fuseau du
   VISITEUR. Depuis Paris la rencontre restait « à venir » deux
   heures après le coup de sifflet final ; depuis Tokyo elle
   basculait au passé cinq heures trop tôt. Le gymnase, lui, est
   à La Montagne : l'instant doit être le même partout.

   Les blocs générés publient désormais l'instant complet, suffixé
   +04:00 (data-debut / data-fin sur les lignes du calendrier,
   data-fin sur le bandeau du prochain match). MBC.instant() le
   lit tel quel ; il sait aussi retomber sur une date seule, pour
   un HTML qui n'aurait pas encore été régénéré.

   +04:00 est écrit en dur, et c'est volontaire : La Réunion n'a
   pas d'heure d'été. Cette valeur ne bouge jamais.
   ============================================================ */
window.MBC = window.MBC || {};
MBC.FUSEAU = '+04:00';

MBC.instant = function (iso, heureDefaut) {
  if (!iso) return null;
  var s = String(iso);
  if (!/[+-]\d{2}:\d{2}$|Z$/.test(s)) {
    s = (s.length > 10 ? s : s + 'T' + (heureDefaut || '00:00') + ':00') + MBC.FUSEAU;
  }
  var d = new Date(s);
  return isNaN(d) ? null : d;
};

/* « C'est ce soir » disait vrai pour les seniors (20h30), pas pour les
   U13 : leur rencontre de 10h30 s'annonçait « ce soir » le dimanche
   matin. Le moment se lit sur l'heure de La Réunion du coup d'envoi. */
MBC.cestLeJour = function (debut) {
  var h = debut ? (debut.getUTCHours() + 4) % 24 : 20;
  return h < 12 ? 'C’est ce matin' : h < 18 ? 'C’est cet après-midi' : 'C’est ce soir';
};

/* « 20h30 » tel qu'il est écrit dans la ligne -> « 20:30 ».
   Sert de repli quand data-debut manque : l'heure lue dans la page
   vaut toujours mieux qu'une heure inventée dans le script — c'est
   exactement l'erreur que faisait le bandeau du Match Center, qui
   annonçait « 20h30 » en dur pendant que la ligne juste en dessous
   affichait l'horaire réel lu dans le PDF de la ligue. */
MBC.heureDe = function (racine) {
  var e = racine && racine.querySelector('.mx-h');
  var t = e ? e.textContent.trim() : '';
  return /^\d{1,2}\s*h\s*\d{0,2}$/.test(t)
    ? t.replace(/\s/g, '').replace('h', ':').replace(/:$/, ':00').replace(/^(\d):/, '0$1:')
    : null;
};

/* « vendredi 18 septembre 2026 », toujours lu à l'heure de La Réunion.
   Sans timeZone, un visiteur à Tokyo verrait « samedi 19 » pour un match
   du vendredi soir : le jour affiché aurait changé avec le fuseau. */
MBC.dateLongue = function (d, avecAnnee) {
  var o = { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Indian/Reunion' };
  if (avecAnnee) o.year = 'numeric';
  var t;
  try { t = d.toLocaleDateString('fr-FR', o); }
  catch (e) {
    try { t = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); }
    catch (e2) { return ''; }
  }
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/* ============================================================
   Le bandeau « prochain match » sous le hero : il se périme,
   et il se ré-arme
   ------------------------------------------------------------
   Ce bandeau est écrit par .claude/build-matchs.py. Il était le
   SEUL des trois blocs « prochain match » de la page à n'avoir
   aucune date de péremption — le scoreboard plus bas en portait
   une depuis toujours. Or c'est lui qu'on voit en premier, juste
   sous le hero : le 12 septembre au matin, il aurait encore
   annoncé « Prochain match · J1 · vendredi 11 septembre », et ce
   jusqu'à la prochaine publication du site.

   Il ne se contente pas de disparaître : disparaître laisserait
   la home sans aucune annonce de rencontre. Il se reconstruit à
   partir de la ligne suivante du calendrier, plus bas dans la
   même page.

   RIEN N'EST INVENTÉ ICI. L'écusson est cloné de cette ligne, le
   nom court, l'heure, le lieu, le lien et « entrée libre » en
   sont lus — ce sont les attributs que le générateur y publie
   exprès. Si une seule de ces pièces manque, on se rabat sur
   l'effacement : un bandeau muet vaut mieux qu'un bandeau faux.
   ============================================================ */
(function () {
  var band = document.getElementById('nxBand');
  if (!band) return;

  /* Au chargement, puis à chaque minute (« mbc:minute », émis par le bloc
     V181) : page laissée ouverte, le bandeau annonçait encore la J2 une
     heure après le coup de sifflet final, pendant que le Match Center, plus
     bas, était déjà passé à la J3. */
  function verifier() {
    var fin = MBC.instant(band.getAttribute('data-fin'));
    if (!fin) return;                    // pas d'instant publié : on ne touche à rien
    if (fin >= new Date()) return;       // la rencontre annoncée n'est pas encore finie
    if (!rearmer()) band.hidden = true;
  }
  verifier();
  document.addEventListener('mbc:minute', verifier);

  /* Le libellé d'un camp, débarrassé de son écusson. */
  function libelle(span) {
    var c = span.cloneNode(true), cr = c.querySelector('.nx__crest');
    if (cr && cr.parentNode) cr.parentNode.removeChild(cr);
    return c.textContent.trim();
  }

  function estMbc(n) {
    var i = n && n.querySelector('img');
    return !!(i && /mbc-logo/.test(i.getAttribute('src') || ''));
  }

  function rearmer() {
    var maintenant = new Date();
    var rows = document.querySelectorAll('.mx-list .mx-row[data-date]');
    var row = null;
    for (var i = 0; i < rows.length; i++) {
      var f = MBC.instant(rows[i].getAttribute('data-fin')) ||
              MBC.instant(rows[i].getAttribute('data-date'), '23:59');
      if (f && f >= maintenant) { row = rows[i]; break; }
    }
    if (!row) return false;            // la phase est terminée : plus rien à annoncer

    var debut = MBC.instant(row.getAttribute('data-debut')) ||
                MBC.instant(row.getAttribute('data-date'), MBC.heureDe(row));
    var journee = row.querySelector('.mx-j');
    var crests = row.querySelectorAll('.mx-duel .mx-crest');
    var heure = row.querySelector('.mx-h');
    var lieu = row.querySelector('.mx-lieu');
    var fiche = row.querySelector('.mx-fiche');
    var court = row.getAttribute('data-court');
    var dom = row.classList.contains('mx-row--dom');

    var spanClub = band.querySelector('.nx__club');
    var spanOpp = band.querySelector('.nx__opp');
    var eyebrow = band.querySelector('.nx__eyebrow');
    var temps = band.querySelector('.nx__meta time');
    var ou = band.querySelector('.nx__ou');
    var cta = band.querySelector('.nx__a .btn');

    if (!debut || !journee || crests.length < 2 || !heure || !lieu || !fiche ||
        !court || !spanClub || !spanOpp || !eyebrow || !temps || !ou || !cta) return false;

    // Le nom du club tel que CETTE page l'écrit, relevé avant de rien changer.
    var nomMbc = estMbc(spanClub) ? libelle(spanClub)
               : (estMbc(spanOpp) ? libelle(spanOpp) : 'MBC');

    /* Les deux écussons de la ligne sont déjà dans l'ordre d'affichage :
       le club qui reçoit est nommé en premier. On peut donc les recopier
       tels quels, sans avoir à décider qui va à gauche. */
    function poser(span, crest, nom) {
      var cible = span.querySelector('.nx__crest');
      var img = crest.querySelector('img');
      if (cible) {
        while (cible.firstChild) cible.removeChild(cible.firstChild);
        if (img) {
          var c = img.cloneNode(true);
          c.setAttribute('sizes', '40px');   // le crest du bandeau, pas celui de la ligne
          cible.appendChild(c);
        }
      }
      // le libellé est le dernier nœud texte du camp
      var n = span.lastChild;
      while (n && n.nodeType !== 3) n = n.previousSibling;
      if (n) n.nodeValue = nom;
      else span.appendChild(document.createTextNode(nom));
    }

    poser(spanClub, crests[0], dom ? nomMbc : court);
    poser(spanOpp, crests[1], dom ? court : nomMbc);

    var nEye = eyebrow.lastChild;
    while (nEye && nEye.nodeType !== 3) nEye = nEye.previousSibling;
    if (nEye) nEye.nodeValue = journee.textContent.trim();

    /* Les instants du bandeau suivent la rencontre qu'il annonce. Sans cela,
       le compte a rebours continuait de lire ceux de la rencontre PRECEDENTE,
       les trouvait passes, et se masquait — le bandeau annoncait J2 sans
       jamais dire dans combien de temps. */
    band.setAttribute('data-debut', row.getAttribute('data-debut') || '');
    band.setAttribute('data-fin', row.getAttribute('data-fin') || '');
    temps.setAttribute('datetime', row.getAttribute('data-debut') || '');
    var sep = temps.querySelector('i');
    while (temps.firstChild) temps.removeChild(temps.firstChild);
    temps.appendChild(document.createTextNode(MBC.dateLongue(debut, true) + ' '));
    if (sep) temps.appendChild(sep);
    temps.appendChild(document.createTextNode(' ' + heure.textContent.trim()));

    ou.textContent = lieu.textContent.trim();
    cta.setAttribute('href', fiche.getAttribute('href'));

    var libre = band.querySelector('.nx__libre');
    if (libre) libre.hidden = !row.getAttribute('data-libre');
    // L'itinéraire ne vaut que pour une rencontre dont on connaît la salle.
    var itin = band.querySelector('.nx__second');
    if (itin) itin.hidden = !dom;

    band.hidden = false;
    return true;
  }
})();

/* ============================================================
   La formule choisie arrive AVEC le visiteur
   ------------------------------------------------------------
   Les dix boutons de la page partenaire menaient tous au même
   formulaire vide : le club recevait « Partenariat / Sponsoring »
   sans savoir laquelle des quatre formules avait été cliquée, et
   devait redemander. Chaque carte passe désormais son nom dans
   ?formule=… ; on présélectionne la bonne ligne du menu et on
   amorce le message.

   Ce paramètre ne contient qu'un nom de formule — jamais une
   donnée personnelle. L'URL d'un formulaire n'est pas un endroit
   où faire transiter autre chose.
   ============================================================ */
(function () {
  var form = document.getElementById('contactForm');
  if (!form) return;
  var p;
  try { p = new URLSearchParams(location.search).get('formule'); }
  catch (e) { return; }
  if (!p) return;
  p = p.slice(0, 40);

  var sel = form.cat;
  if (sel && sel.options) {
    for (var i = 0; i < sel.options.length; i++) {
      if (/partenariat/i.test(sel.options[i].text)) { sel.selectedIndex = i; break; }
    }
  }
  var msg = form.msg;
  if (msg && !msg.value) {
    msg.value = 'Bonjour, je souhaite en savoir plus sur la formule ' + p + '.';
  }
  /* On ne vole pas le focus : le visiteur vient de cliquer sur un lien
     d'ancre, c'est le titre de la section qu'il doit voir arriver. Le
     champ pré-rempli se découvre en descendant. */
})();

/* ============================================================
   « Cette semaine » : on marque le jour même
   ------------------------------------------------------------
   Le bloc liste la semaine entière, écrite par le générateur.
   Le script n'AJOUTE qu'un repère : sans lui, la semaine reste
   entièrement lisible — même règle que le sélecteur d'âge, où
   le script retire `hidden` mais ne l'ajoute jamais.

   Le jour est celui de La Réunion, pas celui du visiteur. Un
   supporter en métropole qui ouvre le site le vendredi à 21h
   est déjà samedi à La Montagne : c'est le samedi du club qu'il
   doit voir marqué, pas son vendredi à lui.
   ============================================================ */
(function () {
  var bloc = document.querySelector('.cw');
  if (!bloc) return;
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

  /* L'heure de La Réunion, en minutes depuis minuit, et son jour.
     Tout part d'ici : jamais `new Date().getHours()`, qui donnerait l'heure
     de l'ordinateur du visiteur. Un parent en métropole qui ouvre le site à
     18h un mercredi est déjà à 20h à La Montagne — c'est le créneau de
     20h30 qui le concerne, pas celui de 19h. */
  function maintenant() {
    var j, min;
    try {
      var iso = new Date().toLocaleDateString('en-CA', { timeZone: 'Indian/Reunion' });
      var hm = new Date().toLocaleTimeString('en-GB', {
        timeZone: 'Indian/Reunion', hour12: false,
        hour: '2-digit', minute: '2-digit'
      });
      j = JOURS[new Date(iso + 'T12:00:00Z').getUTCDay()];
      min = parseInt(hm.slice(0, 2), 10) * 60 + parseInt(hm.slice(3, 5), 10);
    } catch (e) {
      var d = new Date();
      j = JOURS[d.getDay()];
      min = d.getHours() * 60 + d.getMinutes();
      iso = null;
    }
    return { jour: j, minutes: min, iso: iso };
  }

  /* Un créneau « Match à domicile » est une RÉSERVATION de salle, pas un
     match : il revient chaque semaine, qu'il y ait une réception ou non. Le
     marquer « En cours » un vendredi de déplacement — ou le dimanche 27/09/2026,
     quand les U13 jouaient au Gymnase de Bras-Fusil — envoyait des parents au
     Gymnase de La Montagne pour rien. On ne l'éclaire donc que si la page
     porte ce jour-là une réception de l'équipe concernée : une ligne du
     calendrier (.mx-row--dom), la carte « Prochain match » marquée Domicile,
     ou une rencontre des listes du Match Center (.mc-i--dom), U13 comprises.
     Sans date lisible, on s'abstient. */
  function receptionCeJour(s, iso) {
    if (!s.classList.contains('cw__s--match')) return true;
    if (!iso) return false;
    var cats = (s.querySelector('.cw__c') || {}).textContent || '';
    var sel = [];
    if (/Seniors/.test(cats)) {
      sel.push('.mx-row--dom[data-date="' + iso + '"]',
               '.mc-next[data-debut^="' + iso + '"] .mc-tag--dom',
               '.mc-i--dom:not([data-equipe])[data-debut^="' + iso + '"]');
    }
    if (/U13/.test(cats)) sel.push('.mc-i--dom[data-equipe="u13"][data-debut^="' + iso + '"]');
    return sel.length > 0 && !!document.querySelector(sel.join(','));
  }

  /* « 17:30 » -> 1050. Rend null si l'attribut manque ou n'a pas cette forme :
     un créneau qu'on ne sait pas lire ne doit pas être déclaré en cours. */
  function enMinutes(t) {
    var m = /^(\d{1,2}):(\d{2})$/.exec((t && t.getAttribute('datetime')) || '');
    return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null;
  }

  function poser() {
    var now = maintenant();
    bloc.querySelectorAll('.cw__j').forEach(function (li) {
      li.classList.remove('is-today');
      li.removeAttribute('aria-current');
    });
    bloc.querySelectorAll('.cw__s').forEach(function (s) {
      s.classList.remove('is-live', 'is-next');
      var b = s.querySelector('.cw__etat');
      if (b) b.remove();
    });

    var jourLi = bloc.querySelector('.cw__j[data-jour="' + now.jour + '"]');
    if (!jourLi) return;
    jourLi.classList.add('is-today');
    /* La couleur ne suffit pas : le jour est aussi annoncé. Le mot
       « aujourd'hui » est par ailleurs écrit en CSS pour l'œil. */
    jourLi.setAttribute('aria-current', 'date');

    var suivant = null, suivantDebut = Infinity;
    jourLi.querySelectorAll('.cw__s').forEach(function (s) {
      var t = s.querySelectorAll('.cw__h time');
      var d = enMinutes(t[0]), f = enMinutes(t[1]);
      if (d === null || f === null) return;
      if (!receptionCeJour(s, now.iso)) return;
      if (now.minutes >= d && now.minutes < f) {
        s.classList.add('is-live');
        etiquette(s, 'En cours');
      } else if (d > now.minutes && d < suivantDebut) {
        suivant = s; suivantDebut = d;
      }
    });
    /* Le prochain créneau n'est mis en avant que s'il n'y a rien en cours :
       deux repères forts en même temps n'en font plus aucun. */
    if (suivant && !jourLi.querySelector('.is-live')) {
      suivant.classList.add('is-next');
      etiquette(suivant, 'À suivre');
    }
  }

  /* Un vrai élément de texte, pas un ::before : c'est ce que lit un lecteur
     d'écran, et c'est ce qui reste si les styles ne chargent pas. */
  function etiquette(s, mot) {
    var b = document.createElement('span');
    b.className = 'cw__etat';
    b.textContent = mot;
    var h = s.querySelector('.cw__h');
    if (h && h.parentNode) h.parentNode.insertBefore(b, h.nextSibling);
    else s.appendChild(b);
  }

  poser();
  /* Une minute suffit : les créneaux durent une heure et demie. Sans cela,
     un onglet laissé ouvert le mercredi soir montrerait « en cours » sur un
     entraînement terminé depuis longtemps. */
  setInterval(poser, 60000);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') poser();
  });
})();

/* ============================================================
   Le compte à rebours du prochain match
   ------------------------------------------------------------
   Il vivait dans le scoreboard écrit à la main, retiré le
   09/09/2026 : c'était le troisième bloc de la page à annoncer
   la même rencontre. Il s'attache désormais au bandeau généré,
   et lit `data-debut` / `data-fin` — donc l'instant absolu,
   fuseau de La Réunion compris.

   Trois garde-fous, parce qu'un compteur faux est pire que pas
   de compteur :
     - au-delà de 60 jours il ne s'affiche pas ; personne ne
       compte huit mois ;
     - dès que l'écart devient négatif il se retire et
       l'intervalle s'arrête ;
     - il se rafraîchit à la minute, pas à la seconde : aucun
       coût perceptible, et rien qui clignote dans l'œil.
   ============================================================ */
(function () {
  var band = document.getElementById('nxBand');
  var cd = document.getElementById('nxCountdown');
  if (!band || !cd) return;

  var coup = MBC.instant(band.getAttribute('data-debut'));
  var fin = MBC.instant(band.getAttribute('data-fin'));
  if (!coup || !fin) return;

  var MIN = 6e4, H = 36e5, J = 864e5;
  var timer = null;

  function unite(v, lib) {
    return '<span class="nx__cd-u"><span class="nx__cd-n">' +
      (v < 10 ? '0' : '') + v + '</span><span class="nx__cd-s">' + lib + '</span></span>';
  }

  function rendre() {
    /* Le bandeau a pu se ré-armer sur la rencontre suivante : on relit
       l'attribut à chaque passage plutôt que de garder la valeur du départ. */
    var d = MBC.instant(band.getAttribute('data-debut'));
    var f = MBC.instant(band.getAttribute('data-fin'));
    if (!d || !f) { cd.hidden = true; return; }
    var maintenant = new Date();
    var reste = d - maintenant;

    /* La dernière minute compte déjà comme « ce soir » : avant, le décompte
       affichait « 00 jour 00 h 00 min » pendant soixante secondes. */
    if (reste < MIN) {
      cd.className = 'nx__cd nx__cd--soir';
      cd.textContent = maintenant <= f ? MBC.cestLeJour(d) : '';
      cd.hidden = maintenant > f;
      if (timer) { clearInterval(timer); timer = null; }
      return;
    }
    if (reste > 60 * J) {
      cd.hidden = true;
      if (timer) { clearInterval(timer); timer = null; }
      return;
    }
    var j = Math.floor(reste / J);
    var h = Math.floor((reste % J) / H);
    var m = Math.floor((reste % H) / MIN);
    /* Pas de separateur entre les trois groupes : « jour », « h » et
       « min » les distinguent deja. Un point median de plus ne separait
       rien — il flottait entre deux chiffres et se lisait comme une scorie. */
    cd.className = 'nx__cd';
    cd.innerHTML = '<span class="nx__cd-lab">Coup d’envoi dans</span>' +
      '<span class="nx__cd-val">' + unite(j, j > 1 ? 'jours' : 'jour') +
      unite(h, 'h') + unite(m, 'min') + '</span>';
    cd.hidden = false;
  }

  rendre();
  timer = setInterval(rendre, MIN);
  /* Le bandeau peut se ré-armer page ouverte (« mbc:minute ») : le décompte
     repart alors sur la rencontre suivante. */
  document.addEventListener('mbc:minute', rendre);
  /* Même règle que le rotateur du hero : rien ne tourne dans le vide quand
     l'onglet est en arrière-plan. */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (timer) { clearInterval(timer); timer = null; }
    } else if (!timer) {
      rendre();
      if (!cd.hidden) timer = setInterval(rendre, MIN);
    }
  });
})();

/* ============================================================
   Ancre dans un volet replie
   ------------------------------------------------------------
   La refonte replie ce qui n'a pas a s'imposer : les huit
   categories, les sept rencontres, la FAQ. Or ces blocs portent
   des ancres citees ailleurs — /#match-2026-10-02 a ete l'URL
   canonique d'une rencontre dans le JSON-LD (une rencontre
   redatee la garde, en alias sur son <time>), /#faq est en pied
   de page. Sans ceci, le lien menerait a un bloc ferme.
   On ouvre donc chaque volet ancetre de la cible, puis on
   recale le defilement (le contenu vient de changer de hauteur).
   ============================================================ */
(function () {
  function ouvrir(hash) {
    if (!hash || hash.length < 2) return;
    var cible;
    try { cible = document.getElementById(decodeURIComponent(hash.slice(1))); }
    catch (e) { return; }
    if (!cible) return;

    var n = cible;
    while (n && n !== document.body) {
      if (n.tagName === 'DETAILS' && !n.open) n.open = true;
      n = n.parentNode;
    }
    /* Recaler sur QUATRE images, et pour toute ancre — pas seulement dans
       un volet replié. Les sections sont en content-visibility:auto : tant
       qu'elles n'ont pas été peintes, elles ont une hauteur de
       substitution, et le saut du navigateur tombait 1 000 à 2 500 px trop
       haut (/#matchs atterrissait dans les catégories). Chaque passage
       rapproche la cible de sa vraie place. 'instant' : sinon le
       défilement doux de <html> rendrait l'appel asynchrone. */
    var k = 0;
    (function recaler() {
      cible.scrollIntoView({ block: 'start', behavior: 'instant' });
      if (++k < 4) requestAnimationFrame(recaler);
    })();
  }

  ouvrir(location.hash);
  window.addEventListener('hashchange', function () { ouvrir(location.hash); });
  /* Une dernière fois au chargement complet (polices, images) — sauf si le
     visiteur a déjà pris la main : on ne le ramène pas en arrière. */
  var aBouge = false;
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (t) {
    window.addEventListener(t, function () { aBouge = true; }, { passive: true, once: true });
  });
  window.addEventListener('load', function () { if (!aBouge) ouvrir(location.hash); });
})();

/* ============================================================
   Calendrier des matchs : repère la prochaine rencontre et
   atténue celles déjà jouées. Les dates restent en dur dans le
   HTML (site statique, aucune source dynamique) : le script ne
   fait que les situer par rapport à aujourd'hui.
   ============================================================ */
(function () {
  var list = document.querySelector('.mx-list');
  if (!list) return;
  var rows = Array.prototype.slice.call(list.querySelectorAll('.mx-row[data-date]'));
  if (!rows.length) return;

  var maintenant = new Date();

  /* Situer une liste d'elements dates : passes attenues, premier a venir
     marque. Le ruban de saison et l'accordeon publient les MEMES attributs
     data-debut / data-fin, poses par les memes generateurs : ils se datent
     donc avec ce code-ci, pas avec une copie. */
  function situer(elements) {
    var premier = null;
    elements.forEach(function (row) {
      row.classList.remove('is-past', 'is-next');
      /* L'instant publié par le générateur (fuseau +04:00 compris). Le repli
         relit la ligne elle-même plutôt que de supposer 20h30 : c'est l'heure
         imprimée dans le PDF de la ligue qui fait foi, pas une habitude. */
      var debut = MBC.instant(row.getAttribute('data-debut')) ||
                  MBC.instant(row.getAttribute('data-date'), MBC.heureDe(row) || '20:30');
      var fin = MBC.instant(row.getAttribute('data-fin')) ||
                MBC.instant(row.getAttribute('data-date'), '23:59');
      if (!debut || !fin) return;
      /* Au coup de sifflet FINAL, pas à minuit : c'est la règle que suit déjà
         le générateur (voir MAINTENANCE.md § 1 ter). Un supporter qui ouvre le
         site à 20h45 un vendredi voit la rencontre en cours comme « à venir ». */
      if (fin < maintenant) {
        row.classList.add('is-past');
      } else if (!premier) {
        premier = { row: row, date: debut };
      }
    });
    if (premier) premier.row.classList.add('is-next');
    return premier;
  }

  /* Au chargement, puis à chaque minute (« mbc:minute », bloc V181) : une
     rencontre qui se termine page ouverte passe au passé, et la suivante
     prend le repère — comme dans le Match Center juste au-dessus. */
  function marquer() {
    maintenant = new Date();
    var next = situer(rows);
    situer(Array.prototype.slice.call(
      document.querySelectorAll('.msn .msn__i[data-date]')));

    var bandeau = document.getElementById('mxNext');
    if (!bandeau) return;
    if (!next) { bandeau.hidden = true; return; }
    // le nom seul : .mx-opp porte aussi le sigle, masque en CSS mais bien
    // present dans le textContent (on lisait « Sainte-SuzanneBC2S »)
    var opp = next.row.querySelector('.mx-opp__n');
    var dom = next.row.classList.contains('mx-row--dom');
    var lieu = next.row.querySelector('.mx-lieu');
    /* L'heure vient de la LIGNE, pas d'une constante. « 20h30 » était écrit en
       dur ici alors que la ligne juste en dessous affiche l'horaire réel lu
       dans le PDF de la ligue : à la première dérogation, la bannière et la
       ligne se seraient contredites dans le même bloc. */
    var heure = next.row.querySelector('.mx-h');
    var fmt = MBC.dateLongue(next.date) || next.row.getAttribute('data-date');

    /* Construit par nœuds et non par innerHTML : le nom de l'adversaire faisait
       un aller-retour textContent -> innerHTML, ce qui réinterprétait comme du
       balisage tout caractère « & » ou « < » d'un nom de club. */
    bandeau.textContent = 'Prochaine rencontre — ';
    var b = document.createElement('b');
    b.textContent = fmt;
    bandeau.appendChild(b);
    bandeau.appendChild(document.createTextNode(
      (heure ? ', ' + heure.textContent.trim() : '') +
      ', ' + (dom ? 'au ' + (lieu ? lieu.textContent.trim() : 'Gymnase de La Montagne')
                  : 'en déplacement') +
      (opp ? ', face à ' + opp.textContent.trim() : '') + '.'));
    bandeau.hidden = false;
  }
  marquer();
  document.addEventListener('mbc:minute', marquer);
})();

/* ============================================================
   Postes bénévoles des matchs à domicile
   ------------------------------------------------------------
   Le compteur du résumé est calculé à partir de la liste, jamais
   saisi à la main : il ne peut donc pas la contredire quand un
   poste est pourvu. Sans JS, le résumé reste « Postes bénévoles »,
   la liste étant de toute façon lisible une fois dépliée.
   ============================================================ */
(function () {
  var blocs = document.querySelectorAll('.mx-roles');
  Array.prototype.forEach.call(blocs, function (d) {
    var etat = d.querySelector('.mx-roles__etat');
    var total = d.querySelectorAll('.mx-poste').length;
    if (!etat || !total) return;
    var libres = d.querySelectorAll('.mx-poste__v--libre').length;
    if (libres === 0) {
      etat.textContent = 'équipe complète';
      etat.className = 'mx-roles__etat is-complet';
    } else {
      etat.textContent = libres + ' poste' + (libres > 1 ? 's' : '') +
        ' à pourvoir';
    }
  });
})();

/* ============================================================
   Planning — filtre par catégorie
   ------------------------------------------------------------
   Masque les créneaux hors sélection, puis les journées qui se
   retrouvent vides, et réaccorde le compteur de chaque journée.
   Pas de rechargement, pas de modification de l'URL : le filtre
   est un confort de lecture, pas un état à partager.
   Sans JS, tout le planning reste affiché — les boutons, eux,
   sont retirés puisqu'ils ne feraient rien.
   ============================================================ */
(function () {
  var pl = document.querySelector('.pl');
  if (!pl) return;
  var zone = pl.querySelector('.pl-filtres');
  var boutons = pl.querySelectorAll('.pl-f');
  var creneaux = pl.querySelectorAll('.pl-slot');
  var jours = pl.querySelectorAll('.pl-jour');
  var aucun = pl.querySelector('.pl-aucun');
  if (!zone || !boutons.length || !creneaux.length) return;

  /* --- Les deux cartes de lieu suivent le filtre -------------------------
     Choisir « U13 » ne dit pas seulement QUAND on joue, mais OU. On compte
     donc les creneaux restes visibles par lieu et on le montre sur les
     cartes juste au-dessus : celle qui accueille la categorie s'elargit,
     l'autre s'attenue. Les lieux sont apparies par data-lieu, jamais par le
     lien Maps ni par le libelle — l'un comme l'autre peuvent changer sans
     que le lieu change. Ce fut d'ailleurs le cas : les deux blocs portaient
     deux URL courtes differentes pour Ruisseau Blanc, jusqu'a ce que
     data/creneaux.json n'en garde qu'une.
     Tout ce bloc est optionnel : s'il n'y a pas de cartes, le filtre
     fonctionne comme avant. */
  var cartes = document.querySelectorAll('.cal-lieu[data-lieu]');
  var rangee = document.querySelector('.cal-lieux');

  function refletLieux(cat, libelle) {
    if (!cartes.length || !rangee) return;

    // combien de creneaux visibles par lieu, apres filtrage
    var parLieu = {};
    Array.prototype.forEach.call(creneaux, function (c) {
      if (c.hidden) return;
      var l = c.getAttribute('data-lieu');
      if (l) parLieu[l] = (parLieu[l] || 0) + 1;
    });

    var actifs = 0, indexActif = -1;
    Array.prototype.forEach.call(cartes, function (carte, i) {
      var n = parLieu[carte.getAttribute('data-lieu')] || 0;
      var cnt = carte.querySelector('.cal-lieu__cnt');
      var concerne = n > 0;

      if (cat !== 'tous' && concerne) { actifs++; indexActif = i; }

      carte.classList.toggle('is-actif', cat !== 'tous' && concerne);
      carte.classList.toggle('is-attenue', cat !== 'tous' && !concerne);

      if (cnt) {
        if (cat === 'tous' || !concerne) {
          cnt.hidden = true;
          cnt.textContent = '';
        } else {
          cnt.hidden = false;
          cnt.textContent = n + (n > 1 ? ' créneaux ' : ' créneau ') + libelle;
        }
      }
    });

    // La rangee ne s'elargit que si UN SEUL lieu est concerne : quand la
    // categorie s'entraine aux deux, les mettre a egalite est plus juste.
    rangee.classList.remove('is-lieu-1', 'is-lieu-2');
    if (cat !== 'tous' && actifs === 1 && indexActif >= 0) {
      rangee.classList.add(indexActif === 0 ? 'is-lieu-1' : 'is-lieu-2');
    }
  }

  function appliquer(cat, libelle) {
    var visibles = 0;
    Array.prototype.forEach.call(creneaux, function (c) {
      var liste = ' ' + (c.getAttribute('data-cat') || '') + ' ';
      var ok = cat === 'tous' || liste.indexOf(' ' + cat + ' ') !== -1;
      c.hidden = !ok;
      if (ok) visibles++;
    });
    Array.prototype.forEach.call(jours, function (j) {
      var n = j.querySelectorAll('.pl-slot:not([hidden])').length;
      j.hidden = n === 0;
      var cpt = j.querySelector('.pl-jour__n2');
      if (cpt) cpt.textContent = n + (n > 1 ? ' créneaux' : ' créneau');
    });
    if (aucun) aucun.hidden = visibles !== 0;
    refletLieux(cat, libelle);
  }

  Array.prototype.forEach.call(boutons, function (b) {
    b.addEventListener('click', function () {
      Array.prototype.forEach.call(boutons, function (x) {
        x.classList.remove('is-on');
        x.setAttribute('aria-pressed', 'false');
      });
      b.classList.add('is-on');
      b.setAttribute('aria-pressed', 'true');
      appliquer(b.getAttribute('data-cat'), (b.textContent || '').trim());
    });
  });
})();


/* ============================================================
   HERO — la signature manuscrite s'ecrit, puis cede la place
   ============================================================
   Les trois phrases sont dans le HTML, en contours SVG (voir la couche V138
   de style.css). Tout le trace est en CSS : ici on ne fait que deplacer deux
   classes, .is-on et .is-out. Retirer .is-on puis le rendre a un autre SVG
   suffit a relancer ses animations depuis zero — la phrase suivante est donc
   bel et bien REECRITE, jamais simplement rallumee.

   Sous prefers-reduced-motion on n'installe rien : la premiere phrase reste
   affichee, deja encree par le CSS. Idem si ce script ne s'execute pas — le
   .is-on pose en dur dans le HTML prend alors le relais.

   Le minuteur s'arrete franchement quand l'onglet passe en arriere-plan ou
   quand le hero sort de l'ecran : on ne reecrit pour personne. */
(function () {
  var scene = document.querySelector('[data-hw]');
  if (!scene) return;
  var phrases = scene.querySelectorAll('.hw__f');
  if (phrases.length < 2) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var TRACE = 1650, LECTURE = 3100, FONDU = 550;   /* cf. --hw-trace en CSS */
  var i = 0, minuteur = null, ongletVisible = true, heroAEcran = true;

  function attendre(ms, quoi) { minuteur = window.setTimeout(quoi, ms); }
  function arreter() { if (minuteur) { window.clearTimeout(minuteur); minuteur = null; } }

  function sortir() {
    minuteur = null;
    phrases[i].classList.add('is-out');
    attendre(FONDU, entrer);
  }
  function entrer() {
    minuteur = null;
    phrases[i].classList.remove('is-on', 'is-out');
    i = (i + 1) % phrases.length;
    phrases[i].classList.add('is-on');
    attendre(TRACE + LECTURE, sortir);
  }
  function demarrer() {
    if (minuteur) return;
    /* Si l'arret est tombe pendant le fondu, la phrase courante est restee
       transparente : on enchaine tout de suite plutot que d'afficher un vide
       pendant le temps de lecture. */
    if (phrases[i].classList.contains('is-out')) { entrer(); return; }
    attendre(LECTURE, sortir);
  }
  function arbitrer() { if (ongletVisible && heroAEcran) demarrer(); else arreter(); }

  attendre(TRACE + LECTURE, sortir);

  document.addEventListener('visibilitychange', function () {
    ongletVisible = !document.hidden;
    arbitrer();
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entrees) {
      heroAEcran = entrees[0].isIntersecting;
      arbitrer();
    }).observe(scene);
  }
})();


/* ============================================================
   GALERIE — zoom parallaxe vers « Votre enfant »
   ------------------------------------------------------------
   Le seul role de ce bloc : traduire l'avancee du defilement a
   travers la scene collee en une variable CSS --p, de 0 a 1.
   Toute la mise en scene est dans style.css (bloc « GALERIE —
   zoom parallaxe ») ; ici, aucune geometrie.

   Il pose aussi .is-on. Sans lui — pas de JS, ou visiteur qui a
   demande a reduire les animations — la galerie reste la mosaique
   d'origine, legendes comprises. L'effet est un surcroit, jamais
   un prerequis pour voir les photos.

   VOLONTAIREMENT SANS IntersectionObserver. Une premiere version
   s'en servait pour ne calculer que section visible ; mais si
   l'observateur ne repond pas, --p ne bouge plus et les
   photos restent empilees au centre d'une zone collee de 240vh :
   la panne ne ressemble pas a « pas d'animation », elle ressemble
   a une page cassee. Le rectangle qu'on lit de toute facon dit
   deja si l'on est hors ecran — ce test-la ne peut pas tomber en
   panne. Une lecture par image (requestAnimationFrame) suffit.
   ============================================================ */
(function () {
  const zone = document.getElementById('galerieZoom');
  if (!zone) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  zone.classList.add('is-on');

  let demande = false;
  let vivante = false;

  function calculer() {
    demande = false;
    const r = zone.getBoundingClientRect();
    const h = window.innerHeight;

    /* hors champ : on ne touche a rien, et on rend la main au navigateur
       (le will-change des calques coute de la memoire graphique). */
    if (r.bottom < 0 || r.top > h) {
      if (vivante) { vivante = false; zone.classList.remove('is-live'); }
      return;
    }
    if (!vivante) { vivante = true; zone.classList.add('is-live'); }

    /* course utile = ce qui depasse la fenetre : la scene reste collee
       pendant exactement cette distance. */
    const course = r.height - h;
    if (course <= 0) { zone.style.setProperty('--p', '0'); return; }
    let p = -r.top / course;
    if (p < 0) p = 0; else if (p > 1) p = 1;
    zone.style.setProperty('--p', p.toFixed(4));
  }

  /* will-change SEULEMENT pendant le mouvement (V187). Un calque en
     will-change:transform garde la trame de l'echelle a laquelle il a ete
     rasterise : la tuile d'arrivee, peinte a 25 % de l'ecran puis grossie x4,
     restait floue a l'arret (nettete mesuree 77 contre 326 sans will-change,
     a 1440 px ; l'ancienne tuile centrale l'etait deja). 180 ms apres le
     dernier defilement, la classe tombe et le navigateur repeint la scene a
     sa taille reelle, nette. */
  let repos = 0;
  function auDefilement() {
    if (!demande) { demande = true; requestAnimationFrame(calculer); }
    zone.classList.add('is-moving');
    clearTimeout(repos);
    repos = setTimeout(function () { zone.classList.remove('is-moving'); }, 180);
  }

  window.addEventListener('scroll', auDefilement, { passive: true });
  window.addEventListener('resize', auDefilement);
  calculer();
})();

/* ============================================================
   Régler en une fois, ou en trois — page adhésion
   ------------------------------------------------------------
   Une bascule à deux positions et un chiffre qui change. Le
   montant de l'échéance est la seule information qui manque à
   la décision d'un parent : elle mérite mieux qu'une phrase.

   Les VALEURS ne sont pas calculées ici. 95 ÷ 3 = 31,666… : le
   découpage réel (31,67 / 31,67 / 31,66) est une décision du
   bureau, pas une division. Il est donc écrit dans le HTML, et
   ce script ne fait que le montrer — on ne veut pas qu'un
   arrondi de JavaScript décide d'un engagement de paiement.

   Le compteur de la page d'accueil (data-count) n'est pas
   réutilisable ici : il va de 0 vers une cible entière, une
   seule fois, au défilement. Celui-ci fait des allers-retours
   entre deux valeurs décimales, à la demande.
   ============================================================ */
(function () {
  var bloc = document.getElementById('pay');
  if (!bloc) return;

  var opts = Array.prototype.slice.call(bloc.querySelectorAll('.pay__opt'));
  var nb = bloc.querySelector('.pay__n');
  var mult = bloc.querySelector('.pay__mult');
  var sub = bloc.querySelector('.pay__sub');
  var ech = bloc.querySelector('.pay__ech');
  var tot = bloc.querySelector('.pay__tot');
  var dit = document.getElementById('payDit');
  if (!opts.length || !nb || !sub) return;

  var doux = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var anim = null;

  var VUES = {
    '1': {
      valeur: 95,
      libelle: '95',
      sous: 'réglés en une fois, à l’inscription',
      dit: '95 € réglés en une fois, à l’inscription.'
    },
    '3': {
      valeur: 31.67,
      libelle: '31,67',
      sous: 'par échéance, soit 95 € au total',
      dit: 'Trois fois 31,67 €, soit 95 € au total, sans aucun frais supplémentaire.'
    }
  };

  /* Le format d'affichage pendant le vol : deux décimales, virgule
     française. « 95 » ne s'écrit 95,00 qu'un instant — la valeur finale
     exacte est réécrite à l'atterrissage, jamais recalculée. */
  function ecrire(v) {
    nb.textContent = v.toFixed(2).replace('.', ',');
  }

  /* V198 : « 3 × » et sa phrase ne s'affichent qu'une fois 31,67 posé ; « 3 × » disparaît dès
     qu'on quitte ce mode. Avant, il s'ouvrait au clic, AVANT que le chiffre
     ne roule — et requestAnimationFrame ne tourne pas dans un onglet en
     arrière-plan ni dans certains rendus : la page restait alors figée sur
     « 3 × 95 € », soit 285 €. Le minuteur de secours pose la valeur finale
     même si aucune image n'est jamais peinte. */
  var secours = null;
  function atterrir(libelleFinal, mode) {
    if (anim) { cancelAnimationFrame(anim); anim = null; }
    if (secours) { clearTimeout(secours); secours = null; }
    nb.textContent = libelleFinal;
    sub.textContent = VUES[mode].sous;
    if (mult) mult.hidden = (mode !== '3');
  }

  function versLaValeur(depart, arrivee, libelleFinal, mode) {
    if (anim) { cancelAnimationFrame(anim); anim = null; }
    if (secours) { clearTimeout(secours); secours = null; }
    if (mult) mult.hidden = true;
    if (!doux || depart === arrivee || document.hidden) { atterrir(libelleFinal, mode); return; }
    var duree = 420, t0 = null;
    function pas(t) {
      if (t0 === null) t0 = t;
      var p = Math.min(1, (t - t0) / duree);
      /* même easing que le reste du site : sortie franche, arrivée douce */
      var e = 1 - Math.pow(1 - p, 3);
      ecrire(depart + (arrivee - depart) * e);
      if (p < 1) { anim = requestAnimationFrame(pas); }
      else { atterrir(libelleFinal, mode); }
    }
    anim = requestAnimationFrame(pas);
    secours = setTimeout(function () { atterrir(libelleFinal, mode); }, duree + 150);
  }

  var courant = '1';

  function poser(mode, deplacerFocus) {
    var vue = VUES[mode];
    if (!vue) return;
    var avant = VUES[courant].valeur;
    courant = mode;

    opts.forEach(function (b) {
      var on = b.getAttribute('data-mode') === mode;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', String(on));
      /* tabindex mobile : un radiogroup ne prend qu'UNE tabulation, les
         flèches font le reste. */
      b.tabIndex = on ? 0 : -1;
      if (on && deplacerFocus) b.focus();
    });

    versLaValeur(avant, vue.valeur, vue.libelle, mode);
    if (ech) ech.hidden = (mode !== '3');
    if (tot) tot.hidden = (mode !== '3');
    if (dit) dit.textContent = vue.dit;
  }

  opts.forEach(function (b) {
    b.addEventListener('click', function () {
      poser(b.getAttribute('data-mode'), false);
    });
  });

  /* Clavier : flèches pour circuler, Home/End aux extrémités, Espace et
     Entrée pour confirmer — ce qu'attend un radiogroup. */
  bloc.querySelector('.pay__seg').addEventListener('keydown', function (e) {
    var i = opts.indexOf(document.activeElement);
    if (i < 0) return;
    var j = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % opts.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + opts.length) % opts.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = opts.length - 1;
    else if (e.key === ' ' || e.key === 'Enter') { j = i; }
    else return;
    e.preventDefault();
    poser(opts[j].getAttribute('data-mode'), true);
  });

  /* Le HTML arrive en position « une fois » : rien à repeindre au chargement,
     on se contente d'accorder les états ARIA au cas où la page aurait été
     rouverte sur une ancre. */
  poser('1', false);
})();

/* ============================================================
   V179 — L'essentiel en trois cartes (#kc)
   ------------------------------------------------------------
   Le composant « Pricing » demandé (framer-motion, NumberFlow,
   canvas-confetti) rejoué sans aucune dépendance :
   1. les chiffres roulants du tarif (NumberFlow) ;
   2. l'interrupteur « 3 fois sans frais » ;
   3. la gerbe de confettis au passage en trois fois ;
   4. l'entrée en éventail des trois cartes (framer-motion).
   Sans ce script la section est complète : 95 €, les listes, les
   trois liens. L'interrupteur, lui, reste caché (attribut hidden)
   et un <noscript> donne les trois échéances en clair.
   ============================================================ */
(function () {
  'use strict';
  var kc = document.getElementById('kc');
  if (!kc) return;
  var doux = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var carte = kc.querySelector('.kc__card--star');
  var prix = carte ? carte.querySelector('.kc__price') : null;
  var nb = prix ? prix.querySelector('.kc__n') : null;
  var mult = prix ? prix.querySelector('.kc__mult') : null;
  var sw = document.getElementById('kcSw');
  var dit = document.getElementById('kcDit');
  var roule = !!(nb && mult && sw);
  var cols = [], fr = null;

  /* --- 1. Les chiffres roulants ---------------------------------
     Chaque chiffre devient une colonne 0-9 qu'on fait défiler ; un
     chiffre fantôme, invisible, garde la largeur et la ligne de
     base. Gabarit fixe « 00,00 » : les deux montants du site (95 et
     31,67) y tiennent, la partie décimale s'ouvre ou se replie. */
  function colonne(v) {
    var c = document.createElement('span');
    var g = document.createElement('span');
    var s = document.createElement('span');
    c.className = 'kc__d'; g.className = 'kc__dg'; s.className = 'kc__ds';
    g.textContent = v;
    for (var i = 0; i < 10; i++) {
      var n = document.createElement('span');
      n.textContent = String(i);
      s.appendChild(n);
    }
    c.appendChild(g); c.appendChild(s);
    c.style.setProperty('--d', v);
    return c;
  }
  function chiffre(c, v) {
    c.firstChild.textContent = v;
    c.style.setProperty('--d', v);
  }
  /* Ouvrir ou replier en largeur : de la largeur mesurée vers celle du
     contenu, puis retour à « auto », pour qu'un changement de taille de
     police ne laisse pas une largeur figée en pixels. Pendant l'animation,
     les largeurs sont en em (V188) : la taille du prix glisse elle aussi
     d'un état à l'autre, et une largeur en em la suit, là où une largeur
     en px resterait calée sur la taille de départ. */
  function ouvrir(el, oui, anime) {
    window.clearTimeout(el.kcT);
    el.style.opacity = oui ? '1' : '0';
    if (!anime) { el.style.width = oui ? 'auto' : '0px'; return; }
    var fs = parseFloat(window.getComputedStyle(el).fontSize) || 16;
    var cible = oui ? el.firstElementChild.getBoundingClientRect().width / fs : 0;
    el.style.width = (el.getBoundingClientRect().width / fs) + 'em';
    void el.offsetWidth;
    el.style.width = cible + 'em';
    if (oui) el.kcT = window.setTimeout(function () { el.style.width = 'auto'; }, 560);
  }

  /* Mêmes montants et mêmes phrases que le module #pay d'adhesion.html. */
  var VUES = {
    '1': { c: '9500', dit: '95 € réglés en une fois, à l’inscription.' },
    '3': { c: '3167', dit: 'Trois fois 31,67 €, soit 95 € au total, sans aucun frais supplémentaire.' }
  };
  function poser(m, anime, dire) {
    var v = VUES[m], trois = m === '3';
    carte.classList.toggle('is-3', trois);
    sw.setAttribute('aria-checked', trois ? 'true' : 'false');
    for (var i = 0; i < 4; i++) chiffre(cols[i], v.c.charAt(i));
    ouvrir(mult, trois, anime);
    ouvrir(fr, trois, anime);
    if (dire && dit) dit.textContent = v.dit;
  }

  /* --- 3. La gerbe -----------------------------------------------
     Réglages de la démo (50 particules, ouverture 60°, vitesse 30,
     décroissance .94, gravité 1,2, disques) et physique de
     canvas-confetti rejouée tic par tic, à 60 tics par seconde :
       x += cos(angle) * v ;  y += sin(angle) * v + 3 * gravité ;
       v *= décroissance.
     On en tire des images clés, et le navigateur anime transform et
     opacity sur le compositeur : ni canvas, ni boucle rAF. */
  var TEINTES = ['#D96A1B', '#E8822A', '#F4A45C', '#BFD2E4', '#1B519E', '#FFFFFF'];
  function gerbe(depuis) {
    if (!depuis || !document.body.animate) return;
    var r = depuis.getBoundingClientRect();
    var x0 = r.left + r.width / 2, y0 = r.top + r.height / 2;
    var calque = document.createElement('div');
    calque.className = 'kc-fx';
    calque.setAttribute('aria-hidden', 'true');
    document.body.appendChild(calque);
    var TICS = 150, PAS = 3, duree = TICS * 1000 / 60, ouverture = 60 * Math.PI / 180;
    for (var k = 0; k < 50; k++) {
      var p = document.createElement('i');
      var t = 5 + Math.random() * 4;
      p.style.width = p.style.height = t.toFixed(1) + 'px';
      p.style.marginLeft = p.style.marginTop = (-t / 2).toFixed(1) + 'px';
      p.style.background = TEINTES[k % TEINTES.length];
      calque.appendChild(p);
      var angle = -Math.PI / 2 + (0.5 * ouverture - Math.random() * ouverture);
      var v = 15 + Math.random() * 30;
      var x = 0, y = 0;
      var ondule = Math.random() * 6.283, vOndule = 0.05 + Math.random() * 0.06;
      var bascule = Math.random() * 6.283, vBascule = 0.04 + Math.random() * 0.07;
      var images = [];
      for (var tic = 0; tic <= TICS; tic++) {
        if (tic % PAS === 0) {
          var q = tic / TICS;
          images.push({
            transform: 'translate(' + (x0 + x + 8 * Math.cos(ondule)).toFixed(1) + 'px,' +
              (y0 + y).toFixed(1) + 'px) scaleY(' + (0.25 + 0.75 * Math.abs(Math.cos(bascule))).toFixed(2) + ')',
            opacity: q < 0.35 ? 1 : +(1 - (q - 0.35) / 0.65).toFixed(3)
          });
        }
        x += Math.cos(angle) * v;
        y += Math.sin(angle) * v + 3.6;
        v *= 0.94;
        ondule += vOndule;
        bascule += vBascule;
      }
      p.animate(images, { duration: duree, easing: 'linear', fill: 'forwards' });
    }
    window.setTimeout(function () { calque.remove(); }, duree + 150);
  }

  if (roule) {
    cols = [colonne('9'), colonne('5'), colonne('0'), colonne('0')];
    fr = document.createElement('span');
    fr.className = 'kc__fr';
    var frIn = document.createElement('span');
    frIn.textContent = ',';
    frIn.appendChild(cols[2]);
    frIn.appendChild(cols[3]);
    fr.appendChild(frIn);
    nb.textContent = '';
    nb.appendChild(cols[0]);
    nb.appendChild(cols[1]);
    nb.appendChild(fr);
    mult.hidden = false;
    sw.hidden = false;
    poser('1', false, false);

    /* --- 2. L'interrupteur -----------------------------------------
       Un <button role="switch"> : Espace et Entrée le basculent
       nativement, aria-checked porte l'état, la phrase complète part
       dans la zone aria-live. Confettis au passage en trois fois
       seulement, comme dans la démo. */
    sw.addEventListener('click', function () {
      var trois = sw.getAttribute('aria-checked') !== 'true';
      prix.classList.remove('kc--roule');
      poser(trois ? '3' : '1', !doux, true);
      if (trois && !doux) gerbe(sw.querySelector('.kc__sw-t'));
    });
  }

  /* --- 4. L'entrée en éventail -------------------------------------
     La pose est l'état par défaut de la CSS ; on ne pose l'état
     d'avant (.kc--pre : 50 px plus bas, à plat) que si l'on peut le
     lever. En rangée (≥ 900 px) les trois cartes partent ensemble
     dès que l'une paraît ; empilées, chacune à son tour. Le 95
     roule depuis 00 pendant que sa carte se pose. */
  function lancer(c) {
    if (!c.classList.contains('kc--pre')) return;
    c.classList.add('kc--anim');
    c.classList.remove('kc--pre');
    window.setTimeout(function () { c.classList.remove('kc--anim'); }, 1900);
    if (c === carte && roule) {
      prix.classList.add('kc--zero');
      void prix.offsetWidth;
      prix.classList.remove('kc--zero');
      prix.classList.add('kc--roule');
      window.setTimeout(function () { prix.classList.remove('kc--roule'); }, 2300);
    }
  }
  if (!doux && 'IntersectionObserver' in window) {
    var rangee = window.matchMedia('(min-width: 900px)');
    var items = Array.prototype.slice.call(kc.querySelectorAll('.kc__i'));
    items.forEach(function (li) { li.firstElementChild.classList.add('kc--pre'); });
    var io = new IntersectionObserver(function (entrees) {
      entrees.forEach(function (e) {
        if (!e.isIntersecting) return;
        (rangee.matches ? items : [e.target]).forEach(function (li) {
          io.unobserve(li);
          lancer(li.firstElementChild);
        });
      });
    }, { rootMargin: '0px 0px -12% 0px' });
    items.forEach(function (li) { io.observe(li); });
  }
})();

/* ============================================================
   V180 — La grille bento d'adhesion.html (.adh-bento)
   ------------------------------------------------------------
   Toute la grille est en CSS ; ce script ne règle qu'une chose.
   Au bureau, la liste passe d'environ 370-480 px à 752 px de
   haut, et le seuil commun du .reveal (12 % de l'élément, soit
   90 px, avec une marge basse de 8 %) arrive trop tard. Mesuré
   au chargement, sans défiler : 69 px de la liste dans la zone
   observée à 1536 x 864, 67 px à 1024 x 768 (103 px à 1440 x
   900, où le seuil commun suffit) ; à 1366 x 768, le haut de la
   liste est à 722 px, sous la marge de 8 %. Sans ce script, le
   premier écran se termine sur une bande vide sous les boutons.
   On pose donc .in dès que le premier pixel de la liste paraît à
   l'écran (marge nulle). L'observateur générique la trouvera déjà
   posée :
   ajouter .in deux fois ne change rien.
   Mouvement réduit ou navigateur sans IntersectionObserver : le
   bloc « Scroll reveal » a déjà tout posé, on sort.
   ============================================================ */
(function () {
  'use strict';
  var liste = document.querySelector('.adh-bento.reveal');
  if (!liste || liste.classList.contains('in') || !('IntersectionObserver' in window)) return;
  var io = new IntersectionObserver(function (entrees) {
    for (var i = 0; i < entrees.length; i++) {
      if (entrees[i].isIntersecting) {
        liste.classList.add('in');
        io.disconnect();
        return;
      }
    }
  }, { threshold: 0, rootMargin: '0px' });
  io.observe(liste);
})();

/* ============================================================
   V181 — Le Match Center (accueil #matchs et /matchs/)
   ------------------------------------------------------------
   Le HTML est écrit par .claude/build-match-center.py : juste à
   la date de publication, et complet sans JavaScript. Ce bloc
   ne fait que le tenir à l'heure de La Réunion entre deux
   publications :
     1. les deux cartes (dernier résultat, prochain match) : il
        choisit, entre la carte en place et les <template> écrits
        d'avance par le générateur, celle qui vaut à cet instant.
        Il ne fabrique aucun texte ;
     2. les dates de la saison : passées atténuées, prochaine
        rencontre marquée, « En cours » pendant le match, « Score
        à venir » après le coup de sifflet final — trois libellés
        écrits par le générateur (data-avenir / data-live /
        data-apres). Jamais de score deviné ;
     3. « À suivre » (accueil) : les quatre prochaines dates ;
     4. /matchs/ : les filtres, le mois courant, l'apparition des
        mois au défilement, le compte à rebours.
   Les instants sont absolus (+04:00, lus par MBC.instant()) : un
   supporter en métropole voit exactement ce que voit La Montagne.
   ============================================================ */
(function () {
  'use strict';
  if (!document.querySelector('[data-mc]') || !window.MBC || !MBC.instant) return;
  // Résultats FFBB du 17 décembre. Ne rien remplacer après la prochaine génération de l’accueil.
  var accueil = document.querySelector('[data-mc="accueil"][data-publie="2026-11-23T12:28"]');
  if (accueil) {
    var fiche = accueil.querySelector('template[data-mc-t="dernier"][data-id="m-2026-12-11"]');
    if (fiche) fiche.innerHTML = "<article class=\"mc-res mc-res--d\" data-id=\"m-2026-12-11\" data-debut=\"2026-12-11T20:30:00+04:00\" data-fin=\"2026-12-11T23:00:00+04:00\">\n      <div class=\"mc-res__top\"><h3 class=\"mc-eyebrow mc-eyebrow--calme\">Dernier résultat</h3><p class=\"mc-tags\"><span class=\"mc-tag\">PRM · 2e phase · J4 aller</span><span class=\"mc-tag mc-tag--date\"><time datetime=\"2026-12-11T20:30:00+04:00\">ven. 11 déc.</time></span></p></div>\n      <p class=\"sr-only\">Le MBC s’incline 62–56 face au Basket Club Dionysien 3 au gymnase de Joinville.</p>\n      <div class=\"mc-board\" aria-hidden=\"true\"><p class=\"mc-row\"><span class=\"mc-crest\" aria-hidden=\"true\"><img src=\"/assets/logos/clubs/bcd3-144.webp\" srcset=\"/assets/logos/clubs/bcd3-144.webp 144w, /assets/logos/clubs/bcd3.webp 288w\" sizes=\"40px\" alt=\"\" width=\"288\" height=\"288\" loading=\"lazy\" decoding=\"async\"></span><span class=\"mc-row__n\">Dionysien 3</span><span class=\"mc-row__s\">62</span></p><p class=\"mc-row\"><span class=\"mc-crest\" aria-hidden=\"true\"><img src=\"/assets/logos/mbc-logo.webp\" alt=\"\" width=\"288\" height=\"296\" loading=\"lazy\" decoding=\"async\"></span><span class=\"mc-row__n\">MBC</span><span class=\"mc-row__s\">56</span></p></div>\n      <p class=\"mc-res__foot\"><span class=\"mc-issue mc-issue--d\" aria-hidden=\"true\">Défaite</span><span class=\"mc-res__lieu\">Chez l’adversaire</span><a class=\"mc-lien\" href=\"/matchs/mbc-dionysien-3-11-decembre-2026/\">Fiche du match<span class=\"sr-only\"> Dionysien 3 vs MBC</span></a></p>\n      <p class=\"mc-bilan\">Bilan en championnat : 5 victoires, 6 défaites</p>\n    <p class=\"mc-bilan\"><a href=\"/matchs/mbc-saint-pierre-3-4-decembre-2026/\">4 déc. · MBC 59–65 Saint-Pierre 3</a></p><p class=\"mc-bilan\"><a href=\"/matchs/mbc-mtg-27-novembre-2026/\">27 nov. · MTG Basketball 68–67 MBC</a></p></article>";
    var jeunes = document.querySelector('[data-mc="u13"]');
    if (jeunes) jeunes.insertAdjacentHTML('beforebegin', "<div class=\"mc\"><section class=\"mc-suite\"><h3 class=\"mc-suite__t\">U13 · Division 2 · Phase 2</h3><ul class=\"mc-list\"><li class=\"mc-i\"><div class=\"mc-i__a\"><span class=\"mc-i__d\">13 déc.</span><span class=\"mc-i__corps\">Trois-Bassins <strong>35–56</strong> MBC</span></div></li><li class=\"mc-i\"><div class=\"mc-i__a\"><span class=\"mc-i__d\">6 déc.</span><span class=\"mc-i__corps\">Saint-Leu 2 <strong>–</strong> MBC · Score à confirmer</span></div></li><li class=\"mc-i\"><div class=\"mc-i__a\"><span class=\"mc-i__d\">29 nov.</span><span class=\"mc-i__corps\">MBC <strong>36–66</strong> Sainte-Suzanne</span></div></li></ul></section><section class=\"mc-suite\"><h3 class=\"mc-suite__t\">U15 · Division 3 · Phase 2</h3><ul class=\"mc-list\"><li class=\"mc-i\"><div class=\"mc-i__a\"><span class=\"mc-i__d\">12 déc.</span><span class=\"mc-i__corps\">Plaine des Cafres <strong>20–0</strong> MBC</span></div></li><li class=\"mc-i\"><div class=\"mc-i__a\"><span class=\"mc-i__d\">5 déc.</span><span class=\"mc-i__corps\">MBC <strong>36–63</strong> Sainte-Suzanne</span></div></li></ul></section></div>");
    var scores = {'m-2026-11-27':'68–67','m-2026-12-04':'59–65','m-2026-12-11':'62–56'};
    Object.keys(scores).forEach(function (id) {
      var badge = accueil.querySelector('li[data-id="' + id + '"] .mc-i__etat');
      if (badge) {
        badge.removeAttribute('data-avenir');
        badge.textContent = scores[id];
      }
    });
  }

  var doux = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var MIN = 6e4, H = 36e5, J = 864e5;
  var minuteur = null;
  var chaque = function (sel, fn) { Array.prototype.forEach.call(document.querySelectorAll(sel), fn); };
  function t(el, a) { return MBC.instant(el.getAttribute(a)); }

  /* --- 1. Les cartes -------------------------------------------
     La carte en place d'abord : à identifiant égal, on la garde
     plutôt que de la remplacer par son propre gabarit. */
  function candidats(slot, type) {
    var vus = {}, liste = [];
    function ajouter(el, gabarit) {
      var id = el.getAttribute('data-id');
      if (!id || vus[id]) return;
      vus[id] = true;
      liste.push({ id: id, el: gabarit ? null : el, tpl: gabarit ? el : null,
        debut: t(el, 'data-debut'), fin: t(el, 'data-fin'),
        rang: parseInt(el.getAttribute('data-rang') || '0', 10) });
    }
    var enPlace = slot.querySelector('[data-id]');
    if (enPlace) ajouter(enPlace, false);
    var racine = slot.closest('[data-mc]') || document;
    Array.prototype.forEach.call(racine.querySelectorAll('template[data-mc-t="' + type + '"]'),
      function (tp) { ajouter(tp, true); });
    return liste;
  }

  /* Le focus clavier ne doit pas tomber sur <body> quand la minute change
     ce qui le tenait : il passe au premier lien de ce qui prend la place. */
  function refocaliser(boite) {
    var cible = boite && boite.querySelector('a[href], button');
    if (cible) cible.focus({ preventScroll: true });
  }

  function poser(slot, choix) {
    var avait = slot.contains(document.activeElement);
    if (!choix) {
      slot.hidden = true;
      if (avait) refocaliser(slot.parentNode && slot.parentNode.querySelector('.mc__slot:not([hidden])'));
      return;
    }
    if (!choix.el) {
      var carte = choix.tpl.content && choix.tpl.content.firstElementChild;
      if (!carte) { slot.hidden = true; return; }
      while (slot.firstChild) slot.removeChild(slot.firstChild);
      slot.appendChild(document.importNode(carte, true));
    }
    slot.hidden = false;
    if (avait && !slot.contains(document.activeElement)) refocaliser(slot);
  }

  function cartes(now) {
    var idNext = null;
    chaque('[data-mc-slot="prochain"]', function (slot) {
      /* Une rencontre confirmée (rang 0) passe toujours devant une
         échéance sans affiche (rang 1). Le coup de sifflet final fait
         foi : un match en cours reste « le prochain ». */
      var c = candidats(slot, 'prochain').filter(function (x) { return x.fin && x.fin >= now; });
      c.sort(function (a, b) { return (a.rang - b.rang) || ((a.debut || 0) - (b.debut || 0)); });
      poser(slot, c[0] || null);
      if (c[0]) idNext = c[0].id;
    });
    /* La dernière rencontre terminée que la page connaît : gabarits épuisés
       (site non republié depuis des semaines), la carte « Dernier résultat »
       se retire plutôt que d'en montrer une plus ancienne.

       :not([data-equipe]) — le duo de cartes ne parle QUE des seniors, et les
       lignes des seniors sont les seules sans data-equipe. Sans ce filtre, un
       match U13 joué le dimanche rendait la carte du vendredi « plus ancienne
       que la dernière rencontre connue » : la carte « Dernier résultat »
       disparaissait de l'accueil toute seule, du dimanche midi au vendredi
       suivant. */
    var derniere = null;
    chaque('.mc-i.mc-i--match[data-fin]:not([data-equipe])', function (li) {
      if (li.querySelector('.mc-i__etat--annule, .mc-i__etat--reporte')) return;
      var f = t(li, 'data-fin');
      if (f && f < now && (!derniere || f > derniere)) derniere = f;
    });
    chaque('[data-mc-slot="dernier"]', function (slot) {
      var c = candidats(slot, 'dernier').filter(function (x) { return x.fin && x.fin < now; });
      c.sort(function (a, b) { return b.fin - a.fin; });
      poser(slot, (c[0] && !(derniere && c[0].fin < derniere)) ? c[0] : null);
    });
    chaque('.mc__duo', function (duo) {
      var slots = duo.querySelectorAll('.mc__slot');
      var vides = duo.querySelectorAll('.mc__slot[hidden]').length;
      /* « seul » vaut aussi pour un duo qui n'a qu'une carte de naissance : la
         page des U13 n'a pas de « dernier résultat » à montrer. Sans le
         slots.length, le premier passage retirait le modificateur écrit par le
         générateur et la carte retombait sur la colonne de 5/12, moitié de
         page vide à sa droite. */
      duo.classList.toggle('mc__duo--seul', vides > 0 || slots.length < 2);
      duo.hidden = vides === slots.length;
    });
    return idNext;
  }

  /* Le « prochain match », équipe par équipe.

     Le duo de cartes ne sert qu'une équipe — les seniors, dont les lignes ne
     portent pas de data-equipe. Une liste peut pourtant porter les lignes
     d'une AUTRE équipe (les U13, générés par .claude/build-matchs-u13.py) :
     sans cette carte, aucune d'elles n'aurait jamais reçu le liséré orange
     ni la puce « Prochain match », puisque leur data-id ne pouvait pas
     valoir celui de la carte des seniors. */
  function prochainsParEquipe(now, idNext) {
    var ids = { '': idNext || null }, tot = {};
    chaque('.mc-i.mc-i--match[data-equipe][data-fin]', function (li) {
      var eq = li.getAttribute('data-equipe');
      if (!eq || li.querySelector('.mc-i__etat--annule, .mc-i__etat--reporte')) return;
      var f = t(li, 'data-fin');
      if (!f || f < now) return;                 // le coup de sifflet final fait foi
      var d = t(li, 'data-debut') || f;
      if (!(eq in tot) || d < tot[eq]) { tot[eq] = d; ids[eq] = li.getAttribute('data-id'); }
    });
    return ids;
  }

  /* --- 2. et 3. Les dates, et « À suivre » ---------------------- */
  function dates(now, idNext) {
    var prochains = prochainsParEquipe(now, idNext);
    chaque('.mc-i[data-fin]', function (li) {
      var d = t(li, 'data-debut'), f = t(li, 'data-fin');
      if (!f) return;
      var passe = f < now;
      var live = !!d && d <= now && !passe && li.classList.contains('mc-i--match');
      var suivant = li.getAttribute('data-id') === prochains[li.getAttribute('data-equipe') || ''];
      li.classList.toggle('is-past', passe);
      li.classList.toggle('is-live', live);
      li.classList.toggle('is-next', suivant);
      var puce = li.querySelector('.mc-i__next');
      if (puce) puce.hidden = !suivant || live;
      var etat = li.querySelector('.mc-i__etat[data-avenir]');
      if (etat) {
        var mot = etat.getAttribute(live ? 'data-live' : (passe ? 'data-apres' : 'data-avenir'));
        if (mot && etat.textContent !== mot) etat.textContent = mot;
        etat.classList.toggle('is-attente', passe);
      }
    });
    /* « À suivre » : idNext, et non prochains[équipe]. La ligne exclue est
       celle que la CARTE montre déjà juste au-dessus — c'est la seule raison
       de l'exclure. Une liste sans carte (les U13) garde donc sa prochaine
       rencontre, qui est justement ce qu'on vient y lire. */
    chaque('.mc-list--suite', function (ol) {
      var max = parseInt(ol.getAttribute('data-max') || '4', 10), n = 0;
      var perdu = false;
      Array.prototype.forEach.call(ol.children, function (li) {
        var garder = !li.classList.contains('is-past') && li.getAttribute('data-id') !== idNext && n < max;
        if (garder) n++;
        if (!garder && !li.hidden && li.contains(document.activeElement)) perdu = true;
        li.hidden = !garder;
      });
      if (perdu) refocaliser(ol.querySelector('li:not([hidden])') ||
                             document.querySelector('[data-mc-slot="prochain"]'));
      var bloc = ol.closest('.mc-suite');
      if (bloc) bloc.hidden = n === 0;
    });
  }

  /* --- 4. /matchs/ ---------------------------------------------- */
  function mois(now) {
    // Le mois de La Réunion (UTC+4 toute l'année), pas celui du visiteur.
    var cle = '#mois-' + new Date(now.getTime() + 4 * H).toISOString().slice(0, 7);
    chaque('.ms-mois__a', function (a) {
      var courant = a.getAttribute('href') === cle;
      a.classList.toggle('is-courant', courant);
      if (courant) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }

  /* Mêmes garde-fous que le décompte du bandeau : rien au-delà de
     60 jours, « C'est ce soir » pendant la rencontre, retiré après.
     Construit par nœuds, jamais par innerHTML. */
  function decompte(now) {
    chaque('[data-mc-slot="prochain"] [data-mc-cd]', function (cd) {
      var carte = cd.closest('[data-id]');
      var d = carte && t(carte, 'data-debut'), f = carte && t(carte, 'data-fin');
      while (cd.firstChild) cd.removeChild(cd.firstChild);
      if (!d || !f || now > f) { cd.hidden = true; return; }
      var reste = d - now;
      if (reste < MIN) {                 // la dernière minute compte déjà
        cd.className = 'mc-cd mc-cd--soir';
        cd.textContent = MBC.cestLeJour(d);
        cd.hidden = false;
        return;
      }
      if (reste > 60 * J) { cd.hidden = true; return; }
      cd.className = 'mc-cd';
      var lab = document.createElement('span');
      lab.className = 'mc-cd__lab';
      lab.textContent = 'Coup d’envoi dans';
      var val = document.createElement('span');
      val.className = 'mc-cd__val';
      var j = Math.floor(reste / J), h = Math.floor((reste % J) / H), m = Math.floor((reste % H) / MIN);
      /* Les espaces sont de vrais nœuds texte : invisibles dans un conteneur
         flex, mais sans eux un lecteur d'écran lisait « dans05jours07h ». */
      [[j, j > 1 ? 'jours' : 'jour'], [h, 'h'], [m, 'min']].forEach(function (u) {
        var s = document.createElement('span'), n = document.createElement('span'), l = document.createElement('span');
        s.className = 'mc-cd__u'; n.className = 'mc-cd__n'; l.className = 'mc-cd__s';
        n.textContent = (u[0] < 10 ? '0' : '') + u[0];
        l.textContent = u[1];
        s.appendChild(n); s.appendChild(document.createTextNode(' ')); s.appendChild(l);
        val.appendChild(s); val.appendChild(document.createTextNode(' '));
      });
      cd.appendChild(lab); cd.appendChild(document.createTextNode(' ')); cd.appendChild(val);
      cd.hidden = false;
    });
  }

  /* Les filtres : deux groupes de boutons à bascule (aria-pressed).
     Sans JavaScript la barre reste masquée et la saison entière est
     affichée — un filtre qui ne filtre pas ne doit pas se montrer. */
  function filtres() {
    var barre = document.querySelector('[data-ms-bar]');
    if (!barre) return;
    var choix = { genre: '', lieu: '' };
    var compte = barre.querySelector('[data-ms-n]');
    var vide = document.querySelector('[data-ms-vide]');
    function appliquer() {
      var n = 0;
      chaque('.ms-m .mc-i', function (li) {
        var ok = (!choix.genre || li.getAttribute('data-genre') === choix.genre) &&
                 (!choix.lieu || li.getAttribute('data-lieu') === choix.lieu);
        li.hidden = !ok;
        if (ok) n++;
      });
      chaque('.ms-m', function (b) {
        var vu = !!b.querySelector('.mc-i:not([hidden])');
        b.hidden = !vu;
        var lien = document.querySelector('.ms-mois__a[href="#' + b.id + '"]');
        if (!lien) return;
        lien.classList.toggle('is-vide', !vu);
        if (vu) { lien.removeAttribute('aria-disabled'); lien.removeAttribute('tabindex'); }
        else { lien.setAttribute('aria-disabled', 'true'); lien.setAttribute('tabindex', '-1'); }
      });
      if (compte) {
        compte.textContent = n + (n > 1 ? ' dates' : ' date');
        // Au repos, l'en-tête dit déjà « 30 dates » : masqué à l'œil seulement,
        // le compte reste la région aria-live qui annonce l'effet d'un filtre.
        compte.classList.toggle('is-repos', !choix.genre && !choix.lieu);
      }
      if (vide) vide.hidden = n > 0;
    }
    barre.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button[data-f]');
      if (!b || b.getAttribute('aria-pressed') === 'true') return;
      var f = b.getAttribute('data-f');
      choix[f] = b.getAttribute('data-v') || '';
      Array.prototype.forEach.call(barre.querySelectorAll('button[data-f="' + f + '"]'), function (x) {
        x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
      });
      /* Pas de transition de vue : elle posait un calque sur toute la page
         pendant ~300 ms, et un second clic rapide (Coupe puis Extérieur)
         tombait dessus et se perdait, focus compris. Un fondu CSS des mois
         (.ms--bouge) suffit, et il ne capte aucun clic. */
      appliquer();
      var ms = barre.closest('.ms');
      if (!doux && ms) { ms.classList.remove('ms--bouge'); void ms.offsetWidth; ms.classList.add('ms--bouge'); }
    });
    barre.hidden = false;
  }

  /* L'apparition des mois : l'état posé est l'état par défaut de la
     CSS ; on ne pose l'état d'avant (.is-pre) que sur les mois encore
     sous l'écran, et seulement si l'on peut le lever. */
  function apparitions() {
    if (doux || !('IntersectionObserver' in window) || document.visibilityState !== 'visible') return;
    var blocs = Array.prototype.filter.call(document.querySelectorAll('.ms-m'), function (b) {
      return b.getBoundingClientRect().top > window.innerHeight;
    });
    if (!blocs.length) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.remove('is-pre'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px' });
    blocs.forEach(function (b) { b.classList.add('is-pre'); io.observe(b); });
  }

  function tout() {
    var now = new Date();
    var idNext = cartes(now);
    dates(now, idNext);
    mois(now);
    decompte(now);
    /* Le signal des autres blocs de l'accueil (bandeau sous le hero, son
       décompte, lignes du calendrier) : sans lui, page laissée ouverte, le
       Match Center passait à la J3 au coup de sifflet final pendant que le
       bandeau annonçait encore la J2. */
    var ev;
    try { ev = new Event('mbc:minute'); }
    catch (e) { ev = document.createEvent('Event'); ev.initEvent('mbc:minute', false, false); }
    document.dispatchEvent(ev);
  }
  tout();
  filtres();
  apparitions();
  /* À la minute, et seulement onglet visible : les états basculent au
     coup d'envoi et au coup de sifflet final sans recharger la page. Le
     premier tour est calé sur la minute pleine (coup d'envoi et fin tombent
     sur des minutes pleines) : sinon la bascule arrivait jusqu'à 59 s tard. */
  function arreter() {
    if (minuteur) { clearTimeout(minuteur); clearInterval(minuteur); minuteur = null; }
  }
  function demarrer() {
    if (minuteur) return;
    minuteur = setTimeout(function () { tout(); minuteur = setInterval(tout, MIN); },
                          MIN - (Date.now() % MIN) + 50);
  }
  demarrer();
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) arreter();
    else { tout(); demarrer(); }
  });
})();

/* Film du club : garder le panier dans le cadre selon le plan. */
(function(){
  const hero = document.querySelector('#hero');
  const photo = hero && hero.querySelector('.hero__photo');
  if (!photo) return;
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const style = document.createElement('style');
  style.textContent = `
    #hero .mbc-film{position:absolute;inset:0;z-index:1;overflow:hidden;opacity:0;transition:opacity .55s ease;background:radial-gradient(ellipse at 42% 36%,#233754,#0b1729 43%,#030a14 78%)}
    #hero .mbc-film.ready{opacity:1}
    @media(min-width:901px) and (min-aspect-ratio:6/5) {
      .ecran1 > #hero.hero{align-items:center!important;padding-block:calc(72px + 3svh) 3svh!important}
      #hero .hero__inner{padding-bottom:0}
      #hero .hero__h1{--hf:clamp(3.2rem,min(6.6vw,11.3svh),8.35rem)}
      #hero .hero__h1::before{content:"Saint-Denis · La Réunion";display:flex;align-items:center;
        font:600 clamp(.85rem,1.05vw,1.1rem)/1.4 var(--ff-cond);text-transform:uppercase;letter-spacing:.21em;
        color:#d5e0ed;background:linear-gradient(#f28a2b,#f28a2b) left center/2.5rem 2px no-repeat;
        padding-left:3.4rem;margin-bottom:clamp(1.25rem,3svh,2.4rem)}
      #hero .hero__cta{margin-top:clamp(1.3rem,3.8svh,3rem)}
      #hero .hero__inner .hero__h1-t{font-weight:400;line-height:1.09;letter-spacing:.002em}
      #hero .hero__inner .hw{margin-top:1rem}
      #hero .mbc-film.ready video{width:min(65%,105svh,1080px);right:max(0px,calc(50% - 1120px));mask-image:linear-gradient(to right,transparent,#000 30%)}
      #hero .mbc-film.ready{background:radial-gradient(ellipse at 47% 42%,#1a304c,#091626 44%,#030a14 79%)}
      #hero .mbc-play{right:max(4vw,calc(50% - 995px))}
    }
    @media(min-width:2240px){
      #hero .mbc-film.ready video{mask-image:linear-gradient(to right,transparent,#000 26%,#000 82%,transparent)}
    }
    @media(max-width:640px) and (min-height:670px){
      .ecran1 > #hero.hero{padding-bottom:8svh!important}
    }
    #hero .mbc-film video{display:block;position:absolute;right:0;top:0;width:70%;width:min(72%,106svh);height:100%;object-fit:cover;object-position:50% 57%;mask-image:linear-gradient(to right,transparent,#000 30%);-webkit-mask-image:linear-gradient(to right,transparent,#000 30%)}
    #hero .mbc-film::after{content:"";position:absolute;inset:0;background:linear-gradient(0deg,#030a1490,transparent 40%),linear-gradient(90deg,#030a1480,transparent 68%)}
    #hero .hero__h1-t{line-height:1.04;letter-spacing:-.012em}
    #hero .mbc-play{position:absolute;z-index:5;right:clamp(16px,4vw,70px);bottom:clamp(28px,6vh,80px);display:grid;place-items:center;width:44px;height:44px;border-radius:50%;border:1px solid #ffffff85;color:white;background:#071321a8;backdrop-filter:blur(8px);cursor:pointer}
    #hero .mbc-play[hidden]{display:none}
    #hero .mbc-play:hover,#hero .mbc-play:focus-visible{outline:2px solid #ff9135;outline-offset:3px}
    #hero .mbc-play::before{content:"";box-sizing:content-box;width:5px;height:14px;border-inline:3px solid currentColor}
    #hero .mbc-play.stopped::before{width:0;height:0;border:8px solid transparent;border-left:12px solid currentColor;border-right:0;margin-left:3px}
    @media(max-aspect-ratio:6/5){
      #hero .mbc-film video{width:100%;mask-image:none;-webkit-mask-image:none}
      #hero .mbc-film::after{background:linear-gradient(0deg,#030a14,#030a14aa 23%,transparent 60%)}
    }
    @media(max-width:850px),(orientation:portrait){#hero .mbc-play{bottom:auto;top:max(92px,12svh);right:16px}}

    #hero .mbc-relief{display:none}
    @media(min-width:901px) and (min-aspect-ratio:6/5){
      .ecran1 > #hero.hero{padding-block:calc(72px + 3svh) clamp(3svh,calc(24svh - 92px),21svh)!important}
      #hero .hero__h1{position:relative}
      #hero .hero__h1::before{content:"Saint-Denis · La Réunion";letter-spacing:.23em}
    }
    @media(min-width:901px) and (min-height:685px) and (min-aspect-ratio:6/5){
      #hero .mbc-relief{display:block;position:absolute;pointer-events:none;bottom:calc(100% + .15svh);left:-1%;
        width:min(43vw,calc(61svh - 190px),760px);mask-image:linear-gradient(90deg,transparent,#000 13%,#000 67%,transparent)}
      #hero .mbc-relief svg{display:block;width:100%;height:auto;mask-image:linear-gradient(#000 52%,transparent 99%)}
    }
    @media(max-width:640px) and (min-height:690px){.ecran1 > #hero.hero{padding-bottom:11svh!important}}
    @media(prefers-reduced-motion:reduce){#hero .mbc-film{transition:none}}
  `;
  document.head.append(style);
  // Crêtes de La Montagne et ballon levant, dessin décoratif.
  const title = hero.querySelector('.hero__h1');
  if (title) {
    const relief = document.createElement('div');
    relief.className = 'mbc-relief';
    relief.setAttribute('aria-hidden','true');
    const ridges = Array.from({length:16}, (_,i) => {
      const t = i/16;
      return '<path d="M-100 '+(128+i*4)+' Q25 '+(98+i*4)+' 82 '+(73+i*6)+' L128 '+(88+i*5)+' L201 '+(47+i*7)+' L218 '+(50+i*7)+' L264 '+(23+i*8)+' L350 '+(80+i*4)+' L391 '+(61+i*5)+' Q485 '+(105+i*3)+' 705 '+(120+i*4)+'" stroke="'+(i===0?'#99bad5':'#598bab')+'" opacity="'+(i===0 ? .9 : .72-t*.55)+'"/>';
    }).join('');
    relief.innerHTML = '<svg viewBox="0 0 640 174" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="mbc-glow"><stop stop-color="#ff9138" stop-opacity=".36"/><stop offset="1" stop-color="#ff9138" stop-opacity="0"/></radialGradient><linearGradient id="mbc-sun" x2="0" y2="1"><stop stop-color="#ffad54"/><stop offset="1" stop-color="#ea6414"/></linearGradient><clipPath id="mbc-horizon"><path d="M220 0H411V60L391 61L350 80L264 23Z"/></clipPath></defs><circle cx="334" cy="58" r="95" fill="url(#mbc-glow)"/><g clip-path="url(#mbc-horizon)"><circle cx="334" cy="58" r="41" fill="url(#mbc-sun)"/><g stroke="#45291e" stroke-width="2.4" transform="rotate(-22 334 58)"><path d="M293 58H375M334 17V99M308 26Q341 58 308 90M360 26Q327 58 360 90"/></g></g><g stroke-linejoin="round" stroke-width="1.15">'+ridges+'</g></svg>';
    title.prepend(relief);
  }
  const hd = matchMedia('(min-width: 760px) and (min-aspect-ratio: 4/5)');
  const layer = document.createElement('div');
  layer.className = 'mbc-film';
  layer.setAttribute('aria-hidden','true');
  const film = document.createElement('video');
  film.muted = film.defaultMuted = film.loop = film.playsInline = true;
  film.disablePictureInPicture = true;
  film.setAttribute('playsinline','');
  film.setAttribute('muted','');
  layer.append(film);
  photo.append(layer);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'mbc-play stopped';
  button.hidden = true;
  hero.append(button);
  let visible = false, manual = false, stopped = false;
  // Début du plan en secondes et position verticale du cadrage (%).
  const plans = [[0,57],[1.32,16],[3.72,28],[5,41],[7.32,49],[9.48,52],
    [11.6,49],[13.76,48],[14.56,54],[15.76,52],[16.72,44],[17.44,55],[19.92,56]];
  function frame(t){
    let y = 57;
    for (const [start, position] of plans) {
      if (t < start) break;
      y = position;
    }
    if (t >= 1.32 && t < 3.72) y += 14 * Math.min(1,(t-1.32)/1.2);
    if (t >= 17.44 && t < 19.92) y -= 20 * Math.min(1,Math.max(0,(t-17.89)/.55));
    film.style.objectPosition = '50% '+y+'%';
  }
  if (film.requestVideoFrameCallback) {
    film.requestVideoFrameCallback(function follow(_,info){
      frame(info.mediaTime);
      film.requestVideoFrameCallback(follow);
    });
  } else film.ontimeupdate = () => frame(film.currentTime);
  function label(paused) {
    button.classList.toggle('stopped',paused);
    button.setAttribute('aria-label',paused ? 'Lire la vidéo du MBC' : 'Mettre la vidéo en pause');
  }
  function update(){
    if ((reduced.matches || navigator.connection?.saveData) && !manual) {
      film.pause();
      layer.classList.remove('ready');
      button.hidden = false;
      label(true);
      return;
    }
    if (document.hidden || !visible || stopped) { film.pause(); return; }
    if (!film.hasAttribute('src')) {
      film.src = hd.matches ? '/assets/videos/mbc-collectif-hd.mp4' : '/assets/videos/mbc-collectif-26.mp4';
    }
    film.play().catch(err => {
      if (err.name === 'NotAllowedError') {
        stopped = true;
        label(true);
        button.hidden = false;
      }
    });
  }
  film.onplaying = () => { layer.classList.add('ready'); label(false); button.hidden = false; };
  film.onpause = () => label(true);
  film.onerror = () => { layer.classList.remove('ready'); button.hidden = true; };
  button.onclick = () => { manual = true; stopped = !film.paused; update(); };
  document.addEventListener('visibilitychange',update);
  reduced.addEventListener('change',() => { manual = stopped = false; update(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(hero);
  } else { visible = true; update(); }
})();
