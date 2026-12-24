'use strict';
/* Mettre de côté pour quelque chose : « combien je dois mettre de côté par mois pour avoir 500 € en juin ? »,
   « combien de temps pour économiser 200 € ? », « en mettant 50 € de côté par mois, j'ai 500 € quand ? ».
   Une division, puis la vraie question : ton compte le supporte-t-il d'ici là ?
   Et l'autre question de fond, « quand est-ce que ça ira mieux ? » : le jour où ton compte ne repasse plus sous zéro,
   les étapes qui te desserrent avant, et ce qu'il faudrait pour y être tout de suite. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    B = () => window.BUDGET,
    M = () => NEO.M,
    P = (v, o) => NEO.prix(v, o),
    P0 = (v) => NEO.prix(v, {rond: 1}),
    e = (s) => B().esc(s),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  if (!NEO || !C) return;
  const JM = 30.4375,
    U = {jour: 1, semaine: 7, mois: JM, an: 365.25},
    UNE = {jour: 'jour', semaine: 'semaine', mois: 'mois', an: 'an'},
    cadre = (o) =>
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
          sens: null,
          m: 'viser'
        },
        o
      ),
    vers = (c, o) => cadre(Object.assign({q: c.q, s0: c.s0, prix: c.prix, le: c.le, u: c.u, s: c.s, quand: c.quand}, o)),
    // 2,50 € s'écrit 2,50 €, 95 € s'écrit 95 €
    PX = (v) => (Math.abs(v - Math.round(v)) < 0.005 ? P0(v) : P(v));

  /* ---------- 1. comprendre ---------- */
  const DE_COTE = / (?:de cote|economis\w*|epargn\w*) /,
    METTRE = '(?:mettre|mette|mets|met|mettrais|mettrai|garder|garde|economiser|economise|epargner|epargne|placer|verser)',
    SOMME = '(\\d+(?:\\.\\d+)?) euros?',
    PAR = new RegExp(' ' + SOMME + ' (?:de cote )?(?:par|chaque|tous les|toutes les) (jour|semaine|mois|an|annee)s?(?= )'),
    PAR2 = new RegExp(' (?:par|chaque|tous les|toutes les) (jour|semaine|mois|an|annee)s? (?:de cote )?' + SOMME + ' de cote(?= )'),
    DEJA = new RegExp(' (?:j ai deja|j ai|deja) (?:deja )?(?:mis )?(?:de cote )?' + SOMME + '(?: de cote)?(?= )'),
    TEMPS = / (?:combien de (?:temps|jours|semaines|mois)|dans combien|en combien|quand|a partir de quand|quelle date) /,
    unite = (w) => (/^an/.test(w) ? 'an' : w);
  // « quand est-ce que ça va s'arranger ? », « à partir de quand je peux souffler ? », « ça ira mieux un jour ? »
  const QUAND =
      / (?:quand|combien de (?:temps|mois|jours|semaines|annees)|dans combien|a quel moment|quel mois|quelle annee|un jour|bientot) /,
    ETRE = '(?:etre|serai|serais|suis|sera|sois|me sentir|me sentirai)',
    ZERO =
      '(?:sous zero|a zero|dans le rouge|a decouvert|en negatif|a sec|en galere|dans la galere|dans la merde|fauche\\w*|pauvre|a la ramasse|juste|serre\\w*)',
    MIEUX = new RegExp(
      ' (?:' +
        [
          '(?:ca|tout|la situation|mes finances|mon budget) (?:ira|va|irait)(?: (?:enfin|vraiment|un peu|aller))* mieux',
          'aller mieux',
          '(?:ce|ca) (?:sera|serait) (?:enfin |un peu )?(?:mieux|plus facile|moins dur|moins serre|fini|plus simple)',
          's (?:arrange\\w*|ameliore\\w*)',
          '(?:sors|sortirai|sortir|sorte) (?:enfin )?(?:du rouge|du decouvert|de la (?:galere|merde|misere|deche))',
          'm en (?:sors|sortir|sortirai|sortirais)',
          '(?:souffle|souffler|soufflerai|respire|respirer|respirerai)',
          ETRE +
            ' (?:enfin |vraiment |un peu |plus )*(?:bien|tranquille|a l aise|serein|sereine|stable|en securite|a l abri)(?! (?:paye|payee|remunere|loge|place|installe))',
          '(?:arreter|arreterai|arrete) (?:enfin )?de (?:compter|galerer|stresser|me priver|me serrer|m inquieter|flipper)',
          '(?:depenser|vivre|acheter) sans compter',
          'vivre (?:enfin )?(?:normalement|mieux|correctement|confortablement)',
          'fin de (?:la|cette|ma|mes) (?:galeres?|misere|deche|merde)',
          ETRE + ' plus (?:jamais )?' + ZERO,
          'galer\\w+ plus',
          'suis (?:dans la|en) (?:galere|merde)',
          '(?:arrete|arreter|arreterai|finir|finirai) (?:de |d )(?:passer|etre|finir|descendre)(?: \\w+){0,3} ' + ZERO,
          '(?:finis|finirai|finir|termine|terminer|terminerai) (?:tous )?(?:mes|les|le) (?:fins? de )?mois (?:enfin )?(?:dans le vert|en positif|tranquille|au dessus de zero|sans (?:etre |passer |aller )?(?:a decouvert|decouvert|sous zero|galerer))',
          'compte (?:remonte|remontera|va remonter|redevient positif|sera (?:enfin )?(?:positif|dans le vert)|(?:ne )?sera plus ' +
            ZERO +
            '|(?:ne )?(?:passe|passera|repasse|repassera|descend|descendra) plus ' +
            ZERO +
            ')',
          'serrer la ceinture',
          'bout du tunnel'
        ].join('|') +
        ')(?= )'
    );
  function mieux(s0, q) {
    const s = s0.replace(/ n (?=est |ai |aura )/g, ' ').replace(/ ne (?=\w)/g, ' ');
    if (!MIEUX.test(s) || / (?:depuis quand|depuis combien|hier|etait|allait|j allais|j etais) /.test(s)) return null;
    // « jusqu'à quand je suis tranquille ? » demande l'inverse : quand est-ce que ça se gâte
    if (
      / (?:jusqu a quand|combien de temps|quand) /.test(s) &&
      / jusqu a quand | (?:tenir|tiens|rester|reste) /.test(s) &&
      !/ (?:galere|merde|ceinture|priver|compter|decouvert|rouge|zero) /.test(s)
    )
      return null;
    if (
      !QUAND.test(s) &&
      !/^ (?:est ce que |alors |mais |et )?(?:ca|tout|la situation|mes finances|mon budget|mon compte) (?:va|vas|ira|irait|vont) (?:\w+ )?(?:mieux|aller mieux|s arranger|s ameliorer|remonter) /.test(
        s
      ) &&
      !/ bout du tunnel /.test(s)
    )
      return null;
    if (/ \d/.test(s) || C.periodes(s, M(), true).P.length) return null;
    return cadre({q, s0, m: 'mieux'});
  }
  // « et en 6 mois ? » : la date où il faut les avoir
  const NB = {un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6};
  function dansUn(c, q, s0, D) {
    const b = B(),
      n = NB[D[1]] || +D[1],
      j = M().today,
      u = D[2];
    let mo = M().cur;
    if (u === 'mois' || u === 'an') for (let i = 0; i < n * (u === 'an' ? 12 : 1); i++) mo = b.nextM(mo);
    const d = u === 'mois' || u === 'an' ? b.mdate(mo, +j.slice(8)) : b.addDays(j, n * U[u]);
    return n > 0 && d > j
      ? vers(c, {
          q,
          s0,
          le: {a: d, b: d, nom: 'dans ' + b.plural(n, u === 'mois' ? 'mois' : u, u === 'mois' ? 'mois' : undefined)},
          s: null,
          quand: 0
        })
      : null;
  }
  function lire(s0, q, prec) {
    const m = M();
    if (!m || !NEO.plusTard) return null;
    const mx = mieux(s0, q);
    if (mx) return mx;
    // « et par semaine ? », « et pour 1000 € ? », « et en août ? » : la même épargne, un détail changé
    if (prec && prec.m === 'viser') {
      if (!/^ (?:et|ou|sinon|plutot|avec|par|pour) /.test(s0) || / (?:si|je|mon|ma|mes) /.test(s0)) return null;
      const u = s0.match(/ (?:par|chaque) (jour|semaine|mois|an|annee) /),
        S = s0.match(PAR),
        v = !S && s0.match(new RegExp(' ' + SOMME + ' ')),
        D = s0.match(/ (?:en|dans|sur) (\d{1,2}|un|une|deux|trois|quatre|cinq|six) (jour|semaine|mois|an)s? /),
        r = !S && !v && !D && NEO.plusTard.date(s0);
      if (D) return dansUn(prec, q, s0, D);
      if (S) return vers(prec, {q, s0, s: {v: +S[1], u: unite(S[2])}, le: null, quand: 1});
      if (v) return vers(prec, {q, s0, prix: +v[1]});
      if (u) return vers(prec, {q, s0, u: unite(u[1]), s: null, quand: 0});
      return r && r.le ? vers(prec, {q, s0, le: r.le, s: null, quand: 0}) : null;
    }
    if (prec && /^ (?:et|ou|sinon) /.test(s0)) return null;
    const cote = DE_COTE.test(s0),
      temps = TEMPS.test(s0),
      combien = / combien /.test(s0) && !/ combien de (?:temps|jours|semaines|mois) /.test(s0);
    if (/ (?:j ai (?:deja )?(?:mis|reussi|economise|epargne)|j avais|avais je|ai je) /.test(s0.replace(DEJA, ' ')) || (!temps && !combien))
      return null;
    let t = s0,
      s = null;
    const S1 = t.match(PAR),
      S2 = !S1 && t.match(PAR2);
    if (S1 || S2) {
      s = S1 ? {v: +S1[1], u: unite(S1[2])} : {v: +S2[2], u: unite(S2[1])};
      t = t.replace(S1 ? S1[0] : S2[0], ' ');
    }
    const J = / (?:il me manque|manque|reste) /.test(t) ? null : t.match(DEJA),
      deja = J && new RegExp(SOMME).test(t.replace(J[0], ' ')) ? +J[1] : 0;
    if (deja) t = t.replace(J[0], ' ');
    const L = t.match(new RegExp(' ' + SOMME + '(?= )', 'g')) || [];
    // « mettre 500 de côté » : l'euro n'est pas toujours dit
    const nu = !L.length && cote && t.match(/ (\d{2,6}) de cote /),
      date = () => {
        const r = NEO.plusTard.date(t);
        return r && r.le && r.le.k !== 'paye' ? r.le : null;
      };
    // « si je mets 50 € de côté par mois, j'aurai combien en juin ? »
    if (!L.length && !nu && s && cote && combien && !temps) {
      const le = date();
      return le ? cadre({q, s0, prix: null, le, s, total: 1}) : null;
    }
    // « combien je dois mettre de côté pour les vacances ? » : il manque la somme
    if (
      !L.length &&
      !nu &&
      !s &&
      cote &&
      combien &&
      / (?:je dois|il faut|faut il|faudrait|faudra|je devrais|devrais je|dois je) .* pour (?!vivre|manger|la semaine|le mois|cette|ce |tenir|finir)/.test(
        t
      )
    )
      return cadre({q, s0, prix: null, le: date(), u: null, sans: 1});
    if (L.length !== 1 && !nu) return null;
    const v = L.length ? +L[0].match(/\d+(?:\.\d+)?/)[0] : +nu[1],
      par = t.match(/ (?:par|chaque|tous les|toutes les) (jour|semaine|mois|an|annee)s? /),
      but = / (?:pour|afin de|afin d|histoire de|histoire d|si je veux|je veux|je voudrais|j aimerais|il me faut) /.test(t);
    if (!(v > 0)) return null;
    // sans « de côté », il faut les deux bouts : « garder combien par mois pour avoir 500 € »
    if (!cote && !(combien && par && but && new RegExp(' ' + METTRE + ' ').test(t) && / avoir | acheter | payer /.test(t))) return null;
    if (combien && !temps && !but && !s) return null;
    if (/ (?:je peux|puis je|peux je|on peut) (?:me |m )?(?:depenser|acheter) /.test(t) && !cote) return null;
    const DU = !temps && t.match(/ (?:en|dans|sur|d ici) (\d{1,2}|un|une|deux|trois|quatre|cinq|six) (jour|semaine|mois|an)s? /),
      le = DU ? (dansUn(cadre({}), q, s0, DU) || {}).le : date();
    if (temps && le && !s && !combien) return null;
    return cadre({
      q,
      s0,
      prix: v,
      deja,
      le: demain(le, par, s0),
      s,
      u: par ? unite(par[1]) : null,
      quand: temps && !combien ? (/ (?:quand|quelle date|a partir de quand) /.test(s0) ? 2 : 1) : 0
    });
  }
  // « par mois pour avoir 1000 € en décembre », dit en décembre : c'est celui de l'an prochain
  function demain(le, par, s0) {
    if (!le || !par || unite(par[1]) !== 'mois' || / (?:ce mois|cette annee|d ici) /.test(s0)) return le;
    const m = M(),
      x = le.nom.match(/^((?:en|debut|fin|mi|à la fin|au début)[ -](?:de |d')?)([a-zéûî]+)(?: (\d{4}))?$/);
    if (!x || x[3] || le.a.slice(0, 7) > m.cur) return le;
    const an = +m.cur.slice(0, 4) + 1,
      dans = (d) => an + d.slice(4);
    return Object.assign({}, le, {a: dans(le.a), b: dans(le.b), nom: le.nom + ' ' + an});
  }

  /* ---------- 2. calculer ---------- */
  // le jour où il faut avoir la somme : le début de la période dite, ou sa fin si c'est elle qui est dite
  const jusqua = (le) => {
    const m = M();
    if (/^(?:fin |avant fin |d'ici fin |d'ici la fin )/.test(le.nom)) return le.b;
    return le.a > m.today ? le.a : /^(?:d'ici|avant|jusqu)/.test(le.nom) ? B().addDays(le.b, 1) : le.b;
  };
  // en gardant x € par jour jusqu'au jour j : ton compte tient-il, et avec combien par jour pour vivre ?
  function tient(x, d) {
    const m = M(),
      T = NEO.T,
      F = m.fdm;
    if (m.vieux || m.aveugle || m.payAttendue || !F || !F.scen[0]) return null;
    const fin = Math.min(T.N - 1, T.idx(d)),
      pj = F.scen[0].parJour;
    let y = 0,
      bas = Infinity;
    for (let i = T.auj + 1; i <= fin; i++) {
      const k = i - T.auj,
        w = T.A[i] - x * k;
      bas = Math.min(bas, w);
      y = Math.max(y, -w / k);
    }
    return {bas: B().r2(bas), vie: B().r2(pj - y), pj, hab: F.hab.parJour, env: F.scen[0].id === 'env'};
  }
  // un pas rond, qui ne prend pas plus du tiers de ce que tu dépenses
  const pas = (v) => {
    const F = M().fdm,
      pj = F && F.scen[0] ? Math.min(F.scen[0].parJour, F.parJour) : 0,
      L = [1, 2, 3, 4, 5, 6, 8, 10, 15, 20].filter((x) => x <= pj * 0.35);
    return {L, pj, s: L.find((x) => v / x <= 45) || L[L.length - 1] || 0};
  };
  const en = (parJour, u) => parJour * U[u],
    parU = (x, u) => PX(Math.ceil(x * 100 - 1e-6) / 100) + ' par ' + UNE[u],
    leJour = (d) => 'le ' + (B().diffDays(M().today, d) < 90 ? B().fjj(d) : B().fj(d) + ' ' + d.slice(0, 4));
  const vie = (z, dit) =>
    !z
      ? ''
      : z.bas >= 0
        ? (z.env ? 'En tenant tes enveloppes, ça passe' : 'Au rythme de ce mois, ça passe') +
          ' : au plus bas, il resterait ' +
          P0(z.bas) +
          ' sur ton compte ' +
          dit +
          '.'
        : z.vie > 0.5
          ? 'Pour que ton compte ne passe pas sous zéro ' +
            dit +
            ', il faudrait vivre avec ' +
            P(z.vie) +
            ' par jour, au lieu de ' +
            P(z.pj) +
            (z.env ? ' (tes enveloppes)' : '') +
            ' et ' +
            P(z.hab) +
            " d'habitude."
          : 'Ton compte ne peut pas suivre : même en ne payant que tes factures, il passerait sous zéro ' +
            dit +
            ". Il faut de l'argent en plus.";

  /* ---------- 3. répondre ---------- */
  C.REP.viser = (c) => {
    const b = B(),
      m = M(),
      v = b.r2((c.prix || 0) - (c.deja || 0)),
      suites = [],
      R = {gros: 0, ops: [], n: m.ops.length, prevu: true};
    if (c.sans)
      return Object.assign(R, {
        vide: true,
        phrase:
          'Dis-moi <b>la somme</b> que tu veux avoir' +
          (c.le ? ' ' + e(c.le.nom) : ', et pour quand') +
          ' : je te dis combien mettre par mois.',
        suites: [200, 500, 1000].map((x) => [b.eur0(x) + ' ?', vers(c, {prix: x, sans: 0})])
      });
    if (c.total) {
      const d = jusqua(c.le),
        k = Math.floor(b.diffDays(m.today, d) / U[c.s.u] + 0.05),
        t = b.r2(k * c.s.v);
      if (k < 1) return null;
      return Object.assign(R, {
        gros: t,
        phrase:
          '<b>' +
          PX(t) +
          '</b> de côté ' +
          e(c.le.nom) +
          ' : ' +
          PX(c.s.v) +
          ' par ' +
          UNE[c.s.u] +
          ', ' +
          b.plural(k, 'fois', 'fois') +
          '.',
        notes: [vie(tient(c.s.v / U[c.s.u], d), "d'ici là")].filter(Boolean),
        jour: d,
        suites: [
          ['Et ' + b.eur0(c.s.v * 2) + ' par ' + UNE[c.s.u] + ' ?', vers(c, {s: {v: c.s.v * 2, u: c.s.u}, total: 1})],
          ['Combien je peux mettre de côté ?', cadre({q: c.q, s0: c.s0, m: 'capacite'})]
        ]
      });
    }
    if (!(v > 0))
      return Object.assign(R, {
        gros: c.prix,
        court: 'déjà fait',
        phrase: 'Tu les as déjà : <b>' + P(c.deja) + '</b> pour ' + P(c.prix) + '.',
        suites
      });
    const pour = (c.deja ? 'les ' + PX(v) + ' qui manquent' : PX(v)) + '';
    const gagner = (d) => suites.push(['Combien je peux gagner ?', cadre({q: c.q, s0: c.s0, m: 'gagner'})]);
    // une date est dite : la somme, divisée par le temps qui reste
    if (c.le && !c.s) {
      let d = jusqua(c.le),
        nom = c.le.nom;
      const n = b.diffDays(m.today, d);
      if (n < 1) return null;
      const u = c.u && (c.u !== 'an' || n > 300) ? c.u : n >= 60 ? 'mois' : n >= 21 ? 'semaine' : 'jour',
        x = v / n,
        court = u !== 'jour' && n < U[u],
        z = tient(x, d);
      suites.push(
        [u === 'mois' ? 'Et par semaine ?' : 'Et par mois ?', vers(c, {u: u === 'mois' ? 'semaine' : 'mois'})],
        ['Et pour ' + b.eur0(c.prix * 2) + ' ?', vers(c, {prix: c.prix * 2, deja: 0})]
      );
      if (z && z.bas < 0) suites.push(['Combien de temps, sans me serrer ?', vers(c, {le: null, quand: 1})]);
      gagner();
      return Object.assign(R, {
        gros: b.r2(court ? v : en(x, u)),
        court: court ? b.eur0(v) + ' tout de suite' : undefined,
        phrase: court
          ? '<b>' +
            maj(PX(v)) +
            ' tout de suite</b> : ' +
            e(nom) +
            ", c'est dans " +
            b.plural(n, 'jour') +
            '. Soit ' +
            parU(x, 'jour') +
            '.'
          : '<b>' + parU(en(x, u), u) + '</b> pour avoir ' + pour + ' ' + e(nom) + (u === 'jour' ? '' : ', soit ' + parU(x, 'jour')) + '.',
        notes: [
          vie(z, "d'ici là"),
          d !== c.le.b && c.le.a > m.today ? 'Compté pour les avoir dès ' + leJour(d) + '.' : '',
          c.deja ? 'Tes ' + PX(c.deja) + ' déjà mis de côté sont comptés.' : ''
        ].filter(Boolean),
        jour: d,
        suites: suites.slice(0, 4)
      });
    }
    // une somme par semaine ou par mois est dite : le jour où tu y es
    if (c.s) {
      const x = c.s.v / U[c.s.u],
        k = Math.ceil(v / c.s.v - 1e-9),
        d =
          c.s.u === 'mois' || c.s.u === 'an'
            ? (() => {
                let mo = m.cur;
                for (let i = 0; i < k * (c.s.u === 'an' ? 12 : 1); i++) mo = b.nextM(mo);
                return b.mdate(mo, +m.today.slice(8));
              })()
            : b.addDays(m.today, Math.ceil(k * U[c.s.u])),
        z = tient(x, d);
      suites.push(['Et ' + b.eur0(c.s.v * 2) + ' par ' + UNE[c.s.u] + ' ?', vers(c, {s: {v: c.s.v * 2, u: c.s.u}})]);
      if (c.s.v >= 4) suites.push(['Et ' + b.eur0(c.s.v / 2) + ' par ' + UNE[c.s.u] + ' ?', vers(c, {s: {v: b.r2(c.s.v / 2), u: c.s.u}})]);
      gagner();
      return Object.assign(R, {
        gros: k,
        court: b.plural(k, UNE[c.s.u], {jour: 'jours', semaine: 'semaines', mois: 'mois', an: 'ans'}[c.s.u]),
        phrase:
          '<b>' +
          maj(leJour(d)) +
          '</b> : ' +
          PX(c.s.v) +
          ' par ' +
          UNE[c.s.u] +
          ', il en faut ' +
          b.plural(k, 'fois', 'fois') +
          ' pour avoir ' +
          pour +
          '.',
        notes: [vie(z, "d'ici là")].filter(Boolean),
        jour: d,
        suites
      });
    }
    // rien d'autre n'est dit : un pas que ton budget supporte
    const p = pas(v),
      u = c.u || 'jour';
    if (m.vieux || m.aveugle || m.payAttendue || !p.s) {
      const r = m.aveugle && C.sansVue ? C.sansVue(c) : null;
      return (
        r ||
        Object.assign(R, {
          gros: v,
          phrase: 'Dis-moi pour quand, ou combien tu peux mettre par mois, et je fais le compte.',
          suites: [['Dans trois mois ?', vers(c, {le: {a: b.addDays(m.today, 91), b: b.addDays(m.today, 91), nom: 'dans trois mois'}})]]
        })
      );
    }
    const n = Math.ceil(v / p.s - 1e-9),
      d = b.addDays(m.today, n),
      bout = (x) => b.addDays(m.today, Math.ceil(v / x - 1e-9)),
      vite = p.L.filter((x) => x > p.s).pop(),
      doux = p.L.filter((x) => x < p.s).pop(),
      t = m.traj,
      k = (() => {
        let i = t.A.length;
        while (i > 0 && t.A[i - 1] >= v) i--;
        return i < t.A.length ? i : -1;
      })();
    if (n > 1100) {
      // trop gros pour des petits pas : tes prévisions répondent mieux
      const A = C.REP.atteindre(cadre({q: c.q, s0: c.s0, m: 'atteindre', prix: c.prix}));
      A.notes = [
        'À ' + P0(p.s) + ' de côté par jour, le plus que ton budget supporte, il faudrait ' + Math.round(n / 365.25) + ' ans.'
      ].concat(A.notes || []);
      return A;
    }
    [vite, doux].forEach((x) => x && suites.push(['Et ' + b.eur0(x) + ' par jour ?', vers(c, {s: {v: x, u: 'jour'}, le: null})]));
    if (u !== 'mois') suites.push(['Et par mois ?', vers(c, {u: 'mois', quand: 0})]);
    gagner();
    return Object.assign(R, {
      gros: c.quand ? n : b.r2(en(p.s, u)),
      court: c.quand ? b.plural(n, 'jour') : undefined,
      phrase:
        (c.quand === 2
          ? '<b>' + maj(leJour(d)) + '</b>, en mettant ' + P0(p.s) + ' de côté par jour : dans ' + b.plural(n, 'jour')
          : c.quand
            ? '<b>' + b.plural(n, 'jour') + '</b>, en mettant ' + P0(p.s) + ' de côté par jour : tu les as ' + leJour(d)
            : '<b>' +
              (u === 'jour' ? P0(p.s) + ' par jour' : P0(en(p.s, u)) + ' par ' + UNE[u] + ', soit ' + P0(p.s) + ' par jour') +
              '</b>, et tu as ' +
              pour +
              ' ' +
              leJour(d)) +
        '. Tu dépenserais ' +
        P(b.r2(p.pj - p.s)) +
        ' par jour au lieu de ' +
        P(p.pj) +
        '.',
      notes: [
        (() => {
          const z = tient(p.s, d);
          return z && z.bas < 0 ? vie(z, "d'ici là") : '';
        })(),
        [
          vite ? 'Plus vite : ' + P0(vite) + ' par jour, ' + leJour(bout(vite)) : '',
          doux ? 'Plus doux : ' + P0(doux) + ' par jour, ' + leJour(bout(doux)) : ''
        ]
          .filter(Boolean)
          .join('. ') + (vite || doux ? '.' : ''),
        k >= 0
          ? 'Sans rien changer, ton compte garde ' + P0(v) + ' pour de bon à partir ' + b.deM(t.months[k]) + ', en tenant tes enveloppes.'
          : 'Sans rien changer, ton compte ne garde pas ' + P0(v) + ' pour de bon avant fin 2034.'
      ].filter(Boolean),
      jour: d,
      suites: suites.slice(0, 4)
    });
  };

  /* ---------- 4. quand ça ira mieux ---------- */
  // ce que tu rends à tes proches et ce que tu gagnes, mois par mois : les dates où ça se desserre
  function etapes(fin) {
    const b = B(),
      m = M(),
      T = NEO.T,
      t = m.traj,
      D = {},
      L = [];
    for (let i = T.auj + 1; i < T.N; i++)
      (T.obl[i] || []).forEach((o) => {
        if (o.type === 'dette') (D[T.date(i).slice(0, 7)] = D[T.date(i).slice(0, 7)] || []).push([T.date(i), Math.abs(o.montant)]);
      });
    const mois = Object.keys(D).sort(),
      tot = (x) => b.sum(D[x], (o) => o[1]);
    if (mois.length) {
      const der = D[mois[mois.length - 1]].slice(-1)[0][0],
        gros = mois.filter((x) => tot(x) >= 100).pop(),
        petit = gros && mois.find((x) => x > gros);
      if (petit && tot(petit) < tot(gros) / 2)
        L.push([
          D[gros].slice(-1)[0][0],
          'après le ' + leJour(D[gros].slice(-1)[0][0]).slice(3) + ', tu ne rends plus que ' + P0(tot(petit)) + ' par mois'
        ]);
      L.push([der, leJour(der) + ', tes dettes sont finies']);
    }
    for (let i = 1; i < t.months.length; i++) {
      const x = t.months[i],
        av = m.salaireMois(t.months[i - 1]),
        ap = m.salaireMois(x);
      if (ap - av >= 25 && x < fin && (!t.hireM || x < t.hireM))
        L.push([x + '-01', 'en ' + b.fml(x) + ', ta paye monte à environ ' + P0(ap) + ' par mois']);
    }
    return L.filter((x) => x[0] < fin + '-32').sort((x, y) => (x[0] < y[0] ? -1 : 1));
  }
  C.REP.mieux = (c) => {
    const b = B(),
      m = M(),
      T = NEO.T,
      t = m.traj,
      F = m.fdm;
    if (m.vieux || m.aveugle || m.payAttendue || !F || !F.scen[0]) return C.sansVue ? C.sansVue(c) : null;
    // le mois d'après le dernier jour sous zéro
    const libre = (V) => {
        let i = T.N - 1;
        while (i > T.auj && V[i] >= -0.005) i--;
        return i === T.auj ? (m.solde < 0 ? T.date(i + 1) : null) : i >= T.N - 1 ? '' : T.date(i + 1);
      },
      a = libre(T.A),
      h = libre(T.Bas),
      K = NEO.creux ? NEO.creux.phrase() : null,
      k = K && K.C,
      env = F.scen[0].id === 'env',
      tenu = env ? 'si tu tiens tes enveloppes' : 'au rythme de ce mois',
      mo = (d) => d.slice(0, 7),
      L = a ? etapes(mo(a)) : [],
      S = window.PISTES ? window.PISTES.liste(m, T).filter((p) => p.active && !p.fait && p.mois >= 1) : [],
      forte = k ? S.filter((p) => p.mois >= k.plus && p.cert >= 0.3).sort((x, y) => y.mois * y.cert - x.mois * x.cert)[0] : null,
      dep = m.D.sim && m.D.sim.depart ? m.D.sim.depart : (b.simDefaut(m) || {}).depart,
      loyer = (b.simDefaut(m) || {}).loyer,
      embauche = a && t.hireM && mo(a) === t.hireM;
    const phrase =
      a === null
        ? h === null
          ? '<b>Ça va déjà.</b> Ton compte ne passe jamais sous zéro ' +
            (env ? ', ni en tenant tes enveloppes, ni à ton rythme actuel' : "d'ici fin 2034") +
            '.'
          : '<b>Dès maintenant, ' +
            tenu +
            '</b> : ton compte ne passe plus sous zéro. À ton rythme actuel, ' +
            (h ? 'pas avant ' + b.fml(mo(h)) : 'pas avant fin 2034') +
            '.'
        : a === ''
          ? "<b>Pas avant fin 2034, comme c'est parti</b> : même en tenant tes enveloppes, ton compte repasse sous zéro jusque-là."
          : '<b>' +
            maj(b.fml(mo(a))) +
            ', pour de bon</b> : ' +
            (embauche ? "c'est ton embauche, et " : '') +
            'ton compte ne repasse plus sous zéro après, ' +
            tenu +
            '. À ton rythme actuel, ' +
            (h ? 'pas avant ' + b.fml(mo(h)) : 'pas avant fin 2034') +
            '.';
    return {
      gros: a ? T.idx(a) - T.auj : 0,
      court: a === null ? 'maintenant' : a ? maj(b.fml(mo(a))) : 'après 2034',
      phrase: phrase.replace(' ,', ','),
      notes: [
        k
          ? 'Tout de suite, avec <b>' +
            P0(k.plus) +
            ' de plus par mois</b> : plus aucun mois ne finirait sous zéro.' +
            (forte
              ? ' Ta piste « ' + e(forte.nom || forte.titre) + ' » vaut ' + P0(forte.mois) + ' par mois à elle seule, si elle marche.'
              : '')
          : '',
        L.length ? 'Avant, ça se desserre par étapes : ' + L.map((x) => x[1]).join(' ; ') + '.' : '',
        a && dep && loyer > 0 && dep < mo(a) ? 'Compté : ton départ en ' + b.fml(dep) + ', avec ' + P0(loyer) + ' de loyer par mois.' : '',
        embauche ? "L'embauche est une hypothèse : " + P0(m.salaireMois(t.hireM)) + " net par mois, rien n'est signé." : ''
      ].filter(Boolean),
      act: k ? ['Voir le creux à passer', 'creux', ''] : null,
      jour: a || null,
      suites: [
        k ? ['Combien je peux gagner ?', cadre({q: c.q, s0: c.s0, m: 'gagner'})] : null,
        a && dep && dep < mo(a) ? ['Et si je ne déménage pas ?', C.comprendre('et si je ne déménage pas ?')] : null,
        ['Mes dettes', cadre({q: c.q, s0: c.s0, m: 'dettes'})],
        ["Est-ce que je vais tenir d'ici la paye ?", cadre({q: c.q, s0: c.s0, m: 'tenir'})]
      ]
        .filter((x) => x && x[1])
        .slice(0, 4),
      ops: [],
      n: m.ops.length,
      prevu: true
    };
  };

  /* ---------- 5. le titre et les choix ---------- */
  const nom = (c) =>
      c.m === 'mieux'
        ? 'Quand ça ira mieux'
        : 'Mettre de côté' +
          (c.prix ? ' · ' + B().eur0(c.prix) : '') +
          (c.le && !c.s ? ' · ' + c.le.nom : c.s ? ' · ' + B().eur0(c.s.v) + ' par ' + UNE[c.s.u] : ''),
    compris = (c) =>
      c.m === 'mieux'
        ? [{r: 'm', nom: 'Quand ça ira mieux'}]
        : [
            {r: 'm', nom: c.prix ? 'Mettre ' + B().eur0(c.prix) + ' de côté' : 'Mettre de côté'},
            {r: 'u', nom: c.s ? B().eur0(c.s.v) + ' par ' + UNE[c.s.u] : c.u ? 'par ' + UNE[c.u] : 'à ton rythme'}
          ],
    choix = (c, x) =>
      c.m === 'mieux'
        ? []
        : x.r === 'm'
          ? [50, 100, 200, 500, 1000, 2000].map((v) => [B().eur0(v), vers(c, {prix: v, deja: 0, sans: 0, total: 0}), v === c.prix])
          : x.r === 'u'
            ? ['jour', 'semaine', 'mois'].map((u) => ['Par ' + UNE[u], vers(c, {u, s: null}), !c.s && c.u === u])
            : [];
  NEO.viser = {lire, sait: (c) => c.m === 'viser' || c.m === 'mieux', compris, choix, nom};
  NEO.mieux = NEO.viser;
})();
