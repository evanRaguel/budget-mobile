'use strict';
/* « Emporter, montrer, cacher » : la valise. Tu choisis une période, des postes, des formats : chaque fichier entre dans la valise,
   l'étiquette dit son poids, et tu l'emportes. Tout est fabriqué ici (moteur/valise.js) et contrôlé avant de partir : solde du
   début, plus ce qui entre, moins ce qui sort, égale le solde de la page. L'affiche et la lampe ont leur propre fichier. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    V = () => window.VALISE,
    $ = (id) => document.getElementById(id);
  const e = (s) => B().esc(s),
    P = (c, o) => NEO.prix(c / 100, o),
    NB = '\u00a0';
  const nf = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
  const poids = (n) =>
    n < 1024 * 100
      ? Math.max(1, Math.round(n / 1024)) + NB + 'Ko'
      : n < 1048576
        ? Math.round(n / 1024) + NB + 'Ko'
        : B().dec(n / 1048576) + NB + 'Mo';

  /* ---------- 1. les formats ---------- */
  const XL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const FORMATS = {
    xlsx: {nom: 'Excel', court: 'Excel', quoi: 'des onglets, des formules et deux graphiques', type: XL, c: '#2fb67c'},
    pdf: {nom: 'Relevé PDF', court: 'Relevé', quoi: 'mois par mois, à imprimer ou à montrer', type: 'application/pdf', c: '#ff7a66'},
    csv: {nom: 'CSV', court: 'CSV', quoi: 'une simple liste, pour Numbers, Google Sheets et les autres', type: 'text/csv', c: '#8fceff'},
    journal: {
      nom: 'Comptabilité',
      court: 'Compta',
      quoi: 'chaque euro écrit deux fois, au débit et au crédit',
      type: 'text/csv',
      c: '#ffd36a'
    },
    json: {
      nom: 'Données brutes',
      court: 'Données',
      quoi: 'tout ce que ta page sait de toi, pour un autre logiciel',
      type: 'application/json',
      c: '#c9adff'
    }
  };
  const S = {
    per: 'tout',
    de: null,
    a: null,
    cats: null,
    liste: null,
    sansNoms: false,
    formats: new Set(['xlsx']),
    sel: null,
    F: {},
    tour: 0,
    touche: null,
    pret: null
  };
  const reduire = (t) => NEO.plat(t).trim().replace(/ +/g, '-');

  /* ---------- 2. ce qui part ---------- */
  function bornes() {
    const M = NEO.M,
      b = B();
    if (S.per === 'mois') return [M.cur, M.cur];
    if (S.per === 'dernier') return [b.prevM(M.cur), b.prevM(M.cur)];
    if (/^\d{4}$/.test(S.per)) return [S.per + '-01', S.per + '-12'];
    if (S.per === 'libre') {
      const L = [S.de || M.months[0], S.a || M.cur].sort();
      return L;
    }
    return [M.months[0], M.cur];
  }
  function choisir() {
    const M = NEO.M,
      [de, a] = bornes();
    S.F = {};
    S.sel = V().choisir({
      M,
      X: NEO.base(M),
      de,
      a,
      cats: S.cats,
      seuls: S.liste && S.liste.seuls,
      sansNoms: S.sansNoms,
      enfant: B().PERSO.enfant
    });
    return S.sel;
  }
  const entier = () => {
    const x = S.sel;
    return !x.partiel && x.de === NEO.M.months[0] && x.a === NEO.M.cur;
  };
  // pourquoi un format n'est pas proposé, en clair ; '' s'il l'est
  const refus = (k) =>
    (k === 'journal' || k === 'json') && S.sansNoms
      ? 'seulement avec les noms'
      : (k === 'journal' || k === 'json') && !entier()
        ? 'seulement avec tout'
        : '';
  const actifs = () => Object.keys(FORMATS).filter((k) => S.formats.has(k) && !refus(k));
  const nomFichier = (k) => {
    const x = S.sel,
      d =
        x.de === x.a
          ? x.de
          : x.de.slice(5) === '01' && x.a.slice(5) === '12' && x.de.slice(0, 4) === x.a.slice(0, 4)
            ? x.de.slice(0, 4)
            : x.de === NEO.M.months[0] && x.a === NEO.M.cur
              ? 'depuis-le-debut'
              : x.de + '_' + x.a;
    const quoi = S.liste
      ? reduire(S.liste.titre).slice(0, 40)
      : S.cats
        ? S.cats.size === 1
          ? reduire([...S.cats][0])
          : 'selection'
        : 'comptes';
    return {
      xlsx: quoi + '-' + d + '.xlsx',
      csv: quoi + '-' + d + '.csv',
      pdf: 'releve-' + (x.partiel ? quoi + '-' : '') + d + '.pdf',
      journal: 'ecritures-comptables.csv',
      json: 'donnees-' + NEO.M.today + '.json'
    }[k];
  };
  const livre = () => {
    const J = NEO.verdict && NEO.verdict.juger();
    return J && !J.ko ? J.livre : null;
  };
  const instant = () => (window.TODAY_TEST ? new Date(window.TODAY_TEST) : new Date());
  function pagesExcel() {
    return V().pages(S.sel, {livre: entier() ? livre() : null, quand: instant()});
  }
  function fabriquer(k) {
    if (S.F[k]) return S.F[k];
    const x = S.sel;
    let u;
    if (k === 'xlsx') u = V().classeur(x, {pages: pagesExcel(), quand: instant()});
    else if (k === 'csv') u = new TextEncoder().encode(V().csv(x));
    else if (k === 'journal') {
      const L = livre();
      if (!L) throw new Error('le grand livre manque');
      u = new TextEncoder().encode(V().journal(L));
    } else if (k === 'json') u = new TextEncoder().encode(JSON.stringify(B().brut(), null, 1));
    else u = releve(x);
    return (S.F[k] = {k, nom: nomFichier(k), type: FORMATS[k].type, u});
  }
  // le relevé : mois par mois, comme celui d'une banque
  function releve(x) {
    const b = B(),
      eur = (c) => b.eur(c / 100),
      d = window.BUDGET_PLUS4_API.PDF.doc('Relevé'),
      t = x.tot,
      jj = (o) => o.date.slice(8, 10) + '/' + o.date.slice(5, 7) + '/' + o.date.slice(2, 4),
      solde = x.debut != null;
    d.titre(
      'Relevé ' + x.titre,
      b.plural(x.L.length, 'opération') +
        ', préparé le ' +
        b.fj(NEO.M.today) +
        ' ' +
        NEO.M.today.slice(0, 4) +
        " par ma page budget. Ce n'est pas un document de la banque."
    );
    if (solde) d.ligne('Solde au début', eur(x.debut));
    d.ligne('Entré', eur(t.entre));
    d.ligne('Sorti', '-' + eur(t.sort));
    if (solde) d.ligne('Solde à la fin', eur(x.fin), {bold: 1});
    const cols = [{t: 'Date', w: 52}, {t: 'Opération'}, {t: 'Poste', w: 140}, {t: 'Montant', w: 74, right: 1}].concat(
      solde ? [{t: 'Solde', w: 74, right: 1}] : []
    );
    x.mois.forEach((m) => {
      const L = x.L.filter((o) => o.mois === m);
      if (!L.length) return;
      d.h2(b.fml(m).replace(/^./, (c) => c.toUpperCase()));
      d.table(
        cols,
        L.map((o) => [jj(o), o.nom, o.cat, eur(o.c)].concat(solde ? [eur(o.solde)] : []))
      );
    });
    return d.build();
  }

  /* ---------- 3. emporter ---------- */
  const enFichier = (f) => new File([f.u], f.nom, {type: f.type});
  function telecharger(f) {
    const u = URL.createObjectURL(new Blob([f.u], {type: f.type})),
      a = document.createElement('a');
    a.href = u;
    a.download = f.nom;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
  // la feuille de partage du téléphone accepte-t-elle ces fichiers ? Sur un ordinateur, un téléchargement est plus simple
  function partageable(L) {
    try {
      return navigator.maxTouchPoints > 0 && !!navigator.canShare && navigator.canShare({files: L.map(enFichier)});
    } catch (x) {
      return false;
    }
  }
  // 'partage', 'annule' ou 'telecharge'. Plusieurs fichiers à télécharger = un seul zip
  async function emporter(L, titre) {
    if (partageable(L)) {
      try {
        await navigator.share({files: L.map(enFichier), title: titre});
        return 'partage';
      } catch (x) {
        if (x && x.name === 'AbortError') return 'annule';
      }
    }
    if (L.length === 1) telecharger(L[0]);
    else
      telecharger({
        nom: 'valise-' + NEO.M.today + '.zip',
        type: 'application/zip',
        u: V().zip(
          L.map((f) => [f.nom, f.u]),
          instant()
        )
      });
    return 'telecharge';
  }
  NEO.emporter = emporter;
  NEO.partageable = partageable;
  NEO.poidsFichier = poids;

  /* ---------- 4. l'écran ---------- */
  const FIG = {
    // le dessin de chaque papier, posé dans la valise
    xlsx: '<path d="M0 12H46M0 24H46M0 36H46M0 48H46M15 0V60M31 0V60"/>',
    csv: '<path d="M6 12H34M6 21H40M6 30H28M6 39H38M6 48H32"/>',
    pdf: '<path d="M6 10H26M6 20H40M6 28H40M6 36H40M6 44H30"/>',
    journal: '<path d="M23 6V54M6 14H18M6 24H16M6 34H18M28 19H40M28 29H38M28 39H40"/>',
    json: '<path d="M17 10c-6 0-6 4-6 9s0 9-5 9c5 0 5 4 5 9s0 9 6 9M29 10c6 0 6 4 6 9s0 9 5 9c-5 0-5 4-5 9s0 9-6 9"/>'
  };
  const papier = (k) =>
    '<div class="va-doc" data-k="' +
    k +
    '" style="--c:' +
    FORMATS[k].c +
    '"><svg viewBox="0 0 46 60" aria-hidden="true">' +
    FIG[k] +
    '</svg><b>' +
    FORMATS[k].court +
    '</b></div>';
  // les autocollants : les endroits où il a vraiment vécu, lus dans ses paiements
  const autocollants = () =>
    [
      ...new Set(
        NEO.sejours(NEO.M)
          .map((s) => String(s.zone || '').split(' et ')[0])
          .filter(Boolean)
      )
    ].slice(0, 5);
  function scene() {
    return (
      '<div class="va-scene" aria-hidden="true"><div class="va-val" id="va-val"><div class="va-d"><i></i><div class="va-docs" id="va-docs"></div></div><div class="va-g"><div class="va-in"><i></i><i></i></div><div class="va-out">' +
      autocollants()
        .map((t, i) => '<span class="s' + i + '">' + e(t) + '</span>')
        .join('') +
      '</div></div><div class="va-tag"><i></i><p><b id="va-n"></b><small id="va-p"></small></p></div></div></div>'
    );
  }
  function periodes() {
    const A = [...new Set(NEO.M.months.map((m) => m.slice(0, 4)))].reverse().map((a) => [a, a]);
    return [
      ['tout', 'Tout'],
      ['mois', 'Ce mois-ci'],
      ['dernier', 'Le mois dernier']
    ]
      .concat(A, [['libre', 'De… à…']])
      .map(
        ([k, t]) =>
          '<button type="button" data-act="va-per" data-k="' +
          k +
          '" aria-pressed="' +
          (S.per === k) +
          '" class="' +
          (S.per === k ? 'on' : '') +
          '">' +
          t +
          '</button>'
      )
      .join('');
  }
  const listeMois = (id, v) =>
    '<select id="' +
    id +
    '" aria-label="' +
    (id === 'va-de' ? 'Du mois de' : 'Au mois de') +
    '">' +
    NEO.M.months
      .slice()
      .reverse()
      .map((m) => '<option value="' + m + '"' + (m === v ? ' selected' : '') + '>' + B().fml(m) + '</option>')
      .join('') +
    '</select>';
  function formats() {
    return Object.keys(FORMATS)
      .map((k) => {
        const f = FORMATS[k],
          r = refus(k),
          on = S.formats.has(k) && !r;
        return (
          '<button type="button" class="va-f' +
          (on ? ' on' : '') +
          '" role="checkbox" aria-checked="' +
          on +
          '" data-act="va-fmt" data-k="' +
          k +
          '"' +
          (r ? ' aria-disabled="true"' : '') +
          ' style="--c:' +
          f.c +
          '"><i></i><span><b>' +
          f.nom +
          '</b><small data-poids="' +
          k +
          '">' +
          r +
          '</small></span></button>'
        );
      })
      .join('');
  }
  const quoi = () => {
    const k = S.touche || actifs()[0];
    return k ? FORMATS[k].nom + ' : ' + FORMATS[k].quoi + '.' : 'Choisis au moins un format.';
  };
  function bilan() {
    const x = S.sel,
      b = B();
    if (!x.L.length) return '<p class="n-note">Aucune opération ici. Choisis une autre période ou d\'autres postes.</p>';
    const tete = '<p class="va-dit"><b>' + b.plural(x.L.length, 'opération') + '</b>, ' + (x.de === x.a ? 'en ' : '') + x.titre + '.</p>';
    if (x.debut == null)
      return (
        tete +
        '<p class="n-note">' +
        (x.tot.entre ? 'Entré ' + P(x.tot.entre) + ', sorti ' : 'En tout, ') +
        P(x.tot.sort) +
        ". Sans tous les postes, un solde ne voudrait rien dire : il n'y est pas.</p>"
      );
    const c = (nom, v, cl) => '<span' + (cl ? ' class="' + cl + '"' : '') + '><small>' + nom + '</small>' + P(v) + '</span>';
    return (
      tete +
      '<div class="va-eq">' +
      c('au début', x.debut) +
      '<i>+</i>' +
      c('entré', x.tot.entre) +
      '<i>−</i>' +
      c('sorti', x.tot.sort) +
      '<i>=</i>' +
      c(x.juste ? 'le bon solde' : 'ne tombe pas juste', x.fin, x.juste ? 'ok' : 'ko') +
      '</div>'
    );
  }
  function ecran() {
    const n = S.cats ? S.cats.size : 0;
    return (
      scene() +
      '<div class="va-fmts" id="va-fmts" role="group" aria-label="Formats">' +
      formats() +
      '</div><p class="n-note va-quoi" id="va-quoi" aria-live="polite">' +
      quoi() +
      '</p>' +
      '<h3>Quelle période ?</h3><div class="va-chips" id="va-per" role="group" aria-label="Période">' +
      periodes() +
      '</div><div class="va-libre" id="va-libre"' +
      (S.per === 'libre' ? '' : ' hidden') +
      '>' +
      listeMois('va-de', S.de || NEO.M.months[0]) +
      '<span>à</span>' +
      listeMois('va-a', S.a || NEO.M.cur) +
      '</div>' +
      '<div id="va-bilan" aria-live="polite">' +
      bilan() +
      '</div><button type="button" class="va-postes" data-act="' +
      (S.liste ? 'va-reprendre' : 'va-postes') +
      '"><span><b>' +
      (S.liste ? e(S.liste.titre) : n ? (n === 1 ? e([...S.cats][0]) : n + ' postes') : 'Tous les postes') +
      '</b><small>' +
      (S.liste ? 'touche pour reprendre toutes tes opérations' : n ? 'touche pour en changer' : "touche pour n'en garder que certains") +
      '</small></span>' +
      NEO.svg(S.liste ? NEO.IC.croix : NEO.IC.suite, 18) +
      '</button>' +
      '<button type="button" class="co-regle" role="switch" data-act="va-noms" aria-checked="' +
      S.sansNoms +
      '"><span><b>Sans les noms des gens</b><small>Virements, paye et médecins perdent leur nom. Les enseignes où tu paies par carte restent.</small></span><i></i></button>' +
      '<p class="n-note va-pied">Tout est fabriqué sur ton appareil. Rien ne part si tu ne l\'envoies pas.</p><div class="va-bas"><button type="button" class="d-bt fort" id="va-go" data-act="va-go"></button><button type="button" class="d-bt" data-act="va-voir">Voir dedans</button></div>'
    );
  }
  function ouvrir(o) {
    o = o || {};
    if (o.format) S.formats = new Set([].concat(o.format));
    if (o.per) S.per = o.per;
    if (o.de) {
      S.per = 'libre';
      S.de = o.de;
      S.a = o.a || o.de;
    }
    if (o.cats !== undefined || o.liste) S.cats = o.cats && o.cats.length ? new Set(o.cats) : null;
    S.liste = o.liste ? {titre: o.liste.titre, seuls: new Set(o.liste.L.map((x) => x.i))} : null;
    if (o.liste && !o.per && !o.de) S.per = 'tout';
    if (o.sansNoms != null) S.sansNoms = o.sansNoms;
    S.touche = null;
    choisir();
    NEO.feuille({
      id: 'valise',
      titre: 'La valise',
      large: 1,
      classe: 'n-va',
      html: ecran(),
      apres: (c, retour) => {
        if (retour) c.innerHTML = ecran();
        lier();
        ranger(!retour);
        preparer();
      }
    });
  }
  function lier() {
    ['va-de', 'va-a'].forEach((id) => {
      $(id).onchange = () => {
        S.de = $('va-de').value;
        S.a = $('va-a').value;
        choisir();
        rafraichir();
      };
    });
    const on = document.querySelector('#va-per .on');
    if (on) NEO.centrer(on);
  }
  // après un choix : le bilan, les formats possibles, les papiers dans la valise
  function rafraichir() {
    if (!$('va-bilan')) return;
    $('va-bilan').innerHTML = bilan();
    $('va-libre').hidden = S.per !== 'libre';
    $('va-quoi').textContent = quoi();
    document.querySelectorAll('#va-fmts button').forEach((x) => {
      const k = x.dataset.k,
        r = refus(k),
        on = S.formats.has(k) && !r;
      x.classList.toggle('on', on);
      x.setAttribute('aria-checked', on);
      if (r) x.setAttribute('aria-disabled', 'true');
      else x.removeAttribute('aria-disabled');
      x.querySelector('small').textContent = r;
    });
    document.querySelectorAll('#va-per button').forEach((x) => {
      const on = x.dataset.k === S.per;
      x.classList.toggle('on', on);
      x.setAttribute('aria-pressed', on);
      if (on) NEO.centrer(x);
    });
    ranger();
    preparer();
  }
  function ranger(premier) {
    // les papiers entrent et sortent de la valise
    const z = $('va-docs');
    if (!z) return;
    const A = actifs(),
      la = [...z.children].filter((d) => !d.classList.contains('sort'));
    $('va-val').classList.remove('fermee');
    la.forEach((d) => {
      if (!A.includes(d.dataset.k)) {
        d.classList.remove('entre');
        d.style.animationDelay = '';
        d.classList.add('sort');
        setTimeout(() => d.remove(), NEO.reduit ? 0 : 320);
      }
    });
    A.forEach((k, i) => {
      let d = la.find((y) => y.dataset.k === k);
      if (!d) {
        z.insertAdjacentHTML('beforeend', papier(k));
        d = z.lastElementChild;
        if (!NEO.reduit) {
          d.classList.add('entre');
          d.style.animationDelay = (premier ? 0.45 + i * 0.1 : 0) + 's';
        }
      }
      d.style.setProperty('--r', i - (A.length - 1) / 2);
      d.style.zIndex = i;
    });
  }
  /* Les fichiers sont préparés d'avance, un par un, entre deux images : au moment d'appuyer, tout est prêt. Un téléphone n'ouvre sa feuille
   de partage que si on la demande au moment du geste. */
  function preparer() {
    const n = ++S.tour,
      A = actifs(),
      bt = $('va-go'),
      vide = !S.sel.L.length;
    if (!bt) return;
    S.pret = null;
    bt.disabled = true;
    bt.textContent = vide ? 'Rien à emporter ici' : A.length ? 'Je prépare…' : 'Choisis un format';
    $('va-n').textContent = nf(S.sel.L.length);
    $('va-p').textContent = S.sel.L.length > 1 ? 'opérations' : 'opération';
    if (!A.length || vide) return;
    const F = [],
      un = (i) => {
        if (n !== S.tour || !$('va-go')) return;
        if (i === A.length) {
          const t = F.reduce((s, f) => s + f.u.length, 0);
          S.pret = F;
          bt.disabled = false;
          bt.textContent = (partageable(F) ? 'Envoyer ou enregistrer' : 'Télécharger') + ', ' + poids(t);
          $('va-p').textContent = poids(t);
          return;
        }
        let f;
        try {
          f = fabriquer(A[i]);
        } catch (x) {
          console.error('valise', x);
          bt.textContent = FORMATS[A[i]].nom + " n'a pas pu être fabriqué";
          return;
        }
        F.push(f);
        const em = document.querySelector('[data-poids="' + A[i] + '"]');
        if (em) em.textContent = poids(f.u.length);
        setTimeout(() => un(i + 1), 20);
      };
    setTimeout(() => un(0), 60);
  }
  async function partir() {
    const F = S.pret;
    if (!F || !F.length) return;
    const v = $('va-val');
    v.classList.add('fermee');
    const suite = async () => {
      const r = await emporter(F, 'Mes comptes, ' + S.sel.titre),
        rouvrir = () => {
          const z = $('va-val');
          if (z) z.classList.remove('fermee');
        };
      S.dernier = r;
      if (r === 'annule') {
        rouvrir();
        return;
      }
      B().toast(
        r === 'partage'
          ? "C'est parti."
          : F.length > 1
            ? 'Un seul zip, ' + F.length + ' fichiers dedans.'
            : F[0].nom + ' est dans tes téléchargements.'
      );
      setTimeout(rouvrir, 1800);
    };
    if (partageable(F) || NEO.reduit) suite();
    else setTimeout(suite, 1050);
  }

  /* ---------- 5. choisir les postes ---------- */
  function postes() {
    const M = NEO.M,
      T = new Map();
    NEO.base(M).L.forEach((x) => {
      const y = T.get(x.cat) || {cat: x.cat, grp: x.grp, n: 0};
      y.n++;
      T.set(x.cat, y);
    });
    const L = [...T.values()].sort((p, q) => q.n - p.n),
      on = (c) => !S.cats || S.cats.has(c);
    const dit = () => {
      const n = S.cats ? S.cats.size : L.length;
      return n === L.length ? 'Tous les postes' : n === 0 ? 'Aucun poste' : B().plural(n, 'poste');
    };
    NEO.feuille({
      id: 'va-postes',
      titre: 'Quels postes ?',
      html:
        '<div class="va-tout"><b id="va-dit">' +
        dit() +
        '</b><button type="button" class="n-lien" data-act="va-tous">Tous</button><button type="button" class="n-lien" data-act="va-aucun">Aucun</button></div><div class="va-cases">' +
        L.map(
          (y) =>
            '<button type="button" role="checkbox" aria-checked="' +
            on(y.cat) +
            '" data-act="va-cat" data-c="' +
            e(y.cat) +
            '"><i style="--c:' +
            (window.HORIZON.TEINTE[y.grp] || '#b1b0b8') +
            '"></i><span>' +
            e(y.cat) +
            '</span><small>' +
            nf(y.n) +
            '</small></button>'
        ).join('') +
        '</div><div class="va-bas"><button type="button" class="d-bt fort" data-act="va-ok">C\'est bon</button></div>',
      apres: () => {
        S.toutes = L.map((y) => y.cat);
        S.dit = dit;
      }
    });
  }
  function cocher(c) {
    const T = new Set(S.cats || S.toutes);
    if (c === true) S.toutes.forEach((x) => T.add(x));
    else if (c === false) T.clear();
    else if (T.has(c)) T.delete(c);
    else T.add(c);
    S.cats = T.size === S.toutes.length ? null : T;
    document.querySelectorAll('.va-cases button').forEach((b) => b.setAttribute('aria-checked', T.has(b.dataset.c)));
    $('va-dit').textContent = S.dit();
    choisir();
  }

  /* ---------- 6. voir dedans : le vrai contenu du classeur, page par page. Toujours en euros, comme le fichier ---------- */
  const JOUR0 = Date.UTC(1899, 11, 30),
    dateDe = (v) => new Date(JOUR0 + v * 864e5),
    LIGNES = 60;
  const jma = (v) => {
    const d = dateDe(v);
    return String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0') + '/' + d.getUTCFullYear();
  };
  const mma = (v) => {
    const d = dateDe(v);
    return B().MOIS[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  };
  function texteCase(c) {
    if (!c) return '';
    if (c.v == null) return c.t || '';
    const s = c.s || '';
    return /jour/.test(s)
      ? jma(c.v)
      : /mois/.test(s)
        ? mma(c.v)
        : s === 'eurovide' && !c.v
          ? '–'
          : /euro|bon/.test(s)
            ? B().eur(c.v)
            : nf(c.v);
  }
  // la formule telle qu'un tableur en français l'écrit
  const enFrancais = (f) =>
    f
      .replace(/\bSUMIFS\(/g, 'SOMME.SI.ENS(')
      .replace(/\bSUMIF\(/g, 'SOMME.SI(')
      .replace(/\bSUM\(/g, 'SOMME(')
      .replace(/\bROUND\(/g, 'ARRONDI(')
      .replace(/,/g, ';');
  function caseHTML(l, k, n) {
    const c = l && l[k],
      t = texteCase(c),
      num = c && c.v != null,
      suivante = l && l.slice(k + 1, n).some((y) => y && (y.t || y.v != null)),
      libre = t && !num && !suivante;
    return (
      '<td class="' +
      (c && c.s ? 'vx-' + c.s : '') +
      (num ? ' num' : '') +
      (num && c.v < 0 && /euro/.test(c.s || 'euro') ? ' neg' : '') +
      (libre ? ' libre' : '') +
      '"' +
      (c && c.f ? ' data-f="=' + e(enFrancais(c.f)) + '"' : '') +
      '>' +
      (libre ? '<span>' + e(t) + '</span>' : e(t)) +
      '</td>'
    );
  }
  function tableau(p) {
    const n = Math.min(Math.max(...p.lignes.map((l) => (l ? l.length : 0))), 40),
      L = p.lignes.slice(0, LIGNES);
    return (
      '<div class="va-tab" tabindex="0" role="region" aria-label="' +
      e(p.nom) +
      '"><table><thead><tr><th></th>' +
      Array.from({length: n}, (x, k) => '<th>' + V().colonne(k) + '</th>').join('') +
      '</tr></thead><tbody>' +
      L.map((l, r) => '<tr><th>' + (r + 1) + '</th>' + Array.from({length: n}, (x, k) => caseHTML(l, k, n)).join('') + '</tr>').join('') +
      '</tbody></table></div>' +
      (p.lignes.length > LIGNES
        ? '<p class="n-note">Les ' + LIGNES + ' premières lignes sur ' + nf(p.lignes.length) + '. Le fichier les a toutes.</p>'
        : '')
    );
  }
  // les deux graphiques du classeur, dessinés avec les mêmes chiffres
  function dessin(d) {
    const W = 340,
      H = 170,
      g = 6,
      bas = 22,
      haut = 30,
      n = d.Y.length,
      mx = Math.max(0, ...d.Y),
      mn = Math.min(0, ...d.Y),
      y = (v) => haut + ((H - haut - bas) * (mx - v)) / (mx - mn || 1),
      pas = (W - 2 * g) / n,
      x = (i) => g + pas * (i + 0.5);
    const corps =
      d.genre === 'barres'
        ? d.Y.map(
            (v, i) =>
              '<rect x="' +
              (x(i) - pas * 0.36).toFixed(1) +
              '" y="' +
              y(Math.max(0, v)).toFixed(1) +
              '" width="' +
              (pas * 0.72).toFixed(1) +
              '" height="' +
              Math.max(0.5, Math.abs(y(0) - y(v))).toFixed(1) +
              '"/>'
          ).join('')
        : '<polyline points="' + d.Y.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ') + '"/>';
    const reperes = [...new Set([0, Math.floor(n / 2), n - 1])]
      .map(
        (i, k, L) =>
          '<text x="' +
          (k === 0 ? g : k === L.length - 1 ? W - g : x(i)).toFixed(1) +
          '" y="' +
          (H - 5) +
          '" text-anchor="' +
          (k === 0 ? 'start' : k === L.length - 1 ? 'end' : 'middle') +
          '">' +
          mma(d.X[i]) +
          '</text>'
      )
      .join('');
    return (
      '<svg class="va-des ' +
      d.genre +
      '" viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" role="img" aria-label="' +
      e(d.titre) +
      '" style="--c:#' +
      d.couleur +
      '"><text class="t" x="' +
      g +
      '" y="18">' +
      e(d.titre) +
      '</text><line x1="' +
      g +
      '" x2="' +
      (W - g) +
      '" y1="' +
      y(0).toFixed(1) +
      '" y2="' +
      y(0).toFixed(1) +
      '"/>' +
      corps +
      reperes +
      '</svg>'
    );
  }
  function peindre() {
    const c = $('va-vue'),
      p = S.pages[S.page];
    if (!c) return;
    c.innerHTML =
      '<div class="va-ong" role="tablist">' +
      S.pages
        .map(
          (q, i) =>
            '<button type="button" role="tab" aria-selected="' +
            (i === S.page) +
            '" class="' +
            (i === S.page ? 'on' : '') +
            '" data-act="va-ong" data-i="' +
            i +
            '">' +
            q.nom +
            '</button>'
        )
        .join('') +
      '</div>' +
      '<p class="va-fx" id="va-fx"><b>fx</b><span>Touche une case pour voir sa formule</span></p>' +
      tableau(p) +
      (p.dessins ? '<div class="va-dess">' + p.dessins.map(dessin).join('') + '</div>' : '');
    NEO.centrer(c.querySelector('.va-ong .on'));
    c.querySelector('.va-tab').addEventListener('click', (ev) => {
      const d = ev.target.closest('td'),
        z = $('va-fx').lastElementChild;
      if (!d) return;
      c.querySelectorAll('td.choix').forEach((y) => y.classList.remove('choix'));
      d.classList.add('choix');
      z.textContent = d.dataset.f || d.textContent || 'Case vide';
      z.classList.toggle('num', !d.dataset.f && d.classList.contains('num'));
    });
  }
  function voir() {
    if (!S.sel.L.length) {
      B().toast("Il n'y a rien dedans.");
      return;
    }
    S.pages = pagesExcel();
    S.page = 0;
    NEO.feuille({id: 'va-voir', titre: 'Dans la valise', large: 1, classe: 'n-va', html: '<div id="va-vue"></div>', apres: peindre});
  }

  /* ---------- 7. sur la page ---------- */
  Object.assign(NEO.ACTES, {
    valise: (b) => {
      const d = (b && b.dataset) || {};
      if (d.q) demandee(JSON.parse(d.q));
      else ouvrir({format: d.f, per: d.p, cats: d.c ? d.c.split('|') : d.c === '' ? null : undefined});
    },
    'va-per': (b) => {
      S.per = b.dataset.k;
      choisir();
      rafraichir();
    },
    'va-fmt': (b) => {
      const k = b.dataset.k,
        r = refus(k);
      if (r) {
        B().toast(FORMATS[k].nom + ' : ' + r + (S.sansNoms ? '.' : ', depuis le début.'));
        return;
      }
      if (S.formats.has(k)) S.formats.delete(k);
      else S.formats.add(k);
      S.touche = k;
      rafraichir();
    },
    'va-noms': (b) => {
      S.sansNoms = !S.sansNoms;
      b.setAttribute('aria-checked', S.sansNoms);
      choisir();
      rafraichir();
    },
    'va-go': () => partir(),
    'va-voir': voir,
    'va-ong': (b) => {
      S.page = +b.dataset.i;
      peindre();
    },
    'va-postes': postes,
    'va-reprendre': () => {
      S.liste = null;
      choisir();
      const c = document.querySelector('#n-feuille .n-corps'),
        y = c.scrollTop;
      c.innerHTML = ecran();
      lier();
      c.scrollTop = y;
      ranger();
      preparer();
    },
    'va-cat': (b) => cocher(b.dataset.c),
    'va-tous': () => cocher(true),
    'va-aucun': () => cocher(false),
    'va-ok': () => history.back()
  });

  /* ---------- 8. demandé en une phrase : « exporte mes courses de novembre en excel » ---------- */
  const C = window.CERVEAU,
    MOTS =
      'export\\w*|telecharg\\w*|emport\\w*|imprim\\w*|fichiers?|tableurs?|classeurs?|excel|xlsx?|csv|pdf|numbers|google sheets?|feuilles? de calcul|donnees brutes|json|ecritures comptables';
  const REMPLIR =
    /^ (?:tu peux |peux tu |je (?:veux|voudrais) )?(?:(?:mets?|mettre|range|ranger|prepare|preparer|fais|faire|ouvre|ouvrir|remplis|remplir|boucle|boucler)(?: moi)? (?:\w+ )*)?(?:la |ma |une )?valise(?: s il te plait| stp)? $/; // « mets mes courses dans une valise »
  const DEMANDE = new RegExp(' (?:' + MOTS + ')(?= )'),
    OTER = new RegExp(
      ' (?:(?:en|dans|sous forme (?:de|d)|au format|format|avec|pour|sur) )?(?:(?:un|une|le|la|l|les|mon|ma|mes|du|de|d) )?(?:vrai |petit |joli )?(?:releves? (?:en )?)?(?:' +
        MOTS +
        '|releves?|valise)(?: (?:a|pour) (?:imprimer|envoyer|donner|montrer))?(?= )',
      'g'
    );
  const QUOI = [
    ['csv', / (?:csv|google sheets?) /],
    ['pdf', / (?:pdf|imprim\w*) /],
    ['json', / (?:donnees brutes|json) /],
    ['journal', / ecritures comptables /],
    ['xlsx', / (?:excel|xlsx?|tableurs?|classeurs?|numbers|feuilles? de calcul) /]
  ];
  const cadre = (o) =>
    Object.assign(
      {
        q: null,
        s0: '',
        per: [],
        ents: [],
        mots: [],
        min: null,
        max: null,
        prix: null,
        wd: null,
        par: null,
        type: null,
        enLigne: false,
        n: null,
        sens: null
      },
      o
    );
  function lire(s0, q) {
    if ((!DEMANDE.test(s0) && !REMPLIR.test(s0)) || / bilans? /.test(s0) || !NEO.M) return null;
    const F = QUOI.filter((x) => x[1].test(s0)).map((x) => x[0]),
      noms = / (?:sans (?:les |aucun )?noms?|anonym\w*)(?: des gens)?(?= )/;
    const reste = s0
      .replace(noms, ' ')
      .replace(OTER, ' ')
      .replace(
        /^ (?:tu peux |peux tu |je (?:veux|voudrais) )?(?:me )?(?:fais|faire|donne|donner|sors|sortir|prepare|preparer|cree|creer|genere|generer|envoie|mets?|mettre|range|ranger|ouvre|ouvrir|remplis|remplir|boucle|boucler|il me faut)?(?: moi)?(?= )/,
        ' '
      )
      .replace(/ (?:toutes?|tous|mes|les|mon|ma|de|des|du|la|le|avec|operations|comptes?|s il te plait|stp)(?= )/g, (m) =>
        /toutes?|tous|operations|comptes?|plait|stp/.test(m) ? ' ' : m
      )
      .replace(/ +/g, ' ');
    const nu = reste.trim(),
      c = nu && !/^(?:(?:mes|les|mon|ma|de|des|du|la|le|avec)\s*)+$/.test(nu) ? C.comprendre(nu, null, {tel: 1}) : null,
      M = NEO.M,
      o = {formats: F.length ? F : ['xlsx'], sansNoms: noms.test(s0), per: 'tout', de: null, a: null, cats: null, f: null, p: null};
    if (c && !c.etranger) {
      const P = (c.per || []).filter((p) => !p.futur && !p.tout),
        p = P[0],
        plage = P.length > 1 && P.every((x) => x.mois) && / (?:a|au|jusqu) /.test(s0),
        cat = c.ents.length && c.ents.every((x) => x.t === 'cat' && !x.etroit),
        plus = c.mots.length || c.min != null || c.max != null || c.wd || c.type || c.enLigne || c.prix != null;
      if (p && p.mois) {
        const L = plage ? P : [p],
          de = L.map((x) => x.a.slice(0, 7)).sort()[0],
          a = L.map((x) => x.b.slice(0, 7))
            .sort()
            .pop();
        o.de = de < M.months[0] ? M.months[0] : de;
        o.a = a > M.cur ? M.cur : a;
        if (o.de > o.a) return null;
      }
      if (p && !p.mois) o.p = {a: p.a, b: p.b, nom: p.nom, seg: p.seg};
      if (cat && !plus && !o.p) o.cats = [...new Set([].concat(...c.ents.map((x) => x.v)))];
      else if (c.ents.length || plus || o.p)
        o.f = Object.assign(cadre({}), {
          m: 'depense',
          ents: c.ents.map((x) => Object.assign({t: x.t, v: x.v, nom: C.nomEnt(x)}, x.etroit ? {etroit: x.etroit} : null)),
          mots: c.mots,
          min: c.min,
          max: c.max,
          wd: c.wd,
          type: c.type,
          enLigne: c.enLigne,
          prix: c.prix,
          sens: c.sens
        });
    }
    return cadre({q, s0, m: 'valise', va: o});
  }
  // les réglages de la valise pour une demande : la liste exacte si la phrase est plus fine qu'un poste et un mois
  function reglages(o) {
    const r = {format: o.formats, sansNoms: o.sansNoms, cats: o.cats};
    if (o.de) {
      r.de = o.de;
      r.a = o.a;
    } else r.per = o.per || 'tout';
    if (o.f) {
      const p = o.p || (o.de ? {a: o.de + '-01', b: o.a + '-31', mois: true} : null),
        L = C.filtrer(o.f, p),
        n =
          []
            .concat(
              o.f.ents.map((x) => x.nom),
              o.f.mots,
              o.f.min != null ? ['plus de ' + B().eur0(o.f.min)] : [],
              o.f.max != null ? ['moins de ' + B().eur0(o.f.max)] : [],
              o.f.wd ? [o.f.wd.length > 1 ? 'certains jours' : 'le ' + B().JOURSL[o.f.wd[0]]] : [],
              o.p ? [o.p.nom] : []
            )
            .join(' ') || 'ta demande';
      r.liste = {titre: n.replace(/^./, (x) => x.toUpperCase()), L};
    }
    return r;
  }
  function demandee(o) {
    ouvrir(reglages(o));
  }
  function preparee(o) {
    const r = reglages(o),
      M = NEO.M;
    return V().choisir({
      M,
      X: NEO.base(M),
      de: r.de || M.months[0],
      a: r.a || M.cur,
      cats: r.cats ? new Set(r.cats) : null,
      seuls: r.liste ? new Set(r.liste.L.map((x) => x.i)) : null,
      sansNoms: o.sansNoms,
      enfant: B().PERSO.enfant
    });
  }
  const nomF = (o) => o.formats.map((k) => FORMATS[k].nom).join(' et '),
    autreF = (c, k, t) => [t || FORMATS[k].nom, cadre({q: c.q, s0: c.s0, m: 'valise', va: Object.assign({}, c.va, {formats: [k]})})];
  if (C)
    C.REP.valise = (c) => {
      const o = c.va,
        x = preparee(o),
        n = x.L.length,
        qui = o.cats ? o.cats.map((y) => e(y)).join(', ') : o.f ? e(reglages(o).liste.titre) : '',
        quand = x.de === x.a ? 'en ' + x.titre : x.titre;
      if (!n)
        return {
          gros: 0,
          court: 'rien à emporter',
          phrase: "Je n'ai <b>aucune opération</b> qui corresponde.",
          notes: [],
          act: ['Ouvrir la valise', 'valise', ''],
          suites: [],
          ops: [],
          n: 0
        };
      return {
        gros: n,
        court: B().plural(n, 'opération'),
        phrase:
          'Ta valise est prête : <b>' +
          B().plural(n, 'opération') +
          '</b>' +
          (qui ? ', ' + qui : '') +
          ', ' +
          quand +
          ', en ' +
          nomF(o) +
          (o.sansNoms ? ', sans les noms des gens' : '') +
          '.',
        notes:
          x.debut != null
            ? ['Le compte tombe juste : ' + P(x.debut) + ' au début, ' + P(x.fin) + ' à la fin.']
            : ['En tout, ' + P(x.tot.sort) + ' sortis' + (x.tot.entre ? ' et ' + P(x.tot.entre) + ' entrés' : '') + '.'],
        act: ['Ouvrir la valise', 'valise', ' data-q="' + e(JSON.stringify(o)) + '"'],
        suites: ['pdf', 'csv', 'xlsx']
          .filter((k) => !o.formats.includes(k))
          .map((k) => autreF(c, k, 'En ' + FORMATS[k].nom.replace('Relevé ', '')))
          .concat(
            o.sansNoms ? [] : [['Sans les noms', cadre({q: c.q, s0: c.s0, m: 'valise', va: Object.assign({}, o, {sansNoms: true})})]]
          ),
        ops: [],
        n
      };
    };
  const compris = (c) => [
      {r: 'm', nom: 'La valise'},
      {r: 'va', nom: nomF(c.va)}
    ],
    choix = (c, x) =>
      x.r === 'va'
        ? Object.keys(FORMATS)
            .filter((k) => !((k === 'journal' || k === 'json') && (c.va.cats || c.va.f || c.va.de || c.va.sansNoms)))
            .map((k) => autreF(c, k).concat(c.va.formats.includes(k)))
        : [];

  /* ---------- 9. dans l'espace Agent : emporter, montrer, cacher ---------- */
  const carte = (act, titre, note, im) =>
    '<button type="button" data-act="' +
    act +
    '"><span class="im">' +
    im +
    '</span><span><b>' +
    titre +
    '</b><small>' +
    note +
    '</small></span></button>';
  NEO.module('agent', {
    id: 'valise',
    ordre: 16,
    large: 1,
    haut: 430,
    rendre: () =>
      NEO.bloc(
        'Emporter, montrer, cacher',
        'Tes comptes sont à toi : prends-les, montre-les sans rien dévoiler, ou cache-les.',
        '<div class="va-portes">' +
          carte(
            'valise',
            'La valise',
            'Tes opérations dans un vrai fichier Excel, PDF ou CSV.',
            '<i class="va-mini"><b></b><b></b><b></b></i>'
          ) +
          carte(
            'affiche',
            "L'affiche",
            'Une image de ta vie à montrer, sans un seul montant.',
            '<canvas id="va-vig" width="240" height="240" aria-hidden="true"></canvas>'
          ) +
          carte('cacher', 'La lampe', 'Dans le bus : tout est noir, sauf au-dessus de ton doigt.', '<i class="lp-mini"></i>') +
          carte(
            'acces',
            'Un autre appareil',
            'Un code à viser avec ton iPhone, ou un jeton pour un ordinateur.',
            '<i class="ac-mini"><b></b><b></b><b></b></i>'
          ) +
          '</div>'
      ),
    apres() {
      const cv = $('va-vig'),
        A = NEO.affiche;
      if (!cv || !A) return;
      const g = cv.getContext('2d'),
        s = A.etat,
        garde = {D: s.D, format: s.format, dessin: s.dessin, teinte: s.teinte};
      Object.assign(s, {D: A.donnees('tout'), format: 'vignette', dessin: 'trait', teinte: 'nuit'});
      A.composer(g, 240, 240, 1);
      Object.assign(s, garde);
    }
  });
  NEO.valise = {
    ouvrir,
    etat: S,
    choisir,
    fabriquer,
    actifs,
    nomFichier,
    FORMATS,
    emporter,
    lire,
    sait: (c) => c.m === 'valise',
    compris,
    choix,
    nom: (c) =>
      compris(c)
        .map((x) => x.nom)
        .join(' · '),
    reglages,
    preparee
  };
  if (NEO.touches)
    NEO.touches.push({
      k: 'x',
      n: 'La valise',
      court: 'Exporter',
      d: 'Tes opérations dans un vrai fichier Excel, PDF ou CSV.',
      f: () => ouvrir({}),
      g: 'faire'
    });
})();
