'use strict';
/* Le dessous des chiffres : d'où vient chacun. Le jour choisi, la recette du chiffre du jour, ce qui part avant la paye, les enveloppes, les dettes.
   Et les fiches qui s'ouvrent quand on touche une étiquette, une tour ou une enseigne. */
(function () {
  const NEO = window.NEO,
    H = window.HORIZON,
    B = () => window.BUDGET,
    P = (v, o) => NEO.prix(v, o),
    $ = (id) => document.getElementById(id);
  const joli = NEO.joli,
    ouEtait = (o) => {
      const l = window.MARCHANDS ? window.MARCHANDS.lire(o.libelle) : null;
      return l && l.ville ? l.ville : '';
    };
  const vraie = (o) => o.k !== 'interne' && o.k !== 'epargne_in' && o.k !== 'epargne_out',
    moy = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0),
    dansJ = (k) =>
      k === 0 ? "aujourd'hui" : k === 1 ? 'demain' : k > 0 ? 'dans ' + k + ' jours' : k === -1 ? 'hier' : 'il y a ' + -k + ' jours';
  // un soir passé, ta banque a parfois dit un autre chiffre : elle débite une carte un à trois jours plus tard
  const autreBanque = (i, v) => {
    const k = B().banqueLe(NEO.M, NEO.T.date(i));
    return k && Math.abs(k.v - v) > 0.004 ? (k.releve ? 'ton relevé dit ' : 'ta banque disait ') + P(k.v) : '';
  };
  const teinte = (o) => H.TEINTE[o.grp] || H.TEINTE.Autres;
  const aCote = (E) =>
    E.projMois + E.detMois > 0.005
      ? 'plus ' +
        P(E.projMois + E.detMois, {rond: 1}) +
        ' de ' +
        (E.projMois && E.detMois ? 'projets et dettes' : E.projMois ? 'projets' : 'dettes rendues')
      : '';
  let REFS = [];
  const ref = (o) => {
    REFS.push(o);
    if (REFS.length > 4000) REFS = REFS.slice(-2000);
    return String(REFS.length - 1);
  };
  // « Station Ville — paquet de cigarettes » : le nom devant, la ville et la précision dessous, une seule fois chacune
  const parties = (o) => {
    const [nom, ...plus] = joli(o).split(/\s+[—–]\s+/),
      v = ouEtait(o),
      dit = NEO.plat(o.cat + ' ' + (o.precision || ''));
    return {
      nom: v && window.MARCHANDS.sansVille ? window.MARCHANDS.sansVille(nom) : nom,
      ville: v,
      plus: plus.filter((x) => !dit.includes(NEO.plat(x))).join(', ')
    };
  };
  const ligneOp = (o, o2) => {
    const q = parties(o),
      sans = o.reconnue === 'reste'; // ta banque a donné ton solde, pas encore le détail
    return NEO.ligne(
      B().esc(q.nom) + (NEO.neuves && NEO.neuves.has(o) ? '<i class="n-neuf">nouveau</i>' : ''),
      o.environ ? 'environ ' + P(o.montant, {rond: 1}) : P(o.montant, {signe: o.montant > 0}),
      Object.assign(
        {
          puce: teinte(o),
          sous: B().esc(
            [
              o2 && o2.date ? B().fjs(o.date) + (o.date.slice(0, 4) !== NEO.M.today.slice(0, 4) ? ' ' + o.date.slice(0, 4) : '') : '',
              sans
                ? o.montant < 0
                  ? "touche pour dire ce que c'était"
                  : NEO.fiche && NEO.fiche.versee(o)
                    ? 'sans doute ta carte resto'
                    : 'le nom viendra avec le détail'
                : o.cat,
              q.ville,
              q.plus,
              (o2 && o2.etat) || (o.reconnue && !sans ? 'lue dans ton solde' : '')
            ]
              .filter(Boolean)
              .join(' · ')
          ),
          act: 'op',
          data: ' data-r="' + ref(o) + '"'
        },
        o2 || {}
      )
    );
  };
  // [nom, valeur, note, classe, preuve] : avec une preuve (« solde », « jour:1084 »), la case se touche et montre l'addition
  // une case : [nom, valeur, précision, classe, preuve] ; la preuve est un nom de calcul, ou {act, data, dit} pour ouvrir une fiche
  const cles = (L) =>
    '<dl class="n-cles">' +
    L.filter(Boolean)
      .map((x) => {
        const q = x[4] && typeof x[4] === 'object' ? x[4] : null,
          p = x[4] && !q ? String(x[4]).split(':') : null;
        return (
          '<div class="' +
          (x[3] || '') +
          (p ? ' n-prouve' : q ? ' n-prouve n-ouvre' : '') +
          '"><dt>' +
          x[0] +
          '</dt><dd>' +
          (p
            ? '<button type="button" data-act="preuve" data-p="' +
              p[0] +
              '"' +
              (p[1] ? ' data-a="' + p[1] + '"' : '') +
              ' aria-label="' +
              B().esc(String(x[0]).replace(/<[^>]+>/g, '')) +
              ' : d\'où vient ce chiffre">' +
              x[1] +
              NEO.svg('<path d="M7 10l5 5 5-5"/>', 16) +
              '</button>'
            : q
              ? '<button type="button" data-act="' +
                q.act +
                '"' +
                (q.data || '') +
                ' aria-label="' +
                B().esc(q.dit) +
                '">' +
                x[1] +
                NEO.svg('<path d="M10 7l5 5-5 5"/>', 16) +
                '</button>'
              : x[1]) +
          (x[2] ? '<small>' + x[2] + '</small>' : '') +
          '</dd></div>'
        );
      })
      .join('') +
    '</dl>';

  /* ---------- le jour choisi ---------- */
  // tes dépenses à toi, prélèvements à part : la même définition que la prévision, donc comparable à « d'habitude »
  NEO.duQuotidien = (o) => (o.k === 'depense' || o.k === 'rembachat') && B().groupOf(o.cat).nom !== 'Charges fixes';
  NEO.sept = (i) => {
    const T = NEO.T,
      L = [];
    for (let k = Math.max(0, i - 6); k <= i; k++) (T.ops[k] || []).forEach((o) => NEO.duQuotidien(o) && L.push(o));
    return {L, v: B().r2(-B().sum(L, (o) => o.montant))};
  };
  function jourHTML(i) {
    const T = NEO.T,
      M = T.M,
      b = B(),
      E = T.etat(i),
      F = M.fdm;
    let h = '';
    if (E.muet) {
      // ta banque n'a rien montré de ce jour : « 0 € » serait faux, le dernier jour vu se touche
      h +=
        '<p>' +
        (i === T.auj
          ? "Je ne vois pas ta journée. Ta banque n'a rien envoyé depuis le "
          : "Ta banque n'a rien montré de ce jour-là. Dernières nouvelles : le ") +
        b.fj(M.vuLe) +
        '.</p>' +
        cles([
          ['Dernier solde connu', P(M.solde), 'le ' + b.fj(M.vuLe), '', 'jour:' + T.vu],
          ['Sans nouvelles depuis', b.plural(M.sansNouvelles, 'jour'), 'ta banque écrit chaque jour', '', '']
        ]) +
        '<div class="d-boutons"><button type="button" class="d-bt fort" data-act="ph-ouvrir" data-t="solde ">Donner mon solde</button><button type="button" class="d-bt" data-act="jour" data-j="' +
        M.vuLe +
        '">Voir le ' +
        b.fj(M.vuLe) +
        '</button></div>';
    } else if (i === T.auj) {
      // le solde, le libre et la veille de la paye sont déjà en haut de l'écran : ici, ta journée et ta semaine
      const S7 = NEO.sept(i),
        q = -b.sum(E.ops.filter(NEO.duQuotidien), (o) => o.montant),
        part = (F.reste + q) / F.jours - q, // ce qu'il restait ce matin, partagé entre les jours, moins ce qui est parti depuis
        suiv = F.list[0];
      h += cles([
        [
          "Payé aujourd'hui",
          E.jour ? P(E.jour) : 'rien',
          F.reste + q <= 0
            ? 'plus rien de libre avant la paye'
            : part >= 0
              ? 'encore ' + P(part) + " pour aujourd'hui"
              : P(-part) + ' de plus que ta part du jour',
          '',
          E.jour ? 'sorti:' + i : ''
        ],
        [
          'Ces 7 jours',
          P(S7.v, {rond: 1}),
          F.hab.id === 'hab' ? 'contre ' + P(F.hab.parJour * 7, {rond: 1}) + " d'habitude" : b.plural(S7.L.length, 'paiement'),
          '',
          S7.L.length ? 'sept:' + i : ''
        ],
        ['Dépensé en ' + b.MOISL[+M.cur.slice(5) - 1], P(E.depMois, {rond: 1}), aCote(E) || b.plural(E.nbMois, 'dépense'), '', 'depMois'],
        suiv
          ? [
              'Prochain paiement',
              P(suiv.montant, {rond: Math.abs(suiv.montant % 1) < 0.005}),
              b.fjs(suiv.date) + ' · ' + b.esc(String(suiv.label).replace(/\s*\([^)]*\)/g, '')),
              '',
              {
                act: 'due',
                data: ' data-r="' + ref({o: suiv, i: T.idx(String(suiv.date).slice(0, 10))}) + '"',
                dit: 'Prochain paiement, ' + b.eur(suiv.montant) + ' le ' + b.fj(suiv.date) + ' : ouvrir sa fiche'
              }
            ]
          : ['Prochain paiement', 'aucun', 'avant ' + M.payNom, '', '']
      ]);
    } else if (!E.futur) {
      h += cles([
        ['Ce que tu avais', P(E.solde), autreBanque(i, E.solde) || dansJ(i - T.auj), '', 'jour:' + i],
        [
          'Sorti ce jour-là',
          P(E.jour),
          b.plural(E.ops.filter((o) => o.montant < 0 && vraie(o)).length, 'paiement'),
          '',
          E.jour ? 'sorti:' + i : ''
        ],
        ['Dépensé depuis le 1er', P(E.depMois, {rond: 1}), aCote(E) || b.plural(E.nbMois, 'dépense'), '', E.nbMois ? 'depuis:' + i : ''],
        [
          'Gagné depuis le 1er',
          P(E.revMois, {rond: 1}),
          E.pretMois ? 'plus ' + P(E.pretMois, {rond: 1}) + ' prêtés' : 'salaire et aides',
          '',
          E.revMois ? 'gagne:' + i : ''
        ]
      ]);
    } else {
      const pr = i < T.paye;
      h += cles([
        [
          pr ? b.esc(F.scen[0].nom).replace(/^./, (c) => c.toUpperCase()) : 'Si tu tiens tes enveloppes',
          P(T.A[i], {rond: !pr}),
          'ce soir-là',
          T.A[i] < 0 ? 'n-alerte' : '',
          'jour:' + i
        ],
        [
          pr ? b.esc(F.scen[1].nom).replace(/^./, (c) => c.toUpperCase()) : 'À ton rythme actuel',
          P(T.Bas[i], {rond: !pr}),
          'ce soir-là',
          T.Bas[i] < 0 ? 'n-alerte' : ''
        ],
        [
          'Paye de ce mois-là',
          P(E.salaire, {rond: 1}),
          E.mois >= M.traj.hireM ? 'hypothèse après embauche' : 'calculée depuis ton contrat',
          '',
          'paye:' + E.mois
        ],
        ['Dettes encore dues', P(E.dettes, {rond: 1}), E.dettes ? 'après ce jour' : 'plus rien à rendre', '', E.dettes ? 'dettes:' + i : '']
      ]);
    }
    const L = E.ops.slice().sort((x, y) => x.montant - y.montant);
    if (!E.futur && (!E.muet || L.length))
      h += L.length
        ? '<h3>Ce qui a bougé</h3><div class="n-liste">' + L.map((o) => ligneOp(o)).join('') + '</div>'
        : '<p class="n-vide">' +
          (i === T.auj ? "Rien n'est encore passé sur ton compte aujourd'hui." : "Rien n'a bougé sur ton compte ce jour-là.") +
          '</p>';
    if (E.futur) {
      const O = E.obl;
      if (O.length) h += '<h3>Prévu ce jour-là</h3><div class="n-liste">' + O.map((o) => ligneDue(o, i)).join('') + '</div>';
      if (E.suite.length)
        h +=
          '<h3>' +
          (O.length ? 'Ensuite' : 'Prochains mouvements') +
          '</h3><div class="n-liste">' +
          E.suite
            .filter((o) => o.i !== i)
            .map((o) => ligneDue(o, o.i, 1))
            .join('') +
          '</div>';
      h +=
        '<p class="n-note">' +
        (M.aveugle
          ? 'Calculé depuis ton solde du ' +
            b.fj(M.vuLe) +
            ', sans la paye qui a pu arriver depuis. Donne-moi ton solde pour une vraie prévision.'
          : i < T.paye
            ? 'Avant la paye, tout est connu sauf tes dépenses du quotidien.'
            : i < T.auj + 190
              ? 'Prévision : contrat, prélèvements et échéances connus.'
              : 'Projection : au-delà de six mois, les dates sont sûres mais les montants reposent sur tes hypothèses (paye, charges, embauche).') +
        '</p>';
    }
    // le même jour, les autres années
    const jd = T.date(i),
      an = [1, 2, 3]
        .map((k) => [k, T.idx(+jd.slice(0, 4) - k + (jd.slice(5) === '02-29' ? '-02-28' : jd.slice(4)))])
        .filter((x) => x[1] >= 0 && x[1] <= T.auj && i <= T.auj && !E.muet);
    if (an.length)
      h +=
        '<h3>Le même jour, avant</h3><div class="n-liste">' +
        an
          .map((x) =>
            NEO.ligne((x[0] === 1 ? 'Un an' : x[0] + ' ans') + ' plus tôt', P(T.A[x[1]]), {
              sous: b.fjj(T.date(x[1])) + ' ' + T.date(x[1]).slice(0, 4),
              dsous: P(T.A[i] - T.A[x[1]], {signe: 1, rond: 1}) + ' depuis',
              act: 'jour',
              data: ' data-j="' + T.date(x[1]) + '"'
            })
          )
          .join('') +
        '</div>';
    if (E.gros && !E.futur && !E.muet)
      h +=
        '<h3>Le mois jusque-là</h3><div class="n-liste">' +
        ligneOp(E.gros, {sous: 'Ton plus gros paiement du mois · ' + b.fjs(E.gros.date)}) +
        (E.poste
          ? NEO.ligne((E.poste.apres ? 'Ensuite, ton premier poste\u00a0: ' : 'Premier poste\u00a0: ') + b.esc(E.poste.cat), P(E.poste.v), {
              puce: H.TEINTE[b.groupOf(E.poste.cat).nom],
              act: 'poste',
              data: ' data-c="' + b.esc(E.poste.cat) + '" data-m="' + E.mois + '"'
            })
          : '') +
        '</div>';
    return h;
  }
  NEO.jourHTML = jourHTML;
  const ligneDue = (o, i, date, dsous) => {
    const paye = o.type === 'paye';
    return NEO.ligne(B().esc(String(o.label).replace(/\s*\([^)]*\)/g, '')), P(paye ? -o.montant : -Math.abs(o.montant), {signe: paye}), {
      dsous: dsous || '',
      puce: paye ? '#ffd36a' : '#ff7a66',
      sous: o.retard ? o.note : (date ? B().fj(NEO.T.date(i)) + ', ' : '') + dansJ(i - NEO.T.auj),
      act: 'due',
      data: ' data-r="' + ref({o, i}) + '"'
    });
  };
  NEO.module('maintenant', {
    id: 'jour',
    ordre: 10,
    large: true,
    haut: 420,
    rendre: (el, M, T) => {
      const i = Math.round(H.S.c || T.auj);
      return NEO.bloc(
        '<span id="n-jtitre">' + H.titreJour(i) + '</span>',
        '',
        '<div id="n-jcorps" class="n-jour">' + jourHTML(i) + '</div>'
      );
    },
    maj: (el, i) => {
      const t = $('n-jtitre'),
        c = $('n-jcorps');
      if (NEO.tiroirs) NEO.tiroirs.renommer('jour');
      if (!t || !NEO.T) return;
      t.textContent = H.titreJour(i);
      c.innerHTML = jourHTML(i);
    }
  });

  /* ---------- la recette : du solde de la banque au chiffre du jour ---------- */
  function recette(M) {
    const b = B(),
      F = M.fdm,
      A = M.audit && M.audit.explique ? M.audit : null,
      L = [],
      att = A ? b.r2(b.sum(A.attente || [], (t) => -b.n(t.montant))) : 0,
      prov = M.provisoire || 0,
      banque = A ? A.banque : b.r2(M.solde + prov);
    L.push({
      n: 'Ta banque',
      v: banque,
      t: 'dep',
      sous: A && A.date ? 'relevé du ' + b.fj(String(A.date).slice(0, 10)) : 'dernier solde connu',
      d:
        "<p>C'est le dernier solde que ta banque a donné. Il a été recalculé à partir de " +
        (A
          ? b.plural(A.nb, 'opération') + ' depuis la fin ' + (/^[aeiouyéè]/.test(b.fml(A.baseMois)) ? "d'" : 'de ') + b.fml(A.baseMois)
          : 'tes opérations') +
        '.</p>'
    });
    if (A && att)
      L.push({
        n: 'Payé, pas encore débité',
        v: -att,
        d: (A.attente || [])
          .map((t) =>
            ligneOp(
              {
                libelle: t.libelle,
                montant: b.n(t.montant),
                date: t.date,
                cat: t.categorie,
                grp: b.groupOf(t.categorie).nom,
                id: t.id,
                note: t.note
              },
              {date: 1}
            )
          )
          .join('')
      });
    if (prov)
      L.push({
        n: 'Tes dépenses dictées ou tapées',
        v: -prov,
        d:
          (M.D.transactions || [])
            .filter((t) => t.provisoire)
            .map((t) =>
              ligneOp(
                {libelle: t.libelle, montant: b.n(t.montant), date: t.date, cat: t.categorie, grp: b.groupOf(t.categorie).nom, id: t.id},
                {date: 1}
              )
            )
            .join('') +
          '<p class="n-note">Ta banque ne les montre pas encore. Elles s\'effacent toutes seules quand la vraie opération arrive.</p>'
      });
    if (L.length > 1) L.push({n: 'Ce que tu as vraiment', v: M.solde, t: 'tot'});
    if (M.payPerdue && M.vieux) return L; // une paye a pu arriver depuis : ce qui restait ce jour-là ne veut plus rien dire
    if (F.tot) L.push({n: 'Déjà promis avant la paye', v: -F.tot, d: F.list.map((o) => ligneDue(o, NEO.T.idx(o.date), 1)).join('')});
    L.push({n: 'Libre', v: F.reste, t: 'tot', d: '<p>Ce que tu peux dépenser sans toucher à ce qui est promis.</p>'});
    return L;
  }
  /* ---------- « et demain ? » : ce que la dépense d'aujourd'hui fait au chiffre du jour, demain puis toute la semaine ---------- */
  let dem = null; // ce que tu dis dépenser ; null : comme d'habitude
  // le chiffre du jour de demain, d'après-demain… si tu dépenses x aujourd'hui, puis autant chaque jour
  const suiteDe = (F, x) => Array.from({length: Math.min(7, F.jours - 1)}, (_, k) => B().r2((F.reste - x * (k + 1)) / (F.jours - k - 1)));
  const hautDem = (F) => Math.max(30, Math.ceil((3 * Math.max(F.parJour, F.hab.parJour)) / 10) * 10);
  function lireDem(M) {
    const b = B(),
      F = M.fdm,
      x = dem == null ? Math.round(F.hab.parJour) : dem,
      L = suiteDe(F, x),
      n = L.length,
      d = b.r2(L[0] - F.parJour),
      vide = L.findIndex((v) => v < -0.004),
      jour = (k) => b.fjj(b.addDays(M.today, k + 1)),
      mx = Math.max(F.parJour, F.reste / Math.max(1, F.jours - n), 0.01),
      y = (v) => Math.max(0, Math.min(100, (v / mx) * 100));
    const suite =
      vide === 0
        ? 'Il manquerait ' + P(b.r2(x - F.reste)) + ' pour payer ce qui est déjà promis.'
        : vide > 0
          ? 'Pareil chaque jour : plus rien à partir du ' + b.fj(b.addDays(M.today, vide + 1)) + '.'
          : F.jours - 1 > n
            ? 'Pareil pendant ' + n + ' jours : <b>' + P(L[n - 1]) + '</b> par jour ensuite.'
            : "Pareil chaque jour jusqu'à ta paye : il te resterait <b>" + P(b.r2(F.reste - x * F.jours)) + '</b>.';
    return {
      x,
      tete:
        vide === 0
          ? 'Demain, <b class="non">plus rien</b>'
          : 'Demain, <b>' +
            P(L[0]) +
            '</b> par jour' +
            (Math.abs(d) < 0.005 ? '' : '<small>' + P(Math.abs(d)) + (d > 0 ? ' de plus' : ' de moins') + " qu'aujourd'hui</small>"),
      suite,
      barres: L.map(
        (v, k) =>
          '<span title="' +
          jour(k) +
          '"><i class="' +
          (v < 0 ? 'non' : '') +
          '" style="height:' +
          Math.max(2, y(v)).toFixed(1) +
          '%"></i><small>' +
          'DLMMJVS'[b.wd(b.addDays(M.today, k + 1))] +
          '</small></span>'
      ).join(''),
      trait: (0.82 * y(F.parJour)).toFixed(1)
    };
  }
  function demain(M) {
    const F = M.fdm;
    if (!parle(M)) return '';
    const R = lireDem(M),
      mx = hautDem(F),
      deja = B().partDuJour(M).deja > 0,
      puce = (v, t) =>
        '<button type="button" class="d-mod' + (R.x === v ? ' on' : '') + '" data-act="dm-mets" data-v="' + v + '">' + t + '</button>';
    return (
      '<div class="dm"><h3>Et demain ?</h3><p class="n-note">Glisse : ' +
      (deja ? "ce que tu dépenses encore aujourd'hui" : "ce que tu dépenses aujourd'hui") +
      ' change ton chiffre de demain.</p><div class="dm-prix"><span>' +
      (deja ? 'Encore' : "Aujourd'hui") +
      '</span><b id="dm-x">' +
      P(R.x, {rond: 1}) +
      '</b></div><div class="u-bloc"><input type="range" id="dm-r" min="0" max="' +
      mx +
      '" step="1" value="' +
      R.x +
      '" style="--k:' +
      ((R.x / mx) * 100).toFixed(1) +
      '%" aria-label="Ce que tu dépenses aujourd\'hui, en euros"></div><div class="d-pre" id="dm-pre">' +
      puce(Math.round(F.hab.parJour), "D'habitude · " + P(Math.round(F.hab.parJour), {rond: 1})) +
      puce(Math.round(F.parJour), 'Budget · ' + P(Math.round(F.parJour), {rond: 1})) +
      puce(0, 'Rien') +
      '</div><p class="dm-t" id="dm-t" aria-live="polite">' +
      R.tete +
      '</p><div class="dm-b" id="dm-b" style="--h:' +
      R.trait +
      'px" aria-hidden="true">' +
      R.barres +
      '</div><p class="dm-s" id="dm-s">' +
      R.suite +
      '</p></div>'
    );
  }
  function majDem(M) {
    const R = lireDem(M),
      r = $('dm-r');
    if (!r) return;
    if (+r.value !== R.x) r.value = R.x;
    r.style.setProperty('--k', ((R.x / +r.max) * 100).toFixed(1) + '%');
    $('dm-x').innerHTML = P(R.x, {rond: 1});
    $('dm-t').innerHTML = R.tete;
    $('dm-s').innerHTML = R.suite;
    const B0 = $('dm-b').children,
      t = document.createElement('div');
    t.innerHTML = R.barres;
    // les barres gardent leur place : seule leur hauteur bouge, et elle glisse
    [...t.children].forEach((s, k) => {
      const i = B0[k] && B0[k].firstChild,
        j = s.firstChild;
      if (i) {
        i.className = j.className;
        i.style.height = j.style.height;
      }
    });
    document.querySelectorAll('#dm-pre .d-mod').forEach((q) => q.classList.toggle('on', +q.dataset.v === R.x));
  }
  NEO.ACTES['dm-mets'] = (q) => {
    dem = +q.dataset.v;
    majDem(NEO.M);
  };
  // la réglette se tait quand son chiffre ne veut rien dire : déjà sous zéro, banque muette, paye dans deux ou trois jours
  const parle = (M) => M.fdm.reste >= 0 && !M.vieux && M.fdm.jours >= 4;
  NEO.demain = {suite: (x) => suiteDe(NEO.M.fdm, x), parle: () => parle(NEO.M)};

  NEO.module('maintenant', {
    id: 'recette',
    ordre: 20,
    large: 1, // sur ordinateur : le calcul à gauche, « et demain ? » à droite, sans carte à moitié vide
    haut: 760,
    apres: (el, M) => {
      const r = $('dm-r');
      if (r)
        r.addEventListener('input', () => {
          dem = +r.value;
          majDem(M);
        });
    },
    rendre: (el, M) => {
      const b = B(),
        F = M.fdm,
        L = recette(M),
        mx = Math.max(...L.map((x) => Math.abs(x.v)), 1);
      let cum = 0;
      const li = L.map((x, k) => {
        let a, z;
        if (x.t) {
          a = Math.min(0, x.v);
          z = Math.max(0, x.v);
          cum = x.v;
        } else {
          a = Math.min(cum, cum + x.v);
          z = Math.max(cum, cum + x.v);
          cum += x.v;
        }
        const g = (Math.max(0, a) / mx) * 100,
          l = Math.max(0.8, ((z - Math.max(0, a)) / mx) * 100);
        return (
          '<li class="' +
          (x.t || 'moins') +
          '"><button type="button" data-act="etape" aria-expanded="false" ' +
          (x.d ? '' : 'disabled') +
          ' data-k="' +
          k +
          '"><span class="n-et">' +
          x.n +
          (x.sous ? '<small>' + x.sous + '</small>' : '') +
          '</span><span class="n-ev">' +
          P(x.v) +
          '</span><span class="n-eb"><i style="left:' +
          g.toFixed(1) +
          '%;width:' +
          l.toFixed(1) +
          '%"></i></span></button>' +
          (x.d ? '<div class="n-ed" hidden><div class="n-liste">' + x.d + '</div></div>' : '') +
          '</li>'
        );
      }).join('');
      if (M.payPerdue && M.vieux)
        return NEO.bloc(
          'Ton dernier solde sûr : ' + P(M.solde),
          '',
          '<ol class="n-recette">' + li + '</ol>' + NEO.sansSolde('Je ne peux pas aller plus loin.')
        );
      return NEO.bloc(
        F.reste >= 0
          ? M.vieux
            ? "D'où venaient " + P(F.reste)
            : b.dernierJour(M)
              ? "D'où viennent " + P(F.reste)
              : "D'où vient " + P(F.parJour) + ' par jour'
          : b.manque(M).pourquoi + ' ' + P(-F.reste),
        'Touche une ligne pour voir les opérations derrière.',
        '<div class="n-paire"><div><ol class="n-recette">' +
          li +
          '</ol><p class="n-egal">' +
          (F.reste >= 0 && !M.vieux // un manque ne se partage pas entre les jours, un vieux reste non plus
            ? '<span>' + P(F.reste) + '</span><b>÷</b><span>' + b.plural(F.jours, 'jour') + '</span><b>=</b><strong>' + P(F.parJour)
            : '<b>=</b><strong>' + P(F.reste)) +
          '</strong></p></div>' +
          demain(M) +
          '</div>'
      );
    }
  });
  NEO.ACTES.etape = (b) => {
    const d = b.parentNode.querySelector('.n-ed');
    if (!d) return;
    d.hidden = !d.hidden;
    b.setAttribute('aria-expanded', String(!d.hidden));
  };

  /* ---------- jusqu'à la paye ---------- */
  NEO.module('maintenant', {
    id: 'avant',
    ordre: 30,
    large: 1,
    haut: 760,
    rendre: (el, M, T) => {
      const b = B(),
        F = M.fdm;
      let s = M.solde;
      const V = M.aveugle ? NEO.aVerifier(M) : F.list.slice().sort((x, y) => (x.date < y.date ? -1 : 1));
      const L = V.map((o) => {
        const i = Math.max(T.auj + 1, T.idx(o.date));
        s -= o.montant;
        return '<li>' + ligneDue(o, i, 1, M.aveugle ? '' : 'reste ' + P(s, {rond: 1})) + '</li>';
      });
      const S = F.scen,
        // deux colonnes sur ordinateur, une seule file au téléphone
        colonnes = (X) => {
          const k = X.length > 5 ? Math.ceil(X.length / 2) : X.length;
          return (
            '<div class="n-paire n-file"><ol class="n-fil">' +
            X.slice(0, k).join('') +
            '</ol>' +
            (k < X.length ? '<ol class="n-fil" start="' + (k + 1) + '">' + X.slice(k).join('') + '</ol>' : '') +
            '</div>'
          );
        };
      if (M.aveugle)
        return NEO.bloc(
          'Prévu depuis le ' + b.fj(M.vuLe),
          V.length
            ? b.plural(V.length, 'paiement') +
                ', ' +
                P(b.sum(V, (o) => o.montant)) +
                ' en tout. Je ne sais pas lesquels sont passés : touche celui que tu as réglé.'
            : 'Aucun paiement prévu.',
          colonnes(
            L.concat(
              '<li class="n-paye">' +
                NEO.ligne('Paye', P(M.salaireMois(M.payDoute), {signe: 1}), {
                  puce: '#ffd36a',
                  sous: 'attendue le ' + b.fjj(M.payDouteLe) + ', peut-être déjà là',
                  act: 'jour',
                  data: ' data-j="' + M.payDouteLe + '"'
                }) +
                '</li>'
            )
          ) + NEO.sansSolde('Où tu arrives, je ne peux pas te le dire.')
        );
      return NEO.bloc(
        "Jusqu'à la paye",
        b.plural(F.jours, 'jour') +
          '. ' +
          (F.list.length ? b.plural(F.list.length, 'paiement') + ' à venir, ' + P(F.tot) + ' en tout.' : 'Plus aucun paiement prévu.'),
        colonnes(
          L.concat(
            '<li class="n-paye">' +
              NEO.ligne('Paye', P(M.salaireMois(M.payMois), {signe: 1}), {
                puce: '#ffd36a',
                sous: M.payJour
                  ? "attendue aujourd'hui"
                  : M.payAttendue
                    ? 'attendue depuis le ' + b.fjj(M.payPrevue)
                    : b.fjj(M.payDate) + ', ' + dansJ(T.paye - T.auj),
                act: 'jour',
                data: ' data-j="' + M.payDate + '"'
              }) +
              '</li>'
          )
        ) +
          '<h3>Où tu arrives la veille</h3><div class="n-scen">' +
          S.map(
            (x) =>
              '<div class="' +
              (x.soldePaye < 0 ? 'n-alerte' : '') +
              '"><b>' +
              P(x.soldePaye, {rond: 1}) +
              '</b><span>' +
              b.esc(x.nom) +
              '</span><small>' +
              P(x.parJour) +
              ' par jour</small></div>'
          ).join('') +
          '</div>'
      );
    }
  });

  /* ---------- les enveloppes : des verres d'eau ---------- */
  function verre(e, M) {
    const b = B(),
      s = M.stat[M.cur],
      d = Math.max(0, s ? s.cat[e.categorie] || 0 : 0),
      bu = b.n(e.budget),
      r = bu - d,
      pc = bu ? Math.max(0, Math.min(1, r / bu)) : 0,
      el = (M.jourVu || M.day) / b.dim(M.cur),
      vite = bu && d / bu > el + 0.1;
    return {e, d, bu, r, pc, vite, trop: r < -0.005};
  }
  // ce qui reste en tout, et combien débordent : une seule addition pour la carte et pour son tiroir
  NEO.enveloppes = (M) => {
    const L = (M.D.enveloppes || []).filter((e) => e.type === 'variable').map((e) => verre(e, M));
    return {n: L.length, net: B().r2(B().sum(L, (x) => x.r)), trop: L.filter((x) => x.trop).length};
  };
  NEO.module('maintenant', {
    id: 'enveloppes',
    ordre: 40,
    large: true,
    haut: 460,
    rendre: (el, M) => {
      const b = B(),
        L = (M.D.enveloppes || []).map((e) => verre(e, M)),
        va = L.filter((x) => x.e.type === 'variable').sort((x, y) => y.trop - x.trop || y.vite - x.vite || y.bu - x.bu),
        tard = (x) => !!x.e.debut && String(x.e.debut) > M.cur, // un loyer prévu en juin n'est pas « pas vu » en décembre
        fi = L.filter((x) => x.e.type !== 'variable').sort((x, y) => tard(x) - tard(y)),
        fin = b.dim(M.cur) - M.day, // demain compris : ce qui sépare de la fin du mois
        temps = fin ? b.plural(fin + 1, 'jour') : "aujourd'hui", // aujourd'hui compte, comme dans les jours avant la paye
        rang = (max) => Math.ceil(va.length / Math.ceil(va.length / max)); // des lignes pleines : 8 verres font 4 et 4, jamais 7 et 1
      const plein = b.sum(va, (x) => Math.max(0, x.r)),
        trop = b.sum(va, (x) => Math.max(0, -x.r)),
        net = b.r2(plein - trop),
        hors = b.horsEnveloppe(M); // ce qu'aucune enveloppe ne prévoyait
      // une charge fixe pas encore passée : sa date d'abord, « pas vu » seulement quand elle est dépassée
      const quandFixe = (x) => {
        const R = M.rec.filter((r) => r.cat === x.categorie && r.statut !== 'payé').map((r) => b.datePrevue(r, M.cur));
        const d = (R.length ? R : x.jour ? [b.dateEnv(x, M.cur)] : []).sort()[0];
        if (!d) return 'pas vu ce mois-ci';
        if (d < M.connuLe) return 'prévu le ' + b.fj(d) + ', pas vu';
        return (R.length > 1 ? 'à partir du ' : 'prévu le ') + b.fj(d);
      };
      const rien = M.vieux && !M.jourVu; // un mois dont ta banque n'a encore rien montré : pleines, elles mentiraient
      return NEO.bloc(
        'Tes enveloppes ' + b.deMois(M.cur),
        rien
          ? "Je ne sais pas ce que tu as dépensé : ta banque n'a rien envoyé depuis le " +
              b.fj(M.vuLe) +
              '. Elles sont dessinées pleines en attendant ton solde.'
          : (M.vieux ? 'Au ' + b.fj(M.vuLe) + '. ' : '') +
              (trop < 0.5
                ? 'Il reste ' + P(plein) + ' dedans pour ' + temps + '.'
                : (net >= 0
                    ? 'En tout il reste ' + P(net) + ' pour ' + temps
                    : 'En tout tu as dépassé de ' + P(-net) + (fin ? ', à ' + b.plural(fin, 'jour') + ' de la fin du mois' : '')) +
                  (plein < 0.5
                    ? '.'
                    : ' : il y a encore ' + P(plein) + ' dans les unes, mais les autres sont dépassées de ' + P(trop) + '.')) +
              " Le niveau de l'eau, c'est ce qui reste.",
        '<div class="n-verres" style="--v5:' +
          rang(5) +
          ';--v7:' +
          rang(7) +
          '">' +
          va
            .map(
              (x) =>
                '<button type="button" class="n-verre ' +
                (x.trop ? 'trop' : x.vite ? 'vite' : '') +
                '" data-act="poste" data-c="' +
                b.esc(x.e.categorie) +
                '"><span class="n-eau" style="--n:' +
                (x.pc * 100).toFixed(0) +
                '%"></span><span class="n-vt">' +
                b.esc(x.e.categorie) +
                '</span><span class="n-vr">' +
                (x.trop ? '−' + P(-x.r, {rond: 1}).replace('−', '') : P(x.r, {rond: 1})) +
                '</span><small>' +
                (x.trop ? 'en trop' : 'sur ' + P(x.bu, {rond: 1})) +
                '</small></button>'
            )
            .join('') +
          '</div>' +
          (hors.L.length
            ? '<h3>Sans enveloppe</h3><p class="n-note">' +
              P(hors.tot) +
              (hors.tot >= 2 ? ' dépensés' : ' dépensé') +
              ' en plus ce mois-ci, dans ' +
              (hors.L.length > 1 ? 'des postes que rien ne prévoyait.' : 'un poste que rien ne prévoyait.') +
              '</p><div class="n-liste n-deux">' +
              hors.L.map((g) =>
                NEO.ligne(b.esc(g.c), P(g.v), {
                  puce: teinte(g.ops[0]),
                  sous: b.plural(g.ops.length, 'opération') + ' ce mois-ci',
                  act: 'poste',
                  data: ' data-c="' + b.esc(g.c) + '"'
                })
              ).join('') +
              '</div>'
            : '') +
          (fi.length
            ? '<h3>Charges fixes</h3><div class="n-liste n-deux">' +
              fi
                .map((x) =>
                  NEO.ligne(b.esc(x.e.categorie), P(x.bu), {
                    puce: tard(x) ? '#9db6c6' : x.d > 0 ? '#46f0d2' : '#ffd36a',
                    sous: tard(x) ? 'commence en ' + b.fml(String(x.e.debut)) : x.d > 0 ? 'payé ' + P(x.d) + ' ce mois-ci' : quandFixe(x.e),
                    act: 'poste',
                    data: ' data-c="' + b.esc(x.e.categorie) + '"'
                  })
                )
                .join('') +
              '</div>'
            : '')
      );
    }
  });

  /* ---------- les dettes ---------- */
  NEO.module('maintenant', {
    id: 'dettes',
    ordre: 50,
    large: true,
    haut: 300,
    rendre: (el, M, T) => {
      const b = B(),
        D = M.dettes;
      if (!D || !D.list.length) return '';
      const pc = D.rendu / Math.max(1, D.rendu + D.reste),
        E = b.dues(M, 'dette'),
        der = E.length ? E[E.length - 1].d : '';
      // ce qu'il restera à rendre à la fin de chaque mois : dessiné seulement si les dates prévues couvrent toute la dette
      let mois = '';
      if (der && Math.abs(b.sum(E, (x) => x.v) - D.reste) < 0.01) {
        const G = [];
        for (let m = M.cur; m <= der.slice(0, 7); m = b.nextM(m))
          G.push({
            m,
            v: b.r2(
              b.sum(
                E.filter((x) => x.d.slice(0, 7) > m),
                (x) => x.v
              )
            ),
            on: m === M.cur,
            act: () => ficheRendre(m, E)
          });
        if (G.length > 1)
          mois =
            "<div><h3>Ce qu'il te restera à rendre</h3>" +
            NEO.graphe({t: 'mois', L: G}) +
            '<p class="n-note">Touche un mois pour voir qui tu rembourses.</p></div>';
      }
      return NEO.bloc(
        'Ce que tu dois',
        D.reste > 0
          ? 'Il reste ' + P(D.reste) + ' à rendre' + (der ? ', fini le ' + b.fj(der) + ' ' + der.slice(0, 4) : '') + '.'
          : 'Tu ne dois plus rien à personne.',
        '<div class="n-rendre"><div><div class="n-corde" role="img" aria-label="' +
          Math.round(pc * 100) +
          ' % déjà rendu"><i style="width:' +
          (pc * 100).toFixed(1) +
          '%"></i><span>' +
          Math.round(pc * 100) +
          ' % rendu</span></div><div class="n-liste">' +
          D.list
            .map((x, k) => {
              const p = x.prochaines && x.prochaines[0];
              return NEO.ligne(b.esc(x.nom), x.reste > 0 ? P(x.reste) : 'Soldé', {
                puce: x.reste > 0 ? '#c9adff' : '#46f0d2',
                sous: x.reste > 0 ? (p ? 'prochain : ' + P(b.n(p.montant)) + ' ' + b.quandDu(M, p) : '') : P(x.rendu) + ' rendus',
                act: 'dette',
                data: ' data-k="' + k + '"'
              });
            })
            .join('') +
          '</div></div>' +
          mois +
          '</div>'
      );
    }
  });
  // un mois de remboursements : à qui, combien, et ce qui reste après
  function ficheRendre(m, E) {
    const b = B(),
      L = E.filter((x) => x.d.slice(0, 7) === m),
      reste = b.r2(
        b.sum(
          E.filter((x) => x.d.slice(0, 7) > m),
          (x) => x.v
        )
      );
    NEO.feuille({
      titre: b.fml(m).replace(/^./, (c) => c.toUpperCase()),
      html:
        (L.length
          ? '<div class="n-liste">' +
            L.map((x) =>
              ligneDue(
                {label: x.e.beneficiaire || x.e.objet || 'Remboursement', montant: x.v, type: 'dette', cat: x.e.objet},
                NEO.T.idx(x.d),
                1
              )
            ).join('') +
            '</div>'
          : '<p class="n-vide">Rien à rendre ce mois-là.</p>') +
        '<p class="n-note">' +
        (reste > 0 ? 'Il te restera ' + P(reste) + ' à rendre après.' : 'Après ça, tu ne dois plus rien à personne.') +
        '</p>'
    });
  }

  /* ---------- fiches ---------- */
  const memes = (o) => {
    const c = window.MARCHANDS ? window.MARCHANDS.lire(o.libelle).cle : null;
    return c ? NEO.M.ops.filter((x) => x.montant < 0 && window.MARCHANDS.lire(x.libelle).cle === c) : [];
  };
  /* ---------- une ligne lue dans ton solde ----------
     Ta banque a donné le total, pas encore le détail. Dire ce que c'était se fait d'un toucher, et se défait pareil. */
  let LUE = null;
  // ce prix au centime, déjà payé : la meilleure piste pour une somme sans nom
  const memePrix = (o) => {
    const d0 = B().addDays(o.date, -240),
      G = {};
    NEO.M.ops.forEach((x) => {
      if (x.reconnue || x.k !== 'depense' || x.cat === 'À identifier' || x.date < d0 || Math.abs(x.montant - o.montant) > 0.004) return;
      G[x.cat] = (G[x.cat] || 0) + 1;
    });
    return Object.keys(G)
      .map((cat) => ({cat, n: G[cat]}))
      .sort((x, y) => y.n - x.n);
  };
  const parPrix = (o) =>
    NEO.trieur()
      .lire({libelle: 'CB', montant: o.montant, date: o.date})
      .liste.filter(
        (x) =>
          x.p > 0.04 &&
          x.cat !== 'À identifier' &&
          !/^(Revenus|Salaire|Aide|Prêt|Remboursement|Virement)/.test(x.cat) &&
          // un prélèvement du mois, je l'aurais reconnu à son montant
          !(NEO.M.D.enveloppes || []).some((e) => e.type === 'fixe' && e.categorie === x.cat)
      );
  const questionLue = (o) => {
    const P1 = memePrix(o).slice(0, 2),
      P2 = parPrix(o)
        .filter((x) => !P1.some((y) => y.cat === x.cat))
        .slice(0, 4 - P1.length),
      long = B().diffDays(o.entre, o.vuLe) > 2, // plusieurs jours d'un coup : sûrement plusieurs achats
      tous = () => bt('lue-plusieurs', 'Plusieurs achats'),
      bt = (act, t, sous, c) =>
        '<button type="button" class="d-bt" data-act="' +
        act +
        '"' +
        (c ? ' data-c="' + B().esc(c) + '"' : '') +
        '>' +
        t +
        (sous ? '<small>' + sous + '</small>' : '') +
        '</button>';
    return (
      '<h3>C\'était quoi ?</h3><div id="lue-choix"><div class="d-boutons lu-ch">' +
      (long ? tous() : '') +
      P1.map((x) => bt('lue-dire', B().esc(x.cat), 'ce prix, ' + B().plural(x.n, 'fois', 'fois'), x.cat)).join('') +
      P2.map((x) => bt('lue-dire', B().esc(x.cat), '', x.cat)).join('') +
      bt('lue-poste', 'Autre chose') +
      (long ? '' : tous()) +
      '</div></div><div id="lue-suite" aria-live="polite"></div><p class="n-note">Quand ta banque enverra le détail, il prendra la place de ta réponse : rien ne sera compté deux fois.</p>'
    );
  };
  // ce que je sais d'une opération et d'où ça vient, avec ce que tu peux y faire
  const originer = (o) => {
    const b = B(),
      bt = (act, t) => '<div class="d-boutons"><button type="button" class="d-bt" data-act="' + act + '">' + t + '</button></div>';
    if (o.reconnue && o.reconnue !== 'reste')
      return (
        '<div id="lue-choix">' +
        bt('lue-non', /^paye:/.test(o.reconnue) ? "Ce n'est pas ma paye" : "Ce n'est pas ça") +
        '</div><div id="lue-suite" aria-live="polite"></div>'
      );
    if (o.dictee || o.vue)
      return (
        '<p class="n-note">' +
        (o.vue
          ? "Notée par toi. L'argent est bien parti : ton solde du " + b.fj(o.vue) + ' le montre.'
          : 'Notée par toi. Ta banque ne la montre pas encore.') +
        '</p><div id="lue-choix">' +
        bt('lue-retirer', 'Retirer cette dépense') +
        '</div><div id="lue-suite" aria-live="polite"></div>'
      );
    return '';
  };
  const direLue = (t, defaire) => {
    const c = $('lue-choix'),
      s = $('lue-suite'),
      z = $('lue-note');
    if (c) c.hidden = true;
    if (z) z.hidden = !!defaire;
    if (s)
      s.innerHTML =
        '<p class="du-dit">' +
        t +
        '</p>' +
        (defaire ? '<div class="d-boutons"><button type="button" class="d-bt" data-act="lue-retour">Annuler</button></div>' : '');
  };
  const dernierEnvoi = () => {
    const E = B().evLocal();
    return E.length ? E[E.length - 1].id : '';
  };
  const rangerLue = (cat) => {
    const b = B(),
      o = LUE.o;
    b.envoyerLot([{type: 'categorie', data: {id: o.id, libelle: o.libelle, date: o.date, montant: o.montant, categorie: cat}}]);
    const id = dernierEnvoi();
    LUE.defaire = () => b.envoyerLot([{type: 'annule', data: {id, libelle: cat, date: o.date, montant: -o.montant, categorie: cat}}]);
    direLue("C'est noté : " + P(-o.montant) + ' en ' + b.esc(cat) + ', le ' + b.fj(o.date) + '.', 1);
  };
  // toutes les sommes sans détail : une seule s'ouvre tout de suite, plusieurs se choisissent dans une liste
  NEO.sansDetail = () => {
    const S = NEO.M.lues,
      L = S.reste.slice().reverse(),
      parti = L.filter((o) => o.montant < 0);
    if (L.length === 1) return NEO.ficheOperation(L[0]);
    NEO.feuille({
      titre: "Sans détail pour l'instant",
      html: L.length
        ? '<p class="n-gros">' +
          P(S.sans) +
          '</p><p>partis en ' +
          B().plural(parti.length, 'fois', 'fois') +
          '. Ta banque a donné ton solde, pas encore ce que c\'était.</p><div class="n-liste">' +
          L.map((o) => ligneOp(o, {date: 1})).join('') +
          '</div>' +
          (parti.length > 1
            ? '<div class="d-boutons"><button type="button" class="d-bt" data-act="tri" data-k="nom">Les trier d\'un geste</button></div>'
            : '')
        : '<p class="n-vide">Tout ce qui a bougé sur ton compte a un nom.</p>'
    });
  };
  Object.assign(NEO.ACTES, {
    'lue-ouvrir': () => NEO.sansDetail(),
    'lue-dire': (z) => LUE && rangerLue(z.dataset.c),
    'lue-poste': () => LUE && NEO.choisirPoste({dans: $('lue-suite'), liste: parPrix(LUE.o), actuel: ''}, (c) => rangerLue(c)),
    'lue-plusieurs': () => {
      if (!LUE) return;
      const o = LUE.o;
      NEO.phrase.ouvrir('Le ' + B().fj(o.date) + ' : ', {
        titre: P(-o.montant) + ' à expliquer',
        note: 'Écris chaque achat avec son prix. Ce que tu ne dis pas reste « sans détail ».'
      });
    },
    'lue-non': () => {
      if (!LUE) return;
      const cle = LUE.o.reconnue;
      LUE.defaire = () => B().refuserLue(cle, 1);
      B().refuserLue(cle);
      direLue("C'est noté : je ne la reconnaîtrai plus. Cet argent est rangé dans « Sans détail » en attendant ta banque.", 1);
    },
    'lue-retirer': () => {
      if (!LUE) return;
      const b = B(),
        o = LUE.o;
      LUE.defaire = () =>
        b.envoyerLot([{type: 'depense', data: {montant: -o.montant, date: o.date, libelle: o.libelle, categorie: o.cat}}]);
      b.envoyerLot([{type: 'annule', data: {id: o.id, libelle: o.libelle, date: o.date, montant: -o.montant, categorie: o.cat}}]);
      direLue('Retirée : ' + P(-o.montant) + ' ne comptent plus.', 1);
    },
    'lue-retour': () => {
      if (!LUE || !LUE.defaire) return;
      LUE.defaire();
      LUE.defaire = null;
      direLue("C'est remis comme avant.");
    }
  });
  NEO.ficheOperation = (o) => {
    const b = B(),
      sans = o.reconnue === 'reste',
      L = o.montant < 0 && !sans ? memes(o) : [],
      tot = b.sum(L, (x) => -x.montant),
      l = window.MARCHANDS && !sans ? window.MARCHANDS.lire(o.libelle) : {},
      m = L.map((x) => -x.montant),
      note = o.note ? '<p id="lue-note">' + b.esc(o.note) + '</p>' : '';
    LUE = {o};
    if (sans) {
      NEO.feuille({
        titre: o.montant < 0 ? "De l'argent parti, sans détail" : "De l'argent reçu, sans détail",
        html:
          '<p class="n-gros">' +
          P(o.montant, {signe: o.montant > 0}) +
          '</p>' +
          note +
          (o.montant < 0
            ? questionLue(o)
            : '<p class="n-note">' + ((NEO.fiche && NEO.fiche.versee(o)) || '') + ' Son nom arrivera avec le détail de ta banque.</p>') +
          '<button type="button" class="n-lien" data-act="jour" data-j="' +
          o.date +
          '">Aller à ce jour</button>'
      });
      return;
    }
    NEO.feuille({
      titre: b.esc(joli(o)),
      html:
        '<p class="n-gros">' +
        (o.environ ? 'environ ' + P(o.montant, {rond: 1}) : P(o.montant, {signe: o.montant > 0})) +
        '</p><p class="n-note">' +
        b.fjj(o.date) +
        ' ' +
        o.date.slice(0, 4) +
        (l.ville ? ' · ' + b.esc(l.ville) : l.enLigne ? ' · en ligne' : '') +
        '</p><p class="n-etiquette" style="--p:' +
        teinte(o) +
        '">' +
        b.esc(o.cat) +
        '</p>' +
        note +
        originer(o) +
        (L.length > 1
          ? (o.k === 'depense'
              ? cles([
                  ['Fois en tout', String(L.length), 'depuis ' + b.fml(L[0].date.slice(0, 7))],
                  ['Total', P(tot, {rond: 1}), ''],
                  ['En moyenne', P(tot / L.length), 'par passage'],
                  [
                    'Cette fois',
                    (() => {
                      const e = -o.montant / moy(m) - 1;
                      return (e >= 0 ? '+' : '−') + Math.abs(Math.round(e * 100)) + ' %';
                    })(),
                    'par rapport à ta moyenne'
                  ]
                ])
              : '') +
            '<h3>Les dernières fois</h3><div class="n-liste">' +
            L.slice(-6)
              .reverse()
              .map((x) => ligneOp(x, {date: 1}))
              .join('') +
            '</div>'
          : o.reconnue || o.dictee || o.vue || o.montant > 0
            ? ''
            : '<p class="n-note">C\'est la seule opération connue chez ce marchand.</p>') +
        (NEO.payePar && o.montant < 0
          ? (() => {
              const x = NEO.base(NEO.M).L.find((y) => y.o === o),
                t = x ? NEO.payePar(x.i) : '';
              return t ? '<h3>L\'argent qui l\'a payée</h3><p class="n-note">' + t + '.</p>' : '';
            })()
          : '') +
        (l.cle && NEO.ficheMarchand && NEO.base(NEO.M).marchands[l.cle]
          ? '<div class="d-boutons"><button type="button" class="d-bt" data-act="march" data-k="' +
            b.esc(l.cle) +
            '">Tout sur ' +
            b.esc(NEO.base(NEO.M).marchands[l.cle].nom) +
            '</button></div>'
          : '') +
        (o.reconnue
          ? ''
          : '<div class="n-actions"><button type="button" class="ghost catbtn" data-id="' +
            b.esc(o.id || '') +
            '" data-l="' +
            b.esc(o.libelle) +
            '" data-d="' +
            b.esc(o.date) +
            '" data-m="' +
            o.montant +
            '" data-c="' +
            b.esc(o.cat) +
            '">Changer la catégorie</button></div>') +
        '<button type="button" class="n-lien" data-act="jour" data-j="' +
        o.date +
        '">Aller à ce jour</button>' +
        (o.reconnue || o.dictee || o.vue ? '' : '<p class="n-brut">Libellé de ta banque : ' + b.esc(o.libelle) + '</p>')
    });
  };
  /* ---------- une somme à payer : où elle en est, dit d'un geste ----------
     Ta banque la montre : la page la barre toute seule. Payée autrement, annulée ou déplacée : toi seul le sais. */
  let DUE = null;
  const boutonsDue = (retard) =>
    '<h3>Où en est cette somme ?</h3><div id="due-choix"><p class="n-note">' +
    (retard
      ? 'Elle reste comptée tant que ta banque ne la montre pas.'
      : 'Dès que ta banque la montre, je la barre toute seule. Sinon, dis-le-moi :') +
    '</p><div class="d-boutons">' +
    [
      ['compte', 'Payée avec mon compte'],
      retard ? ['vu', 'Déjà sur mon relevé'] : null,
      ['autre', 'Payée autrement'],
      ['date', 'Changer la date'],
      ['annule', 'Je ne la dois plus']
    ]
      .filter(Boolean)
      .map(([k, t]) => '<button type="button" class="d-bt" data-act="due-dire" data-k="' + k + '">' + t + '</button>')
      .join('') +
    '</div></div><div id="due-suite" aria-live="polite"></div>';
  // dans quel poste va cette somme : un projet nommé, l'enveloppe du même montant, sinon ce que devine le trieur
  function posteDue(e) {
    if (e.type === 'dette') return 'Remboursement';
    const b = B(),
      t = NEO.plat((e.objet || '') + ' ' + (e.beneficiaire || '')),
      M = NEO.M,
      projet = b.PROJETS.find((p) => t.includes(NEO.plat(p))),
      env = (M.D.enveloppes || []).find((x) => x.type === 'fixe' && Math.abs(b.n(x.budget) - b.n(e.montant)) < 0.01);
    if (e.categorie || projet || env) return e.categorie || projet || env.categorie;
    return NEO.deviner ? NEO.deviner(t.split(' '), b.n(e.montant), M.today).cat : 'À identifier';
  }
  function direDue(k) {
    const b = B(),
      M = NEO.M,
      {ec, prevu} = DUE || {},
      suite = $('due-suite'),
      choix = $('due-choix');
    if (!ec || !suite) return;
    const mt = b.n(ec.montant),
      dit = (texte, defaire) => {
        suite.innerHTML =
          '<p class="du-dit">' +
          texte +
          '</p>' +
          (defaire ? '<button type="button" class="n-lien" data-act="due-dire" data-k="retour">Annuler ce geste</button>' : '');
        choix.hidden = k !== 'retour';
        const f = suite.querySelector('button');
        if (f) f.focus({preventScroll: true});
        suite.scrollIntoView({block: 'nearest'});
      },
      part = (type, d, texte, defaire) => {
        dit(texte, defaire);
        return b.envoyer(type, d).then((r) => {
          if (!r.ok) b.toast(b.bilanEnvoi(r, ''));
          return r;
        });
      };
    if (k === 'date') {
      suite.innerHTML =
        '<label class="du-date">Nouvelle date <input type="date" id="due-date" min="' +
        M.today +
        '" value="' +
        (prevu > M.today ? prevu : b.addDays(M.today, 1)) +
        '"></label><div class="d-boutons"><button type="button" class="d-bt fort" data-act="due-dire" data-k="date-ok">Enregistrer</button></div>';
      suite.scrollIntoView({block: 'nearest'});
      suite.querySelector('input').focus({preventScroll: true});
    } else if (k === 'date-ok') {
      const v = ($('due-date') || {}).value || '';
      if (!/^\d{4}-\d\d-\d\d$/.test(v) || v < M.today) return b.toast('Choisis une date à venir.');
      DUE.avant = prevu;
      DUE.prevu = v;
      part('echeance', {id: ec.id, date: v}, "C'est noté : je l'attends le " + b.fjj(v) + '.', 1);
    } else if (k === 'compte') {
      const jour = prevu <= M.today && b.diffDays(prevu, M.today) <= 3 ? prevu : M.today,
        poste = posteDue(ec);
      part(
        'depense',
        {
          montant: mt,
          date: jour,
          libelle:
            ec.type === 'dette'
              ? 'Virement à ' + ec.beneficiaire
              : [ec.beneficiaire, String(ec.objet || '').replace(/\s*\([^)]*\)/g, '')].filter(Boolean).join(' : '),
          categorie: poste
        },
        "C'est noté : " +
          P(mt) +
          ' partis de ton compte le ' +
          b.fj(jour) +
          ', rangés en ' +
          b.esc(poste) +
          ". Quand ta banque les montrera, je ne les compterai pas deux fois. Pour l'annuler, touche-la dans « Tes dernières opérations »."
      );
    } else if (k === 'retour') {
      dit("C'est remis comme avant.");
      b.envoyer('echeance', DUE.avant ? {id: ec.id, date: DUE.avant} : {id: ec.id, statut: 'à payer'});
      DUE.prevu = DUE.avant || prevu;
      DUE.avant = null;
    } else
      part(
        'echeance',
        {id: ec.id, statut: k === 'annule' ? 'annulé' : 'payé', par: k === 'vu' ? 'compte' : k === 'autre' ? 'autre' : '', le: M.today},
        {
          vu: "C'est noté : déjà passée sur ton compte. Je ne la compte plus dans ce que tu dois payer.",
          autre: "C'est noté : payée autrement. Elle ne touchera pas ton compte.",
          annule: "C'est noté : tu ne la dois plus. Je l'enlève de tes prévisions."
        }[k],
        1
      );
  }
  // le jour de ce que tu paies, quand il est connu : un départ, une séance
  const jourMeme = (ec) => {
    const b = B(),
      x = ec && NEO.contrats ? NEO.contrats.evenements().find((y) => y.e.id === ec.id) : null;
    return x
      ? '<p>' +
          b.esc(x.nom.charAt(0).toUpperCase() + x.nom.slice(1)) +
          ' : <b>' +
          b.fjj(x.date) +
          ' ' +
          x.date.slice(0, 4) +
          '</b>, ' +
          dansJ(b.diffDays(NEO.M.today, x.date)) +
          '.' +
          (x.note ? ' ' + b.esc(x.note) : '') +
          '</p>'
      : '';
  };
  NEO.ficheEcheance = (o, i) => {
    const b = B(),
      T = NEO.T,
      paye = o.type === 'paye',
      ec = o.e || null,
      d = T.date(i);
    DUE = ec ? {ec, prevu: o.prevu || d} : null;
    NEO.feuille({
      titre: b.esc(String(o.label).replace(/\s*\([^)]*\)/g, '')),
      epingle: ec && i >= T.auj ? {k: 'due', v: ec.id || ec.objet} : null,
      html:
        '<p class="n-gros">' +
        P(paye ? -o.montant : -Math.abs(o.montant), {signe: paye}) +
        '</p><p class="n-note">' +
        (o.retard
          ? o.note.replace(/^./, (c) => c.toUpperCase()) + '. Je la compte pour demain.'
          : b.fjj(d) + ' ' + d.slice(0, 4) + ', ' + dansJ(i - T.auj)) +
        '</p>' +
        cles([
          ['Ton compte après', P(T.A[i], {rond: i > T.paye + 190}), 'si tu tiens tes enveloppes'],
          ['À ton rythme actuel', P(T.Bas[i], {rond: i > T.paye + 190}), '', T.Bas[i] < 0 ? 'n-alerte' : '']
        ]) +
        '<p>' +
        (paye
          ? o.sure
            ? "Montant calculé depuis ton contrat d'apprentissage."
            : 'Montant supposé : il dépend de ton prochain contrat.'
          : o.e
            ? b.esc(o.e.objet || '') + (o.e.beneficiaire ? '. Pour ' + b.esc(o.e.beneficiaire) + '.' : '')
            : 'Prélèvement qui revient chaque mois, vu sur tes relevés.') +
        '</p>' +
        jourMeme(ec) +
        '<button type="button" class="n-lien" data-act="jour" data-j="' +
        d +
        '">Aller à ce jour</button>' +
        (ec && ec.id && !paye && i > T.auj ? boutonsDue(o.retard) : '')
    });
  };
  NEO.ficheAbonnement = (r) => {
    const b = B(),
      T = NEO.T,
      M = NEO.M,
      L = M.ops.filter((o) => o.cat === r.cat && o.montant < 0 && Math.abs(-o.montant - r.montant) <= Math.max(1.2, r.montant * 0.16)),
      tot = b.sum(L, (o) => -o.montant);
    let pr = null;
    for (let i = T.auj + 1; i < T.auj + 62 && !pr; i++)
      (T.obl[i] || []).forEach((o) => {
        if (!pr && o.cat === r.cat && Math.abs(o.montant - r.montant) < Math.max(1.2, r.montant * 0.16)) pr = i;
      });
    NEO.feuille({
      titre: b.esc(r.libelle),
      html:
        '<p class="n-gros">' +
        P(r.montant) +
        '<small> par mois</small></p>' +
        cles([
          ['Par an', P(r.montant * 12, {rond: 1}), ''],
          ['Déjà payé', P(tot, {rond: 1}), L.length ? b.plural(L.length, 'fois', 'fois') + ' depuis ' + b.fml(L[0].date.slice(0, 7)) : ''],
          [
            'Ce mois-ci',
            r.statut === 'payé' ? 'Payé' : r.statut === 'attendu' ? 'Attendu' : r.statut === 'imminent' ? 'Pas encore passé' : 'Pas vu',
            r.paid ? 'le ' + b.fj(r.paid.date) : r.expected ? 'attendu le ' + b.fj(r.expected) : '',
            r.statut === 'pas vu' ? 'n-alerte' : ''
          ],
          ['Prochain', pr ? b.fj(T.date(pr)) : '—', pr ? dansJ(pr - T.auj) : '']
        ]) +
        (r.statut === 'pas vu'
          ? "<p>Il aurait dû passer et je ne l'ai pas vu sur ton compte ce mois-ci. Soit il a changé de date ou de montant, soit il n'existe plus.</p>"
          : '') +
        (r.paid && r.paid.note ? '<p>' + b.esc(r.paid.note) + '</p>' : '') +
        (L.length
          ? '<h3>Chaque paiement</h3><div class="n-liste">' +
            L.slice(-8)
              .reverse()
              .map((o) => ligneOp(o, {date: 1}))
              .join('') +
            '</div>'
          : '')
    });
  };
  NEO.fichePoste = (cat, mois) => {
    const b = B(),
      M = NEO.M,
      m = mois || M.cur,
      e = (M.D.enveloppes || []).find((x) => x.categorie === cat),
      L = M.ops
        .filter((o) => o.cat === cat && o.mois === m && vraie(o))
        .slice()
        .reverse(),
      ms = [];
    let k = m;
    for (let j = 0; j < 12; j++) {
      ms.unshift(k);
      k = b.prevM(k);
    }
    const V = ms.map((x) => Math.max(0, (M.stat[x] && M.stat[x].cat[cat]) || 0)),
      mx = Math.max(...V, e ? b.n(e.budget) : 0, 1),
      med = NEO.habituel(M, m, (x) => Math.max(0, (M.stat[x] && M.stat[x].cat[cat]) || 0)),
      d = V[11];
    NEO.feuille({
      id: 'poste-' + cat,
      titre: b.esc(cat),
      epingle: {k: 'q', q: cat + ' ce mois-ci'},
      html:
        '<p class="n-gros">' +
        P(d) +
        '<small> en ' +
        b.fml(m) +
        '</small></p><div class="n-colonnes" role="img" aria-label="Douze derniers mois">' +
        ms
          .map(
            (x, j) =>
              '<button type="button" data-act="poste" data-c="' +
              b.esc(cat) +
              '" data-m="' +
              x +
              '" class="' +
              (x === m ? 'on' : '') +
              '"><i style="height:' +
              ((V[j] / mx) * 100).toFixed(1) +
              '%"></i><span>' +
              b.MOIS[+x.slice(5) - 1].slice(0, 1).toUpperCase() +
              '</span></button>'
          )
          .join('') +
        (e ? '<u style="bottom:calc(' + (b.n(e.budget) / mx).toFixed(4) + ' * (100% - 22px) + 22px)"></u>' : '') +
        (NEO.reperesMois ? NEO.reperesMois(ms.map((x) => ({m: x}))) : '') +
        '</div>' +
        cles([
          e
            ? [
                'Enveloppe',
                P(b.n(e.budget)),
                d > b.n(e.budget) ? P(d - b.n(e.budget)) + ' en trop' : 'reste ' + P(b.n(e.budget) - d),
                d > b.n(e.budget) ? 'n-alerte' : ''
              ]
            : null,
          med >= 1 && (!e || (med > b.n(e.budget) * 0.5 && med < b.n(e.budget) * 2))
            ? ['Ton mois habituel', P(med, {rond: 1}), "le mois du milieu sur les 6 d'avant"]
            : null,
          [
            'Sur 12 mois',
            P(
              b.sum(V, (x) => x),
              {rond: 1}
            ),
            b.plural(V.filter((x) => x > 0).length, 'mois', 'mois') + ' avec dépense'
          ]
        ]) +
        (L.length
          ? '<h3>' +
            b.plural(L.length, 'opération') +
            '</h3><div class="n-liste">' +
            L.map((o) => ligneOp(o, {date: 1})).join('') +
            '</div>'
          : '<p class="n-vide">Rien dans ce poste en ' + b.fml(m) + '.</p>')
    });
  };
  NEO.ficheDette = (k) => {
    const b = B(),
      T = NEO.T,
      x = NEO.M.dettes.list[k];
    NEO.feuille({
      titre: b.esc(x.nom),
      epingle: x.reste > 0 ? {k: 'dette', v: x.nom} : null,
      html:
        '<p class="n-gros">' +
        (x.reste > 0 ? P(x.reste) + '<small> à rendre</small>' : 'Soldé') +
        '</p>' +
        (x.prochaines && x.prochaines.length
          ? '<h3>À venir</h3><div class="n-liste">' +
            x.prochaines
              .map((e) => {
                const d = String(e.date).slice(0, 10),
                  i = Math.max(T.auj + 1, T.idx(d)),
                  o = (T.obl[i] || []).find((y) => y.e === e);
                return NEO.ligne(b.fj(d) + ' ' + d.slice(0, 4), P(b.n(e.montant)), {
                  puce: '#c9adff',
                  sous: b.esc(e.objet || '') + ', ' + (d > NEO.M.today ? dansJ(i - T.auj) : 'pas encore passé'),
                  act: o ? 'due' : 'jour',
                  data: o ? ' data-r="' + ref({o, i}) + '"' : ' data-j="' + d + '"'
                });
              })
              .join('') +
            '</div>'
          : '') +
        ((x.faits && x.faits.length) || x.autrement.length
          ? '<h3>Déjà rendu</h3><div class="n-liste">' +
            (x.faits || []).map((o) => ligneOp(o, {date: 1})).join('') +
            x.autrement
              .map((e) =>
                NEO.ligne(b.esc(e.objet || x.nom), P(b.n(e.montant)), {
                  puce: '#46f0d2',
                  sous: 'sans passer par ton compte' + (e.paye_le ? ', noté le ' + b.fj(e.paye_le) : '')
                })
              )
              .join('') +
            '</div>'
          : '')
    });
  };
  // le deuxième moteur : tant qu'il n'a pas fini, la ligne le dit
  function deuxMoteurs() {
    const V = NEO.verdict,
      J = V.pret() ? V.juger() : null,
      fini = V.pret();
    const mot = J ? (J.ko ? V.texte(J) : "d'accord") : fini ? 'en panne' : 'il compte…',
      puce = J && !J.ko ? '#46f0d2' : J ? '#ff7a66' : '#ffd36a';
    return NEO.ligne('Deuxième moteur', mot, {
      puce,
      sous: J ? V.nf(J.n) + " chiffres de la page refaits d'une autre façon" : "il refait chaque chiffre de la page d'une autre façon",
      act: 'verdict'
    });
  }
  const duree = (ms) => {
    const h = Math.round(ms / 36e5);
    return h < 1
      ? B().plural(Math.max(1, Math.round(ms / 6e4)), 'minute')
      : h < 48
        ? B().plural(h, 'heure')
        : B().plural(Math.round(h / 24), 'jour');
  };
  NEO.fraicheur = () => {
    const b = B(),
      M = NEO.M,
      i = NEO.info,
      g = M.D.generated_at ? new Date(M.D.generated_at) : null,
      h = (d) =>
        d.toLocaleDateString('fr-FR', {weekday: 'long', day: 'numeric', month: 'long', timeZone: b.TZ}).replace(/ 1 /, ' 1er ') +
        ' à ' +
        b.quelleHeure(d),
      A = M.audit,
      bq = b.BANQ && b.BANQ.etat,
      vieilles = g && Date.now() - g > 26 * 3600e3, // ton agent passe toutes les heures : plus d'un jour, il est arrêté
      jour = (d) => b.plural(d, 'jour'),
      lu = M.lues.reste.length + M.lues.reconnues.length,
      reponse = M.vieux
        ? [
            "Non, pas aujourd'hui.",
            M.muet.replace(/^t/, 'T') +
              '. Tout ce que tu as dépensé depuis me manque. Ouvre ta banque, donne-moi ton solde, et je recale tout.'
          ]
        : i.arret
          ? ['À peu près.', "Un de mes calculs s'est arrêté sur tes dernières données : tu vois les chiffres d'avant."]
          : i.horsLigne || vieilles
            ? ['À peu près.', 'Le dernier solde de ta banque est récent, mais ta page ne se met plus à jour toute seule.']
            : A && !A.explique
              ? ['Presque.', 'Il y a un écart de ' + P(A.ecart) + " avec ta banque que je n'explique pas encore."]
              : [
                  'Oui.',
                  A
                    ? 'Tout est relu et retombe au centime sur le solde de ta banque.' +
                      (M.lues.sans ? ' Elle ne dit pas encore où sont partis ' + P(M.lues.sans) + ' : si tu le sais, dis-le.' : '')
                    : "J'attends un premier solde de ta banque pour tout vérifier au centime."
                ];
    NEO.feuille({
      titre: 'Peux-tu te fier à ces chiffres ?',
      html:
        '<p class="n-gros">' +
        reponse[0] +
        '</p><p>' +
        reponse[1] +
        '</p>' +
        (M.vieux
          ? '<div class="d-boutons"><button type="button" class="d-bt fort" data-act="ph-ouvrir" data-t="solde ">Donner mon solde</button></div>'
          : M.lues.sans
            ? '<div class="d-boutons"><button type="button" class="d-bt" data-act="lue-ouvrir">Dire ce que c\'était</button></div>'
            : '') +
        '<div class="n-liste">' +
        (i.defauts && !i.arret
          ? NEO.ligne('Un morceau de la page cassé', String(i.defauts), {
              puce: '#ffd36a',
              sous: "Pendant cette visite. C'est noté dans ton dépôt pour que Claude le corrige."
            })
          : '') +
        NEO.ligne('Tes données', i.arret ? "celles d'avant" : i.horsLigne ? 'gardées ici' : vieilles ? 'plus à jour' : 'à jour', {
          puce: i.arret || i.horsLigne || vieilles ? '#ff7a66' : '#46f0d2',
          sous:
            (g ? 'préparées ' + h(g) : '') +
            (i.arret ? ". J'ai noté le défaut dans ton dépôt pour que Claude le corrige. Je réessaie toutes les dix minutes." : '') +
            (i.horsLigne ? '. Ton dépôt ne répond pas : ' + b.esc(i.pourquoi) + '. Je réessaie chaque minute.' : '')
        }) +
        (i.heure
          ? NEO.ligne("L'heure de cet appareil", 'fausse', {
              puce: '#ffd36a',
              sous:
                'Il ' +
                (i.heure > 0 ? 'retarde' : 'avance') +
                ' de ' +
                duree(Math.abs(i.heure)) +
                ' : je compte avec celle de GitHub. Règle-le quand tu peux.'
            })
          : '') +
        NEO.ligne('Contrôle au centime', A && A.explique ? 'juste' : A ? 'écart ' + P(A.ecart) : '—', {
          puce: A && A.explique ? '#46f0d2' : '#ffd36a',
          sous: A
            ? b.plural(A.nb, 'opération') +
              ' recalculées depuis ' +
              b.fml(A.baseMois) +
              (lu ? ', dont ' + b.plural(lu, 'somme lue', 'sommes lues') + ' dans ton solde en attendant le détail' : '') +
              (A.ecart ? ', écart de ' + P(A.ecart) + ' expliqué par des paiements pas encore débités' : '')
            : ''
        }) +
        (NEO.verdict ? '<div id="n-deux">' + deuxMoteurs() + '</div>' : '') +
        NEO.ligne('Dernier solde de ta banque', A ? P(A.banque) : '—', {
          puce: M.vieux ? '#ff7a66' : '#7cc4ff',
          sous: A ? 'du ' + b.fj(String(A.date).slice(0, 10)) + (M.vieux ? ', il y a ' + jour(M.sansNouvelles) : '') : ''
        }) +
        NEO.ligne('Banque en direct', bq && bq.etat === 'ok' ? 'branchée' : 'à brancher', {
          puce: bq && bq.etat === 'ok' ? '#46f0d2' : '#ffd36a',
          sous: bq && bq.etat === 'ok' ? '' : 'en attendant, je lis les alertes de ta banque dans tes mails',
          act: 'dossier',
          data: ' data-v="agent" data-ancre="p6-banque"'
        }) +
        '</div><button type="button" class="n-lien" data-act="dossier" data-v="accueil" data-ancre="fiab">Voir tous les contrôles</button>',
      apres: () => {
        if (!NEO.verdict || NEO.verdict.pret()) return;
        setTimeout(() => {
          NEO.verdict.juger();
          const z = document.getElementById('n-deux');
          if (z) z.innerHTML = deuxMoteurs();
        }, 350);
      }
    });
  };
  Object.assign(NEO.ACTES, {
    'due-dire': (b) => direDue(b.dataset.k),
    'due-ouvrir': (z) => {
      const T = NEO.T,
        u = B()
          .dues(NEO.M)
          .find((x) => (x.e.id || x.e.objet) === z.dataset.id),
        i = u ? T.idx(u.d) : 0,
        o = u && (T.obl[i] || []).find((y) => y.e === u.e);
      if (o) NEO.ficheEcheance(o, i);
      else B().toast("C'est déjà réglé.");
    },
    frais: () => NEO.fraicheur(),
    op: (b) => NEO.ficheOperation(REFS[+b.dataset.r]),
    due: (b) => {
      const x = REFS[+b.dataset.r];
      NEO.ficheEcheance(x.o, x.i);
    },
    poste: (b) => NEO.fichePoste(b.dataset.c, b.dataset.m),
    dette: (b) => NEO.ficheDette(+b.dataset.k)
  });
  Object.assign(NEO, {ligneOp, ligneDue, cles, memes, vraie, dansJ, ref, REFS: () => REFS, recette});
  NEO.ENTREES = Object.assign(NEO.ENTREES || {}, {
    explorer: (M) => ({
      titre: 'Explorer',
      phrase: B().n(M.ops.length).toLocaleString('fr-FR') + ' opérations depuis ' + B().fml(M.months[0]) + '. Chacune se retrouve ici.'
    }),
    futur: (M, T) => ({
      titre: 'Futur',
      phrase:
        'Fin 2034 : ' +
        P(T.A[T.N - 1], {rond: 1}) +
        ' si tu tiens tes enveloppes, ' +
        P(T.Bas[T.N - 1], {rond: 1}) +
        ' à ton rythme actuel.'
    }),
    gagner: () => ({titre: 'Gagner', phrase: 'Tout ce qui peut te rapporter, trié par argent en jeu.'}),
    agent: () => ({titre: 'Agent', phrase: "Ce qu'il fait pour toi, ce qu'il attend de toi."})
  });
})();
