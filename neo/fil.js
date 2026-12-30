'use strict';
/* Le fil : ce qui s'est passé ailleurs et qui te touche, du plus fort au plus faible ; puis ce que ton agent guette, avec la date.
   La grosseur d'un nœud suit l'effet en euros sur un an. « Pas pour moi » se retient et pèse sur la suite. */
(function () {
  const NEO = window.NEO;
  if (!NEO) return;
  const $ = (id) => document.getElementById(id),
    B = () => window.BUDGET,
    X = () => window.MESURES,
    FI = () => window.FIL,
    dit = (t) => B().esc(NEO.typo(t)),
    P0 = (v, o) => NEO.prix(v, Object.assign({rond: 1}, o || {}));
  let VUE = 'toi',
    TOUT = false;
  const COURT = 5;
  const theme = () => (NEO.monde ? NEO.monde.etat.theme : '');
  const an = (d) => B().fj(d) + (d.slice(0, 4) === NEO.M.today.slice(0, 4) ? '' : ' ' + d.slice(0, 4));
  function gros(e) {
    // l'effet, en peu de mots
    if (e.v == null) return {b: e.nom, s: ''};
    const per = e.per === 'mois' ? 'par mois' : 'par an',
      r = (v) => (Math.abs(v) < 10 && Math.abs(v - Math.round(v)) > 0.004 ? NEO.prix(v) : P0(v));
    if (e.v2 != null) return {b: 'De ' + r(Math.abs(e.v)) + ' à ' + r(Math.abs(e.v2)), s: per + (e.v < 0 ? ' en plus à payer' : '')};
    return e.type === 'evite'
      ? {b: r(Math.abs(e.v)), s: per + ' que tu gardes'}
      : {b: (e.v > 0 ? '+' : '−') + r(Math.abs(e.v)), s: per + (e.pour ? ' ' + e.pour : '')};
  }
  const taille = (x) => Math.round(10 + Math.min(16, Math.sqrt(x.an) * 0.52));
  function rang(x) {
    const e = x.effet,
      g = gros(e),
      t = taille(x);
    return (
      '<li style="--p:' +
      e.coul +
      ';--t:' +
      t +
      'px"' +
      (x.avis === 'non' ? ' class="non"' : '') +
      '><button type="button" data-act="fi-ouvrir" data-id="' +
      B().esc(x.id) +
      '"><i></i><span class="fi-e"><b>' +
      g.b +
      '</b>' +
      (g.s ? ' <small>' + dit(g.s) + '</small>' : '') +
      '</span><span class="fi-t">' +
      dit(x.titre) +
      '</span><small class="fi-s">' +
      dit((x.source.n || 'Source') + ', ' + an(x.date)) +
      '</small></button></li>'
    );
  }
  function guet() {
    const L = FI()
        .agenda(NEO.M)
        .slice(0, TOUT ? 99 : 7),
      j = (d) => B().diffDays(NEO.M.today, d);
    return {
      n: FI().agenda(NEO.M).length,
      h:
        '<ol class="fi-fil futur">' +
        L.map((x) => {
          const k = j(x.le);
          return (
            '<li style="--p:#8fceff;--t:' +
            (k <= 14 ? 16 : 11) +
            'px"><button type="button" data-act="' +
            (x.type === 'fil' ? 'fi-ouvrir' : 'ms-ouvrir') +
            '" data-id="' +
            B().esc(x.id) +
            '"><i></i><span class="fi-e"><b>' +
            dit(an(x.le)) +
            '</b> <small>' +
            (k === 0 ? "aujourd'hui" : k === 1 ? 'demain' : 'dans ' + k + '\u00a0jours') +
            '</small></span><span class="fi-t">' +
            dit(x.t) +
            '</span></button></li>'
          );
        }).join('') +
        '</ol>'
    };
  }
  function rendre() {
    const T = FI().liste(NEO.M),
      th = theme(),
      L = T.filter((x) => (!th || x.th.includes(th)) && x.avis !== 'non'),
      ec = T.filter((x) => x.avis === 'non'),
      V = TOUT ? L : L.slice(0, COURT),
      nom = th ? (X().THEMES.find((t) => t[0] === th) || [])[1] : '';
    let c,
      reste = 0;
    if (VUE === 'guet') {
      const g = guet();
      c = g.h;
      reste = g.n > 7 && !TOUT ? g.n : 0;
    } else {
      c = L.length
        ? '<ol class="fi-fil">' + V.map(rang).join('') + '</ol>'
        : '<p>' + (th ? 'Rien de neuf sur ce sujet.' : 'Rien de neuf.') + '</p>';
      reste = L.length > V.length ? L.length : 0;
    }
    return (
      '<div class="n-carte fi-carte"><header><h2>Le fil qui te concerne</h2><p class="n-note">' +
      (VUE === 'guet'
        ? 'Ce que je vais vérifier, et quel jour.'
        : 'Trié par ce que ça change sur ton compte' + (nom ? ', sur : ' + nom.toLowerCase() : '') + '.') +
      '</p></header><div class="f-seg" role="group" aria-label="Quel fil"><button type="button" data-act="fi-vue" data-v="toi" aria-pressed="' +
      (VUE === 'toi') +
      '" class="' +
      (VUE === 'toi' ? 'on' : '') +
      '">Déjà arrivé</button><button type="button" data-act="fi-vue" data-v="guet" aria-pressed="' +
      (VUE === 'guet') +
      '" class="' +
      (VUE === 'guet' ? 'on' : '') +
      '">Ce que je guette</button></div>' +
      c +
      (reste
        ? '<button type="button" class="d-bt ms-plus" data-act="fi-tout"><span>' +
          (VUE === 'guet' ? 'Voir les ' + reste + ' dates' : 'Voir les ' + reste + ' nouvelles') +
          '</span></button>'
        : '') +
      (VUE === 'toi' && ec.length
        ? '<p class="n-note fi-ec">' +
          B().plural(ec.length, 'nouvelle mise', 'nouvelles mises') +
          ' de côté. <button type="button" data-act="fi-ecartees">Les revoir</button></p>'
        : '') +
      '</div>'
    );
  }
  function refaire(q) {
    const s = $('b-fil');
    if (!s || !s.firstChild) return;
    s.innerHTML = rendre();
    if (q) {
      const f = s.querySelector(q);
      if (f) f.focus({preventScroll: true});
    }
  }
  NEO.module('agent', {
    id: 'fil',
    ordre: 8,
    haut: 700,
    cadran: () => {
      const n = FI()
        .liste(NEO.M)
        .filter((x) => x.age <= 14).length;
      return {v: B().plural(n, 'nouvelle'), t: 'en deux semaines'};
    },
    rendre: () => (FI() && ((NEO.M.D || {}).fil || []).length ? rendre() : '')
  });
  if (NEO.monde) NEO.monde.sur.push(() => refaire());

  /* ---------- la fiche d'une nouvelle ---------- */
  function fiche(id) {
    const x = FI()
      .liste(NEO.M)
      .find((k) => k.id === id);
    if (!x) return;
    const e = x.effet,
      g = gros(e),
      m = x.mesure && X().trouver(NEO.M, x.mesure),
      p = x.piste && window.PISTES && window.PISTES.trouver(NEO.M, x.piste),
      lien = (s) => '<a href="' + B().esc(s.u) + '" target="_blank" rel="noopener">' + dit(s.n) + '</a>' + (s.d ? ', ' + dit(an(s.d)) : ''),
      S = [x.source].concat(x.autres).filter((s) => s && /^https:/.test(s.u || ''));
    NEO.feuille({
      titre: dit(x.titre),
      id: 'fi-' + id,
      classe: 'fi-fiche',
      html:
        '<div class="fi-effet" style="--p:' +
        e.coul +
        '"><b>' +
        g.b +
        '</b><span>' +
        (g.s ? dit(g.s) + '. ' : '') +
        dit(e.t) +
        '</span></div>' +
        (x.raison ? '<p class="fi-pq"><b>Pourquoi je te le montre.</b> ' + NEO.texte(x.raison) + '</p>' : '') +
        '<h3>Ce qui se passe</h3><p>' +
        dit(x.resume) +
        '</p>' +
        (x.oppose ? "<h3>L'autre son de cloche</h3><p>" + dit(x.oppose) + '</p>' : '') +
        (m || p
          ? '<h3>À ouvrir</h3><div class="n-liste">' +
            (m
              ? NEO.ligne(dit(m.nom), dit(X().ecrire(m)), {
                  puce: X().VERDICTS[m.badge][1],
                  act: 'ms-ouvrir',
                  data: ' data-id="' + B().esc(m.id) + '"'
                })
              : '') +
            (p
              ? NEO.ligne(dit(p.nom), p.gain > 0 ? P0(p.gain) : '', {
                  puce: '#ffd36a',
                  sous: 'une de tes pistes',
                  act: 'mo-piste',
                  data: ' data-id="' + B().esc(p.id) + '"'
                })
              : '') +
            '</div>'
          : '') +
        (x.suite && x.suite.le
          ? '<h3>La suite</h3><p>' +
            dit(
              x.suite.le >= NEO.M.today
                ? 'Le ' + an(x.suite.le) + ' : ' + x.suite.t + '.'
                : x.suite.t + ', prévu le ' + an(x.suite.le) + '.'
            ) +
            '</p>'
          : '') +
        '<h3>Lu chez</h3><ul class="fi-src">' +
        S.map((s) => '<li>' + lien(s) + '</li>').join('') +
        '</ul>' +
        '<div class="fi-avis" role="group" aria-label="Ton avis sur cette nouvelle"><button type="button" class="d-bt' +
        (x.avis === 'oui' ? ' fort' : '') +
        '" data-act="fi-avis" data-v="oui" data-id="' +
        B().esc(id) +
        '" aria-pressed="' +
        (x.avis === 'oui') +
        '"><span>Utile</span></button><button type="button" class="d-bt' +
        (x.avis === 'non' ? ' fort' : '') +
        '" data-act="fi-avis" data-v="non" data-id="' +
        B().esc(id) +
        '" aria-pressed="' +
        (x.avis === 'non') +
        '"><span>Pas pour moi</span></button></div><p class="n-note">Je m\'en sers pour trier les suivantes.</p>'
    });
  }
  function ecartees() {
    const L = FI()
      .liste(NEO.M)
      .filter((x) => x.avis === 'non');
    NEO.feuille({
      titre: 'Mises de côté',
      id: 'fi-ec',
      html:
        '<div class="n-liste">' +
        L.map((x) =>
          NEO.ligne(dit(x.titre), '', {
            sous: dit((x.source.n || '') + ', ' + an(x.date)),
            act: 'fi-ouvrir',
            data: ' data-id="' + B().esc(x.id) + '"'
          })
        ).join('') +
        '</div>'
    });
  }

  /* ---------- le journal des sources : ce qui est tombé, ce qui a pris le relais ---------- */
  function journal() {
    // la tournée du matin d'abord, quand le robot l'a écrite, puis ce qui arrive aux sources
    const M = NEO.M,
      L = X().evenements(M),
      Q = X().sante(M),
      E = NEO.chiffres.EVN,
      prix = NEO.capteur ? NEO.capteur('prix') : null,
      tour = NEO.matin ? NEO.matin.tournee() : '';
    if (!L.length && !prix && !tour) return '';
    const muettes = new Set(Q.pannes.filter((p) => p.x.depuisPanne || p.x.etat === 'panne').map((p) => p.x.org)),
      sans = Q.pannes.filter((p) => X().sans(M, p.m, [p.x.org]).verdict === 'gardee').length;
    const dites = muettes.size
      ? B().plural(muettes.size, 'source ne répond', 'sources ne répondent') +
        ' plus. ' +
        (sans
          ? B().plural(sans, 'chiffre reste sur sa dernière valeur.', 'chiffres restent sur leur dernière valeur.')
          : "Aucun chiffre perdu : d'autres ont pris le relais.")
      : 'Toutes les sources répondent.';
    const ligne = (e) => {
      const k = E[e.type] || ['Noté', '#b4b0c6'];
      return NEO.ligne(dit(k[0] + ' : ' + (/^(cherche|vendeur)$/.test(e.type) ? e.m.nom : e.nom)), '', {
        puce: k[1],
        sous: dit(B().fj(e.le.slice(0, 10)) + '. ' + e.t),
        act: 'ms-ouvrir',
        data: ' data-id="' + B().esc(e.m.id) + '"'
      });
    };
    const seul =
      !tour && prix && prix.lu_le && window.MATIN
        ? '<p class="n-note jo-robot">' + dit("Ton robot a lu l'Insee " + window.MATIN.moment(M, prix.lu_le) + '.') + '</p>'
        : '';
    const liste =
      '<p class="n-note">' + dites + '</p>' + (L.length ? '<div class="n-liste">' + L.slice(0, 6).map(ligne).join('') + '</div>' : '');
    return (
      '<div class="n-carte jo-carte' +
      (tour ? ' deux' : '') +
      '">' +
      (tour
        ? tour + '<div class="jo-reste"><h3 class="jo-h">Quand une source se tait</h3>' + liste + '</div>'
        : '<header><h2>Quand une source se tait</h2></header>' + liste + seul) +
      '</div>'
    );
  }
  NEO.module('agent', {
    id: 'journal',
    ordre: 12,
    large: 1,
    haut: 620,
    cadran: () => {
      const P = NEO.matin && NEO.matin.passage(),
        n = new Set(
          X()
            .sante(NEO.M)
            .pannes.map((p) => p.x.org)
        ).size;
      if (NEO.capteur.enRoute('mesures') || NEO.capteur.enRoute('titres')) return {v: '…', t: ''};
      return P
        ? {v: B().plural(P.n, 'page'), t: P.jour === NEO.M.today ? 'ouvertes ce matin' : 'ouvertes par le robot'}
        : {v: n ? B().plural(n, 'muette') : 'toutes', t: n ? 'relais assuré' : 'répondent'};
    },
    rendre: () => (NEO.chiffres && X().liste(NEO.M, X().robotLu()).length ? journal() : ''),
    apres: () => {
      if (NEO.matin) NEO.matin.brancher();
    }
  });
  Object.assign(NEO.ACTES, {
    'fi-ouvrir': (b) => fiche(b.dataset.id),
    'fi-vue': (b) => {
      VUE = b.dataset.v;
      TOUT = false;
      refaire('[data-act=fi-vue][data-v=' + VUE + ']');
    },
    'fi-tout': () => {
      TOUT = true;
      refaire();
    },
    'fi-ecartees': ecartees,
    'fi-avis': (b) => {
      const id = b.dataset.id,
        x = FI()
          .liste(NEO.M)
          .find((k) => k.id === id),
        v = x && x.avis === b.dataset.v ? '' : b.dataset.v;
      FI().noter(id, v);
      refaire();
      document.querySelectorAll('.fi-avis button').forEach((k) => {
        const on = k.dataset.v === v;
        k.classList.toggle('fort', on);
        k.setAttribute('aria-pressed', on);
      });
    }
  });
  NEO.filNeuf = {fiche, refaire, gros};
})();
