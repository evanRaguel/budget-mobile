'use strict';
/* Lot 4 de ta page budget : chiffres vérifiés au centime, relevés et tickets, abonnements et frais surveillés, toutes tes dates,
   ce que ton agent t'a dit, journal, ton année en chiffres, bilan en PDF, accès à tes données.
   Même moteur que app.js (window.BUDGET) et plus.js (window.BUDGET_PLUS_API). Rien ne part ailleurs que dans ton dépôt privé. */
(() => {
  const PLUS = (window.BUDGET_PLUS = window.BUDGET_PLUS || []);
  let B = null,
    A = null,
    CUR = null;
  const $ = (id) => document.getElementById(id);
  const card = (v, id, o) => A.card(v, id, o);

  const CSS4 = `
.band{border:2px solid var(--bad,#d64545)}
.band.warnb{border-color:var(--warn,#d98a00)}
.band h2{margin-bottom:4px}
html.perime #h-solde,html.perime .top h1{opacity:.55}
.frm4{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}
.frm4 input{flex:1 1 140px;min-width:0}
.frm4 button{flex:0 0 auto}
.l4{padding:9px 2px;border-bottom:1px solid var(--line)}
.l4 .hd{display:flex;justify-content:space-between;gap:10px;align-items:baseline}
.l4 .hd b{font-variant-numeric:tabular-nums;white-space:nowrap}
.l4 .sb{font-size:13px;color:var(--mut);margin-top:2px;line-height:1.45}
.l4 .tx{white-space:pre-wrap;font-size:14px;line-height:1.5;margin-top:6px}
.chips4{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
.chips4 button{min-height:34px;padding:4px 12px;border-radius:999px;font-size:13px;background:var(--soft);color:var(--ink);border:1px solid var(--line)}
.chips4 button.on{background:var(--ink);color:var(--card);border-color:var(--ink)}
.mt8{margin-top:8px}
.ok4{color:var(--g)}
`;
  function styles4() {
    if ($('plus4-css')) return;
    const s = document.createElement('style');
    s.id = 'plus4-css';
    s.textContent = CSS4;
    document.head.appendChild(s);
  }

  const SRC4 = {
    ci: [
      "Commissions d'intervention : 8 € par opération, 80 € par mois (La finance pour tous)",
      'https://www.lafinancepourtous.com/pratique/banque/le-compte-bancaire/decouvert-bancaire/les-commissions-d-intervention/'
    ],
    rejet: [
      'Rejet de prélèvement : 20 € au plus, jamais plus que le montant rejeté (article D133-6)',
      'https://selectra.info/finance/actualites/marche/prelevement-rejete-plafond-20-euros-frais'
    ],
    bdf: [
      'Plafonnement des frais et offre clientèle fragile (Banque de France)',
      'https://www.banque-france.fr/fr/a-votre-service/particuliers/connaitre-pratiques-bancaires-assurance/compte-frais/le-plafonnement-des-frais-bancaires-et-loffre-clientele-fragile'
    ]
  };
  const src4 = (L) =>
    '<p class="note">Sources : ' +
    L.map((k) => '<a href="' + SRC4[k][1] + '" target="_blank" rel="noopener">' + SRC4[k][0] + '</a>').join(' · ') +
    '</p>';
  const sansAccent = (s) =>
    String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  const fdt = (iso) => {
    const d = new Date(iso);
    if (isNaN(d)) return B.esc(String(iso || ''));
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(iso))) return B.fj(String(iso)) + ' ' + String(iso).slice(0, 4);
    return (
      d.toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', year: 'numeric', timeZone: B.TZ}).replace(/^1 /, '1er ') +
      ' à ' +
      B.quelleHeure(d)
    );
  };

  // ce qui est parti et que ta banque n'a pas encore débité : une carte paie, un virement s'envoie
  const partis = (L) => {
    const s = L.length > 1 ? 's' : '',
      v = L.filter((t) => /wero|virement|^vir\b/i.test(t.libelle || '')).length;
    return (!v ? 'payé' + s + ' par carte' : v === L.length ? 'envoyé' + s : 'payés ou envoyés') + ' et pas encore débité' + s;
  };
  const srcB = (x) =>
    B.esc(
      String(x || '')
        .replace(/\s*\(mail [^)]*\)/gi, '')
        .trim()
    );
  // ce que ta banque n'a pas écrit elle-même : noté par toi, ou lu dans ton solde
  const provIds = (M) =>
    new Set((M.D.transactions || []).filter((t) => t.source === 'page' || t.provisoire || t.reconnue).map((t) => t.id));

  /* ================= 1. fraîcheur : jamais un chiffre périmé présenté comme sûr ================= */
  function fraicheur(M) {
    const D = M.D,
      gen = D.generated_at ? Date.parse(D.generated_at) : 0;
    const hGen = gen ? (Date.now() - gen) / 3600e3 : 9999;
    const dSolde = M.soldeDate ? B.diffDays(String(M.soldeDate).slice(0, 10), M.today) : 99;
    const au = M.audit,
      ecartNon = !!(au && !au.explique && Math.abs(au.ecart) >= 0.01);
    return {hGen, dSolde, ecartNon, perime: M.vieux || (hGen > 26 && hGen < 9999)};
  }
  const ilya = (h) => (h < 48 ? Math.round(h) + ' h' : Math.round(h / 24) + ' jours');
  function formSolde(id) {
    return (
      '<div class="frm4"><input type="text" inputmode="decimal" id="' +
      id +
      '-v" placeholder="ex. 1234,56" aria-label="Solde affiché dans ton appli"><button type="button" id="' +
      id +
      '-b">Comparer</button></div><div id="' +
      id +
      '-o" class="note mt8"></div>'
    );
  }
  const lireMontant = (s) => {
    const t = String(s || '')
      .replace(/[\s\u00a0\u202f€]/g, '')
      .replace(/[−–]/g, '-')
      .replace(',', '.');
    const v = parseFloat(t);
    return isNaN(v) ? null : Math.round(v * 100) / 100;
  };
  // ce que la page a lu dans ton solde, pour voir ce qu'un nouveau solde y ajoute
  const traces = (M) => {
    const R = {};
    M.ops.forEach((o) => {
      if (o.reconnue || o.vue) R[o.id] = o.montant;
    });
    return R;
  };
  /* Tes comptes relus comme si ta banque affichait ce solde : ce qui est parti, ce que j'y reconnais, ce qui reste sans détail.
     C'est le moteur de la page, avec ce solde en plus : la réponse dit exactement ce que la page fera. */
  let ESSAI = {};
  // « 1200 », écrit sans les centimes : ce que ta banque affichait, ou affichera une fois passés les plus vieux achats en attente
  function centimes(M, v) {
    const a = M.audit;
    if (!a || !a.explique || v % 1) return v;
    let s = a.banque;
    const V = [s, M.solde];
    (a.attente || [])
      .slice()
      .sort((x, y) => (String(x.date) < String(y.date) ? -1 : 1))
      .forEach((t) => V.push((s = B.r2(s + B.n(t.montant)))));
    const x = V.find((x) => Math.trunc(x) === v || Math.round(x) === v);
    return x === undefined ? v : x;
  }
  function comparerSolde(M, dit) {
    if (ESSAI.M === M && ESSAI.dit === dit) return ESSAI.r;
    const v = centimes(M, dit);
    const D = JSON.parse(JSON.stringify(M.D)),
      avant = traces(M);
    D.soldes = (D.soldes || []).concat([{id: 'essai', date: M.today, solde: v, solde_banque: v, source: 'toi, appli de ta banque'}]);
    const N = B.rejouer(D),
      r = N.audit && Object.assign({}, N.audit, {lu: v, neuves: N.ops.filter((o) => (o.reconnue || o.vue) && avant[o.id] !== o.montant)});
    ESSAI = {M, dit, r};
    return r;
  }
  const liste = (L) => L.map((o) => B.esc(B.clair(o)) + ' (' + B.eur(Math.abs(o.montant)) + ')').join(', ');
  // ce qu'un nouveau solde raconte
  function direLues(L) {
    const paye = L.find((o) => /^paye:/.test(o.reconnue || '')),
      notees = L.filter((o) => o.vue),
      dites = L.filter((o) => o.reconnue && o.reconnue !== 'reste' && o !== paye),
      parti = L.filter((o) => o.reconnue === 'reste' && o.montant < 0),
      recu = L.filter((o) => o.reconnue === 'reste' && o.montant > 0),
      R = [];
    if (paye) R.push('Ta paye est arrivée' + (paye.environ ? ', environ ' + B.eur0(paye.montant) : ' : ' + B.eur(paye.montant)) + '.');
    if (dites.length) R.push("J'y reconnais " + liste(dites) + '.');
    if (notees.length) R.push("L'argent de ce que tu avais noté est parti : " + liste(notees) + '.');
    if (parti.length)
      R.push(
        (dites.length || notees.length || paye ? 'Il reste ' : '') +
          '<b>' +
          B.eur(-B.sum(parti, (o) => o.montant)) +
          '</b> partis sans détail' +
          (dites.length || notees.length || paye ? '' : ' depuis le ' + B.fj(parti[0].date)) +
          '.'
      );
    if (recu.length) R.push('<b>' + B.eur(B.sum(recu, (o) => o.montant)) + '</b> reçus sans détail.');
    return R.join(' ');
  }
  function phraseComparaison(r, dit) {
    if (!r) return "Je n'ai pas d'historique pour comparer.";
    if (r.neuves && r.neuves.length) return direLues(r.neuves);
    const v = r.lu === undefined ? dit : r.lu,
      rond = v === dit ? '' : ' Je garde ' + B.eur(v) + ', le chiffre qui tombe juste avec les centimes.',
      L = r.attente || [],
      vus = L.length > 3 ? 2 : 3;
    if (Math.abs(r.ecart) < 0.005)
      return '<b class="ok4">Au centime près</b> : ' + B.eur(v) + ', exactement ce que donnent tes opérations.';
    if (r.explique)
      return (
        '<b class="ok4">Écart expliqué</b> : ' +
        B.eur(Math.abs(r.ecart)) +
        ', ce sont ' +
        L.slice(0, vus)
          .map((t) => B.esc(B.clair(t)) + ' (' + B.eur(B.n(t.montant)) + ', ' + B.fj(String(t.date)) + ')')
          .join(', ') +
        (L.length > vus ? ' et ' + (L.length - vus) + ' autres paiements' : '') +
        ', pas encore débité' +
        (L.length > 1 ? 's' : '') +
        ' par la banque.' +
        rond +
        ' Ton vrai disponible : ' +
        B.eur(r.calcule) +
        '.'
      );
    return (
      '<b class="neg">Écart de ' +
      B.eur(r.ecart) +
      "</b> que je n'explique pas : " +
      (r.ecart < 0
        ? 'ta banque a ' + B.eur(-r.ecart) + ' de moins que tes opérations, il manque sans doute une dépense (une alerte pas reçue)'
        : 'ta banque a ' +
          B.eur(r.ecart) +
          ' de plus que tes opérations, une dépense est peut-être comptée deux fois ou un virement reçu manque') +
      ". Je l'envoie à ton agent, qui cherche au prochain passage."
    );
  }
  let DERNIERE = null; // dernière comparaison faite sur cet appareil, réaffichée après le nouveau rendu de la carte
  function brancherSolde(id, M) {
    const b = $(id + '-b');
    if (!b) return;
    if (DERNIERE && DERNIERE.id === id && Date.now() - DERNIERE.at < 600000) $(id + '-o').innerHTML = DERNIERE.h;
    b.onclick = async () => {
      const v = lireMontant($(id + '-v').value);
      if (v == null) {
        $(id + '-o').innerHTML = 'Écris le solde affiché dans ton appli, par exemple 1234,56.';
        return;
      }
      const r = comparerSolde(M, v);
      DERNIERE = {id, at: Date.now(), h: 'Tu as recopié ' + B.eur(r ? r.lu : v) + '. ' + phraseComparaison(r, v)};
      $(id + '-o').innerHTML = DERNIERE.h;
      b.disabled = true;
      const res = await B.envoyer('solde', {
        solde: r ? r.lu : v,
        solde_page: B.r2(M.solde),
        calcule: r ? r.calcule : null,
        ecart: r ? r.ecart : null,
        explique: r ? r.explique : null
      });
      b.disabled = false;
      B.toast(
        res.ok
          ? 'Solde enregistré : ' + B.eur(r ? r.lu : v) + '. Ta page repart de ce chiffre.'
          : 'Gardé sur cet appareil (' + (res.why || 'pas envoyé') + ').'
      );
    };
  }
  function renderBandeau(M) {
    const F = fraicheur(M);
    document.documentElement.classList.toggle('perime', F.perime);
    const el0 = $('p4-band');
    if (!F.perime && !F.ecartNon) {
      if (el0) el0.hidden = true;
      return;
    }
    const el = card('accueil', 'p4-band', {wide: true, before: '#fdm', cls: 'band'});
    el.hidden = false;
    el.classList.toggle('warnb', !F.perime);
    const au = M.audit;
    let h;
    if (F.perime) {
      const why2 = [];
      if (M.vieux) why2.push(M.muet);
      if (F.hGen > 26 && F.hGen < 9999)
        why2.push("ta page n'a pas été remise à jour depuis " + ilya(F.hGen) + ' (ton agent ne tourne peut-être plus)');
      h =
        '<h2>Chiffres périmés : ne te fie pas à ton reste</h2><p>' +
        why2.join(' ; ').replace(/^./, (c) => c.toUpperCase()) +
        '. Tant que ce n\'est pas réglé, ton reste et tes prévisions peuvent être faux.</p><p class="note">Le plus rapide : ouvre l\'appli de ta banque, recopie ton solde ici, et je recalcule tout de suite.</p>';
    } else {
      h =
        '<h2>Écart de ' +
        B.eur(au.ecart) +
        ' entre ta banque et tes opérations</h2><p>Ta banque donne ' +
        B.eur(au.banque) +
        ' (' +
        srcB(au.source) +
        ', ' +
        B.fj(au.date) +
        '), tes opérations donnent ' +
        B.eur(au.calcule) +
        '. Je garde le chiffre de la banque, et ton agent cherche l\'opération qui manque.</p><p class="note">Si tu as ton appli sous la main, recopie ton solde ici : je compare au centime.</p>';
    }
    el.innerHTML = h + formSolde('p4b');
    brancherSolde('p4b', M);
  }

  /* ================= 2. ton solde vérifié au centime ================= */
  function chaineHistorique(M) {
    return A.memo(M, 'chaine4', () => {
      const H = (M.D.historique || [])
        .filter((h) => h.solde_fin != null && h.solde_debut != null)
        .sort((a, b) => String(a.mois).localeCompare(String(b.mois)));
      let mal = [];
      H.forEach((h, i) => {
        const c = (x) => Math.round(B.n(x) * 100);
        const s = c(h.solde_debut) + (h.operations || []).reduce((a, o) => a + c(o.montant), 0);
        if (s !== c(h.solde_fin)) mal.push(h.mois + ' : ' + B.eur((c(h.solde_fin) - s) / 100));
        if (i && c(H[i - 1].solde_fin) !== c(h.solde_debut)) mal.push(H[i - 1].mois + ' → ' + h.mois + ' : raccord faux');
      });
      return {n: H.length, du: H.length ? H[0].mois : '', au: H.length ? H[H.length - 1].mois : '', mal};
    });
  }
  function renderAudit(M) {
    const el = card('accueil', 'p4-audit', {after: '#fiab'});
    const au = M.audit,
      C = chaineHistorique(M);
    let h = '<h2>Ton solde vérifié au centime' + A.why('audit') + '</h2>';
    if (!au) {
      el.innerHTML = h + '<p class="note">Pas encore assez de données pour vérifier.</p>';
      return;
    }
    const st =
      Math.abs(au.ecart) < 0.005 ? B.pill('au centime') : au.explique ? B.pill('écart expliqué') : B.pill('écart à trouver', 'bad');
    h += '<div class="vt">' + st + '</div>';
    h += B.row('Fin ' + B.fml(au.baseMois) + ' (export de ta banque)', B.eur(au.base));
    const lu = M.lues.reste.concat(M.lues.reconnues),
      sl = B.r2(B.sum(lu, (o) => o.montant));
    h += B.row(
      '+ ' + B.plural(au.nb - lu.length, 'opération') + ' de ta banque ou notées par toi depuis',
      B.eur(B.r2(au.calcule - au.base - sl))
    );
    if (lu.length)
      h += B.row(
        '+ ' + B.plural(lu.length, 'somme lue', 'sommes lues') + ' dans ton solde, sans le détail de ta banque',
        B.eur(sl),
        lu.map((o) => B.esc(B.clair(o))).join(', ')
      );
    h += B.row('= Solde calculé par ta page', B.eur(au.calcule), '', 'tot');
    h += B.row('Solde donné par ta banque', B.eur(au.banque), srcB(au.source) + ', ' + B.fj(au.date));
    if (Math.abs(au.ecart) < 0.005)
      h += lu.length
        ? '<p class="msg">Les deux sont égaux au centime. Ta banque n\'a pas encore envoyé le détail de ' +
          B.plural(lu.length, 'somme') +
          ' : je les ai lues dans ton solde, et le détail prendra leur place quand il arrivera.</p>'
        : '<p class="msg">Les deux sont égaux au centime : aucune opération ne manque, aucune n\'est en double.</p>';
    else if (au.explique)
      h +=
        '<p class="msg">Écart de ' +
        B.eur(Math.abs(au.ecart)) +
        ' : ' +
        au.attente.map((t) => B.esc(t.libelle) + ' (' + B.eur(B.n(t.montant)) + ', ' + B.fj(String(t.date)) + ')').join(', ') +
        ', ' +
        partis(au.attente) +
        '. Ton vrai disponible est donc ' +
        B.eur(au.calcule) +
        (au.provisoire ? ', moins ' + B.eur(au.provisoire) + ' saisis sur la page' : '') +
        '.</p>';
    else
      h +=
        '<p class="msg bad">Écart de ' +
        B.eur(au.ecart) +
        " que je n'explique pas : il manque une opération ou une est en double. Ta page garde le chiffre de la banque ; ton agent cherche au prochain passage.</p>";
    h +=
      '<h3>Vérifie toi-même</h3><p class="note">Recopie le solde affiché par l\'appli de ta banque : je compare avec tes opérations, au centime, et ton agent le garde.</p>' +
      formSolde('p4a');
    h +=
      '<h3>Ce qui sert de référence</h3>' +
      B.row(
        'Fins de mois ' + B.fm(C.du) + ' → ' + B.fm(C.au),
        C.mal.length ? '<span class="neg">' + B.plural(C.mal.length, 'écart') + '</span>' : '<span class="ok4">0 écart</span>',
        C.n +
          ' mois : chaque fin de mois = début + opérations, et chaque mois repart de la fin du précédent' +
          (C.mal.length ? ' · ' + C.mal.slice(0, 3).map(B.esc).join(' · ') : '')
      );
    const rel = (M.D.soldes || []).filter((s) => /relev/i.test(s.source || '') && !/csv/i.test(s.source || ''));
    if (rel.length)
      h +=
        '<p class="note">Les soldes de tes relevés PDF (' +
        rel.map((s) => B.fm(String(s.date).slice(0, 7))).join(', ') +
        ") sont arrêtés à une autre date que l'export : ils ne servent pas à ce calcul.</p>";
    const AU = (M.D.audits || [])
      .slice()
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .slice(0, 6);
    if (AU.length)
      h +=
        '<h3>Contrôles faits par ton agent</h3>' +
        AU.map((x) =>
          B.row(
            B.esc(x.titre || (x.type === 'mensuel' ? 'Audit ' + B.deM(String(x.mois || x.date).slice(0, 7)) : 'Contrôle')),
            x.ecart == null ? '—' : Math.abs(B.n(x.ecart)) < 0.005 ? '<span class="ok4">0,00 €</span>' : B.eur(B.n(x.ecart)),
            fdt(x.date) + (x.explication ? ' · ' + B.esc(x.explication) : '')
          )
        ).join('');
    el.innerHTML = h;
    brancherSolde('p4a', M);
  }

  /* ================= 3. ton relevé CSV comparé ligne par ligne ================= */
  function lireCSV(txt) {
    const lines = String(txt || '')
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .filter((l) => l.trim());
    let hi = lines.findIndex((l) => /date/i.test(l) && /(libell|montant|d[ée]bit|cr[ée]dit|op[ée]ration)/i.test(l));
    const head = hi >= 0 ? lines[hi] : lines[0] || '';
    const cnt = (c) => head.split(c).length - 1;
    const sep = [';', '\t', ','].sort((a, b) => cnt(b) - cnt(a))[0];
    const split = (l) => {
      const out = [];
      let cur = '',
        q = false;
      for (let i = 0; i < l.length; i++) {
        const ch = l[i];
        if (ch === '"') {
          if (q && l[i + 1] === '"') {
            cur += '"';
            i++;
          } else q = !q;
        } else if (ch === sep && !q) {
          out.push(cur);
          cur = '';
        } else cur += ch;
      }
      out.push(cur);
      return out.map((x) => x.trim());
    };
    const H = hi >= 0 ? split(lines[hi]).map((x) => sansAccent(x)) : [];
    const col = (re) => H.findIndex((x) => re.test(x));
    let cDate = H.findIndex((x) => /date/.test(x) && !/valeur/.test(x));
    const cVal = col(/valeur/),
      cDeb = col(/debit/),
      cCre = col(/credit/),
      cMt = col(/montant/),
      cLib = col(/libell|intitul|description|detail|nature/),
      cSol = col(/solde/);
    if (cDate < 0) cDate = 0;
    const num = (x) => {
      let s = String(x == null ? '' : x)
        .replace(/[\s\u00a0\u202f€]/g, '')
        .replace(/[−–]/g, '-');
      if (!s) return null;
      let neg = false;
      if (/^\(.*\)$/.test(s)) {
        neg = true;
        s = s.slice(1, -1);
      }
      if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');
      s = s.replace(',', '.');
      const v = parseFloat(s);
      return isNaN(v) ? null : Math.round((neg ? -v : v) * 100) / 100;
    };
    const dte = (x) => {
      const s = String(x || '').trim();
      let m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
      if (m) return (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
      m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
      return m ? m[1] + '-' + m[2] + '-' + m[3] : null;
    };
    const lignes = [],
      ignorees = [];
    lines.slice(hi + 1).forEach((l, i) => {
      const f = split(l),
        d = dte(f[cDate]);
      if (!d) {
        ignorees.push(l);
        return;
      }
      let mt = null;
      if (cMt >= 0) mt = num(f[cMt]);
      else {
        const de = cDeb >= 0 ? num(f[cDeb]) : null,
          cr = cCre >= 0 ? num(f[cCre]) : null;
        if (de) mt = -Math.abs(de);
        else if (cr) mt = Math.abs(cr);
      }
      if (mt == null) {
        ignorees.push(l);
        return;
      }
      const lib =
        cLib >= 0
          ? f[cLib]
          : f
              .filter((x, j) => [cDate, cVal, cDeb, cCre, cMt, cSol].indexOf(j) < 0)
              .join(' ')
              .trim();
      lignes.push({
        date: d,
        valeur: cVal >= 0 ? dte(f[cVal]) : null,
        libelle: lib.replace(/\s+/g, ' '),
        montant: mt,
        solde: cSol >= 0 ? num(f[cSol]) : null,
        ordre: i
      });
    });
    return {lignes, ignorees: ignorees.length, sep, colonnes: H};
  }
  function comparerReleve(M, L) {
    if (!L.length) return null;
    const ds = L.map((l) => l.date).sort(),
      du = ds[0],
      au = ds[ds.length - 1];
    const P = provIds(M);
    const ops = M.ops.filter((o) => !P.has(o.id) && o.date >= B.addDays(du, -6) && o.date <= B.addDays(au, 6));
    const used = new Set(),
      manquantes = [];
    let trouvees = 0;
    L.slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .forEach((l) => {
        let best = -1,
          bd = 99;
        ops.forEach((o, i) => {
          if (used.has(i) || Math.abs(o.montant - l.montant) > 0.005) return;
          const dd = Math.min(Math.abs(B.diffDays(o.date, l.date)), l.valeur ? Math.abs(B.diffDays(o.date, l.valeur)) : 99);
          if (dd <= 5 && dd < bd) {
            best = i;
            bd = dd;
          }
        });
        if (best >= 0) {
          used.add(best);
          trouvees++;
        } else manquantes.push(l);
      });
    const enTrop = ops.filter((o, i) => !used.has(i) && o.date >= du && o.date <= B.addDays(au, -3));
    // solde final du relevé (ligne la plus récente ; fichier du plus récent au plus ancien ou l'inverse)
    let fin = null;
    const avecSolde = L.filter((l) => l.solde != null);
    if (avecSolde.length) {
      const recent = avecSolde[0].date >= avecSolde[avecSolde.length - 1].date;
      const top = avecSolde.filter((l) => l.date === au);
      fin = top.length ? (recent ? top[0] : top[top.length - 1]) : null;
    }
    let calc = null;
    if (fin) {
      const H = (M.D.historique || []).filter((h) => h.solde_fin != null).sort((a, b) => String(a.mois).localeCompare(String(b.mois)));
      const hm = new Set((M.D.historique || []).map((h) => h.mois));
      const base = H.filter((h) => h.mois < fin.date.slice(0, 7)).pop();
      if (base) {
        const opsApres = M.ops.filter((o) => !P.has(o.id) && o.mois > base.mois && o.date <= fin.date);
        calc = B.r2(B.n(base.solde_fin) + B.sum(opsApres, (o) => o.montant));
        if (hm.has(fin.date.slice(0, 7)) && fin.date.slice(0, 7) === base.mois) calc = null;
      }
    }
    return {du, au, nb: L.length, trouvees, manquantes, enTrop, fin, calc, ecart: fin && calc != null ? B.r2(fin.solde - calc) : null};
  }
  let RELEVE = null;
  async function texteFichier(file) {
    const buf = await file.arrayBuffer();
    try {
      return new TextDecoder('utf-8', {fatal: true}).decode(buf);
    } catch (e) {
      return new TextDecoder('windows-1252').decode(buf);
    }
  }
  function renderReleve(M) {
    const el = card('ops', 'p4-releve', {col: 1});
    if (el.dataset.ok) {
      if (RELEVE) afficherReleve(M);
      return;
    }
    el.dataset.ok = '1';
    el.innerHTML =
      '<h2>Ton relevé de la banque, ligne par ligne' +
      A.why('releve') +
      '</h2><p class="note">Dans l\'espace client de ta banque, sur ordinateur : ton compte, puis « Télécharger » ou « Exporter », format CSV. Choisis le fichier ici : je compare chaque ligne à tes données, au centime, sur cet appareil.</p>' +
      '<input type="file" id="p4r-f" accept=".csv,text/csv,text/plain" aria-label="Fichier CSV de ta banque"><div id="p4r-o" class="mt8"></div>';
    $('p4r-f').onchange = async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const txt = await texteFichier(f);
      const P = lireCSV(txt);
      RELEVE = {nom: f.name, P, R: comparerReleve(CUR, P.lignes)};
      afficherReleve(CUR);
    };
  }
  function afficherReleve(M) {
    const o = $('p4r-o');
    if (!o || !RELEVE) return;
    const {P, R, nom} = RELEVE;
    if (!R) {
      o.innerHTML =
        '<p class="msg bad">Je n\'ai trouvé aucune opération dans ce fichier (' +
        B.plural(P.ignorees, 'ligne ignorée', 'lignes ignorées') +
        "). Vérifie que c'est bien l'export CSV de ton compte.</p>";
      return;
    }
    let h =
      '<div class="vt">' +
      (R.manquantes.length || R.enTrop.length || (R.ecart != null && Math.abs(R.ecart) >= 0.01)
        ? B.pill('à corriger', 'warn')
        : B.pill('tout correspond')) +
      '</div>';
    h += B.row(
      'Opérations du relevé',
      String(R.nb),
      'du ' +
        B.fj(R.du) +
        ' au ' +
        B.fj(R.au) +
        ' ' +
        R.au.slice(0, 4) +
        (P.ignorees ? ' · ' + B.plural(P.ignorees, 'ligne ignorée', 'lignes ignorées') + ' (titres, totaux)' : '')
    );
    h += B.row('Retrouvées dans tes données', String(R.trouvees), 'même montant au centime, date à 5 jours près');
    h += B.row('Manquantes dans tes données', R.manquantes.length ? '<span class="neg">' + R.manquantes.length + '</span>' : '0');
    h += B.row(
      'Dans tes données mais pas dans le relevé',
      R.enTrop.length ? '<span class="warnc">' + R.enTrop.length + '</span>' : '0',
      'hors les 3 derniers jours du relevé'
    );
    if (R.fin)
      h += B.row(
        'Solde du relevé',
        B.eur(R.fin.solde),
        'au ' + B.fj(R.fin.date) + (R.calc != null ? ' · calculé par ta page : ' + B.eur(R.calc) + ' · écart ' + B.eur(R.ecart) : '')
      );
    if (R.manquantes.length)
      h += B.det(
        'Manquantes (' + R.manquantes.length + ')',
        '',
        R.manquantes.map((l) => B.row(B.esc(l.libelle), B.eur(l.montant), B.fj(l.date))).join(''),
        true
      );
    if (R.enTrop.length)
      h += B.det(
        'Pas dans le relevé (' + R.enTrop.length + ')',
        '',
        R.enTrop.map((x) => B.row(B.esc(x.libelle), B.eur(x.montant), B.fj(x.date) + ' · ' + B.esc(x.cat))).join('')
      );
    h +=
      '<div class="frm4"><button type="button" id="p4r-s">Envoyer à ton agent pour corriger</button></div><p class="note">Il ajoute les manquantes avec leur catégorie, vérifie les autres et garde le solde du relevé.</p>';
    o.innerHTML = h;
    $('p4r-s').onclick = async () => {
      $('p4r-s').disabled = true;
      const lignes = P.lignes
        .slice(0, 400)
        .map((l) => ({date: l.date, valeur: l.valeur, libelle: l.libelle, montant: l.montant, solde: l.solde}));
      const r = await B.envoyer('releve', {
        nom,
        du: R.du,
        au: R.au,
        nb: R.nb,
        solde_fin: R.fin ? R.fin.solde : null,
        date_solde: R.fin ? R.fin.date : null,
        calcule: R.calc,
        ecart: R.ecart,
        manquantes: R.manquantes.map((l) => ({date: l.date, libelle: l.libelle, montant: l.montant})),
        en_trop: R.enTrop.map((x) => ({id: x.id || '', date: x.date, libelle: x.libelle, montant: x.montant})),
        lignes
      });
      B.toast(B.bilanEnvoi(r, 'Relevé envoyé à ton agent.'));
    };
  }

  /* ================= 4. tickets de caisse lus par ton agent ================= */
  function reduirePhoto(file) {
    return new Promise((res) => {
      const url = URL.createObjectURL(file),
        img = new Image();
      img.onload = () => {
        try {
          const k = Math.min(1, 1600 / Math.max(img.width, img.height)),
            c = document.createElement('canvas');
          c.width = Math.round(img.width * k);
          c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          URL.revokeObjectURL(url);
          res({b64: c.toDataURL('image/jpeg', 0.8).split(',')[1], ext: 'jpg'});
        } catch (e) {
          URL.revokeObjectURL(url);
          res(null);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        res(null);
      };
      img.src = url;
    }).then(
      (r) =>
        r ||
        new Promise((res) => {
          const fr = new FileReader();
          fr.onload = () => res({b64: String(fr.result).split(',')[1], ext: (file.name.split('.').pop() || 'jpg').toLowerCase()});
          fr.readAsDataURL(file);
        })
    );
  }
  function renderTickets(M) {
    const el = card('ops', 'p4-tickets', {after: '#p4-releve'});
    const T = (M.D.tickets || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const att = (M.D.events || []).filter((e) => e.type === 'ticket');
    let h =
      '<h2>Tes tickets de caisse' +
      A.why('tickets') +
      '</h2><p class="note">Prends ton ticket en photo : ton agent lit chaque article, le range (courses, boissons, hygiène…) et le relie à l\'opération de ta banque. Tu vois enfin ce que coûtent vraiment tes courses.</p>';
    h +=
      '<div class="dmg"><div class="f full"><label for="p4t-f">Photo du ticket</label><input type="file" id="p4t-f" accept="image/*"></div><div class="f"><label for="p4t-m">Total (facultatif)</label><input type="text" inputmode="decimal" id="p4t-m" placeholder="ex. 23,40"></div><div class="f"><label for="p4t-s">Magasin (facultatif)</label><input type="text" id="p4t-s" placeholder="ex. Carrefour"></div></div><div class="frm4"><button type="button" id="p4t-b">Envoyer le ticket</button></div>';
    if (att.length)
      h += '<p class="note">' + B.plural(att.length, 'ticket envoyé', 'tickets envoyés') + ', en attente de lecture par ton agent.</p>';
    if (T.length) {
      const parCat = {};
      T.forEach((t) =>
        (t.articles || []).forEach((a) => {
          const c = a.categorie || 'Autre';
          parCat[c] = (parCat[c] || 0) + B.n(a.prix) * (B.n(a.quantite) || 1);
        })
      );
      const L = Object.keys(parCat).sort((a, b) => parCat[b] - parCat[a]);
      if (L.length)
        h +=
          "<h3>Ce que tu achètes, d'après tes tickets</h3>" +
          L.slice(0, 8)
            .map((c) => B.row(B.esc(c), B.eur(parCat[c])))
            .join('');
      h +=
        '<h3>Tickets lus</h3>' +
        T.slice(0, 20)
          .map((t) =>
            B.det(
              B.esc(t.magasin || 'Ticket') + ' · ' + B.fj(String(t.date).slice(0, 10)),
              B.eur(B.n(t.total)),
              (t.articles || [])
                .map((a) =>
                  B.row(
                    B.esc(a.libelle || a.nom || ''),
                    B.eur(B.n(a.prix) * (B.n(a.quantite) || 1)),
                    (B.n(a.quantite) > 1 ? a.quantite + ' × ' + B.eur(B.n(a.prix)) + ' · ' : '') + B.esc(a.categorie || '')
                  )
                )
                .join('') + (t.note ? '<p class="note">' + B.esc(t.note) + '</p>' : '')
            )
          )
          .join('');
    } else h += '<p class="note">Aucun ticket lu pour l\'instant.</p>';
    el.innerHTML = h;
    const b = $('p4t-b');
    if (!b) return;
    b.onclick = async () => {
      const f = $('p4t-f').files && $('p4t-f').files[0];
      if (!f) {
        B.toast("Choisis d'abord la photo du ticket.");
        return;
      }
      b.disabled = true;
      b.textContent = 'Envoi…';
      try {
        const ph = await reduirePhoto(f),
          nom = 'ticket-' + Date.now().toString(36) + '.' + ph.ext;
        const r = await B.gh('/contents/' + B.DEPOT.dir + '/' + nom, {
          method: 'PUT',
          body: JSON.stringify({message: 'Ticket ' + nom, content: ph.b64, branch: B.DEPOT.branch})
        });
        if (!r.ok) throw new Error('GitHub ' + r.status);
        const mt = lireMontant($('p4t-m').value);
        const res = await B.envoyer('ticket', {
          photo: B.DEPOT.dir + '/' + nom,
          montant: mt,
          magasin: $('p4t-s').value.trim(),
          date: M.today
        });
        B.toast(res.ok ? 'Ticket envoyé : ton agent le lit au prochain passage.' : 'Photo envoyée, détails gardés sur cet appareil.');
      } catch (e) {
        B.toast('Pas envoyé (' + e.message + ').');
      }
      b.disabled = false;
      b.textContent = 'Envoyer le ticket';
    };
  }

  /* ================= 5. abonnements surveillés ================= */
  const PAS_ABO = [
    'Virement interne',
    'Remboursement',
    'Virements à des proches',
    "Retraits d'espèces",
    'Chèques encaissés',
    'Cadeaux',
    'Santé',
    'Coiffeur et vêtements',
    'Shopping et équipement',
    'Voyages',
    'Restauration rapide',
    'Courses',
    'Tabac',
    'Essence',
    'Sorties et loisirs',
    'Entretien voiture',
    'À identifier',
    "Jeux d'argent et crypto"
  ];
  // « Résilié », dit par toi sur l'opération ou noté dans ce que ton agent sait de toi (champ arret) : rien à attendre l'an prochain
  const ditArrete = (M, o) =>
    /r[ée]sili|arr[êe]t[ée]|annul[ée]/i.test(o.precision || '') ||
    (M.D.connaissances || []).some(
      (k) =>
        k.arret && String(k.arret).slice(0, 7) >= o.date.slice(0, 7) && k.motif && sansAccent(o.libelle).indexOf(sansAccent(k.motif)) >= 0
    );
  function abonnements(M) {
    return A.memo(M, 'abos4', () => {
      const vu = M.connuLe; // ta banque se tait : un prélèvement que je ne vois pas n'est pas arrêté
      const lim = B.addDays(vu, -430);
      const FIX = new Set((M.D.enveloppes || []).filter((e) => e.type === 'fixe').map((e) => e.categorie));
      const estCotis = (o) => /COTIS|EUROCOMPTE|EUC JEUNE|COMPTE JEUNE/i.test(o.libelle || '');
      const key = (o) =>
        FIX.has(o.cat) && o.cat !== 'Frais bancaires'
          ? 'c:' + o.cat
          : o.cat === 'Frais bancaires'
            ? 'c:Cotisation du compte'
            : 'm:' + B.merchant(o.libelle);
      const G = {},
        tous = {};
      M.ops.forEach((o) => {
        if (o.montant >= 0 || o.k === 'interne' || o.k === 'dette' || o.reconnue === 'reste') return;
        if (
          PAS_ABO.indexOf(o.cat) >= 0 ||
          B.PROJETS.indexOf(o.cat) >= 0 ||
          /^Virements à /.test(o.cat) ||
          o.cat === B.PERSO.enfant ||
          B.QUOTIDIEN.indexOf(o.cat) >= 0
        )
          return;
        if (o.cat === 'Frais bancaires' && !estCotis(o)) return;
        (tous[key(o)] = tous[key(o)] || []).push(o);
        if (o.date >= lim) (G[key(o)] = G[key(o)] || []).push(o);
      });
      const enDollars = (L) => L.some((o) => /USD|\$/.test(o.libelle || '')),
        // le même montant, à peu près : 6 % d'écart, 12 % pour ce qui est payé en dollars
        proche = (usd) => (a, b) => Math.abs(a - b) <= Math.max(0.3, (usd ? 0.12 : 0.06) * Math.max(Math.abs(a), Math.abs(b))),
        parPrix = (L, tol) => {
          const S = [];
          L.forEach((o) => {
            const v = -o.montant,
              s = S.find((x) => tol(x.ref, v));
            if (s) {
              s.ops.push(o);
              s.ref = v;
            } else S.push({ref: v, ops: [o]});
          });
          return S;
        },
        // son vrai début : le même prix, sans trou de plus de 75 jours, même avant les quatorze mois où je cherche
        debutDe = (k, o, tol) => {
          let d = o.date;
          tous[k]
            .filter((x) => x.date < d && tol(-x.montant, -o.montant))
            .sort((x, y) => y.date.localeCompare(x.date))
            .every((x) => B.diffDays(x.date, d) <= 75 && !!(d = x.date));
          return d;
        },
        ecarts = (s) => s.ops.slice(1).map((o, i) => B.diffDays(s.ops[i].date, o.date)),
        annuelle = (s) => s.ops.length >= 2 && ecarts(s).every((g) => g >= 330 && g <= 400);
      const actifs = [],
        arretes = [],
        alertes = [],
        annuels = [];
      Object.keys(G).forEach((k) => {
        const L = G[k].sort((a, b) => a.date.localeCompare(b.date));
        const usd = enDollars(L),
          tol = proche(usd),
          slots = parPrix(L, tol),
          nom = k.slice(2);
        // changement de prix : un ancien montant s'arrête, un nouveau prend la suite dans les 45 jours
        const S = slots.slice().sort((a, b) => a.ops[0].date.localeCompare(b.ops[0].date));
        for (let i = 0; i < S.length; i++)
          for (let j = 0; j < S.length; j++) {
            if (i === j) continue;
            const a = S[i],
              b = S[j],
              aLast = a.ops[a.ops.length - 1],
              bFirst = b.ops[0];
            const msA = new Set(a.ops.map((o) => o.mois));
            if (msA.size < 3 || bFirst.date <= aLast.date || B.diffDays(aLast.date, bFirst.date) > 45) continue;
            if (a.ops.some((o) => o.date > bFirst.date)) continue;
            const va = -aLast.montant,
              vb = -bFirst.montant;
            if (Math.abs(vb - va) / va > 0.6 || Math.abs(vb - va) < 0.3) continue;
            a.remplacePar = b;
            if (bFirst.date < B.addDays(vu, -100)) continue;
            alertes.push({
              type: vb > va ? 'hausse' : 'baisse',
              nom,
              an: B.r2((vb - va) * 12),
              date: bFirst.date,
              texte:
                nom +
                ' : ' +
                B.eur(va) +
                ' → ' +
                B.eur(vb) +
                ' depuis le ' +
                B.fj(bFirst.date) +
                (vb > va ? ' (+' + B.eur(B.r2((vb - va) * 12)) + ' par an)' : '') +
                (usd ? ', en partie à cause du dollar' : '')
            });
          }
        slots.forEach((s) => {
          const ms = Array.from(new Set(s.ops.map((o) => o.mois))).sort(),
            last = s.ops[s.ops.length - 1],
            first = s.ops[0];
          const gaps = ecarts(s);
          const span = [];
          for (let m = ms[0]; m <= ms[ms.length - 1]; m = B.nextM(m)) span.push(m);
          const fen = span.slice(-12),
            couv = fen.filter((m) => ms.indexOf(m) >= 0).length / fen.length;
          const mensuel = !annuelle(s) && ms.length >= 3 && (couv >= 0.7 || (couv >= 0.6 && s.ops.length >= 4));
          if (!mensuel) return;
          // ceux que je suis un par un (M.rec) disent combien de fois par mois il revient ; sinon, ses six derniers mois
          const suivis = M.rec.filter((r) => r.cat === last.cat && tol(r.montant, -last.montant)).length;
          const parMoisN = suivis || Math.max(1, Math.round(B.median(ms.slice(-6).map((m) => s.ops.filter((o) => o.mois === m).length))));
          const x = {
            key: k,
            nom,
            cat: last.cat,
            montant: -last.montant,
            usd,
            depuis: debutDe(k, first, tol),
            dernier: last.date,
            nb: s.ops.length,
            freq: 'mensuel',
            parMois: -last.montant * parMoisN,
            fois: parMoisN,
            ops: s.ops
          };
          const actif = suivis > 0 || last.date >= B.addDays(vu, -45);
          if (actif) actifs.push(x);
          else if (last.date >= B.addDays(vu, -200) && !s.remplacePar) arretes.push(x);
          // réapparu : un trou de plus de 2 mois puis un prélèvement récent
          for (let i = 1; i < s.ops.length; i++)
            if (gaps[i - 1] > 62 && s.ops[i].date >= B.addDays(vu, -45))
              alertes.push({
                type: 'reapparu',
                date: s.ops[i].date,
                texte:
                  nom +
                  ' : prélevé à nouveau le ' +
                  B.fj(s.ops[i].date) +
                  ' (' +
                  B.eur(-s.ops[i].montant) +
                  ') après ' +
                  Math.round(gaps[i - 1] / 30) +
                  ' mois sans rien'
              });
          x.slots = slots;
        });
        // nouveau : jamais vu avant les 75 derniers jours, au moins 2 prélèvements proches du même montant
        if (L[0].date >= B.addDays(vu, -75) && L.length >= 2 && tol(-L[0].montant, -L[L.length - 1].montant))
          alertes.push({
            type: 'nouveau',
            date: L[L.length - 1].date,
            texte:
              nom +
              ' : nouveau prélèvement régulier (' +
              B.eur(-L[L.length - 1].montant) +
              ', ' +
              B.plural(L.length, 'fois') +
              ' depuis le ' +
              B.fj(L[0].date) +
              ')'
          });
      });
      // une fois par an, cherché dans tous tes relevés : en quatorze mois, un abonnement annuel s'oubliait deux mois après son renouvellement
      const parAn = [];
      Object.keys(tous).forEach((k) => {
        const L = tous[k].sort((a, b) => a.date.localeCompare(b.date)),
          usd = enDollars(L),
          tol = proche(usd);
        parPrix(L, tol)
          .concat(parPrix(G[k] || [], tol))
          .filter(annuelle)
          .forEach((s) => {
            const last = s.ops[s.ops.length - 1];
            if (parAn.some((x) => x.ops.includes(last))) return;
            const x = {
              key: k,
              nom: k.slice(2),
              cat: last.cat,
              montant: -last.montant,
              usd,
              depuis: s.ops[0].date,
              dernier: last.date,
              nb: s.ops.length,
              freq: 'annuel',
              parMois: -last.montant / 12,
              fois: 0,
              ops: s.ops,
              prochain: B.addDays(last.date, 365)
            };
            parAn.push(x);
            // attendu dans l'année ; sinon arrêté, ou pas renouvelé
            if (last.date >= B.addDays(vu, -400)) (ditArrete(M, last) ? arretes : annuels).push(x);
            else if (last.date >= B.addDays(vu, -560)) arretes.push(x);
          });
      });
      // une charge que tu as annoncée et qui a commencé (une assurance, un loyer) compte dès son premier mois, sans attendre trois prélèvements
      M.fixes.forEach((r) => {
        if (!r.annonce || actifs.some((x) => x.cat === r.cat)) return;
        const ops = M.ops.filter(
          (o) => o.cat === r.cat && -o.montant >= r.montant / 2 && o.date.slice(0, 7) >= String(r.annonce.debut).slice(0, 7)
        );
        actifs.push({
          key: 'c:' + r.cat,
          nom: r.cat,
          cat: r.cat,
          montant: r.montant,
          usd: false,
          depuis: ops.length ? ops[0].date : r.expected,
          dernier: ops.length ? ops[ops.length - 1].date : '',
          nb: ops.length,
          freq: 'mensuel',
          parMois: r.montant,
          fois: 1,
          ops
        });
      });
      actifs.sort((a, b) => b.parMois - a.parMois);
      arretes.sort((a, b) => b.dernier.localeCompare(a.dernier));
      annuels.sort((a, b) => a.prochain.localeCompare(b.prochain));
      alertes.sort((a, b) => b.date.localeCompare(a.date));
      const totalMois = B.r2(B.sum(actifs, (x) => x.parMois) + B.sum(annuels, (x) => x.parMois));
      return {actifs, arretes, annuels, alertes, totalMois, parAn};
    });
  }
  function renderAbos(M) {
    const el = card('analyse', 'p4-abos', {wide: true});
    const R = abonnements(M);
    let h =
      '<h2>Tes abonnements surveillés' +
      A.why('abos') +
      '</h2><p class="note">Tout ce qui revient chaque mois ou chaque année sur ton compte, retrouvé dans tes relevés. Une hausse, un nouveau prélèvement ou un abonnement qui revient s\'affiche ici dès que ta banque le passe.</p>';
    h +=
      '<div class="kpis"><div class="kpi"><span>Par mois</span><div class="num">' +
      B.eur0(R.totalMois) +
      '</div><small>' +
      // deux prélèvements du même service chaque mois sont deux abonnements, comme dans l'orbite
      B.plural(B.sum(R.actifs, (x) => x.fois || 1) + R.annuels.length, 'abonnement actif', 'abonnements actifs') +
      '</small></div><div class="kpi"><span>Par an</span><div class="num">' +
      B.eur0(R.totalMois * 12) +
      '</div><small>au montant actuel</small></div><div class="kpi"><span>À regarder</span><div class="num">' +
      R.alertes.length +
      '</div><small>hausses, nouveaux, retours</small></div></div>';
    if (R.alertes.length)
      h +=
        '<h3>À regarder</h3>' +
        R.alertes
          .slice(0, 8)
          .map(
            (a) =>
              '<div class="l4"><div class="hd"><span>' +
              B.pill(
                a.type === 'hausse' ? 'hausse' : a.type === 'baisse' ? 'baisse' : a.type === 'nouveau' ? 'nouveau' : 'revenu',
                a.type === 'baisse' ? '' : 'warn'
              ) +
              ' ' +
              B.esc(a.texte) +
              '</span></div></div>'
          )
          .join('');
    h +=
      '<h3>Actifs</h3>' +
      R.actifs
        .map((x) =>
          B.row(
            B.esc(x.nom) + (x.fois > 1 ? ' (' + x.fois + ' × ' + B.eur(x.montant) + ')' : ''),
            B.eur(x.parMois) + '/mois',
            (x.dernier
              ? 'depuis ' + B.fml(x.depuis.slice(0, 7)) + ' · dernier le ' + B.fj(x.dernier)
              : 'nouveau en ' + B.fml(x.depuis.slice(0, 7)) + ' · premier prélèvement prévu le ' + B.fj(x.depuis)) +
              (x.usd ? ' · en dollars, le montant en euros suit le taux de change' : '')
          )
        )
        .join('');
    if (R.annuels.length)
      h +=
        '<h3>Une fois par an</h3>' +
        R.annuels
          .map((x) =>
            B.row(
              B.esc(x.nom),
              B.eur(x.montant) + '/an',
              'prochain vers le ' + B.fj(x.prochain) + ' ' + x.prochain.slice(0, 4) + ' · déjà ' + B.plural(x.nb, 'fois')
            )
          )
          .join('');
    if (R.arretes.length)
      h += B.det(
        'Arrêtés ces derniers mois (' + R.arretes.length + ')',
        '',
        R.arretes
          .map((x) => B.row(B.esc(x.nom), B.eur(x.montant), 'dernier prélèvement le ' + B.fj(x.dernier) + ' ' + x.dernier.slice(0, 4)))
          .join('') + '<p class="note">S\'il en revient un, il passe en « À regarder ».</p>'
      );
    el.innerHTML = h;
  }

  /* ================= 6. frais bancaires et lettre de réclamation ================= */
  function fraisBancaires(M) {
    return A.memo(M, 'frais4', () => {
      const lim = B.addDays(M.today, -365);
      const type = (l) =>
        /COTIS|EUROCOMPTE|EUC JEUNE|COMPTE JEUNE/i.test(l)
          ? 'cotisation'
          : /INTERVENTION/i.test(l)
            ? 'intervention'
            : /REJET|IMPAY|PRLV IMP/i.test(l)
              ? 'rejet'
              : /SAISIE|TIERS DETENTEUR|\bATD\b/i.test(l)
                ? 'saisie'
                : /AGIOS|INT.{0,10}DEBIT/i.test(l)
                  ? 'agios'
                  : /LETTRE/i.test(l)
                    ? 'lettre'
                    : 'autre';
      const L = M.ops
        .filter(
          (o) =>
            o.montant < 0 &&
            o.date >= lim &&
            (o.cat === 'Frais bancaires' || /^F (COMM|FRAIS|COTIS)|COMMISSION|AGIOS/i.test(o.libelle || ''))
        )
        .map((o) => {
          const t = type(o.libelle || ''),
            nb = t === 'intervention' ? B.n(((o.libelle || '').match(/(\d+)\s*OPER/i) || [])[1]) || Math.round(-o.montant / 8) || 1 : 0;
          return {date: o.date, libelle: o.libelle, montant: -o.montant, type: t, nb};
        });
      const tot = (t) =>
        B.r2(
          B.sum(
            L.filter((x) => t.indexOf(x.type) >= 0),
            (x) => x.montant
          )
        );
      // un incident : la banque a fait payer un compte à sec. Une carte refaite est un frais, pas un incident
      const INCIDENTS = ['intervention', 'rejet', 'agios', 'lettre'],
        evit = L.filter((x) => INCIDENTS.indexOf(x.type) >= 0),
        autres = L.filter((x) => x.type === 'autre');
      const parMois = {};
      L.filter((x) => x.type === 'intervention').forEach((x) => {
        parMois[x.date.slice(0, 7)] = (parMois[x.date.slice(0, 7)] || 0) + x.montant;
      });
      const depasse =
        L.filter((x) => x.type === 'intervention' && x.montant / x.nb > 8.005).length +
        Object.keys(parMois).filter((m) => parMois[m] > 80.005).length +
        L.filter((x) => x.type === 'rejet' && x.montant > 20.005).length;
      return {
        L,
        evit,
        autres,
        totEvit: tot(INCIDENTS),
        totAutres: tot(['autre']),
        totCotis: tot(['cotisation']),
        totSaisie: tot(['saisie']),
        totInterv: tot(['intervention']),
        totRejet: tot(['rejet']),
        nbOper: B.sum(
          L.filter((x) => x.type === 'intervention'),
          (x) => x.nb
        ),
        moisInterv: Object.keys(parMois).length,
        depasse
      };
    });
  }
  const NOMS_FRAIS = {
    intervention: "commission d'intervention",
    rejet: 'frais de prélèvement rejeté',
    agios: 'agios',
    lettre: 'frais de lettre'
  };
  // tes deux derniers jours de frais, et depuis combien de mois entiers il n'y en a plus eu
  function derniersFrais(M) {
    const J = [];
    fraisBancaires(M).evit.forEach((x) => {
      const d = J.find((y) => y.date === x.date);
      if (d) d.v = B.r2(d.v + x.montant);
      else J.push({date: x.date, v: x.montant});
    });
    const L = J.sort((x, y) => (x.date < y.date ? -1 : 1)).slice(-2),
      d = L.length ? L[L.length - 1].date : null,
      t = M.today;
    return {
      L,
      tot: B.r2(B.sum(L, (x) => x.v)),
      mois: d ? (+t.slice(0, 4) - +d.slice(0, 4)) * 12 + +t.slice(5, 7) - +d.slice(5, 7) - (t.slice(8, 10) < d.slice(8, 10) ? 1 : 0) : 0
    };
  }
  // ta fiche « Frais d'incident » porte déjà le message pour ta banque : un seul message, jamais deux
  function messageFrais(M) {
    const p = window.PISTES && window.PISTES.trouver(M, 'frais-bancaires'),
      s = p && !p.etat.stop && p.E.L.find((x) => x.lettre);
    return s ? {p, envoye: s.fait || ''} : null;
  }
  // depuis : le jour où ton premier message est parti ; celui-ci ne parle que des frais d'après
  function lettreFrais(M, F, depuis) {
    const sal = M.salaireMois(M.payMois) || 1000;
    const lignes = F.evit.map(
      (x) =>
        '- ' +
        B.fj(x.date) +
        ' ' +
        x.date.slice(0, 4) +
        ' : ' +
        NOMS_FRAIS[x.type] +
        (x.nb > 1 ? ' (' + x.nb + ' opérations)' : '') +
        ', ' +
        B.eur(x.montant)
    );
    return (
      "Objet : Demande de remboursement de frais d'incidents\n\nBonjour,\n\nJe suis apprenti et mon salaire est d'environ " +
      B.eur0(sal) +
      ' net par mois. ' +
      (depuis ? 'Depuis mon message du ' + B.fj(depuis) + ' ' + depuis.slice(0, 4) : 'Sur les 12 derniers mois') +
      ", j'ai payé " +
      B.eur(F.totEvit) +
      " de frais d'incidents sur mon compte :\n" +
      lignes.join('\n') +
      "\n\nCes frais pèsent lourd sur un budget d'apprenti. Je vous demande de me les rembourser à titre commercial, ou au moins une partie.\n\nPour que cela ne se reproduise pas, je souhaite aussi :\n- recevoir une alerte par SMS dès que mon solde passe sous " +
      B.eur0((B.avanceFrais(M) || {}).rond || 50) +
      " ;\n- connaître le montant de mon autorisation de découvert et ce qu'elle me coûterait ;\n- recevoir chaque mois le relevé des frais, au moins 14 jours avant leur prélèvement, comme le prévoit la loi.\n\nMerci de me répondre par écrit.\n\nCordialement,\n[Ton prénom et ton nom]"
    );
  }
  function renderFrais(M) {
    const el = card('conseil', 'p4-frais', {wide: true, after: '#p-scripts'});
    const F = fraisBancaires(M);
    let h =
      '<h2>Tes frais bancaires' +
      A.why('frais') +
      '</h2><p class="note">Chaque frais de ta banque sur 12 mois, trié : la cotisation du compte est normale ; les frais d\'incidents se réclament.' +
      (B.autreBanque(M) ? " Je ne vois que cette banque-ci : ce que ton autre banque t'a pris n'est pas compté." : '') +
      '</p>';
    h +=
      '<div class="kpis"><div class="kpi"><span>Frais d\'incidents</span><div class="num">' +
      B.eur(F.totEvit) +
      '</div><small>sur 12 mois</small></div><div class="kpi"><span>Cotisation du compte</span><div class="num">' +
      B.eur(F.totCotis) +
      '</div><small>sur 12 mois</small></div><div class="kpi"><span>Mois avec commissions</span><div class="num">' +
      F.moisInterv +
      '</div><small>' +
      B.plural(F.nbOper, 'opération', 'opérations') +
      ' en découvert</small></div></div>';
    if (F.evit.length)
      h +=
        "<h3>Frais d'incidents</h3>" +
        F.evit
          .map((x) =>
            B.row(
              B.esc(NOMS_FRAIS[x.type]).replace(/^./, (c) => c.toUpperCase()) + (x.nb > 1 ? ' (' + x.nb + ' opérations)' : ''),
              B.eur(x.montant),
              B.fj(x.date) + ' ' + x.date.slice(0, 4) + ' · ' + B.esc(x.libelle)
            )
          )
          .join('');
    F.autres.forEach((x) => {
      h += B.row(
        /CARTE/i.test(x.libelle) ? 'Carte refaite' : 'Autre frais',
        B.eur(x.montant),
        B.fj(x.date) + ' ' + x.date.slice(0, 4) + ' · ' + B.esc(x.libelle) + ' · pas un incident'
      );
    });
    if (F.totSaisie)
      h += B.row(
        'Frais de saisie administrative',
        B.eur(F.totSaisie),
        'liés à une saisie sur ton compte : pas de remboursement à demander, mais vérifie que la dette est réglée'
      );
    h +=
      '<p class="msg">' +
      (F.depasse
        ? 'Attention : ' + B.plural(F.depasse, 'frais dépasse', 'frais dépassent') + ' un plafond légal : la banque doit te les rembourser.'
        : 'Tous ces frais respectent les plafonds légaux : leur remboursement se demande comme un geste commercial, souvent accordé à un jeune client qui le demande poliment.') +
      ' Ils tombent les mois où ton compte passe sous zéro : tenir le plan des mois tendus les évite.</p>';
    const E = messageFrais(M),
      apres = E && E.envoye ? F.evit.filter((x) => x.date > E.envoye) : [],
      R = !E ? F : apres.length ? {evit: apres, totEvit: B.r2(B.sum(apres, (x) => x.montant))} : {evit: []},
      L = R.evit.length ? lettreFrais(M, R, E && E.envoye) : '';
    if (E)
      h +=
        '<p class="msg"><b>' +
        (E.envoye ? 'Ton message pour ta banque est parti le ' + B.fj(E.envoye) + '.' : 'Ton message pour ta banque est déjà écrit.') +
        '</b> ' +
        (E.envoye
          ? apres.length
            ? 'Depuis, elle a repris ' + B.eur(R.totEvit) + ' : voici de quoi les réclamer.'
            : "Rien d'autre à envoyer pour l'instant."
          : B.esc(E.p.action)) +
        '</p><div class="d-boutons"><button type="button" class="d-bt" data-act="fp-fiche" data-id="' +
        B.esc(E.p.id) +
        '">' +
        (E.envoye ? 'Voir la suite' : 'Ouvrir le message') +
        '</button></div>';
    if (L)
      h += B.det(
        '<b>Ta lettre de réclamation, prête</b>',
        B.eur(R.totEvit),
        '<pre class="lettre">' +
          B.esc(L) +
          '</pre><div class="chips"><button type="button" id="p4f-cp">Copier</button><a class="btn" href="mailto:?subject=' +
          encodeURIComponent("Demande de remboursement de frais d'incidents") +
          '&body=' +
          encodeURIComponent(L.replace(/^Objet : .*\n\n/, '')) +
          '">Ouvrir dans Mail</a></div><p class="note">Le plus efficace : la messagerie de l\'appli de ta banque (rubrique contact, ton conseiller). Je n\'envoie rien moi-même.</p>'
      );
    h +=
      '<h3>Les plafonds de la loi</h3>' +
      B.row("Commission d'intervention", '8 € et 80 €', 'par opération et par mois ; 4 € et 20 € pour un client fragile') +
      B.row(
        'Rejet de prélèvement',
        '20 € au plus',
        "et jamais plus que le montant rejeté ; un même prélèvement représenté ne se paie qu'une fois"
      ) +
      B.row('Prévenir avant de prélever', '14 jours', "la banque t'informe des commissions avant de les débiter") +
      src4(['ci', 'rejet', 'bdf']);
    el.innerHTML = h;
    const b = $('p4f-cp');
    if (b) b.onclick = () => A.copier(L);
  }

  /* ================= 7. toutes tes dates ================= */
  function toutesDates(M) {
    return A.memo(M, 'dates4', () => {
      const fin = B.addDays(M.today, 400),
        L = [];
      const add = (date, type, texte, montant, note) => {
        if (date && date >= M.today && date <= fin)
          L.push({date, type, texte, montant: montant == null ? null : montant, note: note || ''});
      };
      B.dues(M).forEach((x) => add(x.d, 'paiement', B.nomDu(x.e) + (x.retard ? ' : ' + B.quandDu(M, x.e) : ''), -x.v));
      // ce que tu paies n'a pas toujours lieu le jour où tu le paies : un départ, une séance
      (M.D.echeances || [])
        .filter((x) => x.evenement && x.evenement.date && x.statut !== 'annulé')
        .forEach((x) => add(String(x.evenement.date).slice(0, 10), 'jourj', String(x.evenement.nom || x.objet), null, x.evenement.note));
      (M.D.actions || []).filter((a) => !a.fait && a.echeance).forEach((a) => add(String(a.echeance).slice(0, 10), 'action', a.texte));
      try {
        A.opportunites(M)
          .filter((x) => x.fin)
          .forEach((x) => add(x.fin, 'offre', 'Dernier jour : ' + x.titre, x.gainAn ? x.gainAn : null, 'gain sur un an si ça marche'));
      } catch (e) {}
      try {
        abonnements(M).annuels.forEach((x) => add(x.prochain, 'renouvellement', x.nom + ' se renouvelle (vers cette date)', -x.montant));
      } catch (e) {}
      const pf = (M.D.profil || []).find((p) => p.id === 'evan') || {};
      if (pf.contrat && pf.contrat.fin) add(String(pf.contrat.fin).slice(0, 10), 'contrat', "Fin de ton contrat d'apprentissage actuel");
      try {
        const O = A.forfaitGain(M);
        if (O.connu) add(O.fin, 'contrat', 'Fin de ton engagement ' + (B.PERSO.operateur || 'de téléphone'));
      } catch (e) {}
      if (M.payDate)
        add(
          M.payAttendue ? M.today : M.payDate,
          'paye',
          M.payAttendue ? 'Ta paye : elle ' + M.payDit : 'Prochaine paye (au plus tard)',
          M.salaireMois(M.payMois) || null
        );
      return L.sort((a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type));
    });
  }
  const TYPES_DATES = {
    paiement: ['paiement', 'warn'],
    action: ['à faire', ''],
    offre: ['offre', ''],
    renouvellement: ['renouvellement', 'warn'],
    contrat: ['contrat', 'mut'],
    paye: ['paye', ''],
    jourj: ['le jour J', '']
  };
  function renderDates(M) {
    const el = card('avenir', 'p4-dates', {wide: true});
    const L = toutesDates(M),
      byM = {};
    L.forEach((x) => {
      (byM[x.date.slice(0, 7)] = byM[x.date.slice(0, 7)] || []).push(x);
    });
    let h =
      '<h2>Toutes tes dates à ne pas rater' +
      A.why('dates') +
      '</h2><p class="note">Paiements, actions, dernières dates des offres, renouvellements annuels, fins de contrat : tout au même endroit, sur 13 mois.</p>';
    if (!L.length) h += '<p class="note">Rien de prévu.</p>';
    Object.keys(byM)
      .sort()
      .forEach((m, i) => {
        h += B.det(
          '<b>' + B.fml(m).replace(/^./, (c) => c.toUpperCase()) + '</b>',
          B.plural(byM[m].length, 'date'),
          byM[m]
            .map((x) => {
              const t = TYPES_DATES[x.type] || [x.type, ''];
              return B.row(
                B.pill(t[0], t[1]) + ' ' + B.esc(x.texte),
                x.montant == null ? '' : x.type === 'offre' ? '+' + B.eur0(x.montant) : B.eur(x.montant),
                B.fjj(x.date) + (x.note ? ' · ' + B.esc(x.note) : '')
              );
            })
            .join(''),
          i < 2
        );
      });
    el.innerHTML = h;
  }

  /* ================= 8. tout ce que ton agent t'a dit, avec recherche ================= */
  function histoAgent(M) {
    return A.memo(M, 'histo4', () => {
      const D = M.D,
        L = [];
      (D.bilans || []).forEach((b) => L.push({date: String(b.date || ''), type: 'Bilan', titre: b.titre || 'Bilan', texte: b.texte || ''}));
      (D.alertes_hist || D.alertes || [])
        .filter((a) => a.message)
        .forEach((a) =>
          L.push({
            date: String(a.date || ''),
            type: 'Alerte',
            titre: (a.niveau ? a.niveau.replace(/^./, (c) => c.toUpperCase()) + ' : ' : '') + B.enTitre(a.message, 90),
            texte: a.message
          })
        );
      (D.questions || [])
        .filter((q) => q.reponse)
        .forEach((q) => L.push({date: String(q.repondu_le || q.date || ''), type: 'Réponse', titre: q.texte || '', texte: q.reponse}));
      (D.apprendre || [])
        .filter((q) => q.reponse)
        .forEach((q) =>
          L.push({
            date: String(q.repondu_le || q.date || ''),
            type: 'Retenu',
            titre: q.question || '',
            texte: 'Ta réponse : ' + q.reponse + (q.retenu ? "\nCe que j'en retiens : " + q.retenu : '')
          })
        );
      (D.veille || []).forEach((v) =>
        L.push({
          date: String(v.date || ''),
          type: 'Veille',
          titre: v.titre || '',
          texte: [v.pour_toi, v.resume, v.action ? 'À faire : ' + v.action : ''].filter(Boolean).join('\n')
        })
      );
      const passees = D.actions_passees || [],
        leJour = (d) => ' le ' + B.fj(String(d).slice(0, 10)) + ' ' + String(d).slice(0, 4);
      (D.actions || []).concat(passees).forEach((a) =>
        L.push({
          date: String(a.fait_le || a.date || ''),
          type: 'Action',
          titre: a.texte || '',
          texte: a.fait
            ? 'Faite' + (a.fait_le ? ' le ' + B.fj(String(a.fait_le).slice(0, 10)) : '')
            : passees.includes(a)
              ? 'Pas faite. Elle ne servait plus après' + leJour(a.fin) + '.'
              : 'À faire' + (a.echeance ? ' avant' + leJour(a.echeance) : '')
        })
      );
      (D.journal || [])
        .filter((j) => j.type === 'decision')
        .forEach((j) =>
          L.push({
            date: String(j.date || ''),
            type: 'Décision',
            titre: enClair(j.quoi),
            texte: [enClair(j.pourquoi), quiJ(j) ? 'Par ' + quiJ(j) + '.' : ''].filter(Boolean).join('\n')
          })
        );
      L.forEach((x) => {
        x.s = sansAccent(x.titre + ' ' + x.texte + ' ' + x.type);
      });
      return L.sort((a, b) => b.date.localeCompare(a.date));
    });
  }
  let HQ = '',
    HT = '';
  function renderHisto(M) {
    const el = card('agent', 'p4-histo', {wide: true});
    const L = histoAgent(M),
      types = ['Bilan', 'Réponse', 'Alerte', 'Veille', 'Action', 'Retenu', 'Décision'].filter((t) => L.some((x) => x.type === t));
    if (!el.dataset.ok) {
      el.dataset.ok = '1';
      el.innerHTML =
        '<h2>Tout ce que ton agent t\'a dit</h2><p class="note">Bilans, réponses, alertes, veille, actions et décisions, du plus récent au plus ancien. Cherche un mot : « forfait », « prime », « janvier »…</p><input type="search" id="p4h-q" placeholder="Chercher dans tout ce que ton agent a écrit" aria-label="Chercher"><div class="chips4" id="p4h-c"></div><div id="p4h-l"></div>';
      $('p4h-q').oninput = () => {
        HQ = $('p4h-q').value;
        listeHisto();
      };
    }
    $('p4h-c').innerHTML = ['Tout']
      .concat(types)
      .map(
        (t) =>
          '<button type="button" data-t="' +
          t +
          '" class="' +
          ((HT || 'Tout') === t ? 'on' : '') +
          '">' +
          t +
          ' (' +
          (t === 'Tout' ? L.length : L.filter((x) => x.type === t).length) +
          ')</button>'
      )
      .join('');
    $('p4h-c')
      .querySelectorAll('button')
      .forEach((b) =>
        b.addEventListener('click', () => {
          HT = b.dataset.t === 'Tout' ? '' : b.dataset.t;
          renderHisto(CUR);
        })
      );
    listeHisto();
  }
  function listeHisto() {
    const L = histoAgent(CUR),
      q = sansAccent(HQ).trim().split(/\s+/).filter(Boolean);
    const R = L.filter((x) => (!HT || x.type === HT) && q.every((w) => x.s.indexOf(w) >= 0));
    $('p4h-l').innerHTML =
      (R.length
        ? '<p class="note">' + B.plural(R.length, 'résultat') + (R.length > 30 ? ', les 30 plus récents :' : '') + '</p>'
        : '<p class="note">Rien trouvé.</p>') +
      R.slice(0, 30)
        .map((x) =>
          B.det(
            B.pill(x.type, x.type === 'Alerte' ? 'warn' : '') +
              ' ' +
              B.esc(x.titre.length > 120 ? x.titre.slice(0, 117).replace(/[\s,;:.(«]+\S*$/, '') + '…' : x.titre) +
              '<br><small class="note">' +
              (x.date ? fdt(x.date).replace(/ à .*$/, '') : 'sans date') +
              '</small>',
            '',
            '<div class="tx">' + B.esc(x.texte) + '</div>'
          )
        )
        .join('');
  }

  /* ================= 9. journal des modifications ================= */
  let COMMITS = {at: 0, L: null};
  async function chargerCommits() {
    if (!B.direct() || Date.now() - COMMITS.at < 300000) return false;
    COMMITS.at = Date.now();
    try {
      const r = await B.gh('/commits?per_page=20&sha=' + B.DEPOT.branch);
      if (!r.ok) return false;
      COMMITS.L = (await r.json()).map((c) => ({
        date: c.commit && c.commit.author && c.commit.author.date,
        msg: c.commit && c.commit.message ? c.commit.message.split('\n')[0] : '',
        sha: String(c.sha || '').slice(0, 7)
      }));
      return true;
    } catch (e) {
      return false;
    }
  }
  // Les tâches écrivent leurs codes dans le journal (réf d'une action, fichier, commit) : ils servent entre elles.
  // Ici, la même phrase sans les codes, et à la deuxième personne. La base, elle, garde le texte d'origine.
  const CODES = [
    [/\s*\((?:commit|cache)\b[^)]*\)/gi, ''],
    [/\s*\(e[a-z0-9]{10,16}\)/g, ''],
    [/\s*\([^()]*(?:\b[a-z]+_[a-z_]+\b|data\/budget)[^()]*\)/g, ''],
    [/\b(Action) a\d+ \(([^)]+)\)/g, '$1 « $2 »'],
    [/\b([Aa]ction|[Qq]uestion|[Rr]éponse|[Rr]ègle|[Oo]bjectif) [akp]\d+\b/g, '$1'],
    [/\s*:\s*profil\.\w+(?:\s+(?:ajouté|mis à jour))?/g, ''],
    [/\bprofil\.\w+/g, 'ta fiche'],
    [/\baide_[a-z]+\b/g, () => 'aide de ' + B.PERSO.proche],
    [/\bde calc\.js\b/g, 'du moteur de la page'],
    [/\bcalc\.js\b/g, 'le moteur de la page'],
    [/\b(\d{1,2}) h (\d{2}) UTC\b|\s\d{2}:\d{2} UTC\b/g, ''],
    [/\bpar Evan\b/g, 'par toi'],
    [
      /\b(Réponse|Demande|Réponses|Choix|Message) d'Evan\b/g,
      (m, x) => ({Réponse: 'Ta réponse', Demande: 'Ta demande', Réponses: 'Tes réponses'})[x] || 'Ton ' + x.toLowerCase()
    ],
    [/^Ses réponses\b/, 'Tes réponses'],
    [/^Sa réponse(?: à la question)?\b/, 'Ta réponse'],
    [/ aux questions p\d+ à p\d+/g, ' aux questions de la page'],
    [/\bp\d{2}\s+(?=«)/g, ''],
    [/\b(20\d\d-\d\d-\d\d)\b/g, (m) => B.fj(m) + ' ' + m.slice(0, 4)],
    [/\bl'onglet\b/g, "l'écran"],
    [/^Il ne trouve pas\b/, 'Tu ne trouves pas'],
    [
      /\b([Ss])(on|a|es) (fils|mère|but|dépôt|abonnement|données|envois|affaires|salaire|contrat|fil|page|compte|règles)\b/g,
      (m, x, y, z) => (x === 'S' ? 'T' : 't') + y + ' ' + z
    ],
    [/\bvivra avec lui\b/g, 'vivra avec toi'],
    [/ +([,.])/g, '$1'],
    [/\.\s*\.$/, '.']
  ];
  const enClair = (t) => CODES.reduce((s, [re, x]) => s.replace(re, x), String(t || '')).trim();
  const COULISSES =
    /\bcommit\b|\bvague \d|^Tâche\b|^Page \(|data\/budget|GitHub Actions|^Données publiées|envoi de test|clé (?:de chiffrement|API)|^Règles communes|^Journal des décisions|^Jeton d'accès|\bdépôt « |^Oui au dépôt|^(?:Veille|Question|Piste)\b.*(?:mise à jour|ajoutée|reformulée)|fiches de veille mises|^Ta page a\b/i;
  const genreJ = (j) =>
    COULISSES.test(j.quoi || '') ? 'coulisses' : j.type === 'decision' ? 'decision' : j.type === 'controle' ? 'controle' : 'maj';
  const quiJ = (j) =>
    /^Evan$/i.test(j.qui || '') ? 'toi' : /banque/i.test(j.qui || '') ? 'ton agent, en lisant ta banque' : j.qui ? 'ton agent' : '';
  let JF = 'tout';
  function renderJournal(M) {
    const el = card('agent', 'p4-journal', {wide: true}),
      J = (M.D.journal || [])
        .slice()
        .sort((a, b) => String(b.date).localeCompare(String(a.date)))
        .map((j) => ({j, g: genreJ(j)})),
      nb = (g) => J.filter((x) => (g === 'tout' ? x.g !== 'coulisses' : x.g === g)).length,
      F = [
        ['tout', 'Ce qui te concerne'],
        ['decision', 'Tes décisions'],
        ['controle', 'Contrôles'],
        ['coulisses', 'Coulisses']
      ].filter((f) => nb(f[0]));
    if (!F.some((f) => f[0] === JF)) JF = 'tout';
    const NOM = {decision: ['Décision', ''], controle: ['Vérifié', 'mut'], maj: ['Mise à jour', 'mut'], coulisses: ['Coulisses', 'mut']};
    let h =
      '<h2>Journal de ton agent' +
      A.why('journal') +
      '</h2><p class="note">Ce qui a changé dans tes données, quand et pourquoi. Rien ne change sans laisser de trace.</p>';
    if (J.length) {
      const L = J.filter((x) => (JF === 'tout' ? x.g !== 'coulisses' : x.g === JF));
      let jour = '';
      h +=
        '<div class="chips4">' +
        F.map(
          (f) =>
            '<button type="button" class="' +
            (JF === f[0] ? 'on' : '') +
            '" data-jf="' +
            f[0] +
            '">' +
            f[1] +
            ' (' +
            nb(f[0]) +
            ')</button>'
        ).join('') +
        '</div>' +
        L.slice(0, 40)
          .map(({j, g}) => {
            const d = String(j.date).slice(0, 10),
              t = d === jour ? '' : '<h3>' + B.fjj(d) + '</h3>',
              q = enClair(j.pourquoi),
              qui = quiJ(j);
            jour = d;
            return (
              t +
              '<div class="l4"><div class="hd"><span>' +
              B.pill(...NOM[g]) +
              ' ' +
              B.esc(enClair(j.quoi)) +
              '</span></div>' +
              (q || qui
                ? '<div class="sb">' + [q ? B.esc(q) : '', qui ? 'Par ' + qui + '.' : ''].filter(Boolean).join(' ') + '</div>'
                : '') +
              '</div>'
            );
          })
          .join('') +
        (L.length > 40 ? '<p class="note">Et ' + (L.length - 40) + ' plus anciennes.</p>' : '');
    } else h += '<p class="note">Ton agent commence à tenir ce journal à partir de son prochain passage.</p>';
    if (COMMITS.L && COMMITS.L.length)
      h += B.det(
        'Dernières écritures dans ton dépôt privé (' + COMMITS.L.length + ')',
        '',
        COMMITS.L.map((c) => B.row(B.esc(c.msg), '<code>' + B.esc(c.sha) + '</code>', c.date ? fdt(c.date) : '')).join('') +
          "<p class=\"note\">Chaque écriture garde l'état d'avant : rien n'est perdu, tout peut être retrouvé.</p>"
      );
    el.innerHTML = h;
    el.querySelectorAll('[data-jf]').forEach((b) => {
      b.onclick = () => {
        JF = b.getAttribute('data-jf');
        renderJournal(M);
      };
    });
  }

  /* ================= 10. les règles de ton agent ================= */
  // ce que chaque partie veut dire pour toi ; le texte exact, écrit pour l'agent, est replié dessous
  const EN_CLAIR = {
    SÉCURITÉ: 'Il lit ta banque et tes mails, il ne touche à rien : aucun virement, aucune réponse, aucun compte ouvert à ta place.',
    CHIFFRES: "Il se sert des mêmes calculs que cette page. Un chiffre qu'il ne peut pas vérifier ne s'affiche pas.",
    TRACES: "Tout ce qu'il change dans tes données est noté dans son journal, avec la raison.",
    ÉCRIRE: 'Il te tutoie, écrit court, et les montants de ses textes suivent ceux du jour.'
  };
  const TES_MOTS = "Ce que tu lui as dit : ce que tu veux, ce que tu refuses, ce qu'il ne doit jamais te proposer de couper.";
  function renderRegles(M) {
    const el = card('agent', 'p4-regles', {wide: true});
    const R = M.D.regles;
    if (!R || !(R.texte || (R.liste && R.liste.length))) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    const lignes = R.liste && R.liste.length ? R.liste : String(R.texte).split('\n');
    let h =
      '<h2>Les règles de ton agent</h2><p class="note">Les mêmes pour chacune de ses tâches automatiques' +
      (R.version ? ' (version du ' + fdt(R.version).replace(/ à .*$/, '') + ')' : '') +
      ". Pour en changer une, dis-le à ton agent. En dépliant, tu lis le texte exact : il est écrit pour lui, alors « tu », là-dedans, c'est l'agent.</p>";
    let blocs = [],
      cur = null;
    lignes.forEach((l) => {
      const t = String(l).trim();
      if (!t) return;
      if (/^#+\s*/.test(t) || /^[A-ZÀ-Ü][A-ZÀ-Ü ,'’-]{3,}$/.test(t)) {
        cur = {titre: t.replace(/^#+\s*/, ''), L: []};
        blocs.push(cur);
      } else {
        if (!cur) {
          cur = {titre: 'Règles', L: []};
          blocs.push(cur);
        }
        cur.L.push(t.replace(/^[-•]\s*/, ''));
      }
    });
    h += blocs
      .map((b) =>
        B.det(
          '<b>' +
            B.esc(b.titre.charAt(0) + b.titre.slice(1).toLowerCase()) +
            '</b><span class="sub">' +
            (EN_CLAIR[b.titre] || TES_MOTS) +
            '</span>',
          B.plural(b.L.length, 'règle'),
          '<ul style="margin:6px 0;padding-left:18px">' +
            b.L.map((x) => '<li style="margin:3px 0">' + B.esc(x) + '</li>').join('') +
            '</ul>'
        )
      )
      .join('');
    el.innerHTML = h;
  }

  /* ================= 11. ton année en chiffres ================= */
  function anneeChiffres(M, y) {
    return A.memo(M, 'annee4-' + y, () => {
      const ms = M.months.filter((m) => m.slice(0, 4) === String(y)),
        msP = M.months.filter((m) => m.slice(0, 4) === String(y - 1));
      const S = ms.map((m) => M.stat[m]).filter(Boolean),
        SP = msP.map((m) => M.stat[m]).filter(Boolean);
      const t = (L, f) => B.r2(B.sum(L, f));
      const cat = {},
        catP = {};
      S.forEach((s) =>
        Object.keys(s.cat).forEach((c) => {
          cat[c] = (cat[c] || 0) + s.cat[c];
        })
      );
      SP.forEach((s) =>
        Object.keys(s.cat).forEach((c) => {
          catP[c] = (catP[c] || 0) + s.cat[c];
        })
      );
      // une année en cours se compare au même jour de l'an dernier, comme dans la boîte à questions, jamais à l'année entière
      const encours = String(y) === M.cur.slice(0, 4),
        jour = M.connuLe.slice(0, 4) === String(y) ? M.connuLe.slice(5) : M.today.slice(5),
        catJ = {};
      if (encours)
        M.ops.forEach((o) => {
          if (o.mois.slice(0, 4) !== String(y - 1) || !(o.k === 'depense' || o.k === 'rembachat' || o.k === 'projet')) return;
          if (o.date.slice(0, 4) === String(y - 1) && o.date.slice(5) > jour) return;
          catJ[o.cat] = (catJ[o.cat] || 0) - o.montant;
        });
      const ops = M.ops.filter((o) => o.mois.slice(0, 4) === String(y));
      const dep = ops.filter((o) => o.montant < 0 && (o.k === 'depense' || o.k === 'projet'));
      const parMarchand = {};
      dep.forEach((o) => {
        const k = B.merchant(o.libelle);
        parMarchand[k] = parMarchand[k] || {n: 0, v: 0};
        parMarchand[k].n++;
        parMarchand[k].v -= o.montant;
      });
      const top = Object.keys(parMarchand)
        .map((k) => ({nom: k, n: parMarchand[k].n, v: B.r2(parMarchand[k].v)}))
        .sort((a, b) => b.v - a.v)
        .slice(0, 6);
      const grosse = dep.slice().sort((a, b) => a.montant - b.montant)[0] || null;
      const JS = B.joursSans(M, y + '-01-01', y + '-12-31'); // la même règle que ton mois et que la boîte à questions
      const pm = S.filter((s) => s.m < M.cur)
        .map((s) => ({m: s.m, dep: s.dep}))
        .sort((a, b) => b.dep - a.dep);
      const frais = B.r2(
        B.sum(
          ops.filter((o) => o.cat === 'Frais bancaires'),
          (o) => -o.montant
        )
      );
      const debutSolde = M.finMois[B.prevM(ms[0] || y + '-01')],
        finSolde = M.cur.slice(0, 4) === String(y) ? M.solde : M.finMois[y + '-12'];
      // une paye arrivée avant son mois compte ici l'année où elle arrive, comme sur le compte : c'est dit en face du salaire
      const P = B.payesPour(M, ms);
      return {
        y,
        nbMois: ms.length,
        salaire: t(S, (s) => s.salaire),
        salaireDu: P.tot,
        noteSalaire: P.note,
        aides: t(S, (s) => s.aides),
        extra: t(S, (s) => s.extra),
        dep: t(S, (s) => s.dep),
        depP: t(SP, (s) => s.dep),
        nbMoisP: SP.length,
        projets: t(S, (s) => s.projets),
        dettes: t(S, (s) => s.dettes),
        prets: t(S, (s) => s.prets),
        epIn: t(S, (s) => s.epargneIn),
        epOut: t(S, (s) => s.epargneOut),
        comptes: B.autresComptes(ops),
        ailleurs: ops.some((o) => o.cote === 'banque'), // une autre banque t'a servi cette année-là : ses paiements ne sont pas ici
        cat: Object.keys(cat)
          .map((c) => ({c, v: B.r2(cat[c]), p: B.r2(catP[c] || 0), pj: encours ? B.r2(catJ[c] || 0) : null}))
          .filter((x) => x.v > 0)
          .sort((a, b) => b.v - a.v),
        top,
        grosse,
        nbOps: dep.length,
        nbProjets: dep.filter((o) => o.k === 'projet').length,
        joursSans: JS.n,
        nbJours: JS.sur,
        pire: pm[0] || null,
        mieux: pm[pm.length - 1] || null,
        // un mois à peine commencé ferait croire que tu dépenses deux fois moins : les mois finis seulement, dès qu'il y en a un
        parMois: pm.length ? B.r2(B.sum(pm, (x) => x.dep) / pm.length) : null,
        nbFinis: pm.length,
        jour,
        frais,
        debutSolde,
        finSolde
      };
    });
  }
  // le compte de l'année, ligne par ligne : du solde du 1er janvier à celui d'aujourd'hui, tout ce qui est entré, tout ce qui est sorti
  function compteAnnee(R) {
    if (R.debutSolde == null || R.finSolde == null) return null;
    const L = [
      ['+ Salaire', R.salaire, R.noteSalaire],
      ['+ Aides', R.aides],
      ['+ Revenus en plus', R.extra],
      ['+ Venu de tes autres comptes', R.epIn, R.comptes.ditVenu],
      ['+ Prêt reçu', R.prets, 'à rendre : compté dans tes dettes, pas dans tes revenus'],
      ['− Dépensé au quotidien', -R.dep],
      ['− Projets payés à part', -R.projets],
      ['− Dettes remboursées', -R.dettes],
      ['− Parti vers tes autres comptes', -R.epOut, R.comptes.ditParti]
    ].filter((l) => Math.abs(l[1]) > 0.004);
    return {L, ecart: B.r2(R.finSolde - R.debutSolde - B.sum(L, (l) => l[1]))};
  }
  function renderAnnee(M) {
    const md = +M.today.slice(5, 7),
      y = md === 1 ? +M.today.slice(0, 4) - 1 : +M.today.slice(0, 4);
    const avant = md === 12 || md === 1;
    const el = card('bilans', 'p4-annee', avant ? {wide: true, after: '#live'} : {wide: true});
    const R = anneeChiffres(M, y);
    if (!R.nbMois) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    const moy = (v, k) => (k ? v / k : 0),
      encours = M.cur.slice(0, 4) === String(y),
      seul = encours && R.nbFinis === 1; // un seul mois fini : son nom, pas une moyenne
    let inner =
      '<div class="kpis"><div class="kpi"><span>Entré (salaire, aides, extras)</span><div class="num">' +
      B.eur0(R.salaire + R.aides + R.extra) +
      '</div><small>dont salaire ' +
      B.eur0(R.salaire) +
      '</small></div><div class="kpi"><span>Dépensé</span><div class="num">' +
      B.eur0(R.dep) +
      '</div><small>' +
      (R.parMois == null
        ? ''
        : B.eur0(R.parMois) + (seul ? ' en ' + B.fml(R.pire.m).split(' ')[0] : encours ? ' par mois fini' : ' par mois')) +
      (R.parMois != null && R.nbMoisP ? ' · ' + B.eur0(moy(R.depP, R.nbMoisP)) + (seul ? ' par mois' : '') + ' en ' + (y - 1) : '') +
      '</small></div><div class="kpi"><span>' +
      (M.cur.slice(0, 4) === String(y) ? 'Ce que tu as' : 'Au 31 décembre') +
      '</span><div class="num">' +
      (R.finSolde != null ? B.eur0(R.finSolde) : '—') +
      '</div><small>' +
      (R.debutSolde != null ? 'au 1er janvier : ' + B.eur0(R.debutSolde) : '') +
      '</small></div></div>' +
      (R.ailleurs
        ? '<p class="note">Ce sont les chiffres de ce compte-ci. Ce que tu as payé ou reçu dans ton autre banque n\'y est pas.</p>'
        : '');
    const C = compteAnnee(R);
    if (C)
      inner +=
        '<h3>Du 1er janvier ' +
        (encours ? "à aujourd'hui" : 'au 31 décembre') +
        '</h3>' +
        B.row('Ce que tu avais au 1er janvier', B.eur(R.debutSolde)) +
        C.L.map((l) => B.row(l[0], B.eur(Math.abs(l[1])), l[2] || '')).join('') +
        B.row(
          encours ? "= Ce que tu as aujourd'hui" : '= Ce que tu avais au 31 décembre',
          '<b>' + B.eur(R.finSolde) + '</b>',
          (Math.abs(C.ecart) < 0.005
            ? 'le compte tombe juste, au centime'
            : 'il manque ' + B.eur(Math.abs(C.ecart)) + ' : une opération que je ne connais pas') +
            // ta banque débite une carte un à trois jours plus tard : elle écrit un autre chiffre au 31 décembre, et je dis pourquoi
            (encours
              ? B.noteBanque(M) && ' · ' + B.noteBanque(M)
              : ' · ' + (B.noteSoir(M, y + '-12-31', R.finSolde) || "tous tes achats de l'année sont comptés, même débités après"))
        ) +
        '<h3>En détail</h3>';
    else inner += B.row('Projets payés à part', B.eur(R.projets)) + B.row('Dettes remboursées', B.eur(R.dettes));
    inner +=
      B.row('Frais bancaires', B.eur(R.frais), B.autreBanque(M) ? 'sans ceux de ton autre banque, que je ne vois pas' : '') +
      B.row(
        'Opérations de dépense',
        String(R.nbOps),
        (R.nbProjets ? 'dont ' + R.nbProjets + ' pour tes projets · ' : '') +
          'jours sans aucune dépense : ' +
          R.joursSans +
          ' sur ' +
          R.nbJours +
          (encours ? ' finis' : '')
      );
    // avec un seul mois fini, il n'est ni le plus cher ni le plus sobre
    if (R.nbFinis > 1)
      inner +=
        B.row('Mois le plus cher', B.fml(R.pire.m), B.eur0(R.pire.dep)) +
        B.row('Mois le plus sobre', B.fml(R.mieux.m), B.eur0(R.mieux.dep));
    if (R.grosse) inner += B.row('Plus grosse dépense', B.eur(-R.grosse.montant), B.esc(R.grosse.libelle) + ' · ' + B.fj(R.grosse.date));
    // l'an dernier : l'année entière quand celle-ci est finie, sinon jusqu'au même jour
    const avantLui = (x) => (encours ? x.pj : x.p),
      enAvant = 'en ' + (y - 1),
      ecartAn = (v) => (Math.abs(v) < 0.5 ? ', pareil' : ' (' + (v > 0 ? '+' : '−') + B.eur0(Math.abs(v)) + ')');
    inner +=
      '<h3>Poste par poste</h3>' +
      (encours && R.nbMoisP ? '<p class="note">Comparé à ' + (y - 1) + ' au même jour, le ' + B.fj(y - 1 + '-' + R.jour) + '.</p>' : '') +
      R.cat
        .slice(0, 12)
        .map((x) =>
          B.row(
            B.esc(x.c),
            B.eur0(x.v),
            R.nbMoisP && avantLui(x) > 0
              ? enAvant + ' : ' + B.eur0(avantLui(x)) + ecartAn(x.v - avantLui(x))
              : R.nbMoisP
                ? 'rien ' + enAvant + (encours && x.p > 0 ? ' à cette date' : '')
                : ''
          )
        )
        .join('');
    inner += "<h3>Où va le plus d'argent</h3>" + R.top.map((x) => B.row(B.esc(x.nom), B.eur0(x.v), B.plural(x.n, 'paiement'))).join('');
    // une année finie n'attend plus son analyse : elle est écrite, ou elle ne l'est pas
    const fini = M.cur.slice(0, 4) !== String(y),
      ecrit = (M.D.bilans || []).find((b) => b.type === 'annuel' && String(b.date || b.id || '').indexOf(String(y)) >= 0);
    inner +=
      '<p class="note">' +
      (fini ? '' : "Année en cours, arrêtée à aujourd'hui. ") +
      'Mêmes règles que le reste de ta page : dépensé = hors virements internes, remboursements et projets payés à part. ' +
      (ecrit
        ? "L'analyse de ton agent est dans « Mes bilans écrits » : « " + B.esc(ecrit.titre || 'Ton année ' + y) + ' ».'
        : fini
          ? "Ton agent n'a pas encore écrit son analyse de cette année-là."
          : 'Ton agent ajoute son analyse le 31 décembre dans « Mes bilans écrits ».') +
      '</p>';
    el.innerHTML =
      '<h2>Ton année ' + y + ' en chiffres' + A.why('annee') + '</h2>' + (avant ? inner : B.det('Voir ton année ' + y, '', inner));
  }

  /* ================= 12. ton bilan du mois en PDF (fabriqué sur ton appareil) ================= */
  const WH = [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278,
    278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722,
    667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556,
    556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 350, 556, 350, 222, 556, 333, 1000, 556, 556, 333, 1000, 667, 333,
    1000, 350, 611, 350, 350, 222, 222, 333, 333, 350, 556, 1000, 333, 1000, 500, 333, 944, 350, 500, 667, 278, 333, 556, 556, 556, 556,
    260, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611, 667,
    667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722,
    722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556, 556, 556, 556, 556, 556,
    584, 611, 556, 556, 556, 556, 500, 556, 500
  ];
  const WB = [
    278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333,
    333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722,
    667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611,
    611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584, 350, 556, 350, 278, 556, 500, 1000, 556, 556, 333, 1000, 667, 333,
    1000, 350, 611, 350, 350, 278, 278, 500, 500, 350, 556, 1000, 333, 1000, 556, 333, 944, 350, 500, 667, 278, 333, 556, 556, 556, 556,
    280, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 611, 556, 278, 333, 333, 365, 556, 834, 834, 834, 611, 722,
    722, 722, 722, 722, 722, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722,
    722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 556, 556, 556, 556, 556, 278, 278, 278, 278, 611, 611, 611, 611, 611, 611, 611,
    584, 611, 611, 611, 611, 611, 556, 611, 556
  ];
  const WIN = {
    0x20ac: 0x80,
    0x201a: 0x82,
    0x0192: 0x83,
    0x201e: 0x84,
    0x2026: 0x85,
    0x2020: 0x86,
    0x2021: 0x87,
    0x02c6: 0x88,
    0x2030: 0x89,
    0x0160: 0x8a,
    0x2039: 0x8b,
    0x0152: 0x8c,
    0x017d: 0x8e,
    0x2018: 0x91,
    0x2019: 0x92,
    0x201c: 0x93,
    0x201d: 0x94,
    0x2022: 0x95,
    0x2013: 0x96,
    0x2014: 0x97,
    0x02dc: 0x98,
    0x2122: 0x99,
    0x0161: 0x9a,
    0x203a: 0x9b,
    0x0153: 0x9c,
    0x017e: 0x9e,
    0x0178: 0x9f,
    0x202f: 0x20,
    0x2009: 0x20,
    0x2007: 0x20,
    0x2212: 0x2d,
    0x2248: 0x7e,
    0x2192: 0x3e
  };
  const PDF = {
    code(ch) {
      const c = ch.codePointAt(0);
      if (c >= 32 && c < 127) return c;
      if (c >= 0xa0 && c <= 0xff) return c;
      return WIN[c] || 0x3f;
    },
    w(t, bold, size) {
      let w = 0;
      for (const ch of String(t)) {
        const c = PDF.code(ch);
        w += (bold ? WB : WH)[c - 32] || 556;
      }
      return (w * size) / 1000;
    },
    esc(t) {
      let s = '';
      for (const ch of String(t)) {
        const c = PDF.code(ch);
        if (c === 40 || c === 41 || c === 92) s += '\\' + String.fromCharCode(c);
        else if (c > 126) s += '\\' + c.toString(8);
        else s += String.fromCharCode(c);
      }
      return s;
    },
    doc(titre) {
      const W = 595.28,
        H = 841.89,
        ML = 46,
        MR = 46,
        MT = 54,
        MB = 58,
        pages = [];
      let cur = null,
        y = 0;
      const np = () => {
        cur = [];
        pages.push(cur);
        y = H - MT;
      };
      const need = (h) => {
        if (!cur || y - h < MB) np();
      };
      const txt = (x, yy, t, size, bold, col) =>
        cur.push(
          (col || '0.08 0.09 0.1') +
            ' rg BT /' +
            (bold ? 'F2' : 'F1') +
            ' ' +
            size +
            ' Tf ' +
            x.toFixed(2) +
            ' ' +
            yy.toFixed(2) +
            ' Td (' +
            PDF.esc(t) +
            ') Tj ET'
        );
      const wrap = (t, size, bold, maxW) => {
        const out = [];
        String(t)
          .split('\n')
          .forEach((par) => {
            let line = '';
            par
              .split(/\s+/)
              .filter(Boolean)
              .forEach((w) => {
                const tt = line ? line + ' ' + w : w;
                if (!line || PDF.w(tt, bold, size) <= maxW) line = tt;
                else {
                  out.push(line);
                  line = w;
                }
              });
            out.push(line);
          });
        return out;
      };
      const cut = (t, size, bold, maxW) => {
        let s = String(t);
        if (PDF.w(s, bold, size) <= maxW) return s;
        while (s.length > 1 && PDF.w(s + '…', bold, size) > maxW) s = s.slice(0, -1);
        return s + '…';
      };
      const api = {
        titre(t, sous) {
          np();
          txt(ML, y - 6, t, 20, true, '0 0.45 0.27');
          y -= 26;
          if (sous) {
            txt(ML, y - 4, sous, 9.5, false, '0.4 0.43 0.45');
            y -= 16;
          }
          y -= 6;
        },
        h2(t) {
          need(40);
          y -= 20;
          txt(ML, y, t, 13, true, '0 0.45 0.27');
          y -= 7;
          cur.push('0.82 0.86 0.84 RG 0.6 w ' + ML + ' ' + y.toFixed(2) + ' m ' + (W - MR) + ' ' + y.toFixed(2) + ' l S');
          y -= 6;
        },
        para(t, size) {
          size = size || 10;
          wrap(t, size, false, W - ML - MR).forEach((l) => {
            need(size + 4);
            y -= size + 3.5;
            txt(ML, y, l, size, false);
          });
          y -= 3;
        },
        ligne(l, r, o) {
          o = o || {};
          const size = 10,
            bold = !!o.bold;
          need(17);
          y -= 15;
          const rw = PDF.w(r, bold, size);
          txt(ML, y, cut(l, size, bold, W - ML - MR - rw - 14), size, bold);
          txt(W - MR - rw, y, r, size, bold, o.col);
          if (o.sub) {
            need(12);
            y -= 11.5;
            txt(ML + 8, y, cut(o.sub, 8.5, false, W - ML - MR - 8), 8.5, false, '0.42 0.45 0.47');
          }
          if (o.trait) {
            y -= 4;
            cur.push('0.9 0.92 0.91 RG 0.4 w ' + ML + ' ' + y.toFixed(2) + ' m ' + (W - MR) + ' ' + y.toFixed(2) + ' l S');
          }
        },
        table(cols, rows) {
          const tw = W - ML - MR,
            fix = cols.reduce((a, c) => a + (c.w || 0), 0),
            flex = cols.filter((c) => !c.w).length;
          const ws = cols.map((c) => c.w || (tw - fix) / flex),
            size = 9;
          const head = () => {
            need(18);
            y -= 14;
            cur.push('0.93 0.96 0.94 rg ' + ML + ' ' + (y - 4).toFixed(2) + ' ' + tw + ' 15 re f');
            let x = ML;
            cols.forEach((c, i) => {
              const t = c.t;
              txt(c.right ? x + ws[i] - PDF.w(t, true, size) - 3 : x + 3, y, t, size, true, '0.25 0.28 0.3');
              x += ws[i];
            });
            y -= 4;
          };
          head();
          rows.forEach((r) => {
            if (y - 14 < MB) {
              np();
              head();
            }
            y -= 13;
            let x = ML;
            r.forEach((v, i) => {
              const c = cols[i],
                t = cut(v, size, false, ws[i] - 6);
              txt(c.right ? x + ws[i] - PDF.w(t, false, size) - 3 : x + 3, y, t, size, false, c.col && c.col(v));
              x += ws[i];
            });
          });
          y -= 6;
        },
        espace(h) {
          y -= h || 6;
        },
        build() {
          const N = pages.length;
          pages.forEach((p, i) => {
            const t = 'Ta page budget · ' + titre + ' · page ' + (i + 1) + ' / ' + N;
            p.push('0.45 0.48 0.5 rg BT /F1 8 Tf ' + ML + ' 30 Td (' + PDF.esc(t) + ') Tj ET');
          });
          const objs = [
            null,
            '<< /Type /Catalog /Pages 2 0 R >>',
            null,
            '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
            '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'
          ];
          const kids = [];
          pages.forEach((p) => {
            const c = p.join('\n'),
              pid = objs.length;
            objs.push(
              '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' +
                (pid + 1) +
                ' 0 R >>'
            );
            objs.push('<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream');
            kids.push(pid + ' 0 R');
          });
          objs[2] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + N + ' >>';
          const info = objs.length;
          objs.push('<< /Title (' + PDF.esc(titre) + ') /Producer (Ta page budget) >>');
          let out = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n';
          const off = [];
          for (let i = 1; i < objs.length; i++) {
            off[i] = out.length;
            out += i + ' 0 obj\n' + objs[i] + '\nendobj\n';
          }
          const xr = out.length;
          out +=
            'xref\n0 ' +
            objs.length +
            '\n0000000000 65535 f \n' +
            off
              .slice(1)
              .map((o) => String(o).padStart(10, '0') + ' 00000 n \n')
              .join('');
          out += 'trailer\n<< /Size ' + objs.length + ' /Root 1 0 R /Info ' + info + ' 0 R >>\nstartxref\n' + xr + '\n%%EOF\n';
          const u = new Uint8Array(out.length);
          for (let i = 0; i < out.length; i++) u[i] = out.charCodeAt(i) & 0xff;
          return u;
        }
      };
      return api;
    }
  };
  function bilanPDF(M, m) {
    const s = M.stat[m];
    if (!s) return null;
    const doc = PDF.doc('Bilan ' + B.fml(m));
    const gen = M.D.generated_at ? fdt(M.D.generated_at) : '';
    doc.titre(
      'Bilan ' + B.deM(m),
      'Fait le ' +
        B.fj(M.today) +
        ' ' +
        M.today.slice(0, 4) +
        ' par ta page budget' +
        (gen ? ' · données du ' + gen : '') +
        (m === M.cur ? ' · mois en cours' : '')
    );
    const debut = M.finMois[B.prevM(m)],
      fin = m === M.cur ? M.solde : M.finMois[m];
    // ce qui est revenu ce mois-là : déjà retiré du total et du poste, jamais de la liste des achats
    const rendus = s.ops.filter((o) => o.k === 'rembachat'),
      sommeR = B.sum(rendus, (o) => o.montant),
      renduLe = (o) =>
        rendus.find(
          (r) =>
            r.cat === o.cat &&
            r.date >= o.date &&
            Math.abs(r.montant + o.montant) < 0.005 &&
            B.merchant(r.libelle) === B.merchant(o.libelle)
        );
    doc.h2('Le mois en chiffres');
    if (debut != null) doc.ligne('Ce que tu avais au début du mois', B.eur(debut), {sub: B.noteSoir(M, B.addDays(m + '-01', -1), debut)});
    doc.ligne('Salaire', B.eur(s.salaire), {sub: B.payesPour(M, [m]).note});
    if (s.aides) doc.ligne('Aides reçues', B.eur(s.aides));
    if (s.extra) doc.ligne('Revenus en plus', B.eur(s.extra));
    if (s.prets) doc.ligne('Prêt reçu (à rendre)', B.eur(s.prets));
    const AC = B.autresComptes(s.ops);
    if (s.epargneIn) doc.ligne('Venu de tes autres comptes', B.eur(s.epargneIn), {sub: AC.ditVenu});
    doc.ligne('Dépensé (vie et charges)', '−' + B.eur(s.dep), {
      sub: B.plural(s.nb, 'dépense') + (sommeR ? ', moins ' + B.eur(sommeR) + ' de remboursements et de virements reçus' : '')
    });
    if (s.projets) doc.ligne('Projets payés à part', '−' + B.eur(s.projets));
    if (s.dettes) doc.ligne('Dettes remboursées', '−' + B.eur(s.dettes));
    if (s.epargneOut) doc.ligne('Parti vers tes autres comptes', '−' + B.eur(s.epargneOut), {sub: AC.ditParti});
    if (fin != null)
      doc.ligne(m === M.cur ? "Ce que tu as aujourd'hui" : 'Ce que tu avais à la fin du mois', B.eur(fin), {
        bold: true,
        trait: true,
        sub:
          m === M.cur
            ? B.noteBanque(M)
            : B.noteSoir(M, B.addDays(B.nextM(m) + '-01', -1), fin) || 'tous tes achats du mois sont comptés, même débités après'
      });
    const env = {};
    (M.D.enveloppes || []).forEach((e) => {
      env[e.categorie] = B.n(e.budget);
    });
    const cats = Object.keys(s.cat)
        .filter((c) => s.cat[c] > 0)
        .sort((a, b) => s.cat[b] - s.cat[a]),
      totDep = B.sum(cats, (c) => s.cat[c]) || 1;
    if (cats.length) {
      doc.h2('Poste par poste');
      doc.table(
        [
          {t: 'Poste'},
          {t: 'Dépensé', w: 80, right: true},
          {t: 'Part', w: 50, right: true},
          {t: 'Prévu', w: 70, right: true},
          {t: 'Écart', w: 76, right: true, col: (v) => (/^\+/.test(v) ? '0.75 0.2 0.2' : null)}
        ],
        cats.map((c) => {
          const p = env[c];
          return [
            c,
            B.eur(s.cat[c]),
            Math.round((s.cat[c] / totDep) * 100) + ' %',
            p != null ? B.eur(p) : '',
            p != null ? (Math.abs(s.cat[c] - p) < 0.005 ? '0,00 €' : (s.cat[c] > p ? '+' : '−') + B.eur(Math.abs(s.cat[c] - p))) : ''
          ];
        })
      );
      if (m !== M.cur) {
        doc.espace(4);
        doc.para('Prévu : tes enveloppes de maintenant. Celles ' + B.deM(m) + ' étaient peut-être différentes.', 8.5);
      }
    }
    const dep = s.ops
      .filter((o) => o.montant < 0 && (o.k === 'depense' || o.k === 'projet'))
      .sort((a, b) => a.montant - b.montant)
      .slice(0, 10);
    if (dep.length) {
      doc.h2('Tes plus grosses dépenses');
      dep.forEach((o) => {
        const r = renduLe(o);
        // un relevé tout en capitales se lit avec le nom de l'enseigne ; la liste complète, plus bas, garde les mots de la banque
        doc.ligne(/[a-zà-ÿ]{3}/.test(o.libelle) ? o.libelle : B.merchant(o.libelle), B.eur(o.montant), {
          sub: B.fjj(o.date) + ' · ' + o.cat + (r ? ' · rendu ' + (r.date === o.date ? 'le jour même' : 'le ' + B.fj(r.date)) : '')
        });
      });
    }
    const tous = s.ops.slice().sort((a, b) => a.date.localeCompare(b.date));
    if (tous.length) {
      doc.h2('Toutes les opérations (' + tous.length + ')');
      doc.table(
        [
          {t: 'Date', w: 52},
          {t: 'Libellé'},
          {t: 'Catégorie', w: 130},
          {t: 'Montant', w: 72, right: true, col: (v) => (/^-|^−/.test(v) ? null : '0 0.45 0.27')}
        ],
        tous.map((o) => [B.fjs(o.date), o.libelle, o.cat, B.eur(o.montant)])
      );
    }
    const mot = sansAccent(B.fml(m));
    const bil = (M.D.bilans || [])
      .filter((b) => /mensuel/i.test(b.type || '') && sansAccent(b.titre).indexOf(mot) >= 0)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
    if (bil) {
      doc.h2('Le bilan écrit par ton agent');
      doc.para(String(bil.texte || '').replace(/[•]/g, '-'));
    }
    doc.espace(10);
    // la preuve n'est écrite que si elle tient : le compte du mois tombe juste, et mon solde est celui de la banque
    const manque =
        debut != null && fin != null
          ? B.r2(fin - debut - s.salaire - s.aides - s.extra - s.prets - s.epargneIn + s.dep + s.projets + s.dettes + s.epargneOut)
          : null,
      sur = manque === 0 && M.audit && (M.audit.explique || m <= M.audit.baseMois);
    doc.para(
      "Calculé par ta page avec les mêmes règles qu'à l'écran : dépensé = hors virements internes, dettes et projets payés à part." +
        (sur
          ? ' Soldes vérifiés au centime contre ceux de ta banque.'
          : manque
            ? ' Attention : il manque ' + B.eur(Math.abs(manque)) + " pour que ce compte tombe juste. Une opération m'a échappé."
            : manque === 0
              ? " Le compte du mois tombe juste, mais mon solde d'aujourd'hui n'est pas encore celui de ta banque : je cherche l'écart."
              : ''),
      8.5
    );
    return doc.build();
  }
  function renderPdf(M) {
    const el = card('bilans', 'p4-pdf', {after: '#p4-annee'});
    const ms = M.months
      .filter((m) => M.stat[m] && M.stat[m].ops.length)
      .slice(-14)
      .reverse();
    if (!el.dataset.ok || el.dataset.n !== String(ms.length)) {
      el.dataset.ok = '1';
      el.dataset.n = String(ms.length);
      el.innerHTML =
        '<h2>Ton bilan du mois en PDF</h2><p class="note">Une trace à garder ou à montrer : chiffres du mois, poste par poste, plus grosses dépenses, toutes les opérations, et le bilan de ton agent. Fabriqué sur ton appareil, rien n\'est envoyé.</p><div class="frm4"><select id="p4p-m" aria-label="Mois">' +
        ms.map((m) => '<option value="' + m + '">' + B.fml(m) + '</option>').join('') +
        '</select><button type="button" id="p4p-b">Télécharger le PDF</button></div><div id="p4p-o" class="mt8"></div>';
      $('p4p-b').onclick = () => {
        const m = $('p4p-m').value,
          u = bilanPDF(CUR, m);
        if (!u) return;
        const url = URL.createObjectURL(new Blob([u], {type: 'application/pdf'})),
          nom = 'bilan-' + m + '.pdf';
        const a = document.createElement('a');
        a.href = url;
        a.download = nom;
        document.body.appendChild(a);
        a.click();
        a.remove();
        $('p4p-o').innerHTML =
          '<a class="btn" href="' +
          url +
          '" target="_blank" rel="noopener">Ouvrir ' +
          nom +
          '</a> <span class="note">' +
          Math.round(u.length / 1024) +
          ' Ko</span>';
      };
    }
  }

  /* ================= 13. accès à tes données ================= */
  function renderAcces(M) {
    const el = card('agent', 'p4-acces', {wide: true});
    const t = B.tok();
    let h =
      '<h2>L\'accès à tes données</h2><p class="note">Ta page lit tes chiffres dans ton dépôt privé avec un jeton que toi seul as créé, limité à ce dépôt.</p>';
    let cree = '';
    try {
      cree = localStorage.getItem('budget-tok-at') || '';
    } catch (e) {}
    h += B.row(
      'Sur cet appareil',
      t ? 'connecté' : 'pas de jeton',
      t
        ? 'jeton enregistré' + (/^\d{4}-\d{2}-\d{2}$/.test(cree) ? ' le ' + B.fj(cree) + ' ' + cree.slice(0, 4) : '')
        : 'scanne le QR code de ton PC'
    );
    h +=
      '<h3>Téléphone perdu, jeton copié par quelqu\'un ?</h3><p>Coupe l\'accès partout en une minute : ouvre la liste de tes jetons GitHub, choisis celui de l\'appareil perdu (« Page budget iPhone » ou « Page budget PC »), puis « Delete ». Plus personne ne lit ni n\'écrit tes données avec ce jeton.</p><div class="chips"><a class="btn" href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener">Mes jetons GitHub</a><a class="btn" href="' +
      B.TOKEN_URL +
      '" target="_blank" rel="noopener">En créer un nouveau</a>' +
      (t ? '<button type="button" id="p4x-o">Oublier le jeton sur cet appareil</button>' : '') +
      '</div><p class="note">Un nouveau jeton se colle dans « Discussion et réglages », puis le QR code le donne à ton iPhone. Ton agent n\'a pas besoin de ton jeton : il garde le sien.</p>';
    el.innerHTML = h;
    const b = $('p4x-o');
    if (b)
      b.onclick = () => {
        if (b.dataset.sure) {
          B.retirerJeton();
          location.reload();
          return;
        }
        b.dataset.sure = '1';
        b.textContent = 'Touche encore pour confirmer';
        setTimeout(() => {
          b.dataset.sure = '';
          b.textContent = 'Oublier le jeton sur cet appareil';
        }, 5000);
      };
  }

  /* ================= « Pourquoi ? » ================= */
  function poserWhy() {
    const W = A.WHY;
    const soldeAvant = W.solde;
    if (!W.solde.__p4) {
      W.solde = (M) => {
        const au = M.audit;
        if (!au || !M.soldeCalc) return soldeAvant(M);
        let h =
          '<p>Ton solde de <b>' +
          B.eur(M.solde) +
          '</b> est calculé au centime : ton solde de fin ' +
          B.fml(au.baseMois) +
          ' donné par ta banque (' +
          B.eur(au.base) +
          '), plus chacune des ' +
          B.plural(au.nb, 'opération') +
          ' de la banque depuis.</p>';
        if (Math.abs(au.ecart) < 0.005)
          h += '<p>Ta banque donne exactement le même chiffre (' + srcB(au.source) + ', ' + B.fj(au.date) + ').</p>';
        else
          h +=
            '<p>Ta banque donne ' +
            B.eur(au.banque) +
            ' (' +
            srcB(au.source) +
            ', ' +
            B.fj(au.date) +
            ') : la différence, ' +
            B.eur(Math.abs(au.ecart)) +
            ', ce sont ' +
            au.attente.map((t) => B.esc(t.libelle) + ' (' + B.eur(B.n(t.montant)) + ', ' + B.fj(String(t.date)) + ')').join(', ') +
            ', ' +
            partis(au.attente) +
            ". Cet argent n'est déjà plus à toi.</p>";
        if (au.provisoire)
          h +=
            "<p>J'en retire aussi " +
            B.eur(au.provisoire) +
            " de dépenses que tu as saisies sur la page et que la banque n'a pas encore vues.</p>";
        h +=
          '<p class="note">Si ta banque et tes opérations ne s\'accordent pas au centime sans explication, ta page reprend le chiffre de la banque et te le signale en haut de l\'écran.</p>';
        return {t: "D'où vient ton solde", h};
      };
      W.solde.__p4 = true;
    }
    W.audit = (M) => ({
      t: 'Comment je vérifie ton solde',
      h:
        "<p>Je pars de la dernière fin de mois de l'export de ta banque (une chaîne de " +
        chaineHistorique(M).n +
        ' mois où chaque fin de mois égale le début plus les opérations, au centime). J\'y ajoute chaque opération que ton agent a lue depuis dans les alertes de ta banque. Je compare au dernier solde donné par la banque.</p><p>Égal : rien ne manque. Écart : je cherche s\'il correspond exactement à des paiements des derniers jours pas encore débités. Sinon, il manque une opération : ta page garde le chiffre de la banque et ton agent cherche.</p><p class="note">Tu peux faire le test toi-même avec le solde de ton appli : la comparaison se fait sur ton téléphone, et ton agent garde le résultat.</p>'
    });
    W.releve = () => ({
      t: 'Comment je compare ton relevé',
      h: "<p>Chaque ligne du fichier est cherchée dans tes données : même montant au centime, date à 5 jours près (les paiements par carte passent parfois plusieurs jours après). Les lignes sans correspondance sont « manquantes » ; tes opérations absentes du relevé sont listées à part (hors les 3 derniers jours, que la banque n'a peut-être pas encore passés).</p><p>Le fichier est lu sur ton appareil. S'il a une colonne de solde, je compare aussi le solde final au calcul de ta page.</p>"
    });
    W.tickets = () => ({
      t: "Ce que fait ton agent d'un ticket",
      h: "<p>La photo est réduite sur ton téléphone puis rangée dans ton dépôt privé. Au passage suivant, ton agent la lit : magasin, date, chaque article, son prix et sa catégorie. Il relie le ticket à l'opération de ta banque du même montant, puis efface la photo : seul le détail reste.</p>"
    });
    W.abos = (M) => {
      const R = abonnements(M);
      return {
        t: 'Comment je trouve tes abonnements',
        h:
          "<p>Je regroupe tes paiements par commerçant (ou par charge fixe), puis par montant (6 % d'écart au plus, 12 % pour ce qui est payé en dollars). Un même montant présent au moins 3 mois, avec 7 mois sur 10 couverts, est un abonnement mensuel ; un paiement qui revient tous les 11 à 13 mois est annuel. Une charge que tu m'as annoncée (une assurance, un loyer) compte dès son premier mois.</p><p>Hausse : un montant s'arrête et un autre prend la suite le mois d'après. Retour : un abonnement revient après plus de 2 mois sans prélèvement. Nouveau : un commerçant jamais vu avant, déjà prélevé 2 fois.</p><p class=\"note\">Total actuel : " +
          B.eur(R.totalMois) +
          " par mois. Les courses, le tabac, l'essence et les sorties ne sont pas comptés ici.</p>"
      };
    };
    W.frais = () => ({
      t: 'Comment je trie tes frais',
      h: "<p>Je lis chaque opération « Frais bancaires » ou dont le libellé commence par « F COMM », « F FRAIS » ou « F COTIS ». La cotisation du compte est un prix normal. Les commissions d'intervention (une opération passée alors que ton compte était à découvert), les frais de rejet, les agios et les lettres sont des frais d'incidents : ils se réclament.</p><p>Je vérifie aussi chaque plafond légal : 8 € par opération et 80 € par mois pour les commissions, 20 € par rejet de prélèvement.</p>"
    });
    W.dates = () => ({
      t: "D'où viennent ces dates",
      h: "<p>Tes échéances à payer, tes actions avec une date, la dernière date des offres de ta veille, les abonnements annuels (prochain renouvellement estimé un an après le dernier), la fin de ton contrat d'apprentissage et de ton engagement de téléphone, et ta prochaine paye au plus tard.</p>"
    });
    W.journal = () => ({
      t: 'Ce que garde le journal',
      h: "<p>À chaque passage, ton agent note ce qu'il a changé dans tes données (opération ajoutée, catégorie corrigée, solde, action cochée…) et pourquoi, ainsi que les décisions prises avec toi. En dessous, chaque écriture dans ton dépôt privé, qui garde aussi l'état d'avant.</p>"
    });
    W.annee = () => ({
      t: 'Comment je compte ton année',
      h: "<p>Les mêmes chiffres que « Mon mois », additionnés mois par mois : salaire, aides et revenus en plus ; dépensé hors virements internes, remboursements de dettes et projets payés à part. Les commerçants sont regroupés par nom. L'année précédente sert de comparaison quand elle existe. Tant que l'année n'est pas finie, la moyenne par mois ne prend que les mois finis, et l'an dernier s'arrête au même jour.</p>"
    });
  }

  // chaque étape dit dans quel écran elle écrit : seul l'écran ouvert est dessiné
  const ETAPES = () => [
    ['accueil', renderBandeau],
    ['accueil', renderAudit],
    ['ops', renderReleve],
    ['ops', renderTickets],
    ['analyse', renderAbos],
    ['conseil', renderFrais],
    ['avenir', renderDates],
    ['agent', renderHisto],
    ['agent', renderJournal],
    ['agent', renderRegles],
    ['bilans', renderAnnee],
    ['bilans', renderPdf],
    ['agent', renderAcces]
  ];
  function preparer(M) {
    B = window.BUDGET;
    A = window.BUDGET_PLUS_API;
    if (!B || !A || !M) return;
    CUR = M;
    styles4();
    poserWhy();
  }
  async function run4(M, v) {
    preparer(M);
    if (!B || !A || !M) return;
    const etape = (w, f) => {
      try {
        B.dansVue(w, () => f(CUR));
      } catch (e) {
        console.error('plus4', f.name, e);
      }
    };
    ETAPES().forEach((x) => {
      if (!v || x[0] === v) etape(x[0], x[1]);
    });
    if ((!v || v === 'agent') && (await chargerCommits())) etape('agent', renderJournal);
  }
  run4.avant = preparer;
  PLUS.push(run4);
  B = window.BUDGET;
  A = window.BUDGET_PLUS_API; // ces calculs servent aussi à la vigie, avant l'ouverture des dossiers
  window.BUDGET_PLUS4_API = {
    reduirePhoto,
    fraicheur,
    comparerSolde,
    phraseComparaison,
    lireCSV,
    comparerReleve,
    abonnements,
    fraisBancaires,
    derniersFrais,
    messageFrais,
    lettreFrais,
    toutesDates,
    histoAgent,
    anneeChiffres,
    compteAnnee,
    bilanPDF,
    PDF
  };
  if (window.__M && window.BUDGET_PLUS_API) run4(window.__M);
})();
