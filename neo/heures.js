'use strict';
/* Le prix en heures de vie : un bouton change tous les euros de la page en heures de travail, au net de ton salaire.
   Les textes sont convertis à l'affichage (les euros d'origine restent dessous) ; les lettres, les étapes et ce que tu écris restent en euros.
   Et ta semaine de travail, vue comme un agenda : du lundi au vendredi, pour qui tu travailles. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  if (!NEO) return;
  const P = (v, o) => NEO.prix(v, o),
    M = () => NEO.M,
    esc = (t) => B().esc(t),
    NB = '\u00a0',
    SEM = 52 / 12,
    JOUR = 7,
    TEINTE = () => (window.HORIZON && window.HORIZON.TEINTE) || {};
  const EUR = /([+\u2212-]?)(\d[\d\u202f\u00a0 ]*)(?:,(\d+))?[\u202f\u00a0 ]?€/g,
    GARDE = '[data-euros],.ap-fiche,.fp-d,.fp-t,.fp-let,.at-grand,.at-l b,.at-jour b,form,pre,#classique';
  let ON = false,
    OBS = null;
  const natif = {};

  /* ---------- ton heure ---------- */
  function paye(net) {
    // le net du mois en cours, et les heures de ton contrat
    const b = B(),
      p = M().profil || {},
      R = p.revenus || [],
      c = p.contrat || {},
      r = R.find((x) => (!x.du || x.du <= M().cur) && (!x.au || x.au >= M().cur)),
      n = net || b.n(r && r.net) || b.n((M().D.salaire || {}).net) || 0,
      h = (b.n(c.heures) || 35) * SEM;
    return {net: n, heures: h, taux: n / h, sem: b.n(c.heures) || 35, sur: !!(r && r.statut === 'réel')};
  }
  function duree(h) {
    const s = h < 0 ? '\u2212' : '',
      a = Math.abs(h),
      m = Math.round(a * 60);
    if (!m) return '0' + NB + 'h';
    if (m < 60) return s + m + NB + 'min';
    if (a >= 99.5) return s + Math.round(a).toLocaleString('fr-FR') + NB + 'h';
    return s + Math.floor(m / 60) + NB + 'h' + (m % 60 ? NB + String(m % 60).padStart(2, '0') : '');
  }
  const enHeures = (t) => {
    const x = paye().taux;
    return x
      ? String(t).replace(EUR, (q, s, a, d) => {
          const v = parseFloat(a.replace(/[^\d]/g, '') + '.' + (d || '0'));
          return (s === '-' ? '\u2212' : s) + duree(v / x);
        })
      : t;
  };

  /* ---------- la conversion de toute la page ---------- */
  function convertir(n) {
    // n : un morceau de texte dans un montant
    if (n._h === n.data || !/€/.test(n.data) || (n.parentElement && n.parentElement.closest(GARDE))) return;
    const e = n.data,
      h = enHeures(e);
    if (h === e) return;
    n._eur = e;
    n._h = h;
    n.data = h;
  }
  function textes(r, f) {
    if (r.nodeType === 3) {
      if (r.parentElement && r.parentElement.closest('.n-m')) f(r);
      return;
    }
    if (r.nodeType !== 1) return;
    const L = r.matches('.n-m') || r.closest('.n-m') ? [r] : [...r.querySelectorAll('.n-m')];
    L.forEach((x) => {
      const w = document.createTreeWalker(x, 4);
      let n;
      while ((n = w.nextNode())) f(n);
    });
  }
  function dessins(on) {
    // les montants dessinés dans les images suivent aussi
    const C = window.CanvasRenderingContext2D;
    if (!C) return;
    ['fillText', 'strokeText', 'measureText'].forEach((k) => {
      if (on && !natif[k]) {
        const f = (natif[k] = C.prototype[k]);
        C.prototype[k] = function (t) {
          const a = [].slice.call(arguments);
          if (typeof t === 'string' && t.indexOf('€') >= 0) a[0] = enHeures(t);
          return f.apply(this, a);
        };
      } else if (!on && natif[k]) {
        C.prototype[k] = natif[k];
        delete natif[k];
      }
    });
  }
  function basculer(v, muet) {
    ON = v;
    NEO.ls('heures', v ? 1 : 0);
    document.documentElement.classList.toggle('n-heures', v);
    dessins(v);
    const z = $('neo'),
      f = $('n-feuille'),
      Z = [z, f].filter(Boolean);
    if (v) {
      Z.forEach((x) => textes(x, convertir));
      if (!OBS && window.MutationObserver)
        OBS = new MutationObserver((L) =>
          L.forEach((q) => {
            if (q.type === 'characterData') textes(q.target, convertir);
            else q.addedNodes.forEach((n) => textes(n, convertir));
          })
        );
      if (OBS) OBS.observe(document.body, {childList: true, characterData: true, subtree: true});
    } else {
      if (OBS) OBS.disconnect();
      Z.forEach((x) =>
        textes(x, (n) => {
          if (n._h != null && n._h === n.data) {
            n.data = n._eur;
            n._h = null;
          }
        })
      );
    }
    bouton();
    if (window.HORIZON && window.HORIZON.rafraichir) window.HORIZON.rafraichir();
    window.dispatchEvent(new Event('resize'));
    if (!muet) {
      const p = paye();
      B().toast(
        v ? 'Une heure de ton travail vaut ' + B().eur(p.taux) + " net. Retouche l'horloge pour revenir aux euros." : 'De retour en euros.'
      );
    }
  }
  function bouton() {
    document.querySelectorAll('[data-act="hr-bascule"]').forEach((b) => {
      b.setAttribute('aria-pressed', ON);
      if (b.id === 'n-heures') b.setAttribute('aria-label', ON ? 'Revenir aux euros' : 'Tout voir en heures de travail');
      else b.querySelector('span').textContent = ON ? 'Revenir aux euros' : 'Toute la page en heures';
    });
  }
  function poser() {
    // le bouton de l'en-tête, à côté de l'œil
    if ($('n-heures') || !$('n-aide')) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'n-rond';
    b.id = 'n-heures';
    b.dataset.act = 'hr-bascule';
    b.dataset.nom = 'En heures';
    b.innerHTML = NEO.svg(NEO.IC.horloge, 22);
    $('n-aide').before(b);
    bouton();
  }

  /* ---------- ta semaine de travail ---------- */
  const S = {mois: null, choisi: false, emb: false, sel: null, k: 1, prix: ''}; // choisi : un mois touché du doigt, qu'un nouveau jour ne change pas
  let RAF = 0;
  const JN = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  const ORDRE = ['Charges fixes', 'Vie courante', 'Projets et dettes', 'Plaisirs', 'Autres'],
    embauche = () => B().n(B().simDefaut(M()).embauche) || 2000;
  function postes(m) {
    const b = B(),
      s = M().stat[m];
    if (!s) return [];
    const L = Object.keys(s.cat)
      .filter((c) => s.cat[c] > 0.5)
      .map((c) => ({c, v: s.cat[c], g: (b.groupOf(c) || {}).nom || 'Autres'}));
    if (s.dettes > 0.5) L.push({c: 'Dettes remboursées', v: s.dettes, g: 'Projets et dettes', dette: 1});
    return L.sort((a, z) => ORDRE.indexOf(a.g) - ORDRE.indexOf(z.g) || z.v - a.v);
  }
  const heure = (t) => {
    const h = 9 + t + (t > 3 ? 1 : 0),
      m = Math.round(h * 60);
    return Math.floor(m / 60) + NB + 'h' + (m % 60 ? NB + String(m % 60).padStart(2, '0') : '');
  };
  function semaine(m, taux) {
    // chaque poste occupe une plage, l'une après l'autre
    let t = 0;
    const L = postes(m).map((x) => {
        const h = x.v / taux / SEM,
          o = Object.assign({h, de: t, a: t + h}, x);
        t += h;
        return o;
      }),
      sem = paye().sem;
    if (t < sem - 0.02) L.push({c: 'Pour toi', v: (sem - t) * taux * SEM, h: sem - t, de: t, a: sem, toi: 1});
    return {L, tot: t, sem};
  }
  function quand(x) {
    const j = Math.min(6, Math.floor(x.de / JOUR + 1e-9)),
      f = Math.min(6, Math.floor((x.a - 1e-9) / JOUR)),
      d = x.de - j * JOUR,
      a = x.a - f * JOUR;
    return x.de >= 7 * JOUR
      ? 'au-delà du dimanche'
      : j === f
        ? JN[j].toLowerCase() + ' de ' + heure(d) + ' à ' + heure(a)
        : 'de ' + JN[j].toLowerCase() + ' ' + heure(d) + ' à ' + JN[f].toLowerCase() + ' ' + heure(a);
  }
  function agenda() {
    const Z = semaine(S.mois, paye().taux * S.k),
      T = TEINTE(),
      // un nom ne s'écrit que s'il en tient au moins cinq lettres : « A… » ne dit rien, le toucher donne le nom entier
      ag = $('hr-ag'),
      place = Math.max(13, (58 / Math.max(120, ((ag && ag.clientWidth) || 260) - 46)) * 100),
      jours = Math.min(7, Math.max(5, Math.ceil(Math.max(Z.tot, Z.sem) / JOUR - 0.003))),
      h = [];
    if (!Z.L.some((x) => x.c === S.sel)) S.sel = null;
    for (let j = 0; j < jours; j++) {
      h.push('<div class="hr-j' + (j > 4 ? ' plus' : '') + '"><b>' + JN[j].slice(0, 3) + '</b><div>');
      Z.L.forEach((x) => {
        const a = Math.max(x.de, j * JOUR),
          z = Math.min(x.a, (j + 1) * JOUR);
        if (z - a < 0.012) return;
        const w = ((z - a) / JOUR) * 100,
          l = ((a - j * JOUR) / JOUR) * 100,
          tot = a === x.de || (j === Math.floor(x.de / JOUR) + 1 && j * JOUR - x.de < x.a - j * JOUR);
        h.push(
          '<button type="button" data-act="hr-poste" data-c="' +
            esc(x.c) +
            '" class="' +
            (x.toi ? 'toi' : '') +
            (x.c === S.sel ? ' on' : '') +
            '" style="left:' +
            l.toFixed(2) +
            '%;width:' +
            w.toFixed(2) +
            '%;' +
            (x.toi ? '' : '--p:' + (T[x.g] || T.Autres)) +
            '" aria-label="' +
            esc(x.c) +
            ', ' +
            duree(x.h) +
            ' par semaine"' +
            (tot && a >= x.de ? '' : ' tabindex="-1" aria-hidden="true"') +
            '>' +
            (w > place ? '<span>' + esc(x.c) + '</span>' : '') +
            '</button>'
        );
      });
      h.push('</div></div>');
    }
    return h.join('');
  }
  function lire() {
    const p = paye(),
      Z = semaine(S.mois, S.emb ? embauche() / p.heures : p.taux),
      b = B(),
      x = Z.L.find((y) => y.c === S.sel),
      g = $('hr-lu');
    if (!g) return;
    const e = Z.tot - Z.sem;
    $('hr-tot').innerHTML =
      '<b data-euros>' +
      duree(Z.tot) +
      '</b><span>par semaine : ce que ta vie a coûté en ' +
      b.fml(S.mois) +
      (S.mois === M().cur ? ", jusqu'ici" : '') +
      (S.emb ? ", payé avec ton salaire d'embauche" : '') +
      '</span>';
    g.innerHTML = x
      ? '<p><i style="--p:' +
        (x.toi ? '#46f0d2' : TEINTE()[x.g] || TEINTE().Autres) +
        '"></i><b>' +
        esc(x.c) +
        '</b><strong data-euros>' +
        duree(x.h) +
        '</strong></p><p class="n-note">' +
        (x.toi ? 'Ce qui te reste' : 'Tu travailles pour ça') +
        ' ' +
        quand(x) +
        '. ' +
        P(x.v) +
        ' sur le mois, soit <span data-euros>' +
        duree(x.h * SEM) +
        '</span>.</p>' +
        (x.toi || x.dette
          ? ''
          : '<button type="button" class="g-suite" data-act="poste" data-c="' +
            esc(x.c) +
            '" data-m="' +
            S.mois +
            '">Voir ce poste</button>')
      : '<p class="n-note">' +
        (e > 0.02
          ? 'Ton contrat fait ' +
            Z.sem +
            NB +
            'h. Les <span data-euros>' +
            duree(e) +
            '</span> de plus ont été payées autrement : aides, ventes, prêt ou réserve.'
          : 'Il reste <span data-euros>' + duree(-e) + '</span> par semaine pour toi.') +
        ' Touche une plage pour savoir pour qui tu travailles.</p>';
  }
  function tracer() {
    const z = $('hr-ag');
    if (z) z.innerHTML = agenda();
  }
  function glisser(k) {
    // les plages rétrécissent ou s'étirent avec le salaire
    cancelAnimationFrame(RAF);
    const de = S.k,
      t0 = performance.now();
    if (NEO.reduit || document.hidden) {
      S.k = k;
      tracer();
      return;
    }
    const pas = (t) => {
      const u = Math.min(1, (t - t0) / 620),
        e = 1 - Math.pow(1 - u, 3);
      S.k = de + (k - de) * e;
      tracer();
      if (u < 1) RAF = requestAnimationFrame(pas);
    };
    RAF = requestAnimationFrame(pas);
  }
  const semaines = (h, s) => {
    const n = h / s;
    if (n < 0.95) {
      const j = h / JOUR;
      return j < 1.05 ? '' : ', soit ' + (Math.round(j * 2) / 2).toLocaleString('fr-FR') + ' jours de travail';
    }
    return ', soit ' + (n < 1.05 ? 'une semaine' : (Math.round(n * 2) / 2).toLocaleString('fr-FR') + ' semaines') + ' de travail';
  };
  function convertisseur() {
    const z = $('hr-res'),
      v = parseFloat(
        String(S.prix)
          .replace(/[\s\u00a0\u202f€]/g, '')
          .replace(',', '.')
      );
    if (!z) return;
    if (!(v > 0)) {
      z.innerHTML = '';
      return;
    }
    const p = paye(),
      h = v / p.taux,
      f = v / (embauche() / p.heures);
    z.innerHTML =
      '<p><b data-euros>' +
      duree(h) +
      "</b>de ton travail d'aujourd'hui" +
      semaines(h, p.sem) +
      '.</p><p class="n-note">Le même prix après l\'embauche, à <span data-euros>' +
      B().eur0(embauche()) +
      '</span> par mois : <span data-euros>' +
      duree(f) +
      '</span>.</p>';
  }
  function rendre() {
    const b = B(),
      p = paye();
    if (!p.taux) return '';
    const Ms = M().months.filter((m) => m <= M().cur && M().stat[m] && postes(m).length);
    if (!Ms.length) return '';
    // le dernier mois fini : le premier du mois, avant tout paiement, c'est celui d'hier, même sur une page restée ouverte la nuit
    if (!S.choisi || Ms.indexOf(S.mois) < 0) S.mois = Ms.filter((m) => m < M().cur).pop() || Ms[0];
    const i = Ms.indexOf(S.mois),
      f = '<path d="M14.500 5l-7 7 7 7"/>',
      g = '<path d="M9.500 5l7 7-7 7"/>';
    S.k = S.emb ? embauche() / p.net : 1;
    return (
      '<div class="n-carte hr-carte"><header><h2>Ta semaine de travail</h2><p class="n-note" data-euros>Une heure de ton travail vaut ' +
      b.eur(p.taux) +
      ' net : ' +
      b.eur(p.net) +
      ' pour ' +
      Math.round(p.heures) +
      NB +
      'h par mois. Voici pour qui tu travailles, du lundi au vendredi.</p></header><div class="hr-m"><button type="button" class="n-rond" data-act="hr-mois" data-d="-1" aria-label="Mois d\'avant"' +
      (i <= 0 ? ' disabled' : '') +
      '>' +
      NEO.svg(f, 20) +
      '</button><b>' +
      b.fml(S.mois).replace(/^./, (c) => c.toUpperCase()) +
      '</b><button type="button" class="n-rond" data-act="hr-mois" data-d="1" aria-label="Mois d\'après"' +
      (i >= Ms.length - 1 ? ' disabled' : '') +
      '>' +
      NEO.svg(g, 20) +
      '</button></div><p class="hr-tot" id="hr-tot"></p><div class="hr-ag" id="hr-ag">' +
      agenda() +
      '</div><div class="hr-h" aria-hidden="true"><span>9' +
      NB +
      'h</span><span>midi</span><span>17' +
      NB +
      'h</span></div><div class="hr-lu" id="hr-lu" aria-live="polite"></div>' +
      '<div class="w-duree hr-s" role="group" aria-label="Ton salaire"><button type="button" data-act="hr-sal" data-v="0" aria-pressed="' +
      !S.emb +
      '"' +
      (S.emb ? '' : ' class="on"') +
      '>Aujourd\'hui</button><button type="button" data-act="hr-sal" data-v="1" aria-pressed="' +
      S.emb +
      '"' +
      (S.emb ? ' class="on"' : '') +
      ">Après l'embauche</button></div>" +
      '<h3>Combien d\'heures pour ça ?</h3><label class="hr-p"><span>Un prix</span><input id="hr-prix" type="text" inputmode="decimal" autocomplete="off" placeholder="150" value="' +
      esc(S.prix) +
      '"><em>€</em></label><div id="hr-res" class="hr-res" aria-live="polite"></div><button type="button" class="d-bt hr-tout" data-act="hr-bascule" aria-pressed="' +
      ON +
      '">' +
      NEO.svg(NEO.IC.horloge, 20) +
      '<span>' +
      (ON ? 'Revenir aux euros' : 'Toute la page en heures') +
      '</span></button></div>'
    );
  }
  function apres(s) {
    tracer(); // la largeur des plages ne se mesure qu'une fois à l'écran : les noms qui tiennent en dépendent
    lire();
    convertisseur();
    const i = s.querySelector('#hr-prix');
    if (i)
      i.addEventListener('input', () => {
        S.prix = i.value;
        convertisseur();
      });
  }
  Object.assign(NEO.ACTES, {
    'hr-bascule': () => basculer(!ON),
    'hr-poste': (b) => {
      S.sel = S.sel === b.dataset.c ? null : b.dataset.c;
      tracer();
      lire();
    },
    'hr-mois': (b) => {
      const m = +b.dataset.d < 0 ? B().prevM(S.mois) : B().nextM(S.mois);
      S.mois = m;
      S.choisi = true;
      S.sel = null;
      const s = $('b-heures');
      if (s) {
        s.querySelector('.n-carte').outerHTML = rendre();
        apres(s);
        const n = s.querySelector('[data-act="hr-mois"][data-d="' + b.dataset.d + '"]');
        if (n && !n.disabled) n.focus({preventScroll: true});
      }
    },
    'hr-sal': (b) => {
      S.emb = b.dataset.v === '1';
      b.parentNode.querySelectorAll('button').forEach((x) => {
        const o = x === b;
        x.classList.toggle('on', o);
        x.setAttribute('aria-pressed', o);
      });
      glisser(S.emb ? embauche() / paye().net : 1);
      lire();
    }
  });
  NEO.module('gagner', {id: 'heures', ordre: 12, haut: 640, rendre, apres});
  let premier = true;
  NEO.apres.push(() => {
    poser();
    if (premier && NEO.ls('heures') === 1) basculer(true, true);
    premier = false;
  });
  NEO.heures = {basculer, enHeures, duree, semaines, paye, semaine, postes, etat: () => S, actif: () => ON, quand};
})();
