'use strict';
/* La plongée : sous la surface, d'où vient chaque chiffre. Le jour choisi, la recette du chiffre du jour, ce qui part avant la paye, les enveloppes, les dettes.
   Et les fiches qui s'ouvrent quand on touche une bulle, une bouée ou un poisson. */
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
  // « Vito Ville — paquet de cigarettes » : le nom devant, la ville et la précision dessous, une seule fois chacune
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
    const q = parties(o);
    return NEO.ligne(
      B().esc(q.nom) + (NEO.neuves && NEO.neuves.has(o) ? '<i class="n-neuf">nouveau</i>' : ''),
      P(o.montant, {signe: o.montant > 0}),
      Object.assign(
        {
          puce: teinte(o),
          sous: B().esc(
            [
              o2 && o2.date ? B().fjs(o.date) + (o.date.slice(0, 4) !== NEO.M.today.slice(0, 4) ? ' ' + o.date.slice(0, 4) : '') : '',
              o.cat,
              q.ville,
              q.plus,
              (o2 && o2.etat) || ''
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
    if (i === T.auj) {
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
          : ['Prochain paiement', 'aucun', 'avant ta paye du ' + b.fj(M.payDate), '', '']
      ]);
    } else if (!E.futur) {
      h += cles([
        ['Sur ton compte', P(E.solde), dansJ(i - T.auj), '', 'jour:' + i],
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
          'sur ton compte',
          T.A[i] < 0 ? 'n-alerte' : '',
          'jour:' + i
        ],
        [
          pr ? b.esc(F.scen[1].nom).replace(/^./, (c) => c.toUpperCase()) : 'À ton rythme actuel',
          P(T.Bas[i], {rond: !pr}),
          'sur ton compte',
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
    if (!E.futur)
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
        (i < T.paye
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
        .filter((x) => x[1] >= 0 && x[1] <= T.auj && i <= T.auj);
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
    if (E.gros && !E.futur)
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
      sous: (date ? B().fj(NEO.T.date(i)) + ', ' : '') + dansJ(i - NEO.T.auj),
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
    if (L.length > 1) L.push({n: 'Vraiment sur ton compte', v: M.solde, t: 'tot'});
    if (F.tot) L.push({n: 'Déjà promis avant la paye', v: -F.tot, d: F.list.map((o) => ligneDue(o, NEO.T.idx(o.date), 1)).join('')});
    L.push({n: 'Libre', v: F.reste, t: 'tot', d: '<p>Ce que tu peux dépenser sans toucher à ce qui est promis.</p>'});
    return L;
  }
  NEO.module('maintenant', {
    id: 'recette',
    ordre: 20,
    haut: 380,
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
      return NEO.bloc(
        F.reste >= 0 ? "D'où vient " + P(F.parJour) + ' par jour' : 'Pourquoi il va te manquer ' + P(-F.reste),
        'Touche une ligne pour voir les opérations derrière.',
        '<ol class="n-recette">' +
          li +
          '</ol><p class="n-egal"><span>' +
          P(F.reste) +
          '</span><b>÷</b><span>' +
          b.plural(F.jours, 'jour') +
          '</span><b>=</b><strong>' +
          P(F.parJour) +
          '</strong></p>'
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
    haut: 300,
    rendre: (el, M, T) => {
      const b = B(),
        F = M.fdm;
      let s = M.solde;
      const L = F.list
        .slice()
        .sort((x, y) => (x.date < y.date ? -1 : 1))
        .map((o) => {
          const i = Math.max(T.auj + 1, T.idx(o.date));
          s -= o.montant;
          return '<li>' + ligneDue(o, i, 1, 'reste ' + P(s, {rond: 1})) + '</li>';
        })
        .join('');
      const S = F.scen;
      return NEO.bloc(
        "Jusqu'à la paye",
        b.plural(F.jours, 'jour') +
          '. ' +
          (F.list.length ? b.plural(F.list.length, 'paiement') + ' à venir, ' + P(F.tot) + ' en tout.' : 'Plus aucun paiement prévu.'),
        '<ol class="n-fil">' +
          L +
          '<li class="n-paye">' +
          NEO.ligne('Paye', P(M.salaireMois(M.payDate.slice(0, 7)), {signe: 1}), {
            puce: '#ffd36a',
            sous: b.fjj(M.payDate) + ', ' + dansJ(T.paye - T.auj),
            act: 'jour',
            data: ' data-j="' + M.payDate + '"'
          }) +
          '</li></ol><h3>Où tu arrives la veille</h3><div class="n-scen">' +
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
      el = M.day / b.dim(M.cur),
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
      return NEO.bloc(
        'Tes enveloppes de ' + b.MOISL[+M.cur.slice(5) - 1],
        (trop < 0.5
          ? 'Il reste ' + P(plein) + ' dedans pour ' + temps + '.'
          : (net >= 0
              ? 'En tout il reste ' + P(net) + ' pour ' + temps
              : 'En tout tu as dépassé de ' + P(-net) + (fin ? ', à ' + b.plural(fin, 'jour') + ' de la fin du mois' : '')) +
            ' : ' +
            P(plein) +
            ' dans les unes, ' +
            P(trop) +
            ' de trop dans les autres.') + " Le niveau de l'eau, c'est ce qui reste.",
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
                    sous: tard(x)
                      ? 'commence en ' + b.fml(String(x.e.debut))
                      : x.d > 0
                        ? 'payé ' + P(x.d) + ' ce mois-ci'
                        : 'pas vu ce mois-ci',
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
        E = (M.D.echeances || [])
          .filter((e) => e.type === 'dette' && e.statut !== 'payé')
          .map((e) => ({e, d: String(e.date).slice(0, 10), v: b.n(e.montant)}))
          .sort((x, y) => (x.d < y.d ? -1 : 1)),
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
                sous:
                  x.reste > 0
                    ? p
                      ? 'prochain : ' + P(b.n(p.montant)) + ' le ' + b.fj(String(p.date).slice(0, 10))
                      : ''
                    : P(x.rendu) + ' rendus',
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
  NEO.ficheOperation = (o) => {
    const b = B(),
      L = o.montant < 0 ? memes(o) : [],
      tot = b.sum(L, (x) => -x.montant),
      l = window.MARCHANDS ? window.MARCHANDS.lire(o.libelle) : {},
      m = L.map((x) => -x.montant);
    NEO.feuille({
      titre: b.esc(joli(o)),
      html:
        '<p class="n-gros">' +
        P(o.montant, {signe: o.montant > 0}) +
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
        (o.note ? '<p>' + b.esc(o.note) + '</p>' : '') +
        (L.length > 1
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
            ]) +
            '<h3>Les dernières fois</h3><div class="n-liste">' +
            L.slice(-6)
              .reverse()
              .map((x) => ligneOp(x, {date: 1}))
              .join('') +
            '</div>'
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
        '<div class="n-actions"><button type="button" class="ghost catbtn" data-id="' +
        b.esc(o.id || '') +
        '" data-l="' +
        b.esc(o.libelle) +
        '" data-d="' +
        b.esc(o.date) +
        '" data-m="' +
        o.montant +
        '" data-c="' +
        b.esc(o.cat) +
        '">Changer la catégorie</button></div><button type="button" class="n-lien" data-act="jour" data-j="' +
        o.date +
        '">Aller à ce jour</button><p class="n-brut">Libellé de ta banque : ' +
        b.esc(o.libelle) +
        '</p>'
    });
  };
  NEO.ficheEcheance = (o, i) => {
    const b = B(),
      T = NEO.T,
      paye = o.type === 'paye',
      d = T.date(i),
      ec = (NEO.M.D.echeances || []).find(
        (x) => String(x.date).slice(0, 10) === d && Math.abs(b.n(x.montant) - Math.abs(o.montant)) < 0.005
      );
    NEO.feuille({
      titre: b.esc(String(o.label).replace(/\s*\([^)]*\)/g, '')),
      epingle: ec && i >= T.auj ? {k: 'due', v: ec.id || ec.objet} : null,
      html:
        '<p class="n-gros">' +
        P(paye ? -o.montant : -Math.abs(o.montant), {signe: paye}) +
        '</p><p class="n-note">' +
        b.fjj(d) +
        ' ' +
        d.slice(0, 4) +
        ', ' +
        dansJ(i - T.auj) +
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
        '</p><button type="button" class="n-lien" data-act="jour" data-j="' +
        d +
        '">Aller à ce jour</button>'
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
            r.statut === 'payé' ? 'Payé' : r.statut === 'attendu' ? 'Attendu' : 'Pas vu',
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
              .map((e) =>
                NEO.ligne(b.fj(String(e.date).slice(0, 10)) + ' ' + String(e.date).slice(0, 4), P(b.n(e.montant)), {
                  puce: '#c9adff',
                  sous: b.esc(e.objet || '') + ', ' + dansJ(T.idx(String(e.date).slice(0, 10)) - T.auj),
                  act: 'jour',
                  data: ' data-j="' + String(e.date).slice(0, 10) + '"'
                })
              )
              .join('') +
            '</div>'
          : '') +
        (x.faits && x.faits.length
          ? '<h3>Déjà rendu</h3><div class="n-liste">' + x.faits.map((o) => ligneOp(o, {date: 1})).join('') + '</div>'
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
  NEO.fraicheur = () => {
    const b = B(),
      M = NEO.M,
      i = NEO.info,
      g = M.D.generated_at ? new Date(M.D.generated_at) : null,
      h = (d) =>
        d.toLocaleDateString('fr-FR', {weekday: 'long', day: 'numeric', month: 'long', timeZone: b.TZ}) +
        ' à ' +
        d.toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit', timeZone: b.TZ}).replace(':', ' h '),
      A = M.audit,
      bq = b.BANQ && b.BANQ.etat;
    NEO.feuille({
      titre: 'Peux-tu te fier à ces chiffres ?',
      html:
        '<div class="n-liste">' +
        NEO.ligne('Tes données', i.horsLigne ? 'gardées ici' : 'à jour', {
          puce: i.horsLigne ? '#ff7a66' : '#46f0d2',
          sous:
            (g ? 'préparées ' + h(g) : '') +
            (i.horsLigne ? '. Ton dépôt ne répond pas : ' + b.esc(i.pourquoi) + '. Je réessaie chaque minute.' : '')
        }) +
        NEO.ligne('Contrôle au centime', A && A.explique ? 'juste' : A ? 'écart ' + P(A.ecart) : '—', {
          puce: A && A.explique ? '#46f0d2' : '#ffd36a',
          sous: A
            ? b.plural(A.nb, 'opération') +
              ' recalculées depuis ' +
              b.fml(A.baseMois) +
              (A.ecart ? ', écart de ' + P(A.ecart) + ' expliqué par des paiements pas encore débités' : '')
            : ''
        }) +
        (NEO.verdict ? '<div id="n-deux">' + deuxMoteurs() + '</div>' : '') +
        NEO.ligne('Dernier solde de ta banque', A ? P(A.banque) : '—', {
          puce: '#7cc4ff',
          sous: A ? 'du ' + b.fj(String(A.date).slice(0, 10)) : ''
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
