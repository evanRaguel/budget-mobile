'use strict';
/* Une phrase suffit : « 12,50 tabac hier et 30 essence » s'imprime en ticket, avec le poste, le jour, et ce qu'il te reste après.
   La phrase est lue par moteur/saisie.js. Le poste vient de tes mots, puis du trieur qui a appris de tes paiements (moteur/trieur.js).
   Une dépense que ta banque a déjà vue n'est jamais comptée deux fois. Rien ne part avant que tu touches « Noter ». */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    e = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o),
    IN = 'À identifier';
  const IC = {
    micro: '<rect x="9" y="3.200" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0013 0M12 18v3"/>',
    chev: '<path d="M7 10l5 5 5-5"/>',
    plume:
      '<path d="M4 20l1.200-4.600L16.400 4.200a2 2 0 012.900 0l.5.500a2 2 0 010 2.900L8.600 18.800z"/><path d="M14.500 6.200l3.300 3.300"/>'
  };
  let ecoute = null;
  const vivants = new Set(); // la saisie peut être montée dans la page, dans une fiche et dans « Demande-moi tout » : chacune garde son texte (I.s)

  /* ---------- deviner le poste ---------- */
  let T0 = null,
    TM = null;
  // le trieur apprend de tes 3 ans de paiements : construit au premier besoin, gardé tant que rien ne change
  NEO.trieur = () => {
    const M = NEO.M;
    if (TM === M && T0) return T0;
    window.TRIEUR.brancher(window.MARCHANDS);
    // les lignes lues dans ton solde n'ont pas les mots de ta banque : il n'y a rien à y apprendre
    T0 = window.TRIEUR.modele(
      M.ops.filter((o) => !o.reconnue),
      M.D.connaissances
    );
    TM = M;
    return T0;
  };
  const mots = () => window.BUDGET_PLUS_API.REG.get('phrases', {});
  NEO.deviner = (W, montant, date, z) => {
    const M = NEO.M,
      C = window.CERVEAU,
      R = {cat: IN, p: 0, nom: '', pourquoi: ''},
      s = C.norm(W.join(' '));
    if (!s.trim()) return R;
    const su = mots()[NEO.plat((z && z.lib) || W.join(' '))];
    if (su) return {cat: su, p: 0.97, nom: '', pourquoi: "comme la dernière fois que tu l'as écrit"};
    const X = NEO.base(M),
      E = C.entites(s, M, false).E,
      c = E.find((x) => x.t === 'cat'),
      m = E.find((x) => x.t === 'march');
    if (c) return {cat: c.v[0], p: 0.98, nom: '', pourquoi: "tu l'as écrit"};
    if (m && X.marchands[m.v[0]]) {
      const g = X.marchands[m.v[0]],
        K = Object.keys(g.cats)
          .filter((k) => k !== IN)
          .sort((x, y) => g.cats[y] - g.cats[x]),
        // ce que tu envoies à quelqu'un, sans mélanger avec ce qu'il t'envoie
        N = {};
      g.L.forEach((x) => x.v < 0 && x.cat !== IN && (N[x.cat] = (N[x.cat] || 0) + 1));
      const V = Object.keys(N).sort((x, y) => N[y] - N[x]);
      R.nom = g.nom;
      if (K.length === 1) return Object.assign(R, {cat: K[0], p: 0.96, pourquoi: 'toujours ce poste chez ' + g.nom});
      // une personne n'a pas de prix habituel : le poste où tu ranges le plus souvent ce que tu lui envoies
      if (V.length && g.L.every((x) => x.type === 'virement'))
        return Object.assign(R, {cat: V[0], p: 0.7, pourquoi: 'le plus souvent, pour ' + g.nom});
      if (K.length) {
        const r = montant ? NEO.trieur().lire({libelle: g.L[g.L.length - 1].o.libelle, montant: -montant, date}) : null;
        return Object.assign(
          R,
          r && r.cat !== IN
            ? {cat: r.cat, p: r.p, pourquoi: "d'après le prix chez " + g.nom}
            : {cat: K[0], p: 0.6, pourquoi: 'le plus souvent chez ' + g.nom}
        );
      }
    }
    // « lunettes », « lessive », « chargeur » : une chose de tous les jours, et le poste qui va avec
    const K = s.trim().split(' ').map(C.objet).filter(Boolean);
    if (K.length && K.every((k) => k === K[0])) return Object.assign(R, {cat: K[0], p: 0.8, pourquoi: "d'après le mot"});
    const r = NEO.trieur().lire({libelle: W.join(' ').toUpperCase(), montant: -(montant || 10), date});
    R.liste = r.liste;
    // sans aucun mot reconnu, le trieur ne ferait que parier sur le prix : mieux vaut te demander
    if (r.indices.some((i) => i.sorte === 'mot' || i.sorte === 'dico' || i.sorte === 'regle') && r.brut >= 0.45)
      Object.assign(R, {cat: r.cat, p: r.brut, pourquoi: "d'après le mot"});
    return R;
  };

  /* ---------- lire la phrase ---------- */
  // la règle est celle du moteur : même montant, de la veille à quatre jours après.
  // Une ligne lue dans ton solde ne compte pas : ce que tu dis prend justement sa place.
  function dejaVu(z, pris) {
    const M = NEO.M,
      b = B(),
      a = b.addDays(z.date, -1),
      f = b.addDays(z.date, 4);
    const L = M.ops.filter((o) => !o.reconnue && o.montant < 0 && Math.abs(o.montant + z.montant) < 0.005 && !pris.has(o));
    const banque = L.filter((o) => !o.dictee && !o.vue && o.date >= a && o.date <= f).sort(
      (x, y) => Math.abs(b.diffDays(x.date, z.date)) - Math.abs(b.diffDays(y.date, z.date))
    )[0];
    const note = L.find((o) => (o.dictee || o.vue) && o.date === z.date && (z.cat === IN || o.cat === z.cat)),
      o = banque || note;
    if (!o) return null;
    pris.add(o);
    // même prix, mais tu parles d'autre chose : « 30 € de fruits » n'est sans doute pas ton plein de la veille. Je demande.
    return {o, banque: o === banque, doute: o === banque && autreChose(z, o)};
  }
  // tu nommes un poste précis, ta banque un autre, et aucun mot ne les rapproche
  function autreChose(z, o) {
    if (z.cat === IN || o.cat === IN || z.cat === o.cat || !(z.p >= 0.45)) return false;
    const L = (t) =>
        NEO.plat(t)
          .split(' ')
          .filter((w) => w.length > 3),
      W = L(NEO.joli(o) + ' ' + (o.libelle || '') + ' ' + (o.note || ''));
    return !L(z.lib).some((w) => W.some((x) => x.startsWith(w.slice(0, 5))));
  }
  function lire(t, edits) {
    const M = NEO.M,
      R = window.SAISIE.lire(t, {jour: M.today, deviner: NEO.deviner}),
      vu = {},
      pris = new Set();
    R.achats.forEach((z) => {
      const k = NEO.plat(z.lib) || 'x';
      vu[k] = (vu[k] || 0) + 1;
      z.cle = k + '#' + vu[k];
      const E = (edits || {})[z.cle] || {};
      if (E.cat) Object.assign(z, {cat: E.cat, p: 1, choisi: true});
      if (E.date) Object.assign(z, {date: E.date, futur: false});
      if (z.montant == null && E.montant) {
        z.montant = E.montant;
        delete z.manque;
      }
      if (!z.lib) z.lib = z.cat === IN ? 'Dépense' : z.cat;
      z.deja = z.montant && !z.futur ? dejaVu(z, pris) : null;
      z.quand = E.quand;
      z.meme = E.meme;
      z.bon = !!z.montant && !z.futur && (!z.deja || E.quand);
    });
    R.bons = R.achats.filter((z) => z.bon);
    R.total = B().r2(R.bons.reduce((s, z) => s + z.montant, 0));
    return R;
  }
  const data = (z) =>
    Object.assign(
      {montant: z.montant, date: z.date, libelle: z.lib, categorie: z.cat},
      z.deja && z.deja.banque && z.quand ? {sauf: [z.deja.o.id]} : {}
    );
  // ce que ça change, avec le moteur de la page (rien n'est enregistré)
  function apres(R) {
    const M = NEO.M,
      D = JSON.parse(JSON.stringify(M.D));
    R.bons.forEach((z, i) =>
      D.transactions.push(
        Object.assign(
          {id: 'essai-' + i, source: 'page', provisoire: true},
          {date: z.date, libelle: z.lib, montant: -z.montant, categorie: z.cat, sauf: data(z).sauf}
        )
      )
    );
    const N = B().rejouer(D);
    return {av: M.fdm, ap: N.fdm, cat: (N.stat[N.cur] || {cat: {}}).cat, jours: N.fdm.jours};
  }

  /* ---------- le ticket ---------- */
  const quand = (d) => {
    const n = B().diffDays(d, NEO.M.today);
    return n === 0
      ? "aujourd'hui"
      : n === 1
        ? 'hier'
        : n === 2
          ? 'avant-hier'
          : (n > 2 && n < 7 ? B().JOURSL[B().wd(d)] + ' ' : '') + B().fj(d);
  };
  const teinte = (c) => window.HORIZON.TEINTE[(B().groupOf(c) || {}).nom] || window.HORIZON.TEINTE.Autres;
  function ligne(I, z, k) {
    const env = NEO.enveloppe(z.cat),
      b = B();
    let bas = '';
    if (z.manque)
      bas =
        '<label class="ph-man">Combien ? <input type="text" inputmode="decimal" autocomplete="off" data-k="' +
        k +
        '" aria-label="Prix de ' +
        e(z.lib) +
        '" placeholder="0,00"> €</label>';
    else if (z.futur)
      bas =
        '<p class="ph-mot">Pas encore payé, je ne le compte pas. <button type="button" data-act="ph-futur" data-k="' +
        k +
        '">Voir ce que ça changerait</button></p>';
    else if (z.deja && !z.quand) {
      const o = z.deja.o,
        range = z.deja.banque && z.cat !== IN && o.cat !== z.cat;
      if (z.deja.doute && !z.meme)
        bas =
          '<p class="ph-mot">Ta banque a compté ' +
          P(z.montant) +
          ' le ' +
          b.fj(o.date) +
          ' : ' +
          e(NEO.joli(o)) +
          '. C\'est la même dépense ? <button type="button" data-act="ph-meme" data-k="' +
          k +
          '">Oui, c\'est elle</button> <button type="button" data-act="ph-quand" data-k="' +
          k +
          '">Non, une autre</button></p>';
      else
        bas =
          '<p class="ph-mot ok">' +
          (z.deja.banque
            ? "Ta banque l'a déjà : " + e(NEO.joli(o)) + ', ' + b.fj(o.date) + '. Rien à noter.'
            : "Tu l'as déjà notée. Je ne la compte pas deux fois.") +
          ' ' +
          (range ? '<button type="button" data-act="ph-ranger" data-k="' + k + '">La ranger en ' + e(z.cat) + '</button> ' : '') +
          '<button type="button" data-act="ph-quand" data-k="' +
          k +
          '">C\'en est une autre</button></p>';
    } else if (env && I.s.effet && I.s.effet.cat[z.cat] != null) {
      const v = I.s.effet.cat[z.cat],
        part = v / env;
      bas =
        '<div class="ph-env' +
        (part > 1.0001 ? ' trop' : '') +
        '"><i style="width:' +
        Math.min(100, part * 100).toFixed(1) +
        '%"></i></div><p class="ph-mot">' +
        e(z.cat) +
        ' ce mois-ci : ' +
        P(v) +
        ' sur ' +
        P(env, {rond: 1}) +
        '</p>';
    }
    return (
      '<li class="' +
      (z.bon ? '' : z.manque ? 'man' : 'hors') +
      (I.s.vues.has(z.cle) ? '' : ' neuf') +
      '"><div class="ph-r"><b>' +
      e(z.lib) +
      '</b><i></i><span>' +
      (z.montant ? P(z.montant) : '?') +
      '</span></div>' +
      '<div class="ph-c"><button type="button" class="' +
      (z.cat === IN ? 'vide' : '') +
      '" data-act="ph-poste" data-k="' +
      k +
      '"><i style="background:' +
      teinte(z.cat) +
      '"></i>' +
      (z.cat === IN ? 'Quel poste ?' : e(z.cat)) +
      NEO.svg(IC.chev, 14) +
      '</button><button type="button" data-act="ph-jour" data-k="' +
      k +
      '">' +
      (z.futur ? 'plus tard' : quand(z.date)) +
      NEO.svg(IC.chev, 14) +
      '</button>' +
      (z.prixUn ? '<small>' + String(z.qte).replace('.', ',') + ' × ' + P(z.prixUn) + '</small>' : '') +
      '</div>' +
      bas +
      '</li>'
    );
  }
  function ticket(I) {
    const R = I.R,
      b = B();
    if (!R || R.genre === 'vide') return '';
    if (R.genre === 'question')
      return '<div class="ph-dit"><p>C\'est une question, pas une dépense.</p><div class="d-boutons"><button type="button" class="d-bt fort" data-act="ph-question">Y répondre</button></div></div>';
    if (R.genre === 'recu')
      return '<div class="ph-dit"><p>L\'argent reçu, ta banque me le dit toute seule. Rien à noter : je le compterai quand il sera sur ton compte.</p></div>';
    if (R.genre === 'annule') {
      const L = attente().filter((o) => !R.achats[0] || !R.achats[0].montant || Math.abs(o.montant + R.achats[0].montant) < 0.005);
      return (
        '<div class="ph-dit"><p>' +
        (L.length
          ? 'Laquelle je retire ?'
          : "Aucune dépense notée par toi ne correspond. Une opération de ta banque ne s'efface pas, elle a vraiment eu lieu.") +
        '</p>' +
        L.map(rangee).join('') +
        '</div>'
      );
    }
    if (R.genre === 'solde') {
      const v = R.achats[0].montant,
        A = window.BUDGET_PLUS4_API,
        // relire tes comptes demande un instant : j'attends que tes doigts s'arrêtent
        r = I.vif ? null : A.comparerSolde(NEO.M, v);
      return (
        '<div class="ph-dit"><p>' +
        (I.vif ? 'Je compare avec tes comptes…' : A.phraseComparaison(r, v)) +
        '</p><div class="d-boutons"><button type="button" class="d-bt fort" data-act="ph-solde">Enregistrer ce solde</button></div></div>'
      );
    }
    const E = I.s.effet,
      dj = E && R.bons.length ? b.r2(E.ap.parJour - E.av.parJour) : 0;
    return (
      '<div class="ph-bouche"></div><div class="ph-t"><p class="ph-tete"><span>' +
      b.fjj(NEO.M.today) +
      '</span><span>' +
      b.plural(R.achats.length, 'achat') +
      '</span></p><ol>' +
      R.achats.map((z, k) => ligne(I, z, k)).join('') +
      '</ol>' +
      (R.bons.length > 1 ? '<p class="ph-tot"><b>Total</b><i></i><span>' + P(R.total) + '</span></p>' : '') +
      (E && R.bons.length && isFinite(E.ap.parJour)
        ? '<p class="ph-eff">' +
          (E.ap.reste > 0
            ? 'Après ça, il te reste ' +
              P(E.ap.parJour) +
              ' par jour' +
              (dj < -0.004 ? ' au lieu de ' + P(E.av.parJour) : '') +
              ', pendant ' +
              b.plural(E.jours, 'jour') +
              '.'
            : 'Après ça, tu serais à ' + P(E.ap.reste) + ' avant ta prochaine paye.') +
          '</p>'
        : '') +
      '</div>'
    );
  }
  /* ---------- ce qui attend la banque ---------- */
  const attente = () => NEO.M.ops.filter((o) => o.dictee && o.montant < 0).sort((x, y) => (x.date < y.date ? 1 : -1));
  const rangee = (o) =>
    '<div class="ph-at"><i style="background:' +
    teinte(o.cat) +
    '"></i><span><b>' +
    e(NEO.joli(o)) +
    '</b><small>' +
    e(o.cat) +
    ', ' +
    quand(o.date) +
    '</small></span>' +
    P(-o.montant) +
    '<button type="button" data-act="ph-retirer" data-id="' +
    e(o.id) +
    '" aria-label="Retirer ' +
    e(NEO.joli(o)) +
    '">Retirer</button></div>';
  // tes achats qui reviennent au même prix, pour noter en un geste
  function habitudes() {
    const M = NEO.M,
      b = B(),
      d0 = b.addDays(M.today, -100),
      G = {};
    NEO.base(M).L.forEach((x) => {
      if (
        x.date < d0 ||
        x.v >= 0 ||
        x.k !== 'depense' ||
        /^(virement|frais|retrait|prelevement)$/.test(x.type) ||
        x.grp === 'Charges fixes' ||
        x.cat === IN
      )
        return;
      const k = x.cat + '|' + (-x.v).toFixed(2);
      (G[k] = G[k] || {cat: x.cat, v: -x.v, n: 0, d: ''}).n++;
      if (x.date > G[k].d) G[k].d = x.date;
    });
    return Object.values(G)
      .filter((g) => g.n >= 3)
      .sort((x, y) => y.n - x.n || (x.d < y.d ? 1 : -1))
      .slice(0, 3);
  }
  function dessous(I) {
    const L = attente();
    let h = '';
    if (I.s.fait && Date.now() - I.s.fait.at < 60000)
      h +=
        '<div class="ph-fait' +
        (I.s.fait.lues ? ' ph-long' : '') +
        '" role="status">' +
        NEO.svg(NEO.IC.ok, 20) +
        '<span>' +
        I.s.fait.t +
        '</span>' +
        (I.s.fait.ids.length ? '<button type="button" data-act="ph-defaire">Annuler</button>' : '') +
        (I.s.fait.lues ? '<button type="button" data-act="lue-ouvrir">Dire ce que c\'était</button>' : '') +
        '</div>';
    if (I.o.court) return h;
    if (!I.s.texte.trim()) {
      const H = habitudes();
      if (H.length)
        h +=
          '<div class="ph-hab" aria-label="Tes achats qui reviennent">' +
          H.map(
            (g) =>
              '<button type="button" data-act="ph-hab" data-t="' +
              e(g.cat.toLowerCase() + ' ' + g.v.toFixed(2).replace('.', ',').replace(',00', '')) +
              '"><i style="background:' +
              teinte(g.cat) +
              '"></i>' +
              e(g.cat) +
              ' ' +
              P(g.v) +
              '</button>'
          ).join('') +
          '</div>';
    }
    if (L.length)
      h +=
        '<h3>Attend ta banque</h3>' +
        L.slice(0, 6).map(rangee).join('') +
        '<p class="n-note">Déjà comptées. Dès que ta banque les affiche, je les remplace par les siennes.</p>';
    return h;
  }

  /* ---------- monter ---------- */
  const suivre = (I) => {
    const q = I.q,
      f = I.f;
    f.innerHTML = '';
    let p = 0;
    const t = q.value;
    (I.R ? I.R.marques : []).forEach((m) => {
      if (m.a < p) return;
      f.appendChild(document.createTextNode(t.slice(p, m.a)));
      const s = document.createElement('i');
      s.className = 'ph-m-' + m.r;
      s.textContent = t.slice(m.a, m.b);
      f.appendChild(s);
      p = m.b;
    });
    f.appendChild(document.createTextNode(t.slice(p) + '\u200b'));
  };
  function grandir(I) {
    const q = I.q;
    if (!q) return;
    q.style.height = 'auto';
    q.style.height = Math.min(180, Math.max(52, q.scrollHeight)) + 'px';
  }
  function maj(I, vif) {
    I.R = I.s.texte.trim() ? lire(I.s.texte, I.s.edits) : null;
    const R = I.R;
    if (I.q) {
      suivre(I);
      I.el.querySelector('.ph-x').hidden = !I.s.texte;
      const v = I.el.querySelector('.ph-v');
      if (v) v.hidden = !!I.s.texte && !ecoute;
    }
    if (!vif) I.s.effet = R && R.bons.length ? apres(R) : null;
    else if (!R || !R.bons.length) I.s.effet = null;
    I.vif = !!vif;
    I.t.innerHTML = ticket(I);
    if (R) R.achats.forEach((z) => I.s.vues.add(z.cle));
    else I.s.vues.clear();
    const n = R && R.genre === 'depense' ? R.bons.length : 0,
      bt = I.b;
    bt.hidden = !(R && R.genre === 'depense' && R.achats.length);
    bt.disabled = !n || I.s.envoi;
    bt.innerHTML =
      '<button type="button" class="d-bt fort" data-act="ph-noter"' +
      (n && !I.s.envoi ? '' : ' disabled') +
      '>' +
      (I.s.envoi
        ? 'Je note…'
        : n
          ? 'Noter ' + P(R.total)
          : R && R.achats.some((z) => z.manque)
            ? 'Il manque un prix'
            : R && R.achats.some((z) => z.deja && z.deja.doute && !z.meme)
              ? 'La même, ou une autre ?'
              : 'Rien à noter') +
      '</button>';
    I.d.innerHTML = dessous(I);
    I.t.querySelectorAll('.ph-man input').forEach((x) => {
      x.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          prix(I, x);
        }
      });
      x.addEventListener('change', () => prix(I, x));
    });
    clearTimeout(I.h);
    if (vif && R && (R.bons.length || R.genre === 'solde'))
      I.h = setTimeout(() => {
        if (vivants.has(I) && I.el.isConnected && !(I.el.querySelector('.ph-man input') === document.activeElement)) maj(I);
      }, 260); // l'effet se recalcule quand tes doigts s'arrêtent
  }
  function prix(I, x) {
    const v = parseFloat(x.value.replace(/\s/g, '').replace(',', '.')),
      z = I.R && I.R.achats[+x.dataset.k];
    if (!(v > 0) || !z) return;
    (I.s.edits[z.cle] = I.s.edits[z.cle] || {}).montant = B().r2(v);
    maj(I);
  }
  function monter(hote, o) {
    const I = {o: o || {}, el: document.createElement('div')};
    I.el.className = 'ph';
    I.el._i = I;
    I.s = {texte: (o && o.texte) || '', edits: (o && o.edits) || {}, fait: null, envoi: false, effet: null, vues: new Set()};
    // tu viens de dire que c'en est une autre : je ne le redemande pas
    if (o && o.autre && !o.edits) lire(I.s.texte, {}).achats.forEach((z) => z.deja && (I.s.edits[z.cle] = {quand: true}));
    const voix = !I.o.sansChamp && (window.SpeechRecognition || window.webkitSpeechRecognition);
    I.el.innerHTML =
      (I.o.sansChamp
        ? ''
        : '<div class="ph-champ"><div class="ph-f" aria-hidden="true"></div><textarea class="ph-q" rows="1" maxlength="400" enterkeyhint="done" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="Écris ce que tu viens de payer" placeholder="12,50 tabac hier et 30 essence"></textarea>' +
          (voix ? '<button type="button" class="ph-v" data-act="ph-voix" aria-label="Dicter">' + NEO.svg(IC.micro, 22) + '</button>' : '') +
          '<button type="button" class="ph-x" data-act="ph-vider" aria-label="Effacer" hidden>' +
          NEO.svg(NEO.IC.croix, 18) +
          '</button></div><p class="ph-ec" hidden></p>') +
      '<div class="ph-tk" aria-live="polite"></div><div class="ph-b"></div><div class="ph-d"></div>';
    hote.appendChild(I.el);
    I.t = I.el.querySelector('.ph-tk');
    I.b = I.el.querySelector('.ph-b');
    I.d = I.el.querySelector('.ph-d');
    I.q = I.el.querySelector('.ph-q');
    I.f = I.el.querySelector('.ph-f');
    vivants.add(I);
    if (I.q) {
      I.q.value = I.s.texte;
      I.q.addEventListener('input', () => {
        I.s.texte = I.q.value;
        I.s.fait = null;
        grandir(I);
        maj(I, true);
      });
      I.q.addEventListener('scroll', () => {
        I.f.scrollTop = I.q.scrollTop;
      });
      I.q.addEventListener('keydown', (ev) => {
        if (ev.key !== 'Enter' || ev.shiftKey || ev.isComposing) return;
        ev.preventDefault();
        valider(I);
      });
      grandir(I);
    }
    maj(I);
    return I;
  }
  // « Entrée » : va au premier trou, sinon note
  function valider(I) {
    maj(I);
    const R = I.R;
    if (!R) return;
    if (R.genre === 'question') {
      ACT['ph-question'](I);
      return;
    }
    const m = I.t.querySelector('.ph-man input');
    if (m) {
      m.focus();
      return;
    }
    if (R.bons.length) noter(I);
  }
  async function noter(I) {
    const R = I.R,
      b = B();
    if (!R || !R.bons.length || I.s.envoi) return;
    const L = R.bons.map(data),
      dit = R.bons
        .map((z) => NEO.texte(b.eur(z.montant)) + ' ' + (z.cat === IN ? '(' + e(z.lib) + ', poste à trouver)' : 'en ' + e(z.cat)))
        .join(', ');
    // un mot que je ne connaissais pas, rangé par toi : la prochaine fois il ira tout seul au bon endroit
    const K = Object.assign({}, mots());
    let appris = false;
    R.bons.forEach((z) => {
      const k = NEO.plat(z.lib);
      if (z.choisi && k && k.length > 2 && z.cat !== IN && K[k] !== z.cat) {
        K[k] = z.cat;
        appris = true;
      }
    });
    if (appris) window.BUDGET_PLUS_API.REG.set('phrases', K);
    I.s.envoi = true;
    const t = I.t.querySelector('.ph-t');
    if (t && !NEO.reduit) {
      t.classList.add('parti');
      await new Promise((r) => setTimeout(r, 420));
    }
    const reste = R.achats.filter((z) => z.manque).map((z) => z.lib);
    I.s.texte = reste.join('\n');
    I.s.edits = {};
    I.s.vues.clear();
    if (I.q) {
      I.q.value = I.s.texte;
      grandir(I);
      I.q.blur();
    }
    if (I.o.note) I.o.note();
    const p = b.envoyerLot(L.map((d) => ({type: 'depense', data: d})));
    I.s.envoi = false;
    I.s.fait = {at: Date.now(), t: 'Noté : ' + dit + '.', ids: [], L};
    tous();
    const r = await p;
    I.s.fait = {
      at: Date.now(),
      t: r.ok ? 'Noté : ' + dit + '.' : 'Noté sur cet appareil : ' + dit + '. ' + e(r.why || '') + ', ça partira tout seul.',
      ids: r.ids || [],
      L
    };
    tous();
  }
  const tous = () =>
    vivants.forEach((I) => {
      if (!I.el.isConnected) {
        vivants.delete(I);
        return;
      }
      const a = document.activeElement;
      if (a && I.t.contains(a) && a.tagName === 'INPUT') return;
      if (I.q && I.q.value !== I.s.texte && I.q !== a) {
        I.q.value = I.s.texte;
        grandir(I);
      }
      maj(I);
    });

  /* ---------- choisir un poste, partout pareil ---------- */
  NEO.postes = (liste, actuel) => {
    const M = NEO.M,
      b = B(),
      G = {},
      H = (liste || []).filter((x) => x.p > 0.02).slice(0, 6),
      bt = (c, p) =>
        '<button type="button" class="' +
        (c === actuel ? 'on' : '') +
        '" data-act="poste-ok" data-c="' +
        e(c) +
        '"><i style="background:' +
        teinte(c) +
        '"></i>' +
        e(c) +
        (p ? '<small>' + p + '</small>' : '') +
        '</button>';
    b.categories(M.D)
      .filter((c) => c !== IN && !/^(Revenus|Revenus en plus|Aide de .+|Remboursement|Virement interne)$/.test(c))
      .concat(Object.keys(NEO.base(M).cats))
      .filter(
        (c, i, L) =>
          L.indexOf(c) === i &&
          c !== IN &&
          !/^(Revenus|Salaire|Revenus en plus|Aide de |Prêt de |Remboursement|Virement interne|Virements reçus)/.test(c)
      )
      .forEach((c) => {
        const g = b.groupOf(c).nom;
        (G[g] = G[g] || []).push(c);
      });
    return (
      '<div class="ph-postes">' +
      (H.length ? '<h3>Le plus probable</h3><div>' + H.map((x) => bt(x.cat, Math.round(x.p * 100) + ' %')).join('') + '</div>' : '') +
      Object.keys(window.HORIZON.TEINTE)
        .filter((g) => G[g])
        .map(
          (g) =>
            '<h3>' +
            g +
            '</h3><div>' +
            G[g]
              .sort((x, y) => x.localeCompare(y, 'fr'))
              .map((c) => bt(c))
              .join('') +
            '</div>'
        )
        .join('') +
      '</div>'
    );
  };
  let choisir = null;
  NEO.choisirPoste = (o, f) => {
    choisir = f;
    // dans une fiche déjà ouverte, le choix se déplie sur place
    if (o.dans) {
      o.dans.innerHTML = NEO.postes(o.liste, o.actuel);
      o.dans.scrollIntoView({block: 'nearest'});
      return;
    }
    NEO.feuille({
      titre: o.titre || 'Quel poste ?',
      id: 'postes',
      html: (o.note ? '<p class="n-note">' + o.note + '</p>' : '') + NEO.postes(o.liste, o.actuel)
    });
  };
  NEO.ACTES['poste-ok'] = (b) => {
    const f = choisir;
    choisir = null;
    if (f) f(b.dataset.c, b);
  };

  /* ---------- la voix ---------- */
  function ecouter(I, bt) {
    if (ecoute) {
      ecoute.stop();
      return;
    }
    const V = window.SpeechRecognition || window.webkitSpeechRecognition,
      r = new V(),
      ec = I.el.querySelector('.ph-ec'),
      av = I.s.texte ? I.s.texte.replace(/\s*$/, '\n') : '';
    ecoute = r;
    r.lang = 'fr-FR';
    r.interimResults = true;
    r.continuous = false;
    bt.classList.add('on');
    ec.hidden = false;
    ec.textContent = "J'écoute. Ta voix est écrite par " + (B().iphone() ? 'Apple' : 'ton navigateur') + ', pas par cette page.';
    r.onresult = (ev) => {
      let t = '';
      for (let i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript;
      I.s.texte = av + t;
      I.q.value = I.s.texte;
      grandir(I);
      maj(I, true);
    };
    const fin = (m) => {
      ecoute = null;
      bt.classList.remove('on');
      ec.textContent = m || '';
      ec.hidden = !m;
    };
    r.onend = () => {
      if (ecoute === r) {
        fin('');
        maj(I);
      }
    };
    r.onerror = (ev) =>
      fin(
        /not-allowed|service/.test(ev.error)
          ? 'Le micro est refusé ici. Le micro du clavier marche aussi : touche-le dans le champ.'
          : ev.error === 'no-speech'
            ? "Je n'ai rien entendu. Réessaie."
            : "La dictée n'a pas marché. Le micro du clavier marche aussi."
      );
    try {
      r.start();
    } catch (x) {
      fin("La dictée n'a pas démarré. Le micro du clavier marche aussi.");
    }
  }

  /* ---------- les gestes ---------- */
  const inst = (b) => {
      const el = b.closest('.ph');
      return el && el._i;
    },
    achat = (I, b) => I.R.achats[+b.dataset.k],
    edit = (I, z, o) => {
      I.s.edits[z.cle] = Object.assign(I.s.edits[z.cle] || {}, o);
    };
  const ACT = {
    'ph-noter': (I) => noter(I),
    'ph-voix': (I, b) => ecouter(I, b),
    'ph-vider': (I) => {
      I.s.texte = '';
      I.s.edits = {};
      if (I.q) {
        I.q.value = '';
        grandir(I);
        I.q.focus();
      }
      maj(I);
    },
    'ph-question': (I) => {
      const t = I.s.texte;
      I.s.texte = '';
      if (I.q) {
        I.q.value = '';
        grandir(I);
      }
      maj(I);
      NEO.demander(t);
    },
    'ph-futur': (I, b) => {
      const z = achat(I, b);
      NEO.demander(
        z.montant
          ? 'je peux acheter ' + z.lib.toLowerCase() + ' à ' + String(z.montant).replace('.', ',') + ' € ?'
          : "est-ce que je vais tenir jusqu'à la paye ?"
      );
    },
    'ph-quand': (I, b) => {
      edit(I, achat(I, b), {quand: true});
      maj(I);
    },
    'ph-meme': (I, b) => {
      edit(I, achat(I, b), {meme: true});
      maj(I);
    },
    'ph-ranger': async (I, b) => {
      const z = achat(I, b),
        o = z.deja.o;
      const p = B().envoyerLot([
        {
          type: 'categorie',
          data: {
            id: o.id,
            mois: o.id ? undefined : o.mois,
            libelle: o.libelle,
            date: o.date,
            montant: o.montant,
            ancienne: o.cat,
            categorie: z.cat,
            precision: z.lib
          }
        }
      ]);
      I.s.texte = '';
      I.s.edits = {};
      if (I.q) {
        I.q.value = '';
        grandir(I);
      }
      I.s.fait = {at: Date.now(), t: e(NEO.joli(o)) + ' est rangé en ' + e(z.cat) + '.', ids: []};
      tous();
      await p;
    },
    'ph-poste': (I, b) => {
      const z = achat(I, b),
        dans = I.o.fiche || I.o.sansChamp;
      const r =
        z.liste ||
        NEO.trieur().lire({libelle: (z.mots || []).join(' ').toUpperCase() || 'CB', montant: -(z.montant || 10), date: z.date}).liste;
      if (dans) {
        deplier(I, b, z, r);
        return;
      }
      NEO.choisirPoste({titre: e(z.lib) + ' : quel poste ?', actuel: z.cat, liste: r}, (c) => {
        edit(I, z, {cat: c});
        NEO.fermer();
        maj(I);
      });
    },
    'ph-jour': (I, b) => jours(I, b, achat(I, b)),
    'ph-hab': (I, b) => {
      I.s.texte = b.dataset.t;
      I.s.fait = null;
      I.q.value = I.s.texte;
      grandir(I);
      maj(I);
    },
    'ph-retirer': async (I, b) => {
      const o = NEO.M.ops.find((x) => String(x.id) === b.dataset.id);
      if (!o) return;
      const p = B().envoyerLot([
        {type: 'annule', data: {id: o.id, libelle: o.libelle, date: o.date, montant: -o.montant, categorie: o.cat}}
      ]);
      I.s.fait = {at: Date.now(), t: e(NEO.joli(o)) + ' (' + P(-o.montant) + ') est retiré.', ids: []};
      tous();
      await p;
    },
    'ph-defaire': async (I) => {
      const F = I.s.fait;
      if (!F || !F.ids.length) return;
      const L = F.ids.map((id) => NEO.M.ops.find((o) => o.id === id)).filter(Boolean);
      I.s.fait = {at: Date.now(), t: L.length ? "Retiré. Rien n'est compté." : "Ta banque l'a déjà confirmée : elle reste.", ids: []};
      const p = B().envoyerLot(
        L.map((o) => ({type: 'annule', data: {id: o.id, libelle: o.libelle, date: o.date, montant: -o.montant, categorie: o.cat}}))
      );
      tous();
      await p;
    },
    'ph-solde': async (I) => {
      const v = I.R.achats[0].montant,
        r = window.BUDGET_PLUS4_API.comparerSolde(NEO.M, v),
        p = B().envoyerLot([
          {
            type: 'solde',
            data: {
              solde: r ? r.lu : v,
              solde_page: B().r2(NEO.M.solde),
              calcule: r ? r.calcule : null,
              ecart: r ? r.ecart : null,
              explique: r ? r.explique : null
            }
          }
        ]);
      I.s.texte = '';
      if (I.q) {
        I.q.value = '';
        grandir(I);
      }
      I.s.fait = {
        at: Date.now(),
        t:
          'Solde enregistré : ' +
          P(r ? r.lu : v) +
          '. ' +
          (r && r.neuves && r.neuves.length ? window.BUDGET_PLUS4_API.phraseComparaison(r, v) : 'Ta page repart de ce chiffre.'),
        ids: [],
        lues: r && (r.neuves || []).some((o) => o.reconnue === 'reste' && o.montant < 0)
      };
      tous();
      await p;
    }
  };
  Object.keys(ACT).forEach((k) => {
    NEO.ACTES[k] = (b, ev) => {
      const I = inst(b);
      if (I) ACT[k](I, b, ev);
    };
  });
  // dans une fiche déjà ouverte, le choix se déplie sous la ligne
  function deplier(I, b, z, liste) {
    const li = b.closest('li'),
      d = li.querySelector('.ph-pli');
    if (d) {
      d.remove();
      if (d.dataset.quoi === 'poste') return;
    }
    const x = document.createElement('div');
    x.className = 'ph-pli';
    x.dataset.quoi = 'poste';
    x.innerHTML = NEO.postes(liste, z.cat);
    li.appendChild(x);
    choisir = (c) => {
      edit(I, z, {cat: c});
      maj(I);
    };
  }
  function jours(I, b, z) {
    const li = b.closest('li'),
      d = li.querySelector('.ph-pli');
    if (d) {
      d.remove();
      if (d.dataset.quoi === 'jour') return;
    }
    const M = NEO.M,
      y = B(),
      x = document.createElement('div');
    x.className = 'ph-pli';
    x.dataset.quoi = 'jour';
    x.innerHTML =
      '<div class="ph-js">' +
      [0, 1, 2, 3, 4, 5, 6]
        .map((n) => {
          const j = y.addDays(M.today, -n);
          return (
            '<button type="button" data-j="' + j + '" class="' + (j === z.date && !z.futur ? 'on' : '') + '">' + quand(j) + '</button>'
          );
        })
        .join('') +
      '</div><label class="ph-dt">Un autre jour <input type="date" max="' +
      M.today +
      '" min="' +
      y.addDays(M.today, -90) +
      '" value="' +
      z.date +
      '"></label>';
    li.appendChild(x);
    x.addEventListener('click', (ev) => {
      const t = ev.target.closest('[data-j]');
      if (t) {
        edit(I, z, {date: t.dataset.j});
        maj(I);
      }
    });
    x.querySelector('input').addEventListener('change', (ev) => {
      const v = ev.target.value;
      if (v && v <= M.today) {
        edit(I, z, {date: v});
        maj(I);
      }
    });
  }

  /* ---------- où elle vit ---------- */
  NEO.module('maintenant', {
    id: 'phrase',
    ordre: 1,
    large: true,
    rendre: (el) => {
      if (el.querySelector('.ph')) {
        tous();
        return;
      }
      el.innerHTML =
        '<div class="n-carte ph-carte"><header><h2>Tu viens de payer quelque chose ?</h2><p class="n-note">Dis-le en une phrase. Je range, je date et je recompte tout de suite.</p></header><div class="ph-ici"></div></div>';
      const g = NEO.phrase.garde; // ce que tu avais commencé avant que la page soit relancée (neo/reprise.js)
      NEO.phrase.garde = null;
      monter(el.querySelector('.ph-ici'), g && {texte: g.v, edits: g.edits, autre: g.autre});
    }
  });
  // une phrase tapée dans « Demande-moi tout » peut être une dépense : « 12,50 tabac hier », « j'ai dépensé 12 € au resto »
  const PASSE =
    / (?:j ai|je viens de|je viens d|je me suis|on a) (?:encore |juste |deja |aussi )?(?:depense\w*|paye\w*|achete\w*|claque\w*|mis|mettre|pris|prendre|retire\w*|lache\w*|craque\w*|laisse\w*|commande\w*|mange\w*|fait|faire|rempli\w*|recharge\w*|offert|offrir|donne\w*|prete\w*|perdu|perdre|verse\w*|envoye\w*|vire\w*) /;
  const FILTRE =
    /\b(?:plus|moins|entre|depuis|jusqu|objectif|budget|paiements?|depenses?|achats|operations?|par (?:mois|jour|semaine|an)|en (?:20\d\d|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)|embauche|salaire|net|brut|gagne|gagner|cote|economise|virement|dette|quand|si|droit|besoin|normal|faut|manque|ca (?:passe|tient)|je tiens|jouable|possible|(?:je|on) (?:peux|peut|pourrais|pourrait)|moyen (?:de|d|que|qu)|permettre|chapitres?|paliers?|sur (?:5|10|20|100)|c est (?:vraiment|bien|toujours|encore|seulement|que))\b/;
  // « 100 dollars en euros », « 1 200 € en heures de travail » : une conversion, pas une dépense
  const AUTRE_UNITE =
    /\b\d+(?:\.\d+)? (?:dollars?|livres? sterling|francs?|yens?|roubles?|dirhams?|dinars?)\b|\ben (?:euros?|heures?|temps|dollars?)\b/;
  NEO.phrase = {
    lire,
    monter,
    deviner: NEO.deviner,
    apres,
    attente,
    vivants,
    possible: (q) => {
      if (!window.SAISIE || !NEO.M) return false;
      const s = window.CERVEAU.norm(q);
      // « tu as bien pris mes 12 € ? », « c'est quoi les 40 euros d'hier » : une question sur un paiement, rien à noter
      if (
        /[$£]/.test(q) ||
        AUTRE_UNITE.test(s) ||
        / (?:debite|preleve|facture|compte|paye)e?s? (?:deux|2|trois|3|plusieurs) fois /.test(s) ||
        /^ (?:est ce que )?(?:(?:tu (?:as|a)|t as|as tu) (?:bien |deja )?(?:pris|compte|note|vu|mis)|c est quoi|c est (?:qui|quand)|pourquoi) /.test(
          s
        )
      )
        return false;
      const dit = PASSE.test(s);
      if (FILTRE.test(dit ? s.replace(PASSE, ' ') : s)) return false;
      const R = window.SAISIE.lire(q, {jour: NEO.M.today});
      return (
        R.genre === 'depense' &&
        R.achats.length > 0 &&
        R.achats.every((z) => z.montant > 0 && (dit || z.mots.length > 0) && z.mots.length <= 5 && !z.futur)
      );
    },
    ouvrir: (t, o) => {
      NEO.feuille({
        titre: (o && o.titre) || (/^\s*solde\b/i.test(t || '') ? 'Donner mon solde' : 'Noter une dépense'),
        id: 'phrase',
        classe: 'n-ph',
        empilee: o && o.empilee,
        html: (o && o.note ? '<p class="n-note">' + o.note + '</p>' : '') + '<div class="ph-ici"></div>',
        apres: (z) => {
          const I = monter(z.querySelector('.ph-ici'), {fiche: 1, texte: t || '', autre: o && o.autre, edits: o && o.edits});
          if (I.q) {
            I.q.focus();
            I.q.setSelectionRange(I.q.value.length, I.q.value.length);
          }
        }
      });
    }
  };
  NEO.ACTES['ph-ouvrir'] = (b) => NEO.phrase.ouvrir(b.dataset.t, {autre: !!b.dataset.autre});
  NEO.apres.push(() => tous());
})();
