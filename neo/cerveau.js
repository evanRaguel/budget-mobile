'use strict';
/* Le cerveau : comprend une question en français et y répond avec tes vrais chiffres, sur ton appareil, sans réseau.
   comprendre(question, cadre précédent) → cadre {m: mesure, per: [périodes], ents: [entités], min, max, wd, prix, par, txt…}
   repondre(cadre) → {phrase, notes, cles, graph, ops, suites, source}
   Une seule règle de compte : celle du moteur (NEO.bilan = M.stat). Ce qu'il ne comprend pas, il le dit. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    plat = NEO.plat;
  const NMOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'],
    ABR = {janv: 0, jan: 0, fevr: 1, fev: 1, avr: 3, juil: 6, sept: 8, sep: 8, oct: 9, nov: 10, dec: 11},
    NJ = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const RM =
      '(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|janv|jan|fevr|fev|avr|juil|sept|sep|oct|nov|dec)',
    RY = '(20[2-3]\\d)',
    im = (w) => (ABR[w] != null ? ABR[w] : NMOIS.indexOf(w)),
    p2 = (n) => String(n).padStart(2, '0');
  const NB = {
    un: 1,
    une: 1,
    deux: 2,
    trois: 3,
    quatre: 4,
    cinq: 5,
    six: 6,
    sept: 7,
    huit: 8,
    neuf: 9,
    dix: 10,
    onze: 11,
    douze: 12,
    quinze: 15,
    vingt: 20,
    trente: 30,
    quarante: 40,
    cinquante: 50,
    soixante: 60,
    cent: 100,
    mille: 1000
  };
  const SMS = {
    cb: 'combien',
    cmb: 'combien',
    cbn: 'combien',
    cbien: 'combien',
    combi: 'combien',
    jai: 'j ai',
    g: 'j ai',
    jav: 'j ai',
    koi: 'quoi',
    kel: 'quel',
    kels: 'quels',
    pk: 'pourquoi',
    pq: 'pourquoi',
    pkoi: 'pourquoi',
    prkoi: 'pourquoi',
    pourkoi: 'pourquoi',
    qd: 'quand',
    kan: 'quand',
    kand: 'quand',
    ajd: 'aujourd hui',
    ajrd: 'aujourd hui',
    auj: 'aujourd hui',
    mtn: 'maintenant',
    tt: 'tout',
    ds: 'dans',
    we: 'week end',
    wk: 'week end',
    weekend: 'week end',
    weekends: 'week end',
    dps: 'depuis',
    depuit: 'depuis',
    bcp: 'beaucoup',
    moi: 'mois',
    eur: 'euros',
    euro: 'euros',
    balles: 'euros',
    balle: 'euros',
    ya: 'il y a',
    yavait: 'il y avait',
    dernie: 'dernier',
    vir: 'virement',
    desc: 'decembre'
  };

  /* ---------- 1. une phrase propre ---------- */
  function norm(q) {
    let s =
      ' ' +
      String(q || '')
        .toLowerCase()
        .replace(/où/g, ' ouu ') +
      ' ';
    s = s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/œ/g, 'oe')
      .replace(/[\u00a0\u202f]/g, ' ');
    s = s
      .replace(/(^|[^\d])(20\d\d)-(\d\d)-(\d\d)(?!\d)/g, '$1 @$2x$3x$4 ')
      .replace(
        /(^|[^\d])(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/g,
        (m, a, d, mo, y) => a + ' @' + (y.length === 2 ? '20' + y : y) + 'x' + p2(mo) + 'x' + p2(d) + ' '
      )
      .replace(/(^|[^\d])(\d{1,2})\/(20\d\d)(?!\d)/g, (m, a, mo, y) => a + ' ' + (NMOIS[+mo - 1] || '') + ' ' + y + ' ')
      .replace(/(^|[^\d])(\d{1,2})\/(\d{1,2})(?!\d)/g, (m, a, d, mo) => (NMOIS[+mo - 1] ? a + ' ' + +d + ' ' + NMOIS[+mo - 1] + ' ' : m));
    s = s
      .replace(/(^|[^\d.,])(\d{1,3}) (\d{3})(?!\d)/g, '$1$2$3')
      .replace(/(\d+),(\d{1,2})(?!\d)/g, '$1.$2')
      .replace(/(\d+) ?(?:€|euros?\b|balles\b|e(?=\d)) ?(\d{2})(?!\d)/g, '$1.$2 euros')
      .replace(/(\d+(?:\.\d+)?) ?k(?: ?€| ?euros?)?(?![a-z])/g, (m, a) => Math.round(+a * 1000) + ' euros ')
      .replace(/€/g, ' euros ')
      .replace(/(\d)([a-z])/g, (m, a, b) => (b === 'e' && /1er|\de /.test(m) ? m : b === 'x' ? m : a + ' ' + b))
      .replace(/1 er\b/g, '1er')
      .replace(/>=?/g, ' plus de ')
      .replace(/<=?/g, ' moins de ');
    s = s
      .replace(/[^a-z0-9.@]+/g, ' ')
      .replace(/\.(?!\d)|(^|[^\d])\./g, '$1 ')
      .replace(/ (mac|mc) ?do(nalds?)?( s)? /g, ' mcdonald s ')
      .replace(/ week ?ends? /g, ' week end ')
      .replace(/ quelqu un /g, ' quelqu un ');
    let W = s
      .trim()
      .split(' ')
      .map((w, i, L) =>
        w === 'cb' && /^(par|en|ma|carte|paiement|paiements)$/.test(L[i - 1] || '')
          ? 'carte'
          : w === 'moi' && !/^(ce|le|du|par|au|chaque|mes|ces|dernier|\d+)$/.test(L[i - 1] || '')
            ? w
            : SMS[w] || w
      )
      .join(' ')
      .split(' ');
    W = W.join(' ')
      .replace(/\bjours? de (?:la )?semaine\b/g, 'joursemaine')
      .split(' ');
    W = W.map((w, i) =>
      NB[w] != null &&
      /^(jours?|semaines?|mois|ans?|annees?|euros|fois|derniers?|dernieres?|prochains?|prochaines?|plus)$/.test(W[i + 1] || '') &&
      !(/^une?$/.test(w) && /^(derniere?s?|fois|prochaine?s?|plus)$/.test(W[i + 1]))
        ? String(NB[w])
        : w
    );
    return ' ' + W.join(' ') + ' ';
  }

  /* ---------- 2. les périodes ---------- */
  function periodes(s, M, fut) {
    const b = B(),
      auj = M.today,
      cur = M.cur,
      P = [],
      fin = (m) => m + '-' + p2(b.dim(m)),
      plusM = (m, k) => {
        let x = m;
        for (let i = 0; i < Math.abs(k); i++) x = k > 0 ? b.nextM(x) : b.prevM(x);
        return x;
      },
      lundi = (d) => b.addDays(d, -((b.wd(d) + 6) % 7));
    const enM = (m) => {
        const n = b.MOISL[+m.slice(5) - 1];
        return 'en ' + n + ' ' + m.slice(0, 4);
      },
      le = (d) => 'le ' + b.fj(d) + ' ' + d.slice(0, 4);
    const mMois = (m) => ({a: m + '-01', b: fin(m), mois: true, un: true, nom: enM(m), futur: m > cur}),
      mAn = (y) => ({a: y + '-01-01', b: y + '-12-31', mois: true, an: true, nom: 'en ' + y, futur: String(y) > cur.slice(0, 4)}),
      mJour = (d, nom) => ({a: d, b: d, jour: true, nom: nom || le(d), futur: d > auj}),
      mPl = (x, y, nom, o) => Object.assign({a: x, b: y, nom, futur: y > auj && x > auj}, o || {});
    const mPm = (x, y, nom) => {
      if (x > y) {
        const t = x;
        x = y;
        y = t;
      }
      return x === y
        ? mMois(x)
        : {
            a: x + '-01',
            b: fin(y),
            mois: true,
            nom:
              nom ||
              'de ' +
                b.MOISL[+x.slice(5) - 1] +
                (x.slice(0, 4) !== y.slice(0, 4) ? ' ' + x.slice(0, 4) : '') +
                ' à ' +
                b.MOISL[+y.slice(5) - 1] +
                ' ' +
                y.slice(0, 4),
            futur: x > cur
          };
    };
    const proche =
      !fut && /\b(prelevements?|echeances?|a payer|solde|sur (?:mon|le) compte)\b/.test(s) && !/\b(j ai|a coute|etaient)\b/.test(s);
    const an = (k, y) => {
      if (y) return y + '-' + p2(k + 1);
      let m = cur.slice(0, 4) + '-' + p2(k + 1);
      if (proche) {
        const av = m <= cur ? m : plusM(m, -12),
          ap = plusM(av, 12),
          D = (x) => Math.abs((+x.slice(0, 4) - +cur.slice(0, 4)) * 12 + +x.slice(5) - +cur.slice(5));
        return D(ap) < D(av) ? ap : av;
      }
      if (fut) {
        if (m < cur) m = plusM(m, 12);
      } else if (m > cur) m = plusM(m, -12);
      return m;
    };
    const jr = (d, k, y) => {
        const m = an(k, y);
        return m + '-' + p2(Math.min(+d, b.dim(m)));
      },
      jm = (d) => {
        let m = cur;
        if (+d > +auj.slice(8) && !fut) m = b.prevM(m);
        else if (+d < +auj.slice(8) && fut) m = b.nextM(m);
        return m + '-' + p2(Math.min(+d, b.dim(m)));
      };
    const jourSem = (w, sens) => {
        const k = NJ.indexOf(w);
        let d = auj;
        do d = b.addDays(d, sens);
        while (b.wd(d) !== k);
        return d;
      },
      contrat = () => {
        let c = M.profil && M.profil.contrat;
        if (typeof c === 'string')
          try {
            c = JSON.parse(c);
          } catch (e) {
            c = null;
          }
        return c && c.debut ? String(c.debut).slice(0, 10) : null;
      };
    const tout = () => ({a: M.months[0] + '-01', b: auj, mois: true, tout: true, nom: 'depuis ' + b.fml(M.months[0])}),
      uni = (n, u) => (/^j/.test(u) ? [n, 'j'] : /^s/.test(u) ? [n * 7, 'j'] : /^m/.test(u) ? [n, 'm'] : [n * 12, 'm']);
    const der = (n, u, nom) => {
      const [k, t] = uni(+n, u);
      if (t === 'j')
        return mPl(
          b.addDays(auj, 1 - k),
          auj,
          nom || 'sur les ' + n + ' derniers ' + (/^s/.test(u) ? 'semaines' : 'jours').replace('derniers semaines', 'dernières semaines')
        );
      return Object.assign(
        mPm(
          plusM(cur, -(k - 1)),
          cur,
          nom ||
            (k === 12
              ? 'sur les 12 derniers mois'
              : /^a/.test(u)
                ? 'sur les ' + n + ' dernières années'
                : 'sur les ' + n + ' derniers mois')
        ),
        {glisse: true}
      );
    };
    const R = [
      [
        new RegExp(' (?:entre le|du|de|entre) @(\\S+) (?:et le|au|a|et) @(\\S+) '),
        (m) => {
          const x = m[1].replace(/x/g, '-'),
            y = m[2].replace(/x/g, '-');
          return mPl(x, y, 'du ' + b.fj(x) + ' ' + x.slice(0, 4) + ' au ' + b.fj(y) + ' ' + y.slice(0, 4));
        }
      ],
      [
        new RegExp(' (?:depuis|a partir du|apres) (?:le )?@(\\S+) '),
        (m) => {
          const x = m[1].replace(/x/g, '-');
          return mPl(x, auj, 'depuis ' + le(x));
        }
      ],
      [
        new RegExp(' (?:avant|jusqu au|jusqu a) (?:le )?@(\\S+) '),
        (m) => {
          const x = m[1].replace(/x/g, '-');
          return mPl(M.months[0] + '-01', b.addDays(x, -1), 'avant ' + le(x));
        }
      ],
      [/ (?:le |du |au )?@(\S+) /, (m) => mJour(m[1].replace(/x/g, '-'))],
      [
        new RegExp(
          ' (?:entre le|du|de|entre) (1er|\\d{1,2})(?: ' +
            RM +
            ')?(?: ' +
            RY +
            ')? (?:et le|au|a|et) (1er|\\d{1,2}) ' +
            RM +
            '(?: ' +
            RY +
            ')? '
        ),
        (m) => {
          const y = jr(parseInt(m[4], 10), im(m[5]), m[6]);
          let x = jr(parseInt(m[1], 10), im(m[2] || m[5]), m[3] || y.slice(0, 4));
          if (x > y) x = +x.slice(0, 4) - 1 + x.slice(4);
          return mPl(x, y, 'du ' + b.fj(x) + ' au ' + b.fj(y) + ' ' + y.slice(0, 4));
        }
      ],
      [
        new RegExp(' (?:entre|de|d|depuis) ' + RM + '(?: ' + RY + ')? (?:et|a|au|jusqu en|jusqu a) ' + RM + '(?: ' + RY + ')? '),
        (m) => {
          let y = an(im(m[3]), m[4]),
            x = p2(im(m[1]) + 1);
          x = m[2] ? m[2] + '-' + x : y.slice(0, 4) + '-' + x;
          if (x > y) x = plusM(x, -12);
          return Object.assign(mPm(x, y), {entre: / entre /.test(m[0])});
        }
      ],
      [
        new RegExp(' (?:depuis|a partir de|a partir du) (?:le )?(1er|\\d{1,2}) ' + RM + '(?: ' + RY + ')? '),
        (m) => {
          const x = jr(parseInt(m[1], 10), im(m[2]), m[3]);
          return mPl(x, auj, 'depuis ' + le(x));
        }
      ],
      [
        new RegExp(' (?:depuis|a partir de|a partir d) (?:debut |le debut de |le mois de |la fin de |fin )?' + RM + '(?: ' + RY + ')? '),
        (m) => {
          const x = an(im(m[1]), m[2]);
          return Object.assign(mPm(x, cur, 'depuis ' + b.fml(x)), {glisse: true});
        }
      ],
      [
        new RegExp(' (?:depuis|a partir de) (?:le debut de |debut |l annee )?' + RY + ' '),
        (m) => Object.assign(mPm(m[1] + '-01', cur, 'depuis janvier ' + m[1]), {glisse: true})
      ],
      [
        / depuis (?:le )?debut de (?:l |cette )?annee | depuis janvier /,
        () => Object.assign(mPm(cur.slice(0, 4) + '-01', cur, 'depuis janvier ' + cur.slice(0, 4)), {glisse: true})
      ],
      [/ depuis (?:le )?debut du mois /, () => mMois(cur)],
      [
        / depuis (?:que )?(?:j ai |je |mon |ma |le debut de )(?:commence |suis |mon |ma )?(?:en )?(?:salaire|contrat|travail|travaille|taf|boulot|bosse|apprentissage|alternance|embauche|premiere paye) /,
        () => {
          const c = contrat();
          return c ? mPl(c, auj, 'depuis ton contrat (' + b.fj(c) + ' ' + c.slice(0, 4) + ')') : null;
        }
      ],
      [
        / (?:depuis (?:toujours|le debut|tout le temps)|de tous les temps|toute ma vie|de toute ma vie|sur toute la periode|en tout et pour tout) /,
        tout
      ],
      [
        / (?:sur |pendant |durant |ces |les |mes |des |au cours des |sur les |dans les )*(\d+) (?:derniers|dernieres) (jours|semaines|mois|ans|annees) /,
        (m) => der(m[1], m[2])
      ],
      [
        / (?:sur |ces |les |sur les )*(\d+) (jours|semaines|mois|ans|annees) (?:derniers|dernieres|passes|passees|ecoules) /,
        (m) => der(m[1], m[2])
      ],
      [/ (?:depuis|sur|en) (\d+) (jours?|semaines?|mois|ans?|annees?) /, (m) => der(m[1], m[2])],
      [/ sur (?:l annee ecoulee|un an|1 an|douze mois) /, () => der(12, 'mois')],
      [/ (?:les|ces) derniers mois /, () => der(6, 'mois')],
      [/ (?:ces derniers jours|ces jours ci|recemment|dernierement) /, () => der(14, 'jours', 'sur les 14 derniers jours')],
      [
        / il y a (\d+) (jours?|semaines?|mois|ans?|annees?) /,
        (m) => {
          const [k, t] = uni(+m[1], m[2]);
          if (t === 'j') {
            const d = b.addDays(auj, -k);
            return Object.assign(mJour(d), {});
          }
          const mo = plusM(cur, -k),
            d = mo + '-' + p2(Math.min(+auj.slice(8), b.dim(mo)));
          return Object.assign(mMois(mo), {point: d});
        }
      ],
      [
        / dans (\d+) (jours?|semaines?|mois|ans?|annees?) /,
        (m) => {
          const [k, t] = uni(+m[1], m[2]);
          const mo = plusM(cur, t === 'j' ? 0 : k),
            d = t === 'j' ? b.addDays(auj, k) : mo + '-' + p2(Math.min(+auj.slice(8), b.dim(mo)));
          return mJour(d);
        }
      ],
      [/ avant hier /, () => mJour(b.addDays(auj, -2), 'avant-hier')],
      [/ (?:hier soir|hier) /, () => mJour(b.addDays(auj, -1), 'hier')],
      [/ apres demain /, () => mJour(b.addDays(auj, 2), 'après-demain')],
      [/ demain /, () => mJour(b.addDays(auj, 1), 'demain')],
      [/ (?:aujourd hui|ce jour|ce soir|ce matin|today) /, () => mJour(auj, "aujourd'hui")],
      [
        / (?:la )?(?:semaine (?:derniere|passee|precedente|d avant)|derniere semaine) /,
        () => {
          const l = b.addDays(lundi(auj), -7);
          return mPl(l, b.addDays(l, 6), 'la semaine dernière');
        }
      ],
      [
        / (?:la )?semaine prochaine /,
        () => {
          const l = b.addDays(lundi(auj), 7);
          return mPl(l, b.addDays(l, 6), 'la semaine prochaine');
        }
      ],
      [
        / (?:cette semaine|la semaine en cours|de la semaine) /,
        () => mPl(lundi(auj), fut ? b.addDays(lundi(auj), 6) : auj, 'cette semaine')
      ],
      [
        / (?:le |du )?(?:week end (?:dernier|passe)|dernier week end) /,
        () => {
          const l = lundi(auj),
            s0 = b.wd(auj) === 0 ? b.addDays(l, -2) : b.addDays(l, -2);
          return mPl(s0, b.addDays(s0, 1), 'le week-end dernier');
        }
      ],
      [
        / ce week end /,
        () => {
          const l = lundi(auj),
            w = b.wd(auj),
            s0 = b.addDays(l, w === 6 || w === 0 || fut ? 5 : -2);
          return mPl(s0, b.addDays(s0, 1), w === 6 || w === 0 || fut ? 'ce week-end' : 'le week-end dernier');
        }
      ],
      [/ (?:le |du |au )?(?:mois (?:dernier|passe|precedent|d avant)|dernier mois) /, () => mMois(b.prevM(cur))],
      [/ (?:le |du |au )?mois prochain /, () => mMois(b.nextM(cur))],
      [/ (?:fin du mois|fin de mois|fin de ce mois|la fin du mois) /, () => mJour(fin(cur), 'fin ' + b.fml(cur))],
      [/ (?:ce mois ci|ce mois|du mois en cours|le mois en cours|mois en cours|mois actuel|du mois) /, () => mMois(cur)],
      [
        / (?:l |de l |d l )?(?:annee (?:derniere|passee|precedente|d avant)|an (?:dernier|passe)|derniere annee) /,
        () => mAn(+cur.slice(0, 4) - 1)
      ],
      [/ (?:l |de l )?(?:annee prochaine|an prochain) /, () => mAn(+cur.slice(0, 4) + 1)],
      [/ (?:fin (?:de l |d )?annee|la fin de l annee) /, () => mJour(cur.slice(0, 4) + '-12-31', 'fin ' + cur.slice(0, 4))],
      [/ (?:cette annee|l annee en cours|de l annee|l annee) /, () => mAn(cur.slice(0, 4))],
      [
        new RegExp(' (?:a |pour |au )?noel(?: ' + RY + ')? '),
        (m) => {
          let y = m[1] || (auj.slice(5) >= '12-15' ? cur.slice(0, 4) : +cur.slice(0, 4) - (fut ? 0 : 1));
          return mPl(y + '-12-15', y + '-12-31', 'à Noël ' + y + ' (du 15 au 31 décembre)');
        }
      ],
      [
        new RegExp(
          ' (?:l |cet |en |de l |d |pendant l |durant l )?(ete|hiver|printemps|automne)(?: ' + RY + '| (dernier|derniere|passe))? '
        ),
        (m) => {
          if (m[1] === 'ete' && /^ ete $/.test(m[0]) && s.trim() !== 'ete') return null;
          const S = {
            ete: ['07', '08', "l'été"],
            printemps: ['04', '05', 'le printemps'],
            automne: ['10', '11', "l'automne"],
            hiver: ['01', '02', "l'hiver"]
          }[m[1]];
          let y = +(m[2] || cur.slice(0, 4));
          if (!m[2] && !fut && y + '-' + S[0] > cur) y--;
          const x = y + '-' + S[0],
            z = y + '-' + S[1];
          return Object.assign(mPm(x, z), {nom: S[2] + ' ' + y + ' (' + b.MOISL[+S[0] - 1] + ' et ' + b.MOISL[+S[1] - 1] + ')'});
        }
      ],
      [
        new RegExp(' (?:avant|jusqu en|jusqu a) ' + RM + '(?: ' + RY + ')? '),
        (m) => {
          const x = an(im(m[1]), m[2]),
            av = / avant /.test(m[0]);
          return mPm(M.months[0], av ? b.prevM(x) : x, (av ? 'avant ' : "jusqu'à ") + b.fml(x));
        }
      ],
      [
        new RegExp(' (?:avant|jusqu en) ' + RY + ' '),
        (m) =>
          mPm(
            M.months[0],
            / avant /.test(m[0]) ? +m[1] - 1 + '-12' : m[1] + '-12',
            (/ avant /.test(m[0]) ? 'avant ' : "jusqu'à fin ") + m[1]
          )
      ],
      [
        new RegExp(' apres ' + RM + '(?: ' + RY + ')? '),
        (m) => {
          const x = an(im(m[1]), m[2]);
          return mPm(b.nextM(x), cur, 'après ' + b.fml(x));
        }
      ],
      [
        new RegExp(' (?:le |du |au |pour le )?(1er|\\d{1,2}) ' + RM + '(?: ' + RY + ')? '),
        (m) => mJour(jr(parseInt(m[1], 10), im(m[2]), m[3]))
      ],
      [
        new RegExp(' (?:a la |la )?(debut|mi|fin) (?:de |d |du mois de )?' + RM + '(?: ' + RY + ')? '),
        (m) => {
          const x = an(im(m[2]), m[3]),
            z = b.dim(x),
            Q = {debut: [1, 10], mi: [11, 20], fin: [21, z]}[m[1]];
          return Object.assign(mPl(x + '-' + p2(Q[0]), x + '-' + p2(Q[1]), {debut: 'début ', mi: 'mi-', fin: 'fin '}[m[1]] + b.fml(x)), {
            point: x + '-' + p2(m[1] === 'debut' ? 1 : m[1] === 'mi' ? 15 : z)
          });
        }
      ],
      [new RegExp(' (?:a la )?fin (?:de |d )?' + RY + ' '), (m) => mJour(m[1] + '-12-31', 'fin ' + m[1])],
      [
        new RegExp(
          ' (?:en |de |d |du mois de |au mois de |pour |le mois de |mois de |du mois d |au mois d )?' +
            RM +
            '(?: (?:de )?' +
            RY +
            '| (?:dernier|passe))? '
        ),
        (m) => (m[1] === 'sept' && / sept [a-z]/.test(m[0] + 'x') ? null : mMois(an(im(m[1]), m[2])))
      ],
      [new RegExp(' (?:en |de |pour |l annee |annee |sur |d )*' + RY + ' '), (m) => mAn(m[1])],
      [
        / (?:avant (?:la |ma |de toucher ma )?(?:prochaine )?(?:paye|paie)|d ici (?:la |ma )?(?:paye|paie)|jusqu a (?:la |ma )?(?:prochaine )?(?:paye|paie)) /,
        () => mPl(b.addDays(auj, 1), b.addDays(M.payDate, -1), 'avant ' + M.payNom, {paye: true})
      ],
      [
        / apres (?:la |ma )?(?:prochaine )?(?:paye|paie) (?!(?:de|du|d) )/,
        () => mPl(M.payDate, b.addDays(M.payDate, 7), 'dans la semaine après ' + M.payNom, {paye: true})
      ],
      [
        / (?:a |le jour de )(?:la |ma )(?:prochaine )?(?:paye|paie) /,
        () => mJour(M.payDate, 'le jour de ta paye (' + b.fj(M.payPrevue) + ')')
      ],
      [
        / (?:la )?veille de (?:la |ma )?(?:paye|paie) /,
        () => mJour(b.addDays(M.payDate, -1), 'la veille de ta paye (' + b.fj(b.addDays(M.payDate, -1)) + ')')
      ],
      [
        new RegExp(' (?:le |du )?(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) (?:dernier|passe) '),
        (m) => mJour(jourSem(m[1], -1), m[1] + ' dernier')
      ],
      [
        new RegExp(' (?:le )?(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) prochain '),
        (m) => mJour(jourSem(m[1], 1), m[1] + ' prochain')
      ],
      [
        / (?:le |du )(1er|\d{1,2})(?= (?!euros|fois|%|pourcent|derni|jours|mois))/,
        (m) => (parseInt(m[1], 10) >= 1 && parseInt(m[1], 10) <= 31 ? mJour(jm(parseInt(m[1], 10))) : null)
      ]
    ];
    const rv = NEO.jalons && NEO.jalons.periodes(s);
    if (rv) {
      P.push(Object.assign(rv.p, {pos: rv.de}));
      s = s.slice(0, rv.de) + ' ¤ ' + s.slice(rv.a).replace(/^ */, '');
    } // « depuis la voiture » : un repère de vie vaut une date
    for (let t = 0; t < 4; t++) {
      let ok = false;
      for (const [re, f] of R) {
        const m = s.match(re);
        if (!m) continue;
        const p = f(m);
        if (!p) continue;
        p.pos = m.index;
        P.push(p);
        s =
          s.slice(0, m.index) +
          (/ (?:et|ou|vs|contre) /.test(' ' + m[0].trim().split(' ')[0] + ' ') ? ' ' : '') +
          ' ¤ ' +
          s.slice(m.index + m[0].length).replace(/^ */, '');
        s = s.replace(/  +/g, ' ');
        ok = true;
        break;
      }
      if (!ok) break;
    }
    P.sort((x, y) => x.pos - y.pos);
    return {s, P, tout, mMois, mAn, mJour, der, plusM};
  }

  /* ---------- 3. de quoi tu parles : postes, enseignes, villes ---------- */
  const SYN = [
    [
      ['Tabac'],
      'tabac|tabacs|clope|clopes|cigarette|cigarettes|cig|garette|garettes|cigare|cigares|fumer|paquet de clopes|paquets de clopes|paquet de cigarettes|paquets de cigarettes|paquet|paquets|clop|clops'
    ],
    [
      ['Essence'],
      'essence|gasoil|gazole|diesel|carburant|plein|pleins|plein d essence|pleins d essence|pompe|station service|station essence|sans plomb'
    ],
    [['Courses'], 'courses|course|supermarche|supermarches|epicerie|epiceries|boulangerie|boulangeries|pain|provisions'],
    [
      ['Restauration rapide'],
      'fast food|fast foods|fastfood|fastfoods|restauration rapide|restauration|kebab|kebabs|tacos|burger|burgers|pizza|pizzas|snack|snacks|resto|restos|restaurant|restaurants|sushi|sushis|mange|manges'
    ],
    [
      ['Courses', 'Restauration rapide'],
      'bouffe|nourriture|manger|alimentaire|alimentation|bouffer|graille|repas|la bouffe',
      'en nourriture (courses et restauration rapide)'
    ],
    [
      ['Sorties et loisirs'],
      'sortie|sorties|sorties et loisirs|loisir|loisirs|bar|bars|soiree|soirees|boite|boites|cinema|cinemas|cine|fete|fetes|sortir'
    ],
    [['Jeux vidéo'], 'jeux video|jeu video|jeux videos|jeu|jeux|gaming|console|consoles'],
    [['Transports'], 'transport|transports'],
    [['Téléphone'], 'telephone|telephones|forfait|forfaits|forfait mobile|telephonie|mobile|portable|tel', 'en téléphone'],
    [['Téléphone et internet'], 'internet|box|box internet|fibre|wifi|adsl'],
    [['Assurance téléphone'], 'assurance telephone|assurance du telephone|assurance portable|assurance mobile|assurance de telephone'],
    [['Apple Music + iCloud'], 'apple music|icloud|musique'],
    [['Claude Max'], 'claude max|claude|ia|intelligence artificielle|abonnement claude'],
    [
      ['Coiffeur et vêtements'],
      'coiffeur|coiffeurs|barbier|coiffure|vetement|vetements|fringue|fringues|habits|habit|sape|sapes|chaussures|chaussure|baskets|cheveux'
    ],
    [['Shopping et équipement'], 'shopping|equipement|equipements|materiel'],
    [
      ['Santé'],
      'sante|medecin|medecins|docteur|docteurs|pharmacie|pharmacies|medicament|medicaments|dentiste|psy|psychiatre|hopital|consultation|consultations'
    ],
    [['Sport'], 'sport|salle de sport|la salle|muscu|musculation|gym|fitness'],
    [
      ['Frais bancaires'],
      'frais bancaires|frais de banque|frais de la banque|frais|agios|commissions|commission d intervention|commissions d intervention|penalites|rejets|frais de rejet'
    ],
    [['Logement et énergie'], 'logement|electricite|energie|courant|gaz|facture d electricite|factures d electricite'],
    [['Assurance auto'], 'assurance auto|assurance voiture|assurance de la voiture|assurance de voiture'],
    [
      ['Entretien voiture'],
      'entretien voiture|entretien de la voiture|entretien|garage|pneu|pneus|reparation|reparations|vidange|controle technique|mecanicien|garagiste'
    ],
    [
      ["Jeux d'argent et crypto"],
      'jeux d argent|jeu d argent|pari|paris sportifs|loto|crypto|cryptos|bitcoin|casino|grattage|jeux a gratter'
    ],
    [['Études'], 'etudes|etude|ecole|lycee|scolarite'],
    [['Cadeaux'], 'cadeau|cadeaux'],
    [['Voyages'], 'voyage|voyages|hotel|hotels|vacances'],
    [["Retraits d'espèces"], 'retrait|retraits|especes|liquide|distributeur|dab|retraits d especes|retrait d especes'],
    [['Aides (CAF)'], 'caf|apl|la caf'],
    [
      ['À identifier'],
      'a identifier|non identifie|non identifies|non identifiees|inconnu|inconnus|inconnue|inconnues|pas identifie|pas identifiees'
    ],
    [['Abonnements et achats en ligne'], 'achats en ligne|achat en ligne']
  ];
  const GRP = [
    ['Charges fixes', 'charges fixes|charge fixe|depenses fixes|fixes', 'en charges fixes'],
    ['Vie courante', 'vie courante|vie de tous les jours|depenses courantes|quotidien', 'en vie courante'],
    ['Plaisirs', 'plaisir|plaisirs|kiff|kiffs|se faire plaisir|me faire plaisir', 'en plaisirs']
  ];
  // un moyen de transport nomme ses transporteurs, pas toute la catégorie : « train » ne compte ni le bus ni la trottinette
  const FAMILLES = [
    [
      /^(sncf|ouigo|trainline|ter|tgv|inoui|eurostar|thalys|trenitalia|renfe|deutsche bahn)\b/,
      'train|trains|billet de train|billets de train|gare',
      'en train'
    ],
    [
      /^(tcl|ratp|navigo|fil bleu|divia|stas|tbm|tisseo|rtm|tam|star|tan|naolib|ilevia|karu ?lis|cts|lignes? d azur|t2c|twisto|astuce|semitan|transpole|idelis|stan|soleia|tag|m reso|sibra|bibus|setram|irigo|zest|palmbus|spl r|spl relation|agence tpv|flixbus|blablacar bus)\b/,
      'bus|metro|tram|tramway|transports en commun|ticket de metro|tickets de metro|ticket de bus|tickets de bus|abonnement de transport',
      'en bus, métro et tram'
    ],
    [/^(dott|trotte|lime|tier|voi|bird|pony|velib|velo v|cyclocity)\b/, 'trottinette|trottinettes|velo en libre service', 'en trottinette'],
    [/^(uber|bolt|heetch|g7|freenow|marcel|kapten)(?! eats?| one)\b/, 'taxi|taxis|vtc|chauffeur', 'en taxi et VTC'],
    [/^(blablacar|karos|klaxit)(?! bus)\b/, 'covoiturage|covoiturages', 'en covoiturage'],
    [
      /^(air |corsair|french bee|transavia|easyjet|ryanair|volotea|vueling|klm|lufthansa|level|delta air|american airlines|iberia|tap portugal)/,
      'avion|avions|billet d avion|billets d avion|vol|vols',
      'en avion'
    ]
  ];
  const ALIAS = {
    'mcdonald s': 'MCDONALD S',
    mcdonald: 'MCDONALD S',
    mcdonalds: 'MCDONALD S',
    'uber eat': 'UBER EATS',
    ubereats: 'UBER EATS',
    ubereat: 'UBER EATS',
    carouf: 'CARREFOUR',
    carrouf: 'CARREFOUR',
    bk: 'BURGER KING',
    psn: 'PLAYSTATION',
    'playstation store': 'PLAYSTATION',
    ps5: 'PLAYSTATION',
    navigo: 'RATP NAVIGO',
    ratp: 'RATP NAVIGO'
  };
  // les noms de lieux ne sont pas dans ce fichier public : ils viennent des repères privés {zones: {nom: {mots, nom, ici}}}
  const zonesR = () => ((window.MARCHANDS && window.MARCHANDS.reperes) || {}).zones || {},
    HEXA = 'metropole|hexagone|l hexagone|en france';
  // des mots bien écrits qui ressemblent à une enseigne : « expire » n'est pas « L'Empire », « clause » n'est pas « Claude »
  const JUSTES = new Set(
    'annule annuler annulee appel appels appeler augmentation augmentations bouton boutons celles clair claires clause clauses consultes controle controles controler courante courte courts courtois demarche demarcher demarches demande demandes depend dependre developpement developpeur developpeurs devine deviner dimanche dimanches divise diviser duree durees entreprise entreprises entretiens espace espaces etudiant etudiante etudiants etudie expire expirent expirer expiration express ferai feter files fixer fixee fixees grace grille habite habites imprevu imprevus interdit interdite interets interet interne internes jeune jeunes libere liberer libres litre litres livre livres marge marges masse meteo metre metres mobilite module montrent page pages parmi piste pistes plain point points porte portes possible prevision previsions prive privee privees probable probables producteur recue recues remet remettre reparti restera resterait resterai saisie saisies saisir saisis salarie salaries sortis traine trait traits transfert transferts versement versements vital vitale vraiment'.split(
      ' '
    )
  );
  // un nom d'enseigne qui est aussi un mot courant ne compte que derrière « chez », « à » ou « station »
  const AMBIGU = new Set(
    'total paul courir splash oasis francois triangle victoria heat loisirs boulange areas los cabinet pharmacie virement t drift orange apple free arti aliv pacific label king plus maison comptoir express market boutique sport casino deezer vital centre place jardin commission frais cotisation retrait cheque compte carte achat commerce remboursement nouvelle numero telephone essence toi ton pneu tabac bar station rose'.split(
      ' '
    )
  );
  ['orange', 'apple', 'free'].forEach((x) => AMBIGU.delete(x));
  const VIDES = new Set(
    'restera resteront resterait je tu il elle on nous vous ils j t m s l d n c qu y en le la les un une des du de au aux a et ou ouu mais donc car ni or que qui quoi dont quand comment combien pourquoi quel quelle quels quelles est es suis sont etait etais ete etre sera serait serai ai as avais avait avons ont aurai aurais aura avoir eu ce cet cette ces ca cela ceci mon ma mes ton ta tes son sa ses leur leurs moi toi lui me te se si ne pas plus moins tres trop peu bien mal tout toute tous toutes chaque autre autres meme memes encore deja jamais toujours souvent parfois environ peu pres presque seulement juste dans sur sous avec sans pour par chez vers entre depuis pendant avant apres jusque jusqu contre comme alors aussi ainsi puis ensuite enfin voila voici oui non ok stp svp merci salut bonjour coucou hey dis dit dire donne donner donnes montre montrer montres affiche afficher voir vois regarde veux voudrais peux peut puis pouvoir pourrais savoir sais fais fait faire faut falloir mets mettre met prend prendre prends vais va aller allez passe passer passent parti partis part parts argent sous thune thunes fric ble pognon euros euro montant montants somme sommes total totaux chiffre chiffres depense depenses depenser depensais depensee depensees coute coutent couter coutes cout couts coutait paye payes payer payee paie paies achat achats achete acheter achetes acheteee claque claquer crame cramer sorti gaspille gaspiller lache lacher utilise recu recus recoit recois recevoir touche touches toucher gagne gagner gagnes entre rentre rentrer revenu revenus salaire salaires solde soldes compte comptes banque bancaire reste rester restent restant disponible budget budgets enveloppe enveloppes fois nombre nb operation operations transaction transactions paiement paiements mouvement mouvements ligne lignes liste moyenne moyen moyennes general habitude habituel habituellement normal normalement typique mois jour jours semaine semaines an ans annee annees date dates periode heure heures matin soir nuit premier premiere premiers premieres dernier derniere derniers dernieres prochain prochaine prochains prochaines plusieurs gros grosse grosses grand grande grands petit petite petits cher chere chers cheres max maximum min minimum record top pire meilleur meilleure mieux bas haut eleve eleves pic compare comparer comparaison comparatif rapport difference versus vs evolution evolue evoluer evolution courbe tendance graphique historique detail details repartition poste postes categorie categories classement marchand marchands magasin magasins enseigne enseignes boutique boutiques endroit endroits lieu lieux ville villes quelle augmente augmentes augmenter baisse baisser explose exploser autant beaucoup truc trucs chose choses question reponse calcule calculer estime estimer resume resumer bilan recap recapitulatif raconte explique expliquer dette dettes dois devoir doit doivent rembourser rembourse rendre rends rendu abonnement abonnements abo abos prelevement prelevements automatique automatiques mensuel mensuels mensuelle echeance echeances prevu prevue prevus venir tomber tombe tombent passera decouvert negatif rouge zero epargne epargner economise economiser economies economie cote garder garde possible envie besoin projet projets combien ouvre ouvrir page ecran onglet aide aider maintenant aujourd hui hier demain actuel actuellement cours temps suite fin debut milieu moitie quart facture factures ticket tickets carte cartes virement virements vire virer envoye envoyer envoie envoyes ligne internet magasinage quelqu personne gens effectue effectuer realise realiser enregistre faites notamment surtout concernant niveau cadre type genre sorte vraiment exactement precisement genre pris prise prix valeur vaut tarif arrive atteindre atteint avoir faudra faudrait dessus dessous superieur superieure superieurs superieures inferieur inferieure inferieurs inferieures moins minimale ailleurs partout nulle part lequel laquelle lesquels laquelles autour jusqu aurait auront seras serais seront plutot rien aucun aucune personne note noter ferme es ier eme ieme er alle allee alles venu venue mis mise retire retires retirer eu bu mange manges joue joues commande commandes commander prends regarder trouve trouver cherche chercher truc bidule combien deja vu oublie oublier bon alors est ce quoi c weekend week end joursemaine tenir tiens fini finir finis vient sortir boucler manquer salut bonsoir pourcent pourcentage taux proportion parait semble permet permettre offrir payerai achete quotidiennement hebdomadaire annuel annuelle annuels par bientot prochainement tantot imminent imminente imminents imminentes incessamment arriver arrivent arrivera arriveront partir partira partiront sortira sortiront sortant preleve prelever preleves prelevee prelevees debite debiter debites debitee attend attends attendre attendu attendus attendue attendues suivant suivante suivants suivantes futur future futurs devra devrai devrais devront durera durer finirai tiendra tiendrai pourra pourras pourront instant moment moments journee journees matinee regler regle regles reglee reglees globalement generalement ordinaire ordinairement regulierement recemment lendemain surlendemain synthese apercu vue correct serein please'.split(
      ' '
    )
  );
  let LEX = null,
    LEXM = null;
  function lexique(M) {
    if (LEXM === M) return LEX;
    const X = NEO.base(M),
      b = B(),
      P = b.PERSO || {},
      amb = new Set(AMBIGU),
      L = new Map(),
      prio = new Map(),
      connu = new Set(Object.keys(X.cats).concat((M.D.enveloppes || []).map((e) => e.categorie)));
    Object.keys(X.villes).forEach((v) =>
      plat(v)
        .split(' ')
        .forEach((w) => {
          if (w.length > 3) amb.add(w);
        })
    );
    const met = (ph, e, p) => {
      ph = plat(ph);
      if (!ph) return;
      if (prio.has(ph) && prio.get(ph) >= p) return;
      prio.set(ph, p);
      L.set(ph, e);
    };
    const reels = (L0) => [].concat(...L0.map((c) => B().nomsDe(c, connu)));
    connu.forEach((c) => {
      if (c !== 'Revenus' && c !== 'Salaire') met(c, {t: 'cat', v: [c]}, 5);
    });
    SYN.forEach(([cats, mots, nom]) => {
      const v = reels(cats);
      if (v.length) mots.split('|').forEach((w) => met(w, {t: 'cat', v, nom}, 4));
    });
    GRP.forEach(([g, mots, nom]) => mots.split('|').forEach((w) => met(w, {t: 'grp', v: [g], nom}, 4)));
    if (P.voiture) {
      const v = reels(['Essence', 'Entretien voiture', 'Assurance auto']),
        nom = 'pour ta voiture (' + v.map((c) => c.replace(/ \(.*/, '').toLowerCase()).join(', ') + ')';
      ['voiture', 'auto', 'caisse', 'bagnole', P.voiture].forEach((w) => met(w, {t: 'cat', v, nom, voiture: true}, 4));
    }
    if (P.enfant && connu.has(P.enfant))
      ['mon fils', 'mon enfant', 'mon petit', 'mon bebe', P.enfant].forEach((w) =>
        met(w, {t: 'cat', v: [P.enfant], nom: 'pour ' + P.enfant}, 5)
      );
    const G = Object.values(X.marchands),
      mots = {};
    G.forEach((g) => {
      new Set(plat(g.nom).split(' ')).forEach((w) => {
        if (w.length >= 5) (mots[w] = mots[w] || []).push(g);
      });
    });
    const ent = (g) => ({t: 'march', v: [g.cle], nom: null, g});
    G.forEach((g) => {
      const n = plat(g.nom);
      met(n, ent(g), amb.has(n) ? 1 : 3 + Math.min(0.9, g.L.length / 100));
      const court = plat(g.nom.replace(/\(.*?\)/g, ''));
      if (court !== n && court.length > 2) met(court, ent(g), 3);
      g.nom.split(' / ').forEach((x) => {
        if (plat(x) !== n) met(x, ent(g), 3);
      });
      const sans = n.replace(/^(le|la|les|l) /, '');
      if (sans !== n && sans.length > 4) met(sans, ent(g), 2);
    });
    Object.keys(mots).forEach((w) => {
      if (amb.has(w) || VIDES.has(w)) return;
      const L2 = mots[w];
      if (L2.length === 1) met(w, ent(L2[0]), 2);
      else if (L2.length <= 4 && !/^(chez|boul|market|cash|super|pizza|sushi|kebab|poulet)/.test(w))
        met(w, {t: 'march', v: L2.map((g) => g.cle), nom: 'chez « ' + w + ' »'}, 1.5);
    });
    for (const a in ALIAS) if (X.marchands[ALIAS[a]]) met(a, ent(X.marchands[ALIAS[a]]), 4.5);
    FAMILLES.forEach(([re, mots, nom]) => {
      const v = G.filter((g) => re.test(plat(g.nom))).map((g) => g.cle);
      if (v.length) mots.split('|').forEach((w) => met(w, {t: 'march', v, nom, famille: true, g: X.marchands[v[0]]}, 4.5));
    });
    if (connu.has('Revenus') || connu.has('Salaire'))
      ['salaire', 'salaires', 'paye', 'paie', 'paies', 'fiche de paie'].forEach((w) =>
        met(w, {t: 'cat', v: ['Revenus', 'Salaire'], nom: 'de salaire', salaire: true}, 5)
      );
    const MM = X.marchands[plat(P.proche).toUpperCase()];
    ['maman', 'ma mere', 'ma maman', 'mere', 'daronne', 'ma daronne'].forEach((w) => {
      if (MM) met(w, ent(MM), 5);
      else
        met(
          w,
          {
            t: 'cat',
            v: [...connu].filter((c) => / maman$/.test(c)),
            nom: 'avec ta mère',
            maman: true
          },
          5
        );
    });
    Object.keys(X.villes).forEach((v) => {
      met(v, {t: 'ville', v: [v]}, 6);
      met(v.replace(/^(Le|Les|La) /, ''), {t: 'ville', v: [v]}, 6);
    });
    const Z = zonesR();
    Object.keys(Z).forEach((z) => {
      if (X.zones[z] && Z[z].mots) Z[z].mots.split('|').forEach((w) => met(w, {t: 'zone', v: [z], nom: Z[z].nom}, 6));
    });
    if (Object.keys(Z).some((z) => Z[z].ici))
      HEXA.split('|').forEach((w) =>
        met(w, {t: 'zone', v: Object.keys(X.zones).filter((z) => !(Z[z] && Z[z].ici)), nom: "dans l'Hexagone"}, 6)
      );
    LEX = {L, prio, amb, max: 6, cles: Array.from(L.keys())};
    LEXM = M;
    return LEX;
  }
  function entites(s, M, enCours) {
    const X = lexique(M),
      W = s.trim().split(' '),
      E = [],
      libres = [];
    let i = 0;
    while (i < W.length) {
      let ok = false;
      for (let k = Math.min(X.max, W.length - i); k > 0 && !ok; k--) {
        const ph = W.slice(i, i + k).join(' '),
          e = X.L.get(ph);
        if (!e) continue;
        const av = W[i - 1] || '';
        if (X.amb.has(ph) && X.prio.get(ph) <= 1 && !/^(chez|station|magasin)$/.test(av)) continue;
        if (VIDES.has(ph) && e.t === 'march' && !/^(chez|station)$/.test(av)) continue;
        if (/^(achat|achats) en ligne$/.test(ph) && /sur internet/.test(s)) continue;
        E.push(Object.assign({mot: ph, pos: i}, e));
        i += k;
        ok = true;
      }
      if (!ok) {
        libres.push({w: W[i], i});
        i++;
      }
    }
    // ce qui reste : une faute de frappe, le début d'un nom, ou un mot à chercher dans les libellés
    const mots = [];
    libres.forEach(({w, i: pos}) => {
      if (w === '¤' || w.length < 3 || /^\d/.test(w) || /^@/.test(w) || VIDES.has(w)) return;
      const dernier = pos === W.length - 1,
        X1 = X.cles;
      if (enCours && dernier) {
        const c = X1.filter((x) => x.startsWith(w) && X.prio.get(x) > 1).sort(
          (x, y) => X.prio.get(y) - X.prio.get(x) || x.length - y.length
        )[0];
        if (c) {
          E.push(Object.assign({mot: c, pos, partiel: true}, X.L.get(c)));
          return;
        }
      }
      let best = null,
        bd = 9;
      if (w.length >= 5 && !JUSTES.has(w))
        for (const x of X1) {
          if (x.includes(' ') || x[0] !== w[0] || X.prio.get(x) <= 1) continue;
          const t = w.length >= 8 ? 2 : 1,
            d = NEO.ecart(w, x, t);
          if (d <= t && (d < bd || (d === bd && X.prio.get(x) > X.prio.get(best)))) {
            bd = d;
            best = x;
          }
        }
      if (!best && !JUSTES.has(w) && w.length >= 5)
        for (const v of VIDES) if (v.length >= 5 && v[0] === w[0] && NEO.ecart(w, v, 1) <= 1) return; // « depencer » : un mot courant mal écrit
      if (best) E.push(Object.assign({mot: best, pos, corrige: w}, X.L.get(best)));
      else mots.push(w);
    });
    E.sort((x, y) => x.pos - y.pos);
    return {E, mots};
  }
  /* ---------- 4. ce que tu demandes ---------- */
  const ECRANS = [
    ['mon mois|le mois en detail', 'dossier', 'mois'],
    ['mon cap|cap|objectifs|mes objectifs', 'dossier', 'cap'],
    ['veille|la veille|actualites', 'dossier', 'veille'],
    ['bilans|mes bilans|bilans ecrits', 'dossier', 'bilans'],
    ['toutes les operations|les operations|mes operations|releve', 'dossier', 'ops'],
    ['a venir|calendrier|agenda', 'dossier', 'avenir'],
    ['analyse|analyses', 'dossier', 'analyse'],
    ['conseiller|conseils', 'dossier', 'conseil'],
    ['reglages|discussion|parametres|messages', 'dossier', 'agent'],
    ['ma banque|banque en direct', 'dossier', 'agent', 'p6-banque'],
    ['aujourd hui en detail|accueil', 'dossier', 'accueil'],
    ['explorer', 'espace', 'explorer'],
    ['futur|le futur|mon futur', 'espace', 'futur'],
    ['gagner|opportunites|carte au tresor|pistes', 'espace', 'gagner'],
    ['plan d attaque', 'gagner', 'attaque'],
    ['simulateur d appel|simulateur', 'gagner', 'appel'],
    ['levier salaire|levier', 'gagner', 'levier'],
    ['semaine de travail', 'gagner', 'heures'],
    ['agent|mon agent', 'espace', 'agent'],
    ['maintenant|la mer', 'espace', 'maintenant']
  ];
  const RECU =
      /\b(recu|recus|recois|recevoir|recevais|touche|touches|toucher|gagne|gagnes|gagner|gagnais|encaisse|rentre|rentres|rentree|rentrees|revenu|revenus|salaire|salaires|verse|verses|m a (?:donne|envoye|vire|verse|prete|rembourse|file|rendu)|m ont (?:donne|envoye|vire|verse|prete|rembourse|rendu)|t a (?:donne|envoye))\b/,
    DEP =
      /\b(depens\w*|cout\w*|paye|payes|payer|claqu\w*|cram\w*|sorti|gaspill\w*|lach\w*|achet\w*|achats?|flamb\w*|consomm\w*|perd\w*|mis dans|facture\w*|parti|debit\w*)\b/;
  // les écrans qui se jouent, demandés comme on les demande à quelqu'un : « fais-moi le point », « raconte-moi ma vie », « le film »
  const VOEU =
    '^ (?:(?:montre|lance|joue|ouvre|mets|fais|donne|dis|raconte|affiche)(?: moi| nous)? |(?:je (?:veux|voudrais) |on peut |tu peux )(?:voir |revoir |me (?:montrer|faire|raconter|lancer) )?|(?:re)?voir )?';
  const JEUX = [
    [
      /(?:qu est ce qui a change |quoi de neuf |ce qui a change )?(?:depuis )?(?:ma |la )derniere (?:visite|fois que je suis venue?)/,
      'visite',
      'Depuis ta dernière visite'
    ],
    [/(?:le |mon |un )?film(?: de ma vie)?/, 'film', 'Le film de ta vie'],
    [/(?:ma vie(?: en points?)?|mon histoire(?: en points?)?|l histoire de (?:ma vie|mon compte))/, 'recit', 'Ta vie en points'],
    [
      /(?:le |un |mon )?(?:point(?: du jour| de la journee)?|briefing(?: du (?:jour|matin))?|resume (?:du jour|de la journee))/,
      'point',
      'Le point du jour'
    ],
    [/(?:les |mes )?(?:chapitres|epoques)(?: de ma vie)?/, 'chapitres', 'Les chapitres de ta vie'],
    [/(?:le )?chapitre (\d{1,2})/, 'chapitre', 'Le chapitre'],
    [
      /(?:le |les )?(?:mur des chiffres|deux moteurs(?: un verdict)?|deuxieme moteur|second moteur|verdict(?: des deux moteurs)?)/,
      'verdict',
      'Le mur des chiffres'
    ],
    [/(?:le |mon )?(?:grand livre|livre de comptes?)|(?:la |ma )?(?:balance comptable|comptabilite)/, 'ju-balance', 'Le grand livre'],
    [/(?:essaie de |essayer de |je veux )?(?:le |te )tromper/, 'verdict-tromper', 'Essaie de le tromper'],
    [
      /(?:(?:une |l |mon |ma )affiche|(?:une )?(?:image|photo) (?:a partager|a montrer|sans (?:les )?montants?)|(?:un )?fond d ecran)(?: .*)?/,
      'affiche',
      "L'affiche"
    ],
    [/(?:allume(?:r)? )?(?:la |une )?lampe(?: .*)?|(?:le )?mode (?:bus|lampe)/, 'lampe', 'La lampe'],
    [
      /(?:ouvre |lance |allume |mets (?:toi )?(?:en )?|passe (?:toi )?en )?(?:le |un |l )?(?:mode )?(?:phare|ecran de veille|mode veille|plein ecran|mode bureau|horloge|tableau vivant)/,
      'phare',
      'Le mode phare'
    ],
    [
      /(?:cache|cacher|floute|flouter|masque|masquer)(?: moi)?(?: tout| (?:tous )?(?:les |mes )?(?:montants?|chiffres|sous|comptes?))?|(?:le )?mode discret/,
      'cacher',
      'Cacher'
    ],
    [/(?:la |ma )?valise/, 'valise', 'La valise']
  ].map((x) => [new RegExp(VOEU + x[0].source + ' $')].concat(x.slice(1)));
  function mesurer(s, c, M) {
    s = s.replace(/ claude max(?= )/g, ' claude'); // « max » fait partie du nom : ce n'est pas « le plus gros »
    for (const x of JEUX) {
      const m = (c.s0 || s).match(x[0]);
      if (m && NEO.ACTES && NEO.ACTES[x[1]]) {
        c.ecran = ['', 'acte', x[1], m[1] ? {k: String(Math.max(0, +m[1] - 1))} : {}, x[2]];
        return 'ouvrir';
      }
    }
    const son = NEO.son && NEO.M && NEO.son.lire(c.s0 || s);
    if (son) {
      c.ecran = ['', 'acte', son.act, son.data, son.nom];
      return 'ouvrir';
    }
    const T = (re) => re.test(s),
      p = c.per[0],
      futur = !!p && (p.a > M.today || !!p.futur),
      passe = !!p && !futur,
      ent = c.ents.length > 0,
      cats = c.ents.some((e) => e.t === 'cat');
    if (T(/^ (combien|quoi|alors|et alors|resume moi|dis moi) $/)) return 'reste';
    if (
      T(
        /^ (aide|aide moi|help|que (?:peux|sais) tu(?: faire)?|tu (?:peux|sais) (?:faire quoi|repondre a quoi)|comment (?:ca marche|te parler)|quoi demander|exemples?) $/
      )
    )
      return 'aide';
    const o = s.match(
      /^ (?:ouvre|ouvrir|va (?:a|sur|dans|au)|aller (?:a|sur|dans|au)|montre(?: moi)?|affiche(?: moi)?|emmene moi (?:a|sur|dans)|page|ecran|onglet)?(?: (?:l |la |le |les |mon |ma |mes )?(?:ecran |page |onglet )?)?(.+?) $/
    );
    if (o && !p && !c.prix) {
      const nu = o[1].trim(),
        x =
          ECRANS.find((e) => e[0].split('|').includes(nu)) ||
          ECRANS.find((e) => e[0].split('|').includes(nu.replace(/^(?:l|la|le|les|mon|ma|mes) /, '')));
      if (x) {
        c.ecran = x;
        return 'ouvrir';
      }
    }
    if (T(/^ (salut|bonjour|bonsoir|coucou|hello|hey|yo|wesh|cc|slt|bjr)(?: (?:ca va|toi|mon agent|l agent))? $/)) return 'salut';
    if (
      T(
        /\b(que faire|quoi faire|je dois faire quoi|que dois je faire|qu est ce que je (?:dois|devrais) faire|important|importants|a savoir|urgent|urgents|urgence|priorites?|alertes?|un probleme|des problemes|tout va bien)\b/
      )
    )
      return 'vigie';
    if (T(/\b(fiable|fiables|a jour|confiance|mise a jour|fraicheur|t es sur|tu es sur|verifie|exact|exacts)\b/) && !ent) return 'fiab';
    // ce que ta banque n'a pas encore détaillé, et ce que je n'ai pas su ranger
    if (
      !c.prix &&
      T(/\bsans (?:details?|nom|libelle|explication)\b|\bpas (?:de|encore de|encore le) details?\b|\b(?:non|pas) identifiee?s?\b/) &&
      !T(/\b(?:virements?|commerces?)\b/)
    )
      return 'sansnom';
    // « ma paye est arrivée ? », « est-ce que j'ai été payé ? » : oui ou non, pas une addition
    if (
      !p &&
      !T(/\b(?:quand|quel jour|combien|avant|apres)\b/) &&
      (T(
        /\b(?:paye|paie|salaire)\b.*\b(?:est|etait) (?:elle |il )?(?:deja |bien |enfin )*(?:arrivee?|tombee?|passee?|versee?|recue?|rentree?|la)\b/
      ) ||
        T(
          /\b(?:ai|a t on|a) (?:je |t il |deja |bien |enfin )*(?:ete payee?|recu (?:ma|la|mon|le) (?:paye|paie|salaire)|touche (?:ma|la|mon|le) (?:paye|paie|salaire))\b/
        ) ||
        T(/^ (?:c est bon |alors |et )?(?:ma |la |mon |le )?(?:paye|paie|salaire) (?:arrivee?|tombee?|passee?|versee?|recue?) $/))
    ) {
      c.arrivee = true;
      return 'paye';
    }
    if (
      c.prix &&
      T(/\b(quand|combien de temps|dans combien|quelle date|a partir de quand)\b/) &&
      T(/\b(j aurai|aurai je|j arrive\w*|attein\w*|j aurais|avoir|serai|de cote|economis\w*|epargn\w*)\b/) &&
      !T(/\bachet\w*|payer\b/)
    )
      return 'atteindre';
    if (c.prix && T(/\b(de cote|epargn\w*|economis\w*|mets|mettre|mettais|gardais|garde|garder|placer|place)\b/) && !passe)
      return 'epargne';
    if (!c.prix && T(/\b(peux|puis|pourrais|capable|possible)\b.*\b(de cote|epargner|economiser)\b|\bcapacite d epargne\b/))
      return 'capacite';
    if (
      c.prix &&
      T(/\b(transactions?|operations?|paiements?|depenses|achats|prelevements?|virements?)\b/) &&
      !T(/\b(puis je|je peux|peux je|possible)\b/)
    )
      return 'depense';
    if (
      c.prix &&
      !passe &&
      !T(/\b(combien|j ai (?:deja )?(?:depense|paye|achete))\b/) &&
      (T(
        /\b(achet\w*|payer|permettre|offrir|prendre|puis je|je peux|peux je|je peut|on peut|possible|depenser|craquer|commander|me faire|passe|abuse|raisonnable|j ai envie|je veux|je voudrais|ca fait beaucoup)\b/
      ) ||
        (!ent && !c.mots.length && !c.min && !DEP.test(s)))
    )
      return 'acheter';
    if (
      T(
        /\b(tenir|je tiens|finir le mois|finir a combien|finis a combien|vais finir|passer le mois|boucler|m en sortir|m en sors|ca va passer|manquer|va manquer)\b/
      ) ||
      (p && /^(le jour|la veille) de ta paye/.test(p.nom) && T(/\b(restera\w*|reste|aurai|j aurai)\b/))
    )
      return 'tenir';
    if (
      T(
        /\b(dettes?|je dois(?! faire| (?!encore |rendre |rembourser |payer |verser |donner )\w{2,}(?:er|ir|re|oir) )|dois je(?! faire| (?!encore |rendre |rembourser |payer |verser |donner )\w{2,}(?:er|ir|re|oir) )|je devais|doit on|a rendre|a rembourser|fini de (?:rembourser|payer))\b/
      ) &&
      !passe
    )
      return 'dettes';
    if (
      T(/\b(paye|paie|salaire|salaires|payes)\b/) &&
      !DEP.test(s.replace(/\b(paye|payes|paie)\b/g, '')) &&
      (T(
        /\b(quand|prochaine?|date|je vais|va (?:etre|tomber|arriver)|sera|quel jour|arrive|jours? avant|dans combien|jusqu a|c est quoi|quel est|quelle est|combien est)\b/
      ) ||
        (!passe &&
          !T(/\b(recu|touche|eu)\b/) &&
          /^ (?:c est |et |ma |mon |la |le |quand |combien |de |quel |est |salaire |paye |paie |prochaine |net )*$/.test(
            s.replace(/ (salaire|paye|paie)(?= )/, '')
          )))
    )
      return 'paye';
    if (
      T(
        /\b(prochaine?s?|va tomber|vont tomber|va passer|vont passer|doit tomber|doit passer|doivent passer|a venir|prevue?s?|echeances?|reste a payer|encore a payer|ce qui tombe|qui tombe|qu est ce qui tombe|va partir|vont partir|(?:prelevements?|factures?|paiements?|echeances?|charges?) (?:qui )?(?:arrive\w*|vont arriver|va arriver)|m attend\w*|je vais payer|je dois payer|prelevements? a venir|passe quand|quand passe|est preleve|sera preleve)\b/
      ) ||
      (futur && (DEP.test(s) || T(/\b(prelevements?|paiements?|virements?|charges?|factures?)\b/))) ||
      (futur && p.paye && !/reste|peux|aurai|solde/.test(s))
    )
      return 'prochain';
    if (
      (T(/\b(enveloppes?|budgets?)\b/) && !T(/\bbudget (?:du|par) jour\b/)) ||
      (cats && T(/\b(reste|restant|restent)\b/)) ||
      T(/\b(j ai depasse|qu est ce que j ai depasse|depassements?)\b/)
    )
      return 'enveloppe';
    if (
      T(
        /\b(il me reste|me reste|reste t il|reste il|il reste combien|reste combien|combien il reste|reste a vivre|reste a depenser|disponible|(?:peux|puis|peut|pourrais) (?:je )?(?:encore )?(?:depenser|claquer|cramer)|chiffre du jour|budget (?:du|par) jour|depenser aujourd hui|vraiment libre|argent libre|libre|combien par jour)\b/
      ) &&
      !T(/\brestait\b/) &&
      !(passe && !p.un && !p.jour)
    )
      return 'reste';
    if (
      T(/\b(plus bas|plus haut|plus riche|plus pauvre|plus a sec|au plus bas|au plus haut)\b/) ||
      (T(/\b(solde|compte)\b/) && T(/\b(maximum|minimum|record|max|min)\b/))
    )
      return 'extreme';
    if (T(/\b(decouverts?|negatif|dans le rouge|sous zero|a sec|en dessous de zero|moins que zero)\b/)) {
      const derriere = T(
          /\b(combien de|derniere?s?|dernierement|etais|etait|ai (?:deja )?ete|suis (?:deja )?(?:alle|passe|tombe)|depuis|le pire|record|frais)\b/
        ),
        devant = T(/\b(quand|vais|va|serai\w*|sera|risque\w*|passe\w*|prochaine?|encore|bientot|eviter|finir|tombe\w*|jamais|avant)\b/);
      return !passe && !derriere && (futur || devant) ? 'souszero' : 'decouvert';
    }
    // « quand est-ce que je serai riche ? » : la question vaut une vraie réponse, avec des dates
    if (
      T(/\b(?:riche|millionnaire|fortune)\b/) &&
      !T(/\b(?:plus|moins) riche\b/) &&
      !ent &&
      T(/\b(?:quand|comment|devenir|deviendrai|deviens|serai|sera|suis|etre|jour|vais|jamais)\b|^ (?:riche|millionnaire) $/)
    ) {
      c.mots = [];
      return 'riche';
    }
    if (
      T(
        /\b(sans (?:rien )?(?:depenser|depense|depenses|acheter|payer)|zero depense|0 depense|aucune depense|rien depense|jours? (?:a|de) zero)\b/
      )
    )
      return 'sans';
    if (
      !DEP.test(s) &&
      !RECU.test(s) &&
      (T(
        /\b(solde|soldes|sur (?:mon|le) compte|en banque|mon compte|compte en banque|compte bancaire|j ai combien|combien ai je|combien j avais|j avais combien|combien avais je|combien j aurai|j aurai combien|combien aurai je|combien je vais avoir|je vais avoir combien|il me restait|restait)\b/
      ) ||
        T(/^ (?:et )?combien (?:j ai|j aurai|j avais|d argent|de sous|de thunes?)(?: ¤| en | le | a | hier| fin|$| $)/) ||
        T(/\bcombien (?:d argent|de sous|de thunes?|de fric) (?:j ai|il me reste|ai je|j avais|j aurai)\b/) ||
        (!ent && !c.mots.length && p && (p.futur || p.point) && !p.un && s.replace(/[^a-z]/g, '').length < 30))
    )
      return 'solde';
    if (T(/\b(abonnements?|abos?|prelevements? (?:mensuels?|automatiques?))\b/) && !passe) return 'abos';
    if (
      T(/\b(pourquoi|qu est ce qui (?:a |m a |me )?(?:augment\w*|explos\w*|cout\w*|chang\w*|fait)|comment ca se fait|explique|expliquer)\b/)
    )
      return T(/\b(par jour|chiffre|reste|ce montant)\b/) && !passe ? 'prouver' : 'pourquoi';
    if (T(/\b(d ouu? (?:ca |il |elle )?(?:vient|sort)|comment (?:tu |est |c est )?calcule|prouve|preuve|detaille le calcul)\b/))
      return 'prouver';
    const deuxE = c.ents.filter((e) => e.t === (c.ents[0] || {}).t).length > 1;
    if (
      (c.per.length > 1 && !T(/\bentre\b/)) ||
      T(/\b(compar\w*|par rapport|versus|vs|contre|difference|que d habitude|qu avant)\b/) ||
      (T(/\b(plus|moins|autant) qu(?:e|en|au|a)?\b/) && (c.per.length || ent)) ||
      (deuxE && T(/\b(ou|vs|contre|et)\b/) && T(/\b(plus|moins|compar\w*|ou|vs|contre)\b/))
    )
      return 'comparer';
    if (
      T(
        /\b((?:par|chaque|tous les|toutes les|dans un|dans une|sur un|sur une) (?:mois|semaines?|jours?|an|ans|annees?)|en moyenne|en general|d habitude|normalement)\b/
      ) &&
      T(/\b(combien|nombre)\b/)
    ) {
      c.enNb = T(
        /\b(combien de fois|nombre|combien d (?:operations?|achats?)|combien de (?:paiements?|passages?|trajets?|virements?|retraits?|pleins?|paquets?|clopes|commandes?|visites?|transactions?|prelevements?|kebabs?|burgers?|pizzas?))\b/
      );
      return 'moyenne';
    }
    if (
      T(
        /\b(combien de fois|combien d (?:operations?|achats?)|nombre d?e?|nb d?e?|combien de (?:paiements?|passages?|trajets?|virements?|retraits?|courses|pleins?|paquets?|clopes|commandes?|visites?|transactions?|jours? de|prelevements?|kebabs?|burgers?|pizzas?))\b/
      )
    )
      return 'nombre';
    if (T(/\b(j etais ouu?|ouu? (?:est ce que )?j etais|ouu? etais je|j etais dans quelle)\b/)) return 'lieu';
    if (T(/\b(quel mois|mois le plus|meilleur mois|pire mois|mois record|mois ouu?|mois le moins|quels mois)\b/)) {
      c.par = 'mois';
      return 'record';
    }
    if (T(/\bjoursemaine\b/)) {
      c.par = 'jsem';
      return 'top';
    }
    if (
      T(/\b(quel jour|jour ouu?|journee la plus|pire jour|jour le plus|plus grosse journee|jour record)\b/) &&
      !T(/\b(passe|tombe|preleve|prelevee?s?|prelevement)\b/)
    ) {
      c.par = 'jour';
      return 'record';
    }
    if (T(/\b(quelle annee|annee la plus|annee le plus|annee ouu?)\b/)) {
      c.par = 'an';
      return 'record';
    }
    if (
      T(
        /\b(quelles? villes?|par villes?|dans quelles? villes?|quels? (?:endroits?|lieux?)|ouu (?:est ce que )?(?:j|je|ai|tu|on)|ou (?:est ce que )?(?:je|j ai|ai je) )\b/
      ) &&
      !T(/\bouu (?:part|passe|va)\b/)
    ) {
      c.par = T(/\b(villes?|endroits?|lieux?)\b/) || ent ? 'ville' : 'march';
      if (T(/\bmagasins?|enseignes?|marchands?\b/)) c.par = 'march';
      if (T(/\bouu\b/) && !T(/\bvilles?\b/))
        c.par =
          c.ents.some((e) => e.t !== 'march') || T(/\b(magasins?|enseignes?|marchands?|boutiques?|commerces?|restos?|restaurants?)\b/)
            ? 'march'
            : 'ville';
      return 'top';
    }
    if (
      T(
        /\b(chez qui|quels? (?:magasins?|marchands?|enseignes?|boutiques?|commerces?)|par (?:magasins?|marchands?|enseignes?)|top (?:\d+ )?(?:des |de mes |de |mes )?(?:magasins?|marchands?|enseignes?|commerces?)|(?:magasins?|marchands?|enseignes?) (?:prefere\w*|ou))\b/
      )
    ) {
      c.par = 'march';
      return 'top';
    }
    if (
      T(
        /\b(ouu (?:part|passe|va|vont|passent|est parti|est passe|est passee|sont passes|sont partis)|ou (?:part|passe|va|vont|passent) (?:mon|mes|tout|l)|dans quoi|sur quoi|en quoi|repartition|quels? (?:postes?|categories?)|par (?:postes?|categories?)|postes?|categories?|top)\b/
      ) &&
      !T(/^ (?:a |chez )?la poste $/)
    ) {
      c.par = 'cat';
      return T(/\btop\b.*\b(depenses?|achats?|paiements?|operations?)\b/) ? 'gros' : 'top';
    }
    if (
      T(
        /\b(plus (?:gros|grosse|grosses|grand|grande|grands|grandes|cher|chere|chers|cheres|eleve|elevee|elevees|couteux|couteuse)|maximum|max|enormes?|grosses? depenses?|gros achats?)\b/
      )
    )
      return 'gros';
    if ((T(/\b(quand|c etait quand)\b/) && !T(/\b(premiere?|1ere|1er|depuis quand)\b/)) || T(/\b(dernieres?|derniers?)\b/))
      return 'dernier';
    if (T(/\b(premiere?s?|1ere|1er|depuis quand|la toute premiere)\b/)) return 'premier';
    if (T(/\b(mois par mois|annee par annee|semaine par semaine|evolution|evolue\w*|courbe|tendance|graphique|historique|au fil)\b/))
      return 'evolution';
    if (T(/\b(pourcent|pourcentage|quelle part|proportion|part (?:du|de|des|d))\b/)) return 'part';
    if (
      T(
        /\b(moyenne|moyennes|moyen|en general|d habitude|habituel\w*|typique|normalement|en temps normal|(?:par|chaque|tous les|toutes les|dans l|dans un|sur un|sur une) (?:mois|semaines?|jours?|an|ans|annees?))\b/
      )
    )
      return 'moyenne';
    if (T(/\b(bilan|resume|resumer|recap\w*|comment (?:ca )?s est passe\w*|c etait comment|raconte|se resume)\b/)) return 'bilan';
    if (T(RECU) && !(ent && T(/\bje (?:lui )?(?:ai )?(?:donne|envoye|vire)\b/))) return 'recu';
    if (
      p &&
      !ent &&
      !c.type &&
      !c.wd &&
      !c.enLigne &&
      !c.mots.length &&
      !c.min &&
      !c.max &&
      !DEP.test(s) &&
      !T(/\b(combien|operations?|paiements?|transactions?|liste|total)\b/)
    )
      return p.jour ? 'jour' : 'bilan';
    if (
      ent ||
      c.min != null ||
      c.max != null ||
      c.wd ||
      c.type ||
      c.enLigne ||
      c.mots.length ||
      DEP.test(s) ||
      (T(/\b(combien|total|operations?|paiements?|transactions?|mouvements?|liste)\b/) &&
        (p || T(/\b(operations?|paiements?|transactions?|mouvements?)\b/)))
    )
      return 'depense';
    return null;
  }
  // un mot tapé se cherche au début d'un mot du libellé ; court, il doit être entier (« vie » n'est pas « Vieilly »)
  const aMot = (x, w) => {
      w = w.trim();
      return x.txt.includes(' ' + w + (w.length < 5 ? ' ' : ''));
    },
    ARG =
      /\b(combien|chez|euros?|prix|cout\w*|achet\w*|achats?|paie\w*|paye\w*|paiements?|operations?|virements?|retraits?|argent|sous|thunes?|fric|compte|banque|magasins?|boutiques?|mois|annee|semaine|fois|dernier\w*|premier\w*)\b/;
  const LIENS =
    /^ (et|puis|alors|sinon|pareil|idem|la meme chose|meme chose|meme question|en|pour|chez|a|avec|dans|sur|depuis|ce|cette|le|la|les|l)\b/;
  // d'abord les « et si… », puis les pistes d'argent, puis tes opérations ; si rien ne va, une fiche de ta veille en parle peut-être
  // une question qui demande un avis, une raison ou une méthode : les chiffres de l'appareil sont justes, mais ils n'y répondent pas
  const AVIS =
    /\b(pourquoi|conseill\w*|ton avis|tu penses|tu en penses|devrais|dois je|faut il|il faut que|vaut il mieux|le mieux|meilleur\w* (?:facon|moyen|solution|choix)|comment (?:faire|je fais|je peux|puis je|gagner|eviter|economiser|reduire|payer moins|negocier)|explique\w*|ca vaut le coup|est ce une bonne|bonne idee|strategie|que faire|quoi faire)\b|\bje dois (?!combien|encore|rendre|rembourser|payer|quoi|a )\w{2,}(?:er|ir|re|oir)\b/;
  function comprendre(q, prec, o) {
    const c = comprendre0(q, prec, o || {});
    // un mot du dictionnaire, tout seul, qu'aucune opération ne porte : on l'explique au lieu de répondre « rien trouvé »
    if (c && c.m === 'depense' && c.mots.length && !c.ents.length && NEO.mots) {
      const x = NEO.mots.secours(norm(q), q);
      if (x && !filtrer(c).length) return x;
    }
    return (
      c ||
      (NEO.gains && NEO.gains.secours(norm(q), q)) ||
      (NEO.contrats && NEO.contrats.secours(lue(q), q)) ||
      (NEO.mots && NEO.mots.secours(norm(q), q)) ||
      null
    );
  }
  // tes mots à toi, appris une fois (« clopes » = tabac) : remplacés avant toute lecture, chez toi comme chez Claude
  const appris = (s) => {
    const R = (window.BUDGET_PLUS_API || {}).REG,
      W = R ? R.get('mots', null) : null;
    if (W)
      Object.keys(W).forEach((m) => {
        if (s.includes(' ' + m + ' ')) s = s.split(' ' + m + ' ').join(norm(W[m]));
      });
    return s;
  };
  // « je paie » est une dépense, « ma paie » un salaire : le verbe est remplacé avant qu'on les confonde
  const lue = (q) =>
    appris(norm(q)).replace(/ (je|tu|on|il|elle|ils|elles)( (?:la|le|les|y|en|lui|leur))? pa[iy]e(?:s|nt)?(?= )/g, ' $1$2 depense');
  function comprendre0(q, prec, o) {
    const M = NEO.M,
      s0 = lue(q),
      brut = s0.trim();
    if (!brut) return null;
    const mt = NEO.mots && NEO.mots.lire(norm(q), q);
    if (mt) return mt;
    const vl = NEO.valise && NEO.valise.lire(s0, q);
    if (vl) return vl;
    const af = NEO.autrefois && NEO.autrefois.lire(s0, q);
    if (af) return af;
    const rv = NEO.jalons && NEO.jalons.lire(s0, q);
    if (rv) return rv;
    const ct = NEO.contrats && NEO.contrats.lire(s0, q, prec);
    if (ct) return ct;
    const dh = NEO.dehors && NEO.dehors.lire(s0, q, prec);
    if (dh) return dh;
    const si = NEO.etsi && NEO.etsi.lire(s0, q, prec);
    if (si) return si;
    const pg = NEO.gains && NEO.gains.lire(s0, q, prec);
    if (pg) return pg;
    const av = NEO.contrats && NEO.contrats.avis(s0, q);
    if (av) return av;
    const fut =
      /\b(aurai|aurais|sera|serai|serais|va|vont|vais|prochaine?s?|prevue?s?|tombera?|tomber|(?:ce |c )qui tombe|qui tombent|(?:reste|encore) a payer|dans \d+|demain|a venir|finirai|restera|pourrai)\b/.test(
        s0
      ) && !/\b(j ai depense|ai je depense|etait|avais|j ai eu)\b/.test(s0);
    const pr = periodes(s0, M, fut);
    if (
      !pr.P.length &&
      / (?:en tout|au total depuis|depuis le depart|jusqu a (?:maintenant|present|aujourd hui)) /.test(pr.s) &&
      !/\b(dois|dette|dettes|reste|solde|compte)\b/.test(pr.s)
    )
      pr.P.push(Object.assign(pr.tout(), {pos: 0}));
    const c = {
      q,
      s0,
      per: pr.P,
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
    };
    let s = pr.s;
    const prends = (re, f) => {
      const m = s.match(re);
      if (m && f(m) !== false) {
        s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length);
        return true;
      }
      return false;
    };
    prends(/ (?:entre|de) (\d+(?:\.\d+)?)(?: euros)? (?:et|a) (\d+(?:\.\d+)?) euros(?= )/, (m) => {
      c.min = Math.min(+m[1], +m[2]);
      c.max = Math.max(+m[1], +m[2]);
    });
    prends(
      / (?:de )?(?:plus de|superieure?s? a|au dessus de|au moins|minimum|depassant|depassent|depasse) (\d+(?:\.\d+)?)(?: euros)?(?= (?!fois|jours?|mois|ans?|semaines?|\d))/,
      (m) => {
        c.min = +m[1];
      }
    );
    prends(
      / (?:de )?(?:moins de|inferieure?s? a|en dessous de|maximum|max|au plus) (\d+(?:\.\d+)?)(?: euros)?(?= (?!fois|jours?|mois|ans?|semaines?|\d))/,
      (m) => {
        c.max = +m[1];
      }
    );
    if (
      !prends(/ (?:a |de |pour )?(\d+(?:\.\d+)?) euros(?= )/, (m) => {
        c.prix = +m[1];
      })
    )
      prends(
        / (?:a|pour|coute|depenser|mettre|payer|de cote|epargner|acheter|claquer) (\d+(?:\.\d+)?)(?= (?!fois|jours?|mois|ans?|semaines?|derni|premi|plus|operations?|achats?|depenses?|er\b))/,
        (m) => {
          c.prix = +m[1];
        }
      );
    const nn =
      s.match(
        / (?:les |mes |des |top )?(\d{1,2}) (?:derniers|dernieres|plus|premiers|premieres|operations|achats|depenses|magasins|marchands|postes)(?= )/
      ) || s.match(/ top (\d{1,2})(?= )/);
    if (nn) c.n = +nn[1];
    prends(
      / (?:le |les |tous les |chaque |mes |du |des |un )?(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)s?(?: soirs?)?(?= )/,
      (m) => {
        c.wd = [NJ.indexOf(m[1])];
      }
    );
    prends(/ (?:le |les |mes |des |chaque |du |tous les )?week end(?= )/, () => {
      c.wd = [6, 0];
    });
    prends(/ en semaine(?= )/, () => {
      c.wd = [1, 2, 3, 4, 5];
    });
    if (/ (?:en ligne|sur internet|sur le net|sur le web)(?= )/.test(s) && !/achats? en ligne/.test(s))
      prends(/ (?:en ligne|sur internet|sur le net|sur le web)(?= )/, () => {
        c.enLigne = true;
      });
    prends(/ (?:par carte|en carte|carte bancaire|a la carte)(?= )/, () => {
      c.type = 'carte';
    });
    prends(/ (?:impayes?|rejetes?|prelevements? rejetes?|refuses?)(?= )/, () => {
      c.type = 'impaye';
    });
    if (/ virements?(?= )/.test(s) && !/\b(dernier|premier|prochain)\b/.test(s0)) c.type = 'virement';
    if (/ prelevements?(?= )/.test(s) && pr.P.length && !pr.P[0].futur) c.type = 'prelevement';
    const en = entites(s, M, o.enCours);
    c.ents = en.E;
    c.mots = en.mots.filter((w) => NEO.base(M).L.some((x) => aMot(x, w)));
    c.ignores = en.mots.filter((w) => !c.mots.includes(w));
    if (!c.ents.length && !c.mots.length && !c.per.length && c.prix == null && c.ignores.length && !DEP.test(s0)) {
      if (brut.split(' ').length > 2 && !ARG.test(s0)) c.etranger = true;
      c.mots = c.ignores;
      c.ignores = [];
    }
    if (/\b(par|chaque|tous les) mois\b|mois par mois|\bmensuel/.test(s0)) c.par = 'mois';
    else if (/\b(par|chaque|toutes les) semaines?\b|hebdo/.test(s0)) c.par = 'semaine';
    else if (/\b(par|chaque|tous les) jours?\b|quotidien/.test(s0)) c.par = 'jour';
    else if (/\b(par|chaque|tous les|dans l) (an|ans|annee)\b|annee par annee|\bannuel/.test(s0)) c.par = 'an';
    c.ents = c.ents.filter(
      (x) =>
        !x.salaire ||
        /\b(salaires?|paies?|fiche de paie)\b/.test(pr.s) ||
        (/\bpaye\b/.test(pr.s) && /\b(ma|la|quand|prochaine|derniere|de) paye\b/.test(pr.s))
    );
    // l'argent venu de ta mère, d'un proche : « combien ma mère m'a donné »
    if (/\b(m a|m ont|t a) \w+|\b(de la part|recu de|venant)\b/.test(s0) && RECU.test(s0)) c.sens = 'recu';
    if (/\b(j ai|je lui ai|lui ai|j avais|je) (?:deja )?(?:donne|envoye|vire|verse|rembourse|rendu|prete|file)\b/.test(s0)) c.sens = 'dep';
    c.m = mesurer(pr.s, c, M);
    if (c.m === 'dernier' && / (?:derniers|dernieres) /.test(' ' + s0 + ' ')) {
      c.plu = 1; // « mes dernières opérations » : la liste, pas une seule
      if (/ (?:depenses|achats|paiements) /.test(' ' + s0 + ' ')) c.depSeul = 1;
    }
    if (
      (c.etranger && (!c.m || c.m === 'depense')) ||
      (c.ignores.length &&
        !prec &&
        !o.enCours &&
        !ARG.test(s0) &&
        !DEP.test(s0) &&
        brut.split(' ').length > 3 &&
        /^(bilan|jour|depense|solde|top)$/.test(c.m || 'depense'))
    )
      return null;
    if (c.m === 'bilan' && (c.ignores.length || c.mots.length) && !c.per.length) return null;
    if (
      c.m === 'depense' &&
      c.ents.length &&
      !c.sens &&
      c.ents.every(
        (x) =>
          x.t === 'cat' &&
          x.v.every((v) => {
            const g = NEO.base(M).cats[v];
            return g && !(g.dep > 0) && g.L.some((y) => y.k === 'revenu');
          })
      )
    ) {
      c.m = 'recu';
      c.sens = 'recu';
    }
    if (c.ents.some((x) => x.salaire)) {
      c.sens = 'recu';
      if (c.m === 'depense') c.m = 'recu';
    }
    // « souvent », « le plus de fois » : on classe par nombre de passages, pas par euros
    if (
      c.m === 'top' &&
      /\b(souvent|frequen\w*|le plus de fois|combien de fois|habitudes?|je vais|je suis alle|je passe)\b/.test(s0) &&
      !/\b(depens\w*|euros|cher|chere|cout\w*|argent)\b/.test(s0)
    )
      c.tri = 'nb';
    if (c.m === 'gros' && /\bachats?\b/.test(s0) && !c.type && !c.ents.length) c.type = 'achat';
    // une question qui prolonge la précédente : on garde ce qui n'a pas changé
    const suite =
      prec &&
      !o.neuf &&
      (/^ (et|puis|sinon|pareil|idem|la meme|meme)\b/.test(s0) ||
        (LIENS.test(s0) &&
          s0.trim().split(' ').length <= 5 &&
          (!c.m || c.m === 'bilan' || c.m === 'jour' || (c.m === 'depense' && !DEP.test(s0) && !/\bcombien\b/.test(s0)))));
    if (suite) {
      const nu = !c.m || (/^(bilan|jour|depense|solde)$/.test(c.m) && !DEP.test(s0) && !/\b(combien|solde|bilan|compte)\b/.test(s0));
      if (nu) {
        c.m = prec.m;
        c.par = c.par || prec.par;
        c.n = c.n || prec.n;
        c.sens = c.sens || prec.sens;
        if (c.prix == null) c.prix = prec.prix;
      }
      const autre = (e) =>
        c.ents.some(
          (x) =>
            x.t === e.t ||
            (x.t === 'cat' && e.t === 'march') ||
            (x.t === 'march' && e.t === 'cat') ||
            (/ville|zone/.test(x.t) && /ville|zone/.test(e.t))
        );
      c.ents = c.ents.concat(prec.ents.filter((e) => !autre(e)));
      if (!c.per.length) {
        c.per = prec.per.slice(0, 1);
      }
      if (c.min == null) c.min = prec.min;
      if (c.max == null) c.max = prec.max;
      if (!c.wd) c.wd = prec.wd;
      if (!c.type) c.type = prec.type;
      c.enLigne = c.enLigne || prec.enLigne;
      if (!c.mots.length && !c.ents.length) c.mots = prec.mots;
      c.suite = true;
    }
    return c.m ? c : c.ents.length || c.per.length || c.mots.length ? Object.assign(c, {m: 'depense', faible: true}) : null;
  }
  /* ---------- 5. les réponses ---------- */
  const P = (v, o) => NEO.prix(v, o),
    P0 = (v) => NEO.prix(v, {rond: 1}),
    e = (s) => B().esc(s),
    nbr = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f'),
    fois = (n) => nbr(n) + ' fois',
    maj = (s) => s.replace(/^(<[^>]+>)*(\S)/, (m) => m.slice(0, -1) + m.slice(-1).toUpperCase()),
    deN = (s) => (/^[aeiouyhàâéèêîôû]/i.test(s) ? "d'" : 'de ') + s,
    moy = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0),
    pcs = (x) => (x >= 0 ? '+' : '−') + Math.abs(Math.round(x * 100)) + ' %';
  const EN = {
    Tabac: 'en tabac',
    Courses: 'en courses',
    Essence: 'en essence',
    Transports: 'en transports',
    'Restauration rapide': 'en restauration rapide',
    'Sorties et loisirs': 'en sorties et loisirs',
    'Jeux vidéo': 'en jeux vidéo',
    Santé: 'en santé',
    Sport: 'en sport',
    'Frais bancaires': 'en frais bancaires',
    'Shopping et équipement': 'en shopping et équipement',
    'Coiffeur et vêtements': 'en coiffeur et vêtements',
    Téléphone: 'en téléphone',
    'Téléphone et internet': 'en téléphone et internet',
    'Assurance téléphone': 'en assurance de téléphone',
    'Apple Music + iCloud': 'pour Apple Music et iCloud',
    'Claude Max': 'pour Claude Max',
    'Abonnements et achats en ligne': 'en abonnements et achats en ligne',
    'Assurance auto': "pour l'assurance de ta voiture",
    'Entretien voiture': 'en entretien de voiture',
    "Jeux d'argent et crypto": "en jeux d'argent et crypto",
    Études: 'en études',
    Cadeaux: 'en cadeaux',
    Voyages: 'en voyages',
    "Retraits d'espèces": "en retraits d'espèces",
    'Aides (CAF)': 'de la CAF',
    'À identifier': 'en opérations à identifier',
    'Logement et énergie': 'en logement et énergie',
    'Virements à des proches': 'en virements à des proches',
    Remboursement: 'en dettes rendues',
    'Virement interne': 'entre tes comptes'
  };
  const enCat = (c) =>
    B().parNom(EN, c) ||
    (c === (B().PERSO || {}).enfant
      ? 'pour ' + c
      : B().PROJETS.includes(c)
        ? 'pour ton projet « ' + c + ' »'
        : /^(Virements?|Remboursements?|Chèques) /.test(c)
          ? 'en ' + c.charAt(0).toLowerCase() + c.slice(1)
          : 'en « ' + c + ' »');
  const personne = (x) =>
      x.t === 'march' && x.g && x.g.L.length > 0 && x.g.L.every((o) => o.type === 'virement') && !/^Toi,|^Ton livret/.test(x.g.nom),
    minN = (g) => (/^(Ta|Ton|Tes|Un|Une) /.test(g.nom) ? g.nom.charAt(0).toLowerCase() + g.nom.slice(1) : g.nom);
  const nomEnt = (x) =>
    x.t === 'march'
      ? x.famille
        ? maj(x.nom.replace(/^en /, ''))
        : x.v.length > 1
          ? x.nom.replace(/^chez /, '')
          : x.g.nom
      : x.t === 'ville'
        ? x.v[0]
        : x.t === 'zone'
          ? x.nom
            ? x.nom.replace(/^(en|dans la|dans) /, '').replace(/^./, (m) => m.toUpperCase())
            : x.v[0]
          : x.t === 'grp'
            ? x.v[0]
            : x.voiture
              ? 'Ta voiture'
              : x.v.length > 1
                ? x.v.join(', ')
                : x.v[0];
  const aVille = (v) =>
    window.HORIZON && window.HORIZON.aVille
      ? window.HORIZON.aVille(v)
      : /^Le /.test(v)
        ? 'au ' + v.slice(3)
        : /^Les /.test(v)
          ? 'aux ' + v.slice(4)
          : 'à ' + v;
  const dire = (x, recu) =>
    x.t === 'cat'
      ? x.nom || x.v.map(enCat).join(' et ')
      : x.t === 'march'
        ? x.famille || x.v.length > 1
          ? x.nom
          : personne(x)
            ? recu
              ? deN(minN(x.g))
              : 'à ' + minN(x.g)
            : 'chez ' + x.g.nom
        : x.t === 'ville'
          ? aVille(x.v[0])
          : x.t === 'zone'
            ? x.nom || (zonesR()[x.v[0]] || {}).nom || 'dans la zone « ' + x.v[0] + ' »'
            : x.nom;
  const JS = ['le dimanche', 'le lundi', 'le mardi', 'le mercredi', 'le jeudi', 'le vendredi', 'le samedi'],
    TY = {virement: 'par virement', prelevement: 'en prélèvements', carte: 'par carte', impaye: 'en paiements rejetés', achat: "d'achats"};
  function sujet(c, recu) {
    const L = c.ents.map((x) => e(dire(x, recu)));
    let t = L.length > 1 && c.ents.every((x) => x.t === c.ents[0].t) ? L.slice(0, -1).join(', ') + ' et ' + L[L.length - 1] : L.join(' ');
    if (c.type) t += ' ' + (c.type === 'virement' && recu ? 'par virement' : TY[c.type]);
    if (c.enLigne) t += ' en ligne';
    if (c.wd) t += ' ' + (c.wd.length === 2 ? 'le week-end' : c.wd.length === 5 ? 'en semaine' : JS[c.wd[0]]);
    if (c.mots.length) t += ' avec « ' + e(c.mots.join(' ')) + ' » dans le libellé';
    if (c.min != null && c.max != null) t += ' en paiements de ' + P0(c.min) + ' à ' + P0(c.max);
    else if (c.min != null) t += ' en paiements de plus de ' + (c.min % 1 ? P(c.min) : P0(c.min));
    else if (c.max != null) t += ' en paiements de moins de ' + (c.max % 1 ? P(c.max) : P0(c.max));
    if (c.prix != null && c.m === 'depense') t += ' en paiements de ' + P(c.prix) + ' pile';
    return t.trim();
  }
  // un filtre qui ne nomme rien (période, jour de semaine, montant) garde la règle de la dépense : projets et dettes à part, et les morceaux font toujours le total
  const sansNom = (c) => !c.ents.length && !c.mots.length && !c.type && !c.enLigne && !(c.prix != null && c.m === 'depense');
  const nomPer = (p) => (p ? e(p.nom) : ''),
    vide = (c) =>
      !c.ents.length &&
      !c.mots.length &&
      c.min == null &&
      c.max == null &&
      !c.wd &&
      !c.type &&
      !c.enLigne &&
      !(c.prix != null && c.m === 'depense');
  const NOMM = {
    depense: 'Dépenses',
    recu: 'Argent reçu',
    nombre: 'Combien de fois',
    moyenne: 'Moyenne',
    gros: 'Plus gros paiements',
    dernier: 'Dernière fois',
    premier: 'Première fois',
    top: 'Classement',
    record: 'Record',
    evolution: 'Évolution',
    comparer: 'Comparaison',
    pourquoi: 'Pourquoi',
    solde: 'Solde',
    reste: 'Ce qui te reste',
    tenir: "Jusqu'à la paye",
    enveloppe: 'Enveloppes',
    prochain: 'À venir',
    paye: 'Paye',
    dettes: 'Dettes',
    abos: 'Abonnements',
    decouvert: 'Découvert',
    souszero: 'Sous zéro',
    riche: 'Devenir riche',
    extreme: 'Solde extrême',
    sans: 'Jours sans dépense',
    acheter: 'Achat',
    epargne: 'Mettre de côté',
    atteindre: 'Atteindre',
    capacite: 'Mettre de côté',
    part: 'Part',
    bilan: 'Bilan',
    jour: 'Ce jour-là',
    vigie: 'À savoir',
    aide: 'Aide',
    fiab: 'Fiabilité',
    sansnom: 'Sans détail',
    prouver: 'Preuve',
    ouvrir: 'Écran',
    salut: 'Bonjour',
    lieu: "Où j'étais"
  };
  const ailleurs = (c) =>
    NEO.jalons && NEO.jalons.sait(c)
      ? NEO.jalons
      : c.m === 'valise'
        ? NEO.valise
        : c.m === 'autrefois'
          ? NEO.autrefois
          : c.m === 'contrats'
            ? NEO.contrats
            : c.m === 'si'
              ? NEO.etsi
              : NEO.gains && NEO.gains.sait(c)
                ? NEO.gains
                : NEO.dehors && NEO.dehors.sait(c)
                  ? NEO.dehors
                  : null; // les « et si… » et les pistes savent se nommer elles-mêmes
  const nommer = (c) => {
      const x = ailleurs(c);
      return x ? x.nom(c) : nommer0(c);
    },
    nommer0 = (c) =>
      [NOMM[c.m] || c.m]
        .concat(
          c.prix != null ? [B().eur(c.prix)] : [],
          c.ents.map(nomEnt),
          c.mots.length ? ['« ' + c.mots.join(' ') + ' »'] : [],
          c.wd ? [c.wd.length === 2 ? 'week-ends' : JS[c.wd[0]].replace('le ', '') + 's'] : [],
          c.per.map((p) => p.nom.replace(/^(en|sur les|sur) /, ''))
        )
        .filter(Boolean)
        .join(' · ');
  const avec = (c, o) => Object.assign({}, c, {q: null, suite: false, faible: false, defaut: false, n: null}, o);

  function filtrer(c, per, o) {
    o = o || {};
    const X = NEO.base(NEO.M),
      G = {};
    let L = X.L;
    if (!o.sansEnt)
      c.ents.forEach((x) => {
        const s = (G[x.t] = G[x.t] || new Set());
        x.v.forEach((v) => s.add(v));
      });
    const pm = per && per.mois ? [per.a.slice(0, 7), per.b.slice(0, 7)] : null,
      wd = c.wd ? new Set(c.wd) : null,
      W = c.mots.map((w) => ' ' + w),
      pile = c.prix != null && c.m === 'depense' ? c.prix : null;
    return L.filter((x) => {
      if (
        pm
          ? x.mois < pm[0] || x.mois > pm[1]
          : per && (x.date < per.a || x.date > per.b || (per.seg && !per.seg.some((s) => x.date >= s.a && x.date <= s.b)))
      )
        return false;
      if (x.k === 'epargne_in' || x.k === 'epargne_out') {
        if (!(G.cat && G.cat.has(x.cat)) && !(G.march && G.march.has(x.cle))) return false;
      }
      if (G.cat && !G.cat.has(x.cat)) return false;
      if (G.grp && !G.grp.has(x.grp)) return false;
      if (G.march && !G.march.has(x.cle)) return false;
      if (G.ville && !G.ville.has(x.ville)) return false;
      if (G.zone && !G.zone.has(x.zone)) return false;
      if (wd && !wd.has(x.wd)) return false;
      const a = Math.abs(x.v);
      if ((c.min != null || c.max != null || pile != null) && c.sens !== 'recu' && x.v > 0) return false;
      if (c.min != null && a < c.min) return false;
      if (c.max != null && a > c.max) return false;
      if (pile != null && Math.abs(a - pile) > 0.005) return false;
      if (
        c.type &&
        (c.type === 'achat' ? x.type === 'virement' || x.type === 'retrait' || x.type === 'frais' || x.k === 'dette' : x.type !== c.type)
      )
        return false;
      if (c.enLigne && !x.enLigne) return false;
      return !W.length || W.every((w) => aMot(x, w));
    });
  }
  const estPers = (c) => (c.ents.length > 0 && c.ents.every(personne)) || (c.type === 'virement' && !c.ents.some((x) => x.t !== 'march'));
  // la valeur d'un groupe : rien de nommé = la dépense du moteur ; un poste, une enseigne, un lieu ou un mot = tout ce qui correspond, remboursements déduits ; une personne = ce que tu lui as envoyé
  function valeur(c, L, recu) {
    const R = NEO.bilan(L);
    if (recu)
      return estPers(c) || c.ents.length
        ? B().r2(
            B().sum(
              L.filter((x) => x.v > 0),
              (x) => x.v
            )
          )
        : R.recu;
    if (estPers(c)) return R.sortie;
    return sansNom(c) ? R.dep : R.tout;
  }
  const compte = (c, L, recu) =>
    recu
      ? L.filter((x) => x.v > 0 && (c.ents.length || x.k === 'revenu')).length
      : sansNom(c)
        ? NEO.bilan(L).nbDep
        : L.filter((x) => x.v < 0).length;
  const montrables = (c, L, recu) =>
    L.filter((x) =>
      recu
        ? x.v > 0 && (c.ents.length || c.mots.length || x.k === 'revenu')
        : sansNom(c)
          ? x.k === 'depense' || x.k === 'rembachat'
          : estPers(c)
            ? x.v < 0
            : true
    )
      .slice()
      .reverse();
  function lesMois(a, z) {
    const b = B(),
      R = [];
    let m = a;
    for (let i = 0; i < 120 && m <= z; i++) {
      R.push(m);
      m = b.nextM(m);
    }
    return R;
  }
  function parMois(c, ms, recu, enNb) {
    const G = {};
    filtrer(c, {a: ms[0] + '-01', b: ms[ms.length - 1] + '-28', mois: true}).forEach((x) => (G[x.mois] = G[x.mois] || []).push(x));
    return ms.map((m) => ({m, v: G[m] ? (enNb ? compte(c, G[m], recu) : valeur(c, G[m], recu)) : 0, nb: G[m] ? compte(c, G[m], recu) : 0}));
  }
  // le dernier jour que ta banque a montré, et le mois qu'elle n'a pas fini de montrer : aujourd'hui et ce mois-ci tant qu'elle parle
  const VU = () => NEO.M.connuLe || NEO.M.today,
    VUM = () => (NEO.M.vieux ? VU().slice(0, 7) : NEO.M.cur);
  const reculM = (m, k) => {
      for (let i = 0; i < k; i++) m = B().prevM(m);
      return m;
    },
    mPer = (m) => {
      const b = B();
      return {a: m + '-01', b: m + '-' + p2(b.dim(m)), mois: true, un: true, nom: 'en ' + b.fml(m), futur: m > NEO.M.cur};
    },
    aPer = (y) => ({a: y + '-01-01', b: y + '-12-31', mois: true, an: true, nom: 'en ' + y, futur: false}),
    toutPer = () => ({a: NEO.M.months[0] + '-01', b: NEO.M.today, mois: true, tout: true, nom: 'depuis ' + B().fml(NEO.M.months[0])});
  const der12 = (complets) => {
    const M = NEO.M,
      z = complets ? B().prevM(VUM()) : VUM(),
      a = reculM(z, 11);
    return {
      a: (a < M.months[0] ? M.months[0] : a) + '-01',
      b: z + '-28',
      mois: true,
      glisse: true,
      nom: 'sur les 12 derniers mois' + (complets ? ' complets' : '')
    };
  };
  function graphMois(c, per, recu, enNb) {
    // un mois choisi → ses 12 derniers mois ; une plage → ses mois
    const M = NEO.M,
      un = per && per.a.slice(0, 7) === per.b.slice(0, 7),
      z = !per || per.tout || per.b.slice(0, 7) > VUM() ? VUM() : per.b.slice(0, 7);
    let a = un ? reculM(z, 11) : !per ? reculM(z, 11) : per.a.slice(0, 7);
    if (a < M.months[0]) a = M.months[0];
    const ms = lesMois(a, z),
      S = parMois(c, ms, recu, enNb);
    if (S.filter((x) => x.v).length < 1 || S.length < 2) return null;
    return {
      t: 'mois',
      L: S.map((x) => ({
        m: x.m,
        v: x.v,
        nb: x.nb,
        on: un && x.m === z,
        enCours: x.m === VUM(),
        c: avec(c, {m: enNb ? 'nombre' : recu ? 'recu' : 'depense', per: [mPer(x.m)], sens: recu ? 'recu' : c.sens})
      })),
      nb: !!enNb
    };
  }
  const finPer = (c, per) =>
    per && per.un && per.a.slice(0, 7) === VUM()
      ? ", pour l'instant"
      : per && per.an && per.a.slice(0, 4) === VUM().slice(0, 4)
        ? ", pour l'instant"
        : '';
  const dateDe = (x) =>
    'le ' +
    B().fj(x.date) +
    ' ' +
    x.date.slice(0, 4) +
    (x.mois && x.mois !== x.date.slice(0, 7) ? ' (compté en ' + B().fml(x.mois) + ')' : '');
  const sources = (n, plus) => 'Calculé sur ' + B().plural(n, 'opération') + ', sur ton appareil' + (plus ? '. ' + plus : '') + '.';
  function parDefaut(c, per) {
    if (c.per.length) return c.per[0];
    c.defaut = true;
    c.pus = [per];
    return per;
  }

  const REP = {};
  REP.depense = (c) => {
    const b = B(),
      M = NEO.M,
      categ = c.ents.some((x) => x.t === 'cat' || x.t === 'grp') && !c.ents.some((x) => /march|ville|zone/.test(x.t)),
      per = parDefaut(
        c,
        vide(c) || (categ && !c.wd && valeur(c, filtrer(c, mPer(M.cur))) > 0) ? mPer(M.cur) : categ || c.wd ? der12() : toutPer()
      ),
      L = filtrer(c, per),
      v = valeur(c, L),
      n = compte(c, L),
      R = NEO.bilan(L),
      su = sujet(c),
      pers = estPers(c),
      notes = [],
      suites = [];
    let ref = null;
    if (!L.length) {
      const La = filtrer(c, null);
      return {
        gros: 0,
        phrase: 'Aucune dépense ' + su + ' ' + nomPer(per) + '.',
        notes: La.length
          ? [
              (() => {
                const Lb = La.filter((x) => x.date < per.a && x.v < 0),
                  d = Lb[Lb.length - 1];
                return d ? 'La précédente : ' + P(-d.v) + ', ' + e(d.nom) + ', le ' + b.fj(d.date) + ' ' + d.date.slice(0, 4) + '.' : '';
              })()
            ]
          : c.mots.length
            ? ["Je n'ai rien trouvé avec ce mot dans tes " + nbr(M.ops.length) + ' opérations.']
            : [],
        vide: !La.length,
        graph: La.length ? graphMois(c, null) : null,
        ops: [],
        suites: La.length ? [['Depuis le début', avec(c, {per: [toutPer()]})]] : [],
        n: 0
      };
    }
    const verbe = pers ? 'envoyé' : 'dépensé',
      phrase =
        v < -0.005
          ? "On t'a rendu " + P(-v) + ' de plus que ce que tu as dépensé ' + su + ' ' + nomPer(per) + '.'
          : 'Tu as ' + verbe + ' <b>' + P(v) + '</b> ' + su + ' ' + nomPer(per) + (n > 1 ? ', en ' + fois(n) : '') + finPer(c, per) + '.';
    if (sansNom(c) && (R.projets || R.dettes))
      notes.push(
        'À part : ' +
          [R.projets ? P0(R.projets) + ' de projets' : '', R.dettes ? P0(R.dettes) + ' de dettes rendues' : '']
            .filter(Boolean)
            .join(' et ') +
          '.'
      );
    if (!pers && R.rembourse > 0.005) notes.push('Remboursements déjà retirés : ' + P(R.rembourse) + '.');
    if (pers) {
      const r = valeur(c, L, true);
      if (r)
        notes.push(
          "Dans l'autre sens, tu as reçu " + P(r) + ', soit ' + P(Math.abs(v - r)) + (v >= r ? ' envoyés' : ' reçus') + ' de plus.'
        );
    }
    if (c.wd && !per.jour) {
      let k = 0;
      const z = window.TEMPS.num(per.b > VU() ? VU() : per.b);
      for (let j = window.TEMPS.num(per.a < M.months[0] + '-01' ? M.months[0] + '-01' : per.a); j <= z; j++)
        if (c.wd.includes((j + 4) % 7)) k++;
      const t = NEO.bilan(filtrer(avec(c, {wd: null, m: 'depense'}), per)).dep;
      if (k)
        notes.push(
          P(v / (c.wd.length === 2 ? k / 2 : k)) +
            ' par ' +
            (c.wd.length === 2 ? 'week-end' : c.wd.length === 5 ? 'jour de semaine' : JS[c.wd[0]].replace('le ', '')) +
            ' en moyenne' +
            (vide(avec(c, {wd: null})) && t > 0 ? ', ' + Math.round((v / t) * 100) + ' % de tes dépenses' : '') +
            '.'
        );
    }
    if (per.un && !pers) {
      const m = per.a.slice(0, 7),
        med = NEO.habituel(M, m, (k) => valeur(c, filtrer(c, mPer(k)))),
        env =
          m === M.cur && c.ents.length === 1 && c.ents[0].t === 'cat' && c.ents[0].v.length === 1 ? NEO.enveloppe(c.ents[0].v[0]) : null;
      if (env) ref = {v: env, nom: 'enveloppe'};
      if (med >= 10 && (!env || (med > env * 0.5 && med < env * 2))) {
        const d = v / med - 1;
        if (!env) ref = {v: med, nom: 'habituel'};
        notes.push(
          'Ton mois habituel : ' +
            P0(med) +
            (m === VUM()
              ? '. Tu en es à ' +
                (v / med > 3 ? b.dec(v / med) + ' fois ça' : Math.round((v / med) * 100) + ' %') +
                ', au jour ' +
                +VU().slice(8) +
                ' sur ' +
                b.dim(m) +
                '.'
              : v / med > 3
                ? ', soit ' + b.dec(v / med) + ' fois plus.'
                : ', soit ' + pcs(d) + '.')
        );
      }
    }
    if (per.an && !pers) {
      const y = +per.a.slice(0, 4),
        cur = y === +VU().slice(0, 4),
        Lp = filtrer(c, aPer(y - 1)),
        vp = cur
          ? valeur(
              c,
              Lp.filter((x) => x.date.slice(5) <= VU().slice(5))
            )
          : valeur(c, Lp);
      if (vp > 0.5 && y - 1 + '-01' >= M.months[0])
        notes.push((cur ? 'Au même jour en ' : 'En ') + (y - 1) + ' : ' + P0(vp) + ', soit ' + pcs(v / vp - 1) + '.');
    }
    const cles = [];
    if (n > 1)
      cles.push([
        'Par paiement',
        P(
          b.sum(
            L.filter((x) => x.v < 0),
            (x) => -x.v
          ) / L.filter((x) => x.v < 0).length
        ),
        'en moyenne'
      ]);
    const g = L.filter((x) => x.v < 0 && (vide(c) ? x.k === 'depense' : true)).sort((x, y) => x.v - y.v)[0];
    if (g && n > 1) cles.push(['Le plus gros', P(-g.v), e(g.nom) + ', ' + b.fjs(g.date)]);
    if (!per.un && !per.jour && per.mois) {
      const ms = lesMois(
        per.a.slice(0, 7) < L[0].mois ? L[0].mois : per.a.slice(0, 7),
        per.b.slice(0, 7) > M.cur ? M.cur : per.b.slice(0, 7)
      );
      if (ms.length > 1) {
        cles.push(['Par mois', P0(v / ms.length), 'sur ' + ms.length + ' mois']);
        ref = {v: v / ms.length, nom: 'moyenne'};
      }
    }
    if (!vide(c) && !pers) {
      const t = NEO.bilan(
        filtrer(avec(c, {ents: [], mots: [], min: null, max: null, wd: null, type: null, enLigne: false, prix: null, m: 'depense'}), per)
      )[sansNom(c) ? 'dep' : 'tout'];
      if (t > 0 && v / t < 0.995) cles.push(['Part de tes sorties', Math.round((v / t) * 100) + ' %', nomPer(per)]);
    }
    if (per.un && c.ents.length === 1 && c.ents[0].t === 'cat' && c.ents[0].v.length === 1) {
      const en = (M.D.enveloppes || []).find((x) => x.categorie === c.ents[0].v[0]);
      if (en && per.a.slice(0, 7) === M.cur) {
        const r = b.n(en.budget) - v;
        cles.push(['Enveloppe', r >= 0 ? 'reste ' + P(r) : P(-r) + ' en trop', 'sur ' + P(b.n(en.budget)), r < 0 ? 'n-alerte' : '']);
      }
    }
    if (c.per.length && !per.tout) suites.push(['Depuis le début', avec(c, {per: [toutPer()]})]);
    if (!per.un) suites.push(['Ce mois-ci', avec(c, {per: [mPer(M.cur)]})]);
    if (!per.an) suites.push(['En ' + M.cur.slice(0, 4), avec(c, {per: [aPer(M.cur.slice(0, 4))]})]);
    if (per.an && +per.a.slice(0, 4) - 1 + '-12' >= M.months[0])
      suites.push(['Et en ' + (+per.a.slice(0, 4) - 1) + ' ?', avec(c, {per: [aPer(+per.a.slice(0, 4) - 1)]})]);
    if (!c.ents.some((x) => x.t === 'march')) suites.push(['Chez qui ?', avec(c, {m: 'top', par: 'march', per: [per]})]);
    if (c.ents.some((x) => /ville|zone|march/.test(x.t)) && !pers)
      suites.push(['Pour quoi ?', avec(c, {m: 'top', par: 'cat', per: [per]})]);
    if (per.un && vide(c)) suites.push(['Pourquoi ?', avec(c, {m: 'pourquoi', per: [per]})]);
    if (!vide(c)) suites.push(['La dernière fois', avec(c, {m: 'dernier', per: []})]);
    const graph = per.jour || (!per.mois && !per.seg && dureeJ(per) <= 62) ? graphJours(c, per) : graphMois(c, per);
    if (graph && graph.t === 'mois' && ref) graph.ref = ref;
    return {gros: v, phrase, notes, cles, graph, ops: montrables(c, L), suites, n: L.length};
  };
  const dureeJ = (p) => (p.seg || [p]).reduce((n, s) => n + window.TEMPS.num(s.b) - window.TEMPS.num(s.a) + 1, 0); // une période en plusieurs séjours ne compte que ses vrais jours
  function graphJours(c, per, recu) {
    const b = B(),
      n = dureeJ(per);
    if (per.seg || n < 2 || n > 62) return null;
    const G = {};
    filtrer(c, per).forEach((x) => (G[x.date] = G[x.date] || []).push(x));
    const L = [];
    for (let k = 0; k < n; k++) {
      const d = b.addDays(per.a, k);
      if (d > VU()) break;
      L.push({d, v: G[d] ? valeur(c, G[d], recu) : 0});
    }
    return L.some((x) => x.v) && L.length > 1 ? {t: 'jours', L} : null;
  }
  REP.recu = (c) => {
    const b = B(),
      M = NEO.M,
      per = parDefaut(c, c.ents.length ? toutPer() : mPer(M.cur)),
      L = filtrer(c, per),
      v = valeur(c, L, true),
      n = compte(c, L, true),
      R = NEO.bilan(L),
      pers = estPers(c),
      qui = c.ents[0],
      notes = [],
      cles = [];
    let phrase;
    if (!v)
      phrase =
        (pers ? maj(e(minN(qui.g))) + " ne t'a rien envoyé " : "Tu n'as rien reçu " + (c.ents.length ? sujet(c, true) + ' ' : '')) +
        nomPer(per) +
        '.';
    else if (pers) phrase = maj(e(minN(qui.g))) + " t'a envoyé <b>" + P(v) + '</b> ' + nomPer(per) + (n > 1 ? ', en ' + fois(n) : '') + '.';
    else
      phrase =
        'Tu as ' +
        (c.ents.length ? 'reçu' : 'gagné') +
        ' <b>' +
        P(v) +
        '</b> ' +
        (c.ents.length ? sujet(c, true) + ' ' : '') +
        nomPer(per) +
        finPer(c, per) +
        '.';
    if (!c.ents.length) {
      if (R.salaire)
        cles.push([
          'Salaires',
          P0(R.salaire),
          nbr(L.filter((x) => x.cat === 'Revenus' || x.cat === 'Salaire').length) +
            ' versement' +
            (L.filter((x) => x.cat === 'Revenus' || x.cat === 'Salaire').length > 1 ? 's' : '')
        ]);
      if (R.aides) cles.push(['Aides', P0(R.aides), 'famille, CAF, chèques']);
      if (R.extra) cles.push(['Revenus en plus', P0(R.extra), '']);
      if (R.prets) notes.push('Plus ' + P(R.prets) + ' prêtés : à rendre, donc pas compté comme gagné.');
      if (R.rembourse) notes.push(P(R.rembourse) + " de remboursements d'achats sont comptés en moins dans tes dépenses, pas ici.");
      if (!per.un && v) {
        const ms = lesMois(
          per.a.slice(0, 7) < M.months[0] ? M.months[0] : per.a.slice(0, 7),
          per.b.slice(0, 7) > M.cur ? M.cur : per.b.slice(0, 7)
        );
        cles.push(['Par mois', P0(v / ms.length), 'sur ' + ms.length + ' mois']);
      }
    } else {
      const env = R.sortie;
      if (pers && env)
        notes.push(
          "Dans l'autre sens, tu as envoyé " + P(env) + ', soit ' + P(Math.abs(v - env)) + (v >= env ? ' reçus' : ' envoyés') + ' de plus.'
        );
      const d = L.filter((x) => x.v > 0).pop();
      if (d) notes.push('Le dernier : ' + P(d.v) + ' le ' + b.fj(d.date) + ' ' + d.date.slice(0, 4) + '.');
      if (M.aideFinie && qui && qui.v[0] === plat(B().PERSO.proche).toUpperCase())
        notes.push('Cette aide est finie depuis que tu as ton salaire.');
      if (n > 1) cles.push(['En moyenne', P(v / n), 'par versement']);
    }
    const suites = [];
    if (!per.tout) suites.push(['Depuis le début', avec(c, {per: [toutPer()], sens: 'recu'})]);
    [0, 1, 2].forEach((k) => {
      const y = +M.cur.slice(0, 4) - k;
      if (!(per.an && per.a.slice(0, 4) === String(y))) suites.push(['En ' + y, avec(c, {per: [aPer(y)], sens: 'recu'})]);
    });
    return {gros: v, phrase, notes, cles, graph: graphMois(c, per, true), ops: montrables(c, L, true), suites, n: L.length};
  };
  REP.nombre = (c) => {
    const b = B(),
      M = NEO.M,
      per = parDefaut(c, toutPer()),
      recu = c.sens === 'recu',
      L = filtrer(c, per),
      n = compte(c, L, recu),
      v = valeur(c, L, recu),
      notes = [],
      J = Array.from(new Set(L.filter((x) => (recu ? x.v > 0 : x.v < 0)).map((x) => x.j))).sort((x, y) => x - y);
    if (J.length > 2) notes.push('En moyenne tous les ' + b.dec((J[J.length - 1] - J[0]) / (J.length - 1)) + ' jours.');
    if (c.ents.some((x) => x.t === 'cat' && x.v[0] === 'Tabac'))
      notes.push('Je compte les passages en caisse : la banque ne dit pas combien de paquets il y avait.');
    return {
      gros: n,
      phrase:
        (n ? '<b>' + (vide(c) ? nbr(n) + (recu ? ' versement' : ' paiement') + (n > 1 ? 's' : '') : fois(n)) + '</b> ' : 'Jamais ') +
        sujet(c, recu) +
        ' ' +
        nomPer(per) +
        (n ? ', pour ' + P(v) + ' en tout' : '') +
        finPer(c, per) +
        '.',
      notes,
      cles:
        n > 1
          ? [
              ['Par fois', P(v / n), 'en moyenne'],
              [
                'Dernière fois',
                b.fjs(J.length ? L[L.length - 1].date : M.today),
                J.length ? NEO.dansJ(J[J.length - 1] - window.TEMPS.num(M.today)) : ''
              ]
            ]
          : [],
      graph: graphMois(c, per, recu, true),
      ops: montrables(c, L, recu),
      suites: [
        ['Combien en euros ?', avec(c, {m: recu ? 'recu' : 'depense', per: [per]})],
        ['Mois par mois', avec(c, {m: 'evolution', per: []})]
      ].concat(
        per.tout
          ? [['En ' + M.cur.slice(0, 4), avec(c, {per: [aPer(M.cur.slice(0, 4))]})]]
          : [['Depuis le début', avec(c, {per: [toutPer()]})]]
      ),
      n: L.length
    };
  };
  // ce que prévoient tes enveloppes pour ces postes à partir du mois prochain : une moyenne passée ne dit rien d'une charge qui vient de commencer
  function prevuPour(c) {
    const M = NEO.M,
      b = B(),
      m = b.nextM(M.cur),
      cats = new Set([].concat(...c.ents.map((x) => (x.t === 'cat' ? x.v : ['?']))));
    if (
      !cats.size ||
      cats.has('?') ||
      cats.has('Revenus') ||
      c.mots.length ||
      c.wd ||
      c.min != null ||
      c.max != null ||
      c.type ||
      c.enLigne
    )
      return null;
    const L = (M.D.enveloppes || []).filter((x) => cats.has(x.categorie) && b.n(x.budget) > 0 && (!x.debut || x.debut <= m));
    return L.length ? {m, L, v: b.sum(L, (x) => b.n(x.budget)), neuf: L.some((x) => x.debut && x.debut > M.cur)} : null;
  }
  // tout a commencé ce mois-ci : une moyenne, ou un « par an », serait inventé
  function tropTot(c, L, v, n, recu, enN) {
    const b = B(),
      M = NEO.M,
      pv = recu || enN ? null : prevuPour(c),
      d = L.reduce((a, x) => (x.date < a ? x.date : a), L[0].date);
    return {
      gros: v,
      phrase:
        '<b>' +
        (enN ? fois(n) : P(v)) +
        '</b>' +
        (sujet(c, recu) ? ' ' + sujet(c, recu) : '') +
        ' depuis le ' +
        b.fj(d) +
        ' : trop tôt pour une moyenne honnête.' +
        (pv ? ' Ton enveloppe prévoit <b>' + P(pv.v) + '</b> par mois.' : ''),
      notes: ['Je ne vois rien avant le ' + b.fj(d) + ' : il me faut un mois complet, et trois pour en être sûr.'],
      cles: [
        ['Ce mois-ci', enN ? fois(n) : P(v), enN ? '' : fois(n)],
        pv ? ['Ton enveloppe', P0(pv.v), 'par mois'] : null,
        pv ? ['Sur un an', P0(pv.v * 12), 'si tu la tiens'] : null
      ].filter(Boolean),
      ops: montrables(c, L, recu),
      suites: [
        ['Ce mois-ci', avec(c, {m: recu ? 'recu' : 'depense', par: null, per: [mPer(M.cur)]})],
        ['Mes enveloppes', avec(c, {m: 'enveloppe', per: [], ents: [], par: null})]
      ],
      n: L.length
    };
  }
  REP.moyenne = (c) => {
    const b = B(),
      M = NEO.M,
      num = window.TEMPS.num,
      s = c.s0 || '',
      recu = c.sens === 'recu' || (RECU.test(s) && !DEP.test(s)),
      par = c.par || 'mois',
      enN = !!c.enNb,
      prem = (filtrer(c, null)[0] || {}).mois;
    let per = c.per[0] || null;
    if (!per) {
      per = der12(true);
      c.defaut = true;
      if (prem && prem > per.a.slice(0, 7)) per = {a: prem + '-01', b: per.b, mois: true, nom: 'depuis ' + b.fml(prem)};
      if (per.a > per.b) per = mPer(M.cur);
    }
    const L = filtrer(c, per),
      n = compte(c, L, recu),
      v = enN ? n : valeur(c, L, recu),
      z = per.b > VU() ? VU() : per.b,
      a0 = per.a < M.months[0] + '-01' ? M.months[0] + '-01' : per.a,
      fin = per.mois && z.slice(0, 7) < VUM() ? z.slice(0, 7) + '-' + b.dim(z.slice(0, 7)) : z,
      jours = Math.max(
        1,
        per.seg
          ? per.seg.reduce((n, s) => n + Math.max(0, num(s.b < fin ? s.b : fin) - num(s.a > a0 ? s.a : a0) + 1), 0)
          : num(fin) - num(a0) + 1
      ),
      ms = lesMois(a0.slice(0, 7), z.slice(0, 7)),
      S = parMois(c, ms, recu, enN).map((x) => x.v),
      notes = [];
    const F = (x) => (enN ? b.dec(x) + ' fois' : P(x)),
      F0 = (x) => (enN ? fois(Math.round(x)) : P0(x));
    let x, u;
    if (/\b(par fois|panier|ticket moyen|par passage|par paiement|par achat)\b/.test(s)) {
      x = valeur(c, L, recu) / Math.max(1, n);
      u = 'par passage';
    } else if (par === 'jour') {
      x = v / jours;
      u = 'par jour';
    } else if (par === 'semaine') {
      x = (v / jours) * 7;
      u = 'par semaine';
    } else if (par === 'an') {
      x = (v / jours) * 365.25;
      u = 'par an';
    } else if (per.seg) {
      x = ((v / jours) * 365.25) / 12;
      u = 'par mois';
    } else {
      x = v / ms.length;
      u = 'par mois';
      if (S.length > 3) {
        const mx = Math.max(...S);
        notes.push(
          'Un mois sur deux est à ' + F0(b.median(S)) + ' ou moins. Le plus haut : ' + F0(mx) + ', en ' + b.fml(ms[S.indexOf(mx)]) + '.'
        );
      }
    }
    const ab =
      !enN && c.ents.length === 1 && c.ents[0].t === 'cat' && c.ents[0].v.length === 1 ? M.rec.filter((r) => r.cat === c.ents[0].v[0]) : [];
    if (ab.length && c.defaut) {
      const pm = b.sum(ab, (r) => r.montant);
      if (par === 'an') {
        x = pm * 12;
        u = "par an, au prix d'aujourd'hui,";
      }
      notes.push('Prix actuel : ' + P(pm) + ' par mois, soit ' + P0(pm * 12) + ' par an.');
    }
    if (ms[ms.length - 1] === VUM() && par === 'mois' && ms.length > 1)
      notes.push("Le mois en cours n'est pas fini : il tire la moyenne vers le bas.");
    if (vide(c) && !recu && !enN) notes.push('Hors projets et dettes rendues.');
    if (c.defaut && prem === M.cur && !vide(c) && L.length) return tropTot(c, L, v, n, recu, enN);
    const pv = c.defaut && par === 'mois' && !recu && !enN && u === 'par mois' ? prevuPour(c) : null,
      vt = (M.D.profil && M.D.profil[0] && M.D.profil[0].voiture) || {};
    const loin = pv && Math.abs(pv.v - x) > 0.4 * Math.max(pv.v, x),
      recente =
        loin && vt.achetee_le > per.a && pv.L.some((y) => /voiture|auto|essence/i.test(y.categorie))
          ? 'Ta voiture date du ' + b.fj(vt.achetee_le) + " : les mois d'avant ne la comptent pas."
          : '';
    // une enveloppe est un but, pas une mesure : elle ne passe devant la moyenne que si une charge n'a pas encore commencé
    if (loin && !pv.neuf)
      notes.unshift(
        recente,
        'Ton enveloppe : ' +
          P(pv.v) +
          ' par mois.' +
          (() => {
            const v0 = valeur(c, filtrer(c, mPer(M.cur)));
            return v0 > pv.v * 1.02 ? ' Ce mois-ci, tu en es déjà à ' + P(v0) + '.' : '';
          })()
      );
    if (loin && pv.neuf) {
      const plus = pv.L.map((y) => ({y, v: valeur(c, filtrer(avec(c, {ents: [{t: 'cat', v: [y.categorie]}]}), mPer(M.cur)))})).filter(
        (z) => z.v > b.n(z.y.budget) * 1.02
      );
      notes.unshift(
        "Sur les 12 derniers mois complets, c'était " + P(x) + ' par mois en moyenne. ' + recente,
        plus.length
          ? "C'est si tu tiens tes enveloppes. Ce mois-ci : " +
              plus.map((z) => e(z.y.categorie) + ' déjà à ' + P(z.v) + ' pour ' + P(b.n(z.y.budget)) + ' prévus').join(', ') +
              '.'
          : ''
      );
      return {
        gros: pv.v,
        phrase: 'Compte <b>' + P(pv.v) + '</b> par mois ' + sujet(c) + ' à partir de ' + b.fml(pv.m) + '.',
        notes,
        cles:
          pv.L.length > 1
            ? pv.L.slice(0, 3)
                .map((y) => [e(y.categorie.replace(/ \([^)]*\)/, '')), P0(b.n(y.budget)), 'par mois'])
                .concat([['Par an', P0(pv.v * 12), '']])
            : [
                ['Par an', P0(pv.v * 12), 'à ce rythme'],
                ["Jusqu'ici", P(x), 'par mois en moyenne']
              ],
        graph: graphMois(c, per, recu, enN),
        ops: montrables(c, L, recu),
        suites: [
          ['Mois par mois', avec(c, {m: 'evolution', per: []})],
          ['Ce mois-ci', avec(c, {m: 'depense', par: null, per: [mPer(M.cur)]})]
        ],
        n: L.length,
        source: 'Ce que prévoient tes enveloppes, comparé à ' + b.plural(L.length, 'opération') + '.'
      };
    }
    return {
      gros: x,
      phrase:
        (/aujourd/.test(u) ? '' : 'En moyenne ') +
        '<b>' +
        F(x) +
        '</b> ' +
        u +
        (sujet(c, recu) ? ' ' + sujet(c, recu) : '') +
        ' ' +
        nomPer(per) +
        '.',
      notes,
      cles: [
        ['Total', F0(v), nomPer(per)],
        ['Par an', F0((v / jours) * 365.25), 'à ce rythme'],
        enN ? ['À chaque fois', P(valeur(c, L, recu) / Math.max(1, n)), 'en moyenne'] : ['Par jour', P(v / jours), '']
      ],
      graph: graphMois(c, per, recu, enN),
      ops: montrables(c, L, recu),
      suites: [
        ['Mois par mois', avec(c, {m: 'evolution', per: []})],
        ['Les plus gros', avec(c, {m: 'gros', per: [per]})],
        enN ? ['En euros', avec(c, {enNb: false, per: [per]})] : ['Chez qui ?', avec(c, {m: 'top', par: 'march', per: [per]})]
      ],
      n: L.length
    };
  };
  REP.gros = (c) => {
    const b = B(),
      M = NEO.M,
      recu = c.sens === 'recu' || (RECU.test(c.s0 || '') && !DEP.test(c.s0 || '')),
      per = parDefaut(c, toutPer()),
      L = filtrer(c, per)
        .filter((x) => (recu ? x.v > 0 : x.v < 0))
        .sort((x, y) => Math.abs(y.v) - Math.abs(x.v) || (x.date < y.date ? 1 : -1)),
      k = c.n || 5,
      T = L.slice(0, k);
    if (!T.length)
      return {
        gros: 0,
        phrase: 'Aucun paiement ' + sujet(c) + ' ' + nomPer(per) + '.',
        ops: [],
        n: 0,
        suites: [['Depuis le début', avec(c, {per: [toutPer()]})]]
      };
    const g = T[0],
      s = b.sum(T, (x) => Math.abs(x.v)),
      t = b.sum(L, (x) => Math.abs(x.v));
    return {
      gros: Math.abs(g.v),
      phrase:
        'Ton plus gros ' +
        (recu ? 'versement reçu ' : c.type === 'achat' ? 'achat ' : 'paiement ') +
        (c.type === 'achat' ? sujet(avec(c, {type: null})) : sujet(c, recu)) +
        ' ' +
        nomPer(per) +
        ' : <b>' +
        P(Math.abs(g.v)) +
        '</b>, ' +
        e(g.nom) +
        ', ' +
        dateDe(g) +
        '.',
      notes: T.length > 1 ? ['Les ' + T.length + ' plus gros font ' + P0(s) + ', soit ' + Math.round((s / t) * 100) + ' % du total.'] : [],
      ops: L,
      opsVu: k,
      trie: true,
      suites: [
        ['Les 10 plus gros', avec(c, {n: 10, per: [per]})],
        ['Ce mois-ci', avec(c, {per: [mPer(M.cur)]})],
        per.tout ? ['En ' + M.cur.slice(0, 4), avec(c, {per: [aPer(M.cur.slice(0, 4))]})] : ['Depuis le début', avec(c, {per: [toutPer()]})]
      ],
      n: L.length
    };
  };
  REP.dernier = (c) => {
    const b = B(),
      M = NEO.M,
      recu = c.sens === 'recu',
      per = c.per[0] || null;
    let L = filtrer(c, per).filter((x) => (recu ? x.v > 0 : c.depSeul ? x.v < 0 : vide(c) || (c.plu && c.type) ? true : x.v < 0));
    if (!L.length) L = filtrer(c, per);
    if (!L.length)
      return {
        gros: 0,
        vide: true,
        phrase: 'Je ne trouve rien ' + sujet(c) + (per ? ' ' + nomPer(per) : '') + '.',
        ops: [],
        n: 0,
        suites: []
      };
    const d = L[L.length - 1],
      j = NEO.dansJ(d.j - window.TEMPS.num(M.today)),
      J = Array.from(new Set(L.map((x) => x.j))).sort((x, y) => x - y),
      ec =
        J.length > 2
          ? b.median(
              J.slice(-13)
                .map((x, k, T) => (k ? x - T[k - 1] : null))
                .filter((x) => x != null)
            )
          : 0,
      sal = c.ents.some((x) => x.salaire),
      liste = (c.plu || c.n > 1) && L.length > 1 ? L.slice(-(c.n || 8)) : null,
      ouV = d.ville && !d.nom.includes(d.ville) ? ' ' + aVille(d.ville) : '';
    if (liste) {
      const so = -b.sum(liste, (x) => Math.min(0, x.v)),
        en = b.sum(liste, (x) => Math.max(0, x.v));
      return {
        gros: recu ? en : so || en,
        phrase:
          (vide(c)
            ? 'Tes ' + liste.length + ' dernières ' + (c.depSeul ? 'dépenses' : 'opérations')
            : 'Les ' + liste.length + ' dernières fois ' + sujet(c, recu)) +
          ', depuis ' +
          dateDe(liste[0]) +
          ' : ' +
          [so ? '<b>' + P(so) + '</b> payés' : '', en ? '<b>' + P(en) + '</b> reçus' : ''].filter(Boolean).join(' et ') +
          '.',
        cles: [
          ['La plus récente', P(Math.abs(d.v)), e(d.nom.split(' — ')[0]) + ', ' + j],
          ['En tout', fois(L.length), 'depuis ' + b.fml(L[0].date.slice(0, 7))]
        ],
        ops: L.slice().reverse(),
        opsVu: liste.length,
        jour: d.date,
        suites: vide(c)
          ? [['Ce mois-ci', avec(c, {m: 'depense', per: [mPer(M.cur)], n: null, plu: 0, depSeul: 0})]]
          : [
              ['Combien en tout ?', avec(c, {m: 'depense', per: [toutPer()], n: null, plu: 0})],
              ['Mois par mois', avec(c, {m: 'evolution', n: null, plu: 0})]
            ],
        n: L.length
      };
    }
    return {
      gros: Math.abs(d.v),
      phrase: sal
        ? 'Ta dernière paye : <b>' + P(Math.abs(d.v)) + '</b>, ' + dateDe(d) + ' (' + j + ').'
        : (vide(c) ? 'Ta dernière opération : ' : 'La dernière fois ' + sujet(c, recu) + ' : ') +
          '<b>' +
          j +
          '</b>, le ' +
          b.fj(d.date) +
          ' ' +
          d.date.slice(0, 4) +
          '. ' +
          P(Math.abs(d.v)) +
          (c.ents.some((x) => x.t === 'march' && x.v.length === 1) ? '' : ', ' + e(d.nom)) +
          e(ouV) +
          '.',
      notes: sal
        ? [
            'La prochaine : ' +
              P(M.salaireMois(M.payMois)) +
              ', ' +
              (M.payJour ? 'elle ' + M.payDit : M.payAttendue ? 'attendue depuis le ' + b.fj(M.payPrevue) : 'le ' + b.fj(M.payDate)) +
              '.'
          ]
        : ec >= 1.5
          ? [
              // plus vu depuis trois fois son écart : ce n'est plus une habitude
              (b.diffDays(d.date, M.today) > ec * 3 ? "Avant, c'était tous les " : "D'habitude tous les ") +
                (ec < 10 ? b.dec(ec) : Math.round(ec)) +
                ' jours.'
            ].concat(
              ec < 120 && ec > 1.5 && !vide(c)
                ? b.addDays(d.date, Math.round(ec)) > M.today && ec < 120
                  ? ['À ce rythme, la prochaine tomberait vers le ' + b.fj(b.addDays(d.date, Math.round(ec))) + '.']
                  : []
                : []
            )
          : [],
      cles: [
        ['En tout', fois(L.length), 'depuis ' + b.fml(L[0].date.slice(0, 7))],
        vide(c) ? null : ['Total', P0(b.sum(L, (x) => Math.abs(x.v))), ''] // sans sujet, payé et reçu ne s'additionnent pas
      ].filter(Boolean),
      ops: L.slice().reverse(),
      opsVu: c.n || 6,
      jour: d.date,
      suites: vide(c)
        ? [['Ce mois-ci', avec(c, {m: 'depense', per: [mPer(M.cur)]})]]
        : [
            ['Combien en tout ?', avec(c, {m: 'depense', per: [toutPer()]})],
            ['La première fois', avec(c, {m: 'premier'})],
            ['Mois par mois', avec(c, {m: 'evolution'})]
          ],
      n: L.length
    };
  };
  REP.premier = (c) => {
    const b = B(),
      M = NEO.M,
      L = filtrer(c, c.per[0]).filter((x) => vide(c) || x.v < 0 || c.sens === 'recu');
    if (!L.length) return {gros: 0, vide: true, phrase: 'Je ne trouve rien ' + sujet(c) + '.', ops: [], n: 0, suites: []};
    const d = L[0],
      an = (window.TEMPS.num(M.today) - d.j) / 365.25;
    return {
      gros: Math.abs(d.v),
      phrase:
        (vide(c) ? 'Ta toute première opération connue : ' : 'La première fois ' + sujet(c) + ' : ') +
        '<b>le ' +
        b.fj(d.date) +
        ' ' +
        d.date.slice(0, 4) +
        '</b>. ' +
        P(Math.abs(d.v)) +
        (c.ents.some((x) => x.t === 'march' && x.v.length === 1) ? '' : ', ' + e(d.nom)) +
        (d.ville && !d.nom.includes(d.ville) ? ' ' + e(aVille(d.ville)) : '') +
        '.',
      notes: [
        an >= 1
          ? 'Il y a ' + b.dec(an) + ' ans. Tes relevés commencent en ' + b.fml(M.months[0]) + '.'
          : 'Il y a ' + b.plural(Math.round(an * 365.25), 'jour') + '.'
      ],
      cles: [
        ['Depuis', fois(L.length), ''],
        ['Total', P0(b.sum(L, (x) => Math.abs(x.v))), '']
      ],
      ops: L,
      opsVu: 5,
      jour: d.date,
      suites: [
        ['La dernière fois', avec(c, {m: 'dernier'})],
        ['Combien en tout ?', avec(c, {m: 'depense', per: [toutPer()]})]
      ],
      n: L.length
    };
  };
  REP.top = (c) => {
    const b = B(),
      M = NEO.M,
      recu = c.sens === 'recu',
      per = parDefaut(c, c.par === 'jsem' || c.tri === 'nb' ? der12() : vide(c) ? mPer(M.cur) : toutPer()),
      par = c.par || 'cat',
      surPlace = c.tri === 'nb' && !c.enLigne && /^(march|ville|jsem)$/.test(par),
      L0 = filtrer(c, per),
      L = L0.filter((x) => !(surPlace && x.enLigne && L0.some((y) => !y.enLigne && y.v < 0))).filter((x) =>
        recu ? x.v > 0 : x.k === 'depense' || x.k === 'rembachat' || x.k === 'projet' || (!vide(c) && x.k === 'dette')
      ),
      F =
        {
          cat: (x) => x.cat,
          march: (x) => x.cle,
          ville: (x) => x.ville || (x.enLigne ? 'En ligne' : ''),
          jsem: (x) => x.wd,
          zone: (x) => x.zone
        }[par] || ((x) => x.cat),
      X = NEO.base(M);
    let G = recu
      ? (() => {
          const O = {};
          L.forEach((x) => {
            const k = F(x);
            if (k) (O[k] = O[k] || {cle: k, L: [], v: 0, nb: 0}).L.push(x);
          });
          return Object.values(O)
            .map((g) => {
              g.v = b.r2(b.sum(g.L, (x) => x.v));
              g.nb = g.L.length;
              return g;
            })
            .sort((x, y) => y.v - x.v);
        })()
      : NEO.grouper(L, F);
    G = G.filter((g) => g.v > 0.005);
    const tot = b.sum(G, (g) => g.v);
    if (!G.length)
      return {
        gros: 0,
        phrase: 'Rien ' + sujet(c, recu) + ' ' + nomPer(per) + '.',
        ops: [],
        n: 0,
        suites: [['Depuis le début', avec(c, {per: [toutPer()]})]]
      };
    if (par === 'jsem') {
      const nJ = [0, 0, 0, 0, 0, 0, 0],
        a = window.TEMPS.num(per.a < M.months[0] + '-01' ? M.months[0] + '-01' : per.a),
        z = window.TEMPS.num(per.b > VU() ? VU() : per.b);
      for (let j = a; j <= z; j++) nJ[(j + 4) % 7]++;
      G.forEach((g) => {
        g.tot = g.v;
        g.v = b.r2(g.v / Math.max(1, nJ[g.cle]));
      });
      G.sort((x, y) => y.v - x.v);
    }
    const parNb = c.tri === 'nb',
      totN = b.sum(G, (g) => g.nb);
    if (parNb) G.sort((x, y) => y.nb - x.nb || y.v - x.v);
    const nom = (g) => (par === 'march' ? (X.marchands[g.cle] || {}).nom || g.cle : par === 'jsem' ? b.JOURSL[g.cle] : g.cle),
      sur = (g) =>
        par === 'cat'
          ? {t: 'cat', v: [g.cle]}
          : par === 'march'
            ? {t: 'march', v: [g.cle], g: X.marchands[g.cle]}
            : par === 'ville' && g.cle !== 'En ligne'
              ? {t: 'ville', v: [g.cle]}
              : null,
      g0 = G[0],
      mot = {cat: 'ton premier poste est ', march: "c'est ", ville: "c'est ", jsem: 'ton jour le plus cher est le '}[par] || '';
    const lieuDe = (g) =>
      e(
        par === 'ville'
          ? g.cle === 'En ligne'
            ? 'en ligne'
            : aVille(g.cle)
          : par === 'march'
            ? 'chez ' + nom(g)
            : par === 'jsem'
              ? 'le ' + nom(g)
              : enCat(g.cle)
      );
    const phrase = parNb
      ? maj(nomPer(per)) +
        ", c'est <b>" +
        lieuDe(g0) +
        '</b> que tu ' +
        (par === 'cat' ? 'paies' : 'vas') +
        ' le plus souvent' +
        (sujet(c, recu) ? ' ' + sujet(c, recu) : '') +
        ' : ' +
        fois(g0.nb) +
        ' sur ' +
        nbr(totN) +
        ', ' +
        Math.round((g0.nb / totN) * 100) +
        ' %.'
      : par === 'jsem'
        ? 'En moyenne, ' + mot + '<b>' + nom(g0) + '</b> : ' + P(g0.v) + ' ' + sujet(c) + ' ' + nomPer(per) + '.'
        : maj(nomPer(per)) +
          ', ' +
          (par === 'cat'
            ? mot + '<b>' + e(nom(g0)) + '</b>'
            : mot +
              '<b>' +
              e(par === 'ville' ? (g0.cle === 'En ligne' ? 'en ligne' : aVille(g0.cle)) : 'chez ' + nom(g0)) +
              '</b> que tu ' +
              (recu ? 'reçois' : 'dépenses') +
              ' le plus ' +
              sujet(c, recu)) +
          ' : ' +
          P(g0.v) +
          ', ' +
          Math.round((g0.v / tot) * 100) +
          ' % du total.';
    const sansV = par === 'ville' ? L.filter((x) => !F(x) && x.v < 0).length : 0,
      k = c.n || 8;
    return {
      gros: parNb ? g0.nb : g0.v,
      phrase,
      notes: [
        sansV
          ? b.plural(sansV, 'paiement') +
            ' sans ville connue (virements, prélèvements) ' +
            (sansV > 1 ? 'ne sont' : "n'est") +
            ' pas dans ce classement.'
          : '',
        surPlace && L0.length > L.length && L0.some((x) => x.enLigne) && !L.some((x) => x.enLigne)
          ? "Les achats en ligne ne comptent pas ici : tu n'y vas pas."
          : ''
      ].filter(Boolean),
      graph: {
        t: 'rang',
        L: G.slice(0, k).map((g) => {
          const s = sur(g);
          return {
            nom: maj(nom(g)),
            v: g.v,
            nb: g.nb,
            pc: parNb ? g.nb / g0.nb : g.v / g0.v,
            dit: parNb ? fois(g.nb) : null,
            part: parNb ? g.nb / totN : par === 'jsem' ? null : g.v / tot,
            teinte: par === 'cat' ? (window.HORIZON || {TEINTE: {}}).TEINTE[b.groupOf(g.cle).nom] : null,
            c: s
              ? avec(c, {m: recu ? 'recu' : 'depense', par: null, ents: c.ents.filter((x) => x.t !== s.t).concat([s]), per: [per]})
              : par === 'jsem'
                ? avec(c, {m: 'depense', par: null, wd: [+g.cle], per: [per]})
                : null
          };
        }),
        reste:
          G.length > k
            ? {n: G.length - k, v: b.r2(b.sum(G.slice(k), (g) => g.v)), c: avec(c, {n: Math.min(40, G.length), per: [per]})}
            : null
      },
      ops: [],
      suites: [
        ['cat', 'Par poste'],
        ['march', 'Par enseigne'],
        ['ville', 'Par ville'],
        ['jsem', 'Par jour de la semaine']
      ]
        .filter((x) => x[0] !== par)
        .map((x) => [x[1], avec(c, {par: x[0], per: [per]})])
        .concat([[parNb ? 'En euros' : 'En nombre de fois', avec(c, {tri: parNb ? null : 'nb', per: [per]})]])
        .concat(
          per.an || per.tout ? [] : [['Sur un an', avec(c, {per: [der12()]})]],
          per.tout ? [] : [['Depuis le début', avec(c, {per: [toutPer()]})]]
        ),
      n: L.length
    };
  };
  REP.record = (c) => {
    const b = B(),
      M = NEO.M,
      par = c.par || 'mois',
      recu = c.sens === 'recu' || (RECU.test(c.s0 || '') && !DEP.test(c.s0 || '')),
      min = /\b(moins|meilleur|minimum|plus bas|economise)\b/.test(c.s0 || ''),
      per = c.per[0] || toutPer(),
      L = filtrer(c, per),
      F = {mois: (x) => x.mois, an: (x) => x.an, jour: (x) => x.date}[par],
      O = {};
    L.forEach((x) => (O[F(x)] = O[F(x)] || []).push(x));
    let G = Object.keys(O)
      .map((k) => ({k, v: valeur(c, O[k], recu), L: O[k]}))
      .filter((g) => par !== 'mois' || (g.k !== M.months[0] && (!min || g.k < VUM())))
      .filter((g) => par !== 'an' || g.k !== M.months[0].slice(0, 4))
      .sort((x, y) => (min ? x.v - y.v : y.v - x.v));
    if (min) G = G.filter((g) => g.v > 0);
    if (!G.length) return {gros: 0, phrase: 'Pas assez de données ' + sujet(c) + '.', ops: [], n: 0, suites: []};
    const g = G[0],
      nom = (k) => (par === 'mois' ? b.fml(k) : par === 'an' ? k : 'le ' + b.fjj(k) + ' ' + k.slice(0, 4)),
      pp =
        par === 'jour'
          ? {a: g.k, b: g.k, jour: true, nom: 'le ' + b.fj(g.k) + ' ' + g.k.slice(0, 4)}
          : par === 'an'
            ? aPer(g.k)
            : mPer(g.k);
    return {
      gros: g.v,
      phrase:
        (par === 'mois' ? 'Ton mois le ' : par === 'an' ? 'Ton année la ' : 'Ton jour le ') +
        (recu ? (min ? 'plus maigre' : 'plus riche') : (min ? 'moins ' : 'plus ') + (par === 'an' ? 'chère' : 'cher')) +
        (sujet(c) ? ' ' + sujet(c, recu) : '') +
        ' : <b>' +
        nom(g.k) +
        '</b>, ' +
        P(g.v) +
        '.',
      notes: [
        'Ensuite : ' +
          G.slice(1, 4)
            .map((x) => nom(x.k) + ' (' + P0(x.v) + ')')
            .join(', ') +
          '.'
      ].concat(vide(c) && !recu ? ['Hors projets et dettes rendues.'] : []),
      graph:
        par === 'mois'
          ? (() => {
              const x = graphMois(c, toutPer(), recu);
              if (x)
                x.L.forEach((y) => {
                  y.on = y.m === g.k;
                });
              return x;
            })()
          : null,
      ops: montrables(c, g.L, recu),
      jour: par === 'jour' ? g.k : null,
      suites: [['Pourquoi ?', avec(c, {m: 'pourquoi', per: [pp]})]]
        .slice(0, par === 'jour' ? 0 : 1)
        .concat([[min ? 'Le plus cher' : 'Le moins cher', avec(c, {s0: min ? '' : ' moins '})]]),
      n: g.L.length
    };
  };
  REP.evolution = (c) => {
    const b = B(),
      M = NEO.M,
      recu = c.sens === 'recu' || (RECU.test(c.s0 || '') && !DEP.test(c.s0 || ''));
    let a = reculM(VUM(), 23);
    const pr = (filtrer(c, null)[0] || {}).mois;
    if (!pr) return {gros: 0, vide: true, phrase: 'Je ne trouve rien ' + sujet(c) + '.', ops: [], n: 0, suites: []};
    if (a < pr) a = pr;
    const per = c.per[0] && !c.per[0].un ? c.per[0] : {a: a + '-01', b: VUM() + '-28', mois: true, nom: 'depuis ' + b.fml(a)},
      ms = lesMois(
        per.a.slice(0, 7) < M.months[0] ? M.months[0] : per.a.slice(0, 7),
        per.b.slice(0, 7) > VUM() ? VUM() : per.b.slice(0, 7)
      ),
      S = parMois(c, ms, recu),
      pl = S.filter((x) => x.m < VUM()),
      r3 = pl.slice(-3),
      av = pl.slice(-9, -3),
      x3 = moy(r3.map((x) => x.v)),
      xa = moy(av.map((x) => x.v)),
      now = S.find((x) => x.m === VUM()),
      d = xa > 0.5 ? x3 / xa - 1 : null;
    return {
      gros: x3,
      phrase:
        maj(sujet(c, recu) || (recu ? 'tes revenus' : 'tes dépenses')) +
        ' : <b>' +
        P0(x3) +
        ' par mois</b> sur les 3 derniers mois complets' +
        (d == null
          ? ''
          : ', ' +
            (Math.abs(d) < 0.05 ? 'comme' : pcs(d) + ' par rapport') +
            ' ' +
            (Math.abs(d) < 0.05 ? "les 6 mois d'avant" : "aux 6 mois d'avant")) +
        '.',
      notes: now ? [(M.vieux ? 'En ' + b.fml(now.m) : 'Ce mois-ci') + ", pour l'instant : " + P(now.v) + '.'] : [],
      graph: graphMois(c, per, recu),
      ops: [],
      suites: [
        ['Quel mois a coûté le plus ?', avec(c, {m: 'record', par: 'mois', per: []})],
        ['En moyenne ?', avec(c, {m: 'moyenne', per: []})],
        ['Chez qui ?', avec(c, {m: 'top', par: 'march', per: []})]
      ],
      n: b.sum(S, (x) => x.nb)
    };
  };
  REP.part = (c) => {
    const b = B(),
      M = NEO.M,
      per = parDefaut(c, der12()),
      L = filtrer(c, per),
      v = valeur(c, L),
      nu = avec(c, {ents: [], mots: [], wd: null, min: null, max: null, type: null, enLigne: false}),
      R = NEO.bilan(filtrer(nu, per)),
      t = sansNom(c) ? R.dep : R.tout,
      x = t ? v / t : 0;
    return {
      gros: x,
      phrase: maj(sujet(c) || 'tout') + ' : <b>' + b.dec(x * 100) + ' %</b> de ce qui est sorti ' + nomPer(per) + '.',
      notes: [
        P(v) + ' sur ' + P(t) + (!sansNom(c) && (R.projets || R.dettes) ? ', projets et dettes rendues compris' : '') + '.',
        x > 0.01 ? 'Sur 100 € qui sortent, ' + P0(x * 100) + ' partent là.' : ''
      ].filter(Boolean),
      graph: graphMois(c, per),
      ops: montrables(c, L),
      suites: [
        ['Tous les postes', avec(nu, {m: 'top', par: 'cat', per: [per]})],
        ['En ' + M.cur.slice(0, 4), avec(c, {per: [aPer(M.cur.slice(0, 4))]})]
      ],
      n: L.length
    };
  };
  // deux groupes comparés poste par poste : où se fait la différence
  function ecarts(c, La, Lb) {
    const b = B(),
      G = {};
    const put = (L, k) =>
      L.forEach((x) => {
        if (!(x.k === 'depense' || x.k === 'rembachat' || x.k === 'projet')) return;
        const g = (G[x.cat] = G[x.cat] || {cat: x.cat, a: 0, b: 0});
        g[k] -= x.v;
      });
    put(La, 'a');
    put(Lb, 'b');
    return Object.values(G)
      .map((g) => ({cat: g.cat, a: b.r2(g.a), b: b.r2(g.b), d: b.r2(g.a - g.b)}))
      .filter((g) => Math.abs(g.d) > 0.5)
      .sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
  }
  const auJour = (L, per, k) => {
    return L.filter((x) => {
      const j = window.TEMPS.num(x.date < per.a ? per.a : x.date) - window.TEMPS.num(per.a);
      return j < k;
    });
  };
  // les mêmes jours de la semaine, huit semaines de suite : une semaine commencée mardi se compare à huit débuts de semaine
  function commeDhabitude(c, p, recu) {
    const b = B(),
      M = NEO.M,
      num = window.TEMPS.num,
      fin = p.b > VU() ? VU() : p.b,
      n = num(fin) - num(p.a) + 1,
      total = num(p.b) - num(p.a) + 1,
      pas = Math.ceil(total / 7) * 7,
      de = NEO.base(M).L[0].date,
      per = (k) => ({
        a: b.addDays(p.a, -k * pas),
        b: b.addDays(fin, -k * pas),
        nom: 'du ' + b.fj(b.addDays(p.a, -k * pas)) + (n > 1 ? ' au ' + b.fj(b.addDays(fin, -k * pas)) : '')
      }),
      W = [8, 7, 6, 5, 4, 3, 2, 1].map(per).filter((x) => x.a >= de),
      V = W.map((x) => valeur(c, filtrer(c, x), recu)),
      med = b.median(V),
      ici = Object.assign({}, p, {b: fin}),
      cours = p.b >= M.today,
      La = filtrer(c, ici),
      va = valeur(c, La, recu),
      mx = Math.max(va, ...V, 1),
      jl = (iso) => JS[b.wd(iso)].replace('le ', ''),
      quoi = W.length + ' ' + (total === 1 ? jl(p.a) + 's' : pas === 7 ? 'semaines' : 'périodes de ' + total + ' jours');
    return {
      gros: va,
      phrase:
        maj(nomPer(p)) +
        ', tu ' +
        (cours ? 'en es à <b>' : 'as ' + (recu ? 'reçu' : 'dépensé') + ' <b>') +
        P(va) +
        '</b>' +
        (sujet(c, recu) ? ' ' + sujet(c, recu) : '') +
        ', contre ' +
        P(med) +
        " d'habitude" +
        (n > 1 && n < 7 ? ' sur les mêmes jours' : '') +
        (med > 0.5 ? ' (' + pcs(va / med - 1) + ')' : '') +
        '.',
      notes: [
        "D'habitude = le milieu de tes " + quoi + " d'avant" + (n > 1 && n < 7 ? ', du ' + jl(p.a) + ' au ' + jl(fin) : '') + '.',
        vide(c) && !recu ? 'Hors projets et dettes rendues.' : ''
      ].filter(Boolean),
      graph: {
        t: 'rang',
        L: W.map((x, k) => ({nom: maj(x.nom), v: V[k], pc: V[k] / mx, c: avec(c, {m: recu ? 'recu' : 'depense', per: [x]})})).concat([
          {nom: maj(p.nom), v: va, pc: va / mx, on: true, c: avec(c, {m: recu ? 'recu' : 'depense', per: [p]})}
        ])
      },
      ops: montrables(c, La, recu),
      suites: [
        ["Ce mois-ci par rapport à d'habitude", avec(c, {per: []})],
        ['Mes plus gros paiements', avec(c, {m: 'gros', per: [p]})]
      ],
      n: La.length
    };
  }
  REP.comparer = (c) => {
    const b = B(),
      M = NEO.M,
      recu = c.sens === 'recu',
      T0 = c.ents.length ? c.ents[0].t : null,
      meme = c.ents.filter((x) => x.t === T0);
    if (meme.length > 1 && c.per.length < 2) {
      const per = parDefaut(c, der12()),
        R = meme
          .map((x) => {
            const f = avec(c, {m: recu ? 'recu' : 'depense', ents: c.ents.filter((y) => y.t !== T0).concat([x]), per: [per]}),
              L = filtrer(f, per);
            return {x, f, L, v: valeur(f, L, recu), n: compte(f, L, recu)};
          })
          .sort((x, y) => y.v - x.v);
      if (!R.some((r) => r.v))
        return {
          gros: null,
          court: 'rien',
          phrase:
            maj(nomPer(per)) +
            ', <b>rien</b>' +
            (per.b > VU() ? ' encore' : '') +
            ' : ni ' +
            R.map((r) => e(dire(r.x, recu))).join(' ni ') +
            '.',
          ops: [],
          suites: [
            per.an
              ? ['En ' + (+per.a.slice(0, 4) - 1), avec(c, {per: [aPer(+per.a.slice(0, 4) - 1)]})]
              : ['Depuis le début', avec(c, {per: [toutPer()]})]
          ],
          n: 0
        };
      return {
        gros: R[0].v,
        phrase:
          maj(nomPer(per)) +
          ", c'est <b>" +
          e(dire(R[0].x, recu)) +
          '</b> que tu ' +
          (recu ? 'reçois' : 'dépenses') +
          ' le plus : ' +
          P(R[0].v) +
          ', contre ' +
          R.slice(1)
            .map((r) => P(r.v) + ' ' + e(dire(r.x, recu)))
            .join(' et ') +
          '.',
        notes: R.filter((r) => r.n > 1).map((r) => maj(e(nomEnt(r.x))) + ' : ' + fois(r.n) + ', ' + P(r.v / r.n) + ' à chaque fois.'),
        graph: {t: 'rang', L: R.map((r) => ({nom: nomEnt(r.x), v: r.v, nb: r.n, pc: R[0].v ? r.v / R[0].v : 0, c: r.f}))},
        ops: [],
        suites: [
          ['Depuis le début', avec(c, {per: [toutPer()]})],
          ['Combien de fois ?', avec(c, {m: 'nombre', per: [per]})]
        ],
        n: b.sum(R, (r) => r.L.length)
      };
    }
    let A,
      Z,
      note = '',
      norm0 = false;
    const s = c.s0 || '',
      norm = /\b(d habitude|habituel\w*|normale?|normalement|en temps normal|mes habitudes)\b/.test(s);
    // une semaine, un week-end, un jour : contre les mêmes jours des huit semaines d'avant, jamais contre un mois entier
    if (c.per.length === 1 && !c.per[0].mois && !c.per[0].seg && c.per[0].a <= M.today) return commeDhabitude(c, c.per[0], recu);
    if (c.per.length > 1) {
      A = c.per[0];
      Z = c.per[1];
      if (A.a < Z.a && /\b(par rapport|depuis)\b/.test(s)) {
        const t = A;
        A = Z;
        Z = t;
      }
    } else if (c.per.length === 1 && c.per[0].un && norm && c.per[0].a <= M.today) {
      A = c.per[0];
      norm0 = true;
    } else if (c.per.length === 1) {
      const p = c.per[0];
      if (p.un && p.a.slice(0, 7) === M.cur) {
        A = p;
        Z = mPer(b.prevM(M.cur));
      } else if (p.an) {
        A = aPer(p.a.slice(0, 4) === M.cur.slice(0, 4) ? p.a.slice(0, 4) : M.cur.slice(0, 4));
        Z = A.a === p.a ? aPer(+p.a.slice(0, 4) - 1) : p;
      } else {
        A = mPer(M.cur);
        Z = p;
      }
    } else {
      A = mPer(VUM());
      norm0 = true;
    }
    c.pus = norm0 ? [A] : [A, Z];
    if (norm0) {
      const m0 = A.a.slice(0, 7),
        encours = m0 === VUM(),
        jv = +VU().slice(8),
        ms = lesMois(reculM(m0, 6), b.prevM(m0)).filter((m) => m >= M.months[0]),
        V = ms.map((m) => valeur(c, encours ? auJour(filtrer(c, mPer(m)), mPer(m), jv) : filtrer(c, mPer(m)), recu)),
        med = b.median(V),
        La = filtrer(c, A),
        va = valeur(c, La, recu);
      return {
        gros: va,
        phrase:
          (encours
            ? M.vieux
              ? 'Le ' + b.fj(VU()) + ', tu en étais à <b>'
              : 'Au jour ' + jv + ' du mois, tu en es à <b>'
            : maj(nomPer(A)) + ', tu as ' + (recu ? 'reçu' : 'dépensé') + ' <b>') +
          P(va) +
          '</b> ' +
          sujet(c, recu) +
          ', contre ' +
          P0(med) +
          " d'habitude" +
          (encours ? ' au même moment' : '') +
          (med > 0.5 && !(encours && jv < 5) ? ' (' + pcs(va / med - 1) + ')' : '') +
          '.',
        notes: [
          encours && jv < 5 ? 'Trop tôt pour en tirer quelque chose : le mois vient de commencer.' : '',
          "D'habitude = la médiane des " + b.plural(ms.length, 'mois', 'mois') + " d'avant" + (encours ? ', arrêtés au même jour.' : '.')
        ],
        graph: {
          t: 'rang',
          L: ms
            .map((m, k) => ({nom: b.fml(m), v: V[k], c: avec(c, {m: 'depense', per: [mPer(m)]})}))
            .concat([{nom: b.fml(m0), v: va, on: true, c: avec(c, {m: 'depense', per: [A]})}])
            .map((x, k, T) => Object.assign(x, {pc: x.v / Math.max(...T.map((y) => y.v), 1)}))
        },
        ops: montrables(c, La, recu),
        suites: [['Pourquoi ?', avec(c, {m: 'pourquoi', per: [A]})]],
        n: La.length
      };
    }
    let La = filtrer(c, A),
      Lz = filtrer(c, Z);
    const enC = (p) => p.a <= VU() && p.b > VU(),
      plein = [valeur(c, La, recu), valeur(c, Lz, recu)];
    let k = null;
    if (enC(A) !== enC(Z)) {
      k = window.TEMPS.num(VU()) - window.TEMPS.num((enC(A) ? A : Z).a) + 1;
      La = auJour(La, A, k);
      Lz = auJour(Lz, Z, k);
      note =
        "Pour comparer ce qui est comparable, je m'arrête au même jour des deux côtés (" +
        b.plural(k, 'jour') +
        '). Au complet : ' +
        P(plein[0]) +
        ' ' +
        nomPer(A) +
        ' et ' +
        P(plein[1]) +
        ' ' +
        nomPer(Z) +
        '.';
    }
    const va = valeur(c, La, recu),
      vz = valeur(c, Lz, recu),
      d = b.r2(va - vz),
      E = recu ? [] : ecarts(c, La, Lz),
      un = c.ents.length && c.ents.every((x) => x.t === 'cat' && x.v.length === 1);
    return {
      gros: va,
      phrase:
        'Tu as ' +
        (recu ? 'reçu' : 'dépensé') +
        ' <b>' +
        P(va) +
        '</b> ' +
        sujet(c, recu) +
        ' ' +
        nomPer(A) +
        ', contre <b>' +
        P(vz) +
        '</b> ' +
        nomPer(Z) +
        ' : ' +
        (Math.abs(d) < 0.5
          ? 'pareil'
          : P(Math.abs(d)) + ' de ' + (d > 0 ? 'plus' : 'moins') + (vz > 0.5 ? ' (' + pcs(va / vz - 1) + ')' : '')) +
        '.',
      notes: [note, vide(c) && !recu ? 'Hors projets et dettes rendues.' : ''].filter(Boolean),
      graph:
        un || !E.length
          ? {
              t: 'rang',
              L: [
                [A, va],
                [Z, vz]
              ].map((x) => ({
                nom: maj(x[0].nom.replace(/^en /, '')),
                v: x[1],
                pc: x[1] / Math.max(va, vz, 1),
                c: avec(c, {m: recu ? 'recu' : 'depense', per: [x[0]]})
              }))
            }
          : {
              t: 'ecarts',
              L: E.slice(0, 7).map((g) => ({
                nom: g.cat,
                v: g.d,
                a: g.a,
                b: g.b,
                c: avec(c, {m: 'comparer', ents: c.ents.filter((x) => x.t !== 'cat').concat([{t: 'cat', v: [g.cat]}]), per: [A, Z]})
              })),
              noms: [A.nom, Z.nom]
            },
      ops: montrables(c, La, recu),
      suites: [
        [maj(A.nom.replace(/^en /, '')), avec(c, {m: 'depense', per: [A]})],
        [maj(Z.nom.replace(/^en /, '')), avec(c, {m: 'depense', per: [Z]})]
      ],
      n: La.length + Lz.length
    };
  };
  REP.pourquoi = (c) => {
    const b = B(),
      M = NEO.M,
      per = parDefaut(c, mPer(VUM()));
    if (!per.un) {
      const y = per.an ? +per.a.slice(0, 4) : null;
      return REP.comparer(avec(c, {m: 'comparer', per: y ? [aPer(y), aPer(y - 1)] : [per, mPer(M.cur)]}));
    }
    const m = per.a.slice(0, 7),
      av = lesMois(reculM(m, 6), b.prevM(m)).filter((x) => x >= M.months[0]),
      L = filtrer(c, per),
      v = valeur(c, L),
      cats = {};
    if (av.length < 3) return Object.assign(REP.depense(c), {notes: ["Pas assez de mois avant celui-là pour dire si c'est beaucoup."]});
    const S = parMois(c, av),
      med = b.median(S.map((x) => x.v));
    av.concat([m]).forEach((x) =>
      filtrer(c, mPer(x)).forEach((o) => {
        if (/^(depense|rembachat)$/.test(o.k)) {
          const g = (cats[o.cat] = cats[o.cat] || {cat: o.cat, H: {}, a: 0});
          if (x === m) g.a -= o.v;
          else g.H[x] = (g.H[x] || 0) - o.v;
        }
      })
    );
    const G = Object.values(cats)
        .map((g) => {
          const h = b.median(av.map((x) => g.H[x] || 0));
          return {cat: g.cat, a: b.r2(g.a), b: b.r2(h), d: b.r2(g.a - h)};
        })
        .filter((g) => Math.abs(g.d) > 1)
        .sort((x, y) => Math.abs(y.d) - Math.abs(x.d)),
      up = G.filter((g) => g.d > 0),
      d = b.r2(v - med),
      gros = L.filter((x) => x.k === 'depense')
        .sort((x, y) => x.v - y.v)
        .slice(0, 3);
    const phrase =
      d > 0.5
        ? maj(b.fml(m)) +
          ' te coûte <b>' +
          P(v) +
          '</b> ' +
          sujet(c) +
          finPer(c, per) +
          ', ' +
          P0(d) +
          ' de plus que ton mois habituel (' +
          P0(med) +
          ')' +
          (up.length
            ? '. Ça vient surtout de : ' +
              up
                .slice(0, 3)
                .map((g) => '<b>' + e(g.cat) + '</b> (' + P(g.d, {signe: 0, rond: 1}).replace('>', '>+') + ')')
                .join(', ')
            : '') +
          '.'
        : maj(b.fml(m)) +
          " n'est pas plus cher que d'habitude" +
          (m === M.cur ? " pour l'instant" : '') +
          ' : <b>' +
          P(v) +
          '</b> ' +
          sujet(c) +
          ', contre ' +
          P0(med) +
          ' pour ton mois habituel.';
    return {
      gros: v,
      phrase,
      notes: [
        gros.length
          ? 'Les trois plus gros paiements : ' + gros.map((x) => e(x.nom) + ' ' + P(-x.v) + ' (' + b.fjs(x.date) + ')').join(', ') + '.'
          : '',
        "Mois habituel = la médiane des 6 mois d'avant, poste par poste."
      ].filter(Boolean),
      graph: {
        t: 'ecarts',
        L: G.slice(0, 7).map((g) => ({
          nom: g.cat,
          v: g.d,
          a: g.a,
          b: g.b,
          c: avec(c, {m: 'depense', ents: [{t: 'cat', v: [g.cat]}], per: [per]})
        })),
        noms: [b.fml(m), "d'habitude"]
      },
      ops: L.filter((x) => x.k === 'depense').sort((x, y) => x.v - y.v),
      opsVu: 5,
      trie: true,
      suites: [
        ["Comparer au mois d'avant", avec(c, {m: 'comparer', per: [per, mPer(b.prevM(m))]})],
        ['Tous les postes', avec(c, {m: 'top', par: 'cat', per: [per]})]
      ],
      n: L.length
    };
  };
  REP.bilan = (c) => {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      per = parDefaut(c, mPer(M.cur));
    if (per.futur || per.a > M.today) return REP.solde(c);
    const L = filtrer(c, per),
      R = NEO.bilan(L),
      z = per.b > VU() ? VU() : per.b,
      i = T.idx(z),
      i0 = Math.max(0, T.idx(per.a < M.months[0] + '-01' ? M.months[0] + '-01' : per.a) - 1),
      G = NEO.grouper(
        L.filter((x) => /^(depense|rembachat|projet)$/.test(x.k)),
        (x) => x.cat
      ).filter((g) => g.v > 0),
      s1 = T.A[i],
      s0 = T.A[i0],
      gg = L.filter((x) => x.v < 0 && x.k !== 'epargne_out').sort((x, y) => x.v - y.v)[0];
    if (!L.length)
      return {
        gros: 0,
        phrase: "Je n'ai aucune opération " + nomPer(per) + '. Tes relevés commencent en ' + b.fml(M.months[0]) + '.',
        ops: [],
        n: 0,
        suites: []
      };
    return {
      gros: R.dep,
      phrase: maj(nomPer(per)) + ', tu as dépensé <b>' + P(R.dep) + '</b> et gagné <b>' + P(R.recu) + '</b>' + finPer(c, per) + '.',
      notes: [
        R.projets || R.dettes
          ? 'À part : ' +
            [
              R.projets ? P0(R.projets) + ' de projets' : '',
              R.dettes ? P0(R.dettes) + ' de dettes rendues' : '',
              R.prets ? P0(R.prets) + ' prêtés' : ''
            ]
              .filter(Boolean)
              .join(', ') +
            '.'
          : R.prets
            ? P0(R.prets) + ' prêtés, à rendre.'
            : '',
        Math.abs(R.entre) > 0.5
          ? R.entre > 0
            ? P0(R.entre) + ' sont venus de tes autres comptes.'
            : P0(-R.entre) + ' sont partis vers tes autres comptes.'
          : ''
      ].filter(Boolean),
      cles: [
        ['Ton compte', P(s1), z === M.today ? "aujourd'hui" : 'le ' + b.fjs(z)],
        ['Sur la période', P(s1 - s0, {signe: 1}), 'de différence'],
        G[0] ? ['Premier poste', P0(G[0].v), e(G[0].cle)] : null,
        gg ? ['Plus gros paiement', P0(-gg.v), e(gg.nom)] : null
      ].filter(Boolean),
      graph: {
        t: 'rang',
        L: G.slice(0, 6).map((g) => ({
          nom: g.cle,
          v: g.v,
          nb: g.nb,
          pc: g.v / G[0].v,
          part:
            g.v /
            Math.max(
              1,
              b.sum(G, (x) => x.v)
            ),
          teinte: (window.HORIZON || {TEINTE: {}}).TEINTE[b.groupOf(g.cle).nom],
          c: avec(c, {m: 'depense', ents: [{t: 'cat', v: [g.cle]}], per: [per]})
        }))
      },
      jour: per.un ? z : null,
      ops: montrables(c, L),
      suites: (per.un
        ? [
            ['Pourquoi ?', avec(c, {m: 'pourquoi', per: [per]})],
            ["Et le mois d'avant ?", avec(c, {per: [mPer(b.prevM(per.a.slice(0, 7)))]})],
            ['Le même mois un an avant', avec(c, {per: [mPer(reculM(per.a.slice(0, 7), 12))]})]
          ]
        : []
      )
        .filter((x) => !x[1].per[0] || x[1].per[0].a.slice(0, 7) >= M.months[0])
        .concat([
          ['Les plus gros paiements', avec(c, {m: 'gros', per: [per]})],
          ['Chez qui ?', avec(c, {m: 'top', par: 'march', per: [per]})]
        ]),
      n: L.length
    };
  };
  REP.jour = (c) => {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      per = c.per[0],
      i = T.idx(per.a);
    if (per.a > M.today) return REP.solde(c);
    if (i < 0) return {gros: 0, phrase: 'Tes relevés commencent en ' + b.fml(M.months[0]) + '.', ops: [], n: 0, suites: []};
    const E = T.etat(i),
      L = filtrer(avec(c, {ents: []}), per);
    return {
      gros: E.jour,
      phrase:
        maj(per.nom === "aujourd'hui" || per.nom === 'hier' ? per.nom : 'le ' + b.fjj(per.a) + ' ' + per.a.slice(0, 4)) +
        (E.jour ? ', <b>' + P(E.jour) + '</b> sont sortis' + (E.ville ? ', ' + e(aVille(E.ville)) : '') : ", rien n'est sorti") +
        '. Tu avais ' +
        P(E.solde) +
        ' sur ton compte.',
      notes: [],
      ops: L.slice().reverse(),
      opsVu: 12,
      jour: per.a,
      suites: [['Le mois entier', avec(c, {m: 'bilan', per: [mPer(per.a.slice(0, 7))]})]],
      n: L.length
    };
  };
  REP.solde = (c) => {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      F = M.fdm,
      per = c.per[0];
    if (!per || (per.b >= M.today && per.a <= M.today && !per.point && !(per.un && per.futur))) {
      const A = M.audit;
      return {
        gros: M.solde,
        phrase:
          (M.vieux ? 'Le ' + b.fj(M.vuLe) + ', tu avais <b>' : 'Tu as <b>') +
          P(M.solde) +
          '</b> sur ton compte.' +
          (M.payPerdue && M.vieux
            ? ''
            : ' Une fois payé ce qui doit tomber avant la paye, il te ' +
              (F.reste < 0 ? 'manqu' : 'rest') +
              (M.vieux ? 'ait' : 'e') +
              ' <b>' +
              P(Math.abs(F.reste)) +
              '</b>.'),
        notes: [
          A && A.explique && Math.abs(A.ecart) >= 0.005
            ? 'Ta banque affiche ' + P(A.banque) + " : j'ai déjà retiré ce qui n'est pas encore débité."
            : '',
          M.lues.sans ? P(M.lues.sans) + " sont partis sans détail : ta banque n'a pas encore dit pourquoi." : ''
        ].filter(Boolean),
        jour: M.today,
        ligne: [Math.max(0, T.vu - 30), T.paye + 20],
        ops: [],
        preuve: 'solde',
        suites: [
          ['Combien par jour ?', avec(c, {m: 'reste', per: []})],
          [
            'Et à la fin du mois ?',
            avec(c, {
              per: [
                {a: M.cur + '-' + p2(b.dim(M.cur)), b: M.cur + '-' + p2(b.dim(M.cur)), jour: true, nom: 'fin ' + b.fml(M.cur), futur: true}
              ]
            })
          ],
          [
            'Il y a un an ?',
            avec(c, {
              per: [
                {
                  a: +M.today.slice(0, 4) - 1 + M.today.slice(4),
                  b: +M.today.slice(0, 4) - 1 + M.today.slice(4),
                  jour: true,
                  nom: 'il y a un an'
                }
              ]
            })
          ]
        ],
        n: M.ops.length
      };
    }
    const d = per.point || per.b,
      i = T.idx(d),
      dit = maj(
        per.point && per.un
          ? 'le ' + b.fj(d) + ' ' + d.slice(0, 4)
          : per.jour
            ? /^(hier|avant-hier|demain|après-demain|fin|le jour|la veille|il y a)/.test(per.nom)
              ? per.nom
              : 'le ' + b.fj(d) + ' ' + d.slice(0, 4)
            : 'le ' + b.fj(d) + ' ' + d.slice(0, 4)
      );
    if (i < 0) return {gros: 0, phrase: 'Tes relevés commencent en ' + b.fml(M.months[0]) + '.', ops: [], n: 0, suites: []};
    if (i > T.N - 1)
      return {
        gros: 0,
        phrase: "Je calcule jusqu'à fin 2034, pas plus loin.",
        ops: [],
        n: 0,
        suites: [['Fin 2034', avec(c, {per: [{a: '2034-12-31', b: '2034-12-31', jour: true, futur: true, nom: 'fin 2034'}]})]]
      };
    if (i <= T.auj) {
      const E = T.etat(i),
        L = NEO.base(M).L.filter((x) => x.date === d);
      if (E.muet)
        return {
          gros: M.solde,
          court: 'je ne sais pas',
          phrase:
            '<b>Je ne sais pas.</b> ' +
            maj(M.muet) +
            '. Ce jour-là, tu avais <b>' +
            P(M.solde) +
            "</b> : c'est le dernier solde que je connais.",
          notes: ['Donne-moi le solde que ta banque affiche : je recale tout, et je te réponds pour de bon.'],
          ops: [],
          muet: 1,
          suites: [['Ma paye est arrivée ?', avec(c, {m: 'paye', arrivee: true, per: [], ents: []})]],
          n: M.ops.length
        };
      return {
        gros: E.solde,
        phrase: dit + ', tu avais <b>' + P(E.solde) + '</b> sur ton compte.',
        notes: ["Aujourd'hui : " + P(M.solde) + ', soit ' + P(M.solde - E.solde, {signe: 1}) + '.'],
        jour: d,
        ligne: [Math.max(0, i - 45), Math.min(T.N - 1, i + 45)],
        ops: L,
        suites: [
          ['Ce mois-là', avec(c, {m: 'bilan', per: [mPer(d.slice(0, 7))]})],
          [
            'Un an plus tôt',
            avec(c, {per: [{a: +d.slice(0, 4) - 1 + d.slice(4), b: +d.slice(0, 4) - 1 + d.slice(4), jour: true, nom: ''}]})
          ]
        ].filter((x) => x[1].per[0].a >= M.months[0]),
        n: M.ops.length
      };
    }
    // sans nouvelles de ta banque, une paye de plus ou de moins change tout sur quelques mois
    if (M.aveugle && i <= T.auj + 100) return sansVue(c);
    const x = T.A[i],
      y = T.Bas[i],
      loin = i > T.auj + 190;
    return {
      gros: x,
      bas: Math.min(x, y),
      court: P0(Math.min(x, y)) + ' à ' + P0(Math.max(x, y)),
      phrase: dit + ', tu devrais avoir entre <b>' + P0(Math.min(x, y)) + '</b> et <b>' + P0(Math.max(x, y)) + '</b> sur ton compte.',
      notes: [
        'Le haut : si tu tiens tes enveloppes. Le bas : à ton rythme actuel.',
        Math.min(x, y) < 0 ? 'À ton rythme actuel, tu passes sous zéro.' : '',
        loin ? "Au-delà de six mois, tout dépend de tes contrats et de tes hypothèses : c'est un ordre de grandeur." : ''
      ].filter(Boolean),
      jour: d,
      ligne: [T.auj, Math.min(T.N - 1, i + Math.max(10, Math.round((i - T.auj) * 0.25)))],
      ops: [],
      suites: [
        ['Et fin 2034 ?', avec(c, {per: [{a: '2034-12-31', b: '2034-12-31', jour: true, futur: true, nom: 'fin 2034'}]})],
        [
          "Ce qui tombe d'ici là",
          avec(c, {m: 'prochain', per: [{a: b.addDays(M.today, 1), b: d, nom: "d'ici le " + b.fj(d), futur: true}]})
        ]
      ],
      n: M.ops.length
    };
  };
  REP.reste = (c) => {
    const b = B(),
      M = NEO.M,
      F = M.fdm;
    if (F.reste < 0)
      return {
        gros: F.reste,
        phrase: b.manque(M).dire('<b>' + P(-F.reste) + '</b>'),
        notes: [
          P(F.tot) + ' doivent partir, pour ' + P(M.solde) + ' sur ton compte.',
          M.payJour ? 'Avec elle, il te resterait ' + P(F.reste + M.salaireMois(M.payMois)) + '.' : ''
        ].filter(Boolean),
        ops: [],
        due: F.list,
        preuve: 'reste',
        suites: [['Ce qui doit tomber', avec(c, {m: 'prochain', per: []})]],
        n: M.ops.length
      };
    return {
      gros: F.parJour,
      phrase: M.vieux
        ? 'Le ' +
          b.fj(M.vuLe) +
          ', il te restait ' +
          P(F.reste) +
          ' pour ' +
          b.plural(F.jours, 'jour') +
          ', soit <b>' +
          P(F.parJour) +
          "</b> par jour jusqu'au " +
          b.fj(b.addDays(M.payTient, -1)) +
          '.'
        : 'Tu peux dépenser <b>' +
          P(F.parJour) +
          "</b> par jour jusqu'au " +
          b.fj(b.addDays(M.payDate, -1)) +
          '. Il te reste ' +
          P(F.reste) +
          ' pour ' +
          b.plural(F.jours, 'jour') +
          '.',
      notes: [
        F.tot ? P(F.tot) + ' sont déjà mis de côté pour ' + b.plural(F.list.length, 'paiement') + ' à venir.' : '',
        maj(e(F.scen[1].nom)) + ' (' + P(F.scen[1].parJour) + ' par jour), tu arrives à la paye avec ' + P(F.scen[1].soldePaye) + '.'
      ].filter(Boolean),
      ops: [],
      due: F.list,
      preuve: 'parJour',
      suites: [
        ['Est-ce que je vais tenir ?', avec(c, {m: 'tenir', per: []})],
        ['Et en tabac ?', null],
        ['Mes enveloppes', avec(c, {m: 'enveloppe', per: [], ents: []})]
      ].filter((x) => x[1]),
      n: M.ops.length
    };
  };
  REP.tenir = (c) => {
    const b = B(),
      M = NEO.M,
      F = M.fdm,
      L = F.scen,
      S = b.suites(M),
      hab = L.find((x) => x.id === 'hab') || L[1],
      r = S ? S.risqueDes(0, 0) : null,
      ef = S ? S.effort(0, 0, b.SUR) : null,
      r0 = S && M.prev.bilan(F.jours),
      q = b.manque(M);
    if (q)
      return {
        gros: F.reste,
        court: M.payJour ? 'oui, avec ta paye' : 'non',
        phrase: (M.payJour ? '<b>Oui, dès que ta paye est là.</b> ' : '<b>Non.</b> ') + q.dire('<b>' + P(q.v) + '</b>'),
        notes: [
          P(F.tot) + ' doivent partir, pour ' + P(M.solde) + ' sur ton compte.',
          M.payJour
            ? 'Ne dépense rien avant de la voir. Avec elle, il te resterait ' + P(F.reste + M.salaireMois(M.payMois)) + '.'
            : 'Regarde si une de ces sommes peut attendre ta paye.'
        ],
        ops: [],
        due: F.list,
        jour: b.addDays(M.payDate, -1),
        preuve: 'reste',
        suites: [['Ce qui doit tomber', avec(c, {m: 'prochain', per: [], ents: []})]],
        n: M.ops.length
      };
    const mot =
      r == null
        ? hab.soldePaye >= 0
          ? "Oui, tu tiens jusqu'à la paye"
          : 'Non, pas à ce rythme'
        : r <= b.SUR
          ? "Oui, tu tiens jusqu'à la paye"
          : r <= 0.5
            ? "Ce n'est pas gagné"
            : 'Non, pas à ta façon habituelle';
    return {
      gros: hab.soldePaye,
      phrase:
        mot +
        '. ' +
        (r == null ? '' : maj(b.risqueDit(M, r, 1)) + '. ') +
        'La veille, tu aurais ' +
        L.map((x) => '<b>' + P(x.soldePaye) + '</b> ' + e(x.nom)).join(', ') +
        '.',
      notes: [
        'À ' +
          P(F.parJour) +
          " par jour, tu finis pile à zéro si rien n'arrive" +
          (ef != null && ef < 1 ? '. Pour être tranquille, vise ' + P(ef * hab.parJour) + ', imprévus compris' : '') +
          '.',
        r0 && r0.n
          ? 'Cette prévision a été rejouée sur ' +
            r0.n +
            ' jours de ton passé : sa fourchette avait raison ' +
            Math.round(r0.part * 100) +
            ' fois sur 100.'
          : ''
      ].filter(Boolean),
      ops: [],
      due: F.list,
      ligne: [NEO.T.auj, NEO.T.paye + 3],
      jour: b.addDays(M.payDate, -1),
      preuve: 'scen',
      suites: [
        ['Combien par jour ?', avec(c, {m: 'reste', per: []})],
        ['Mes enveloppes', avec(c, {m: 'enveloppe', per: [], ents: []})]
      ],
      n: M.ops.length
    };
  };
  REP.enveloppe = (c) => {
    const b = B(),
      M = NEO.M,
      L = (M.D.enveloppes || []).map((x) => {
        const d = Math.max(0, (M.stat[M.cur] || {cat: {}}).cat[x.categorie] || 0);
        return {x, d, bu: b.n(x.budget), r: b.r2(b.n(x.budget) - d)};
      }),
      cats = [].concat(...c.ents.filter((x) => x.t === 'cat').map((x) => x.v)),
      S = L.filter((g) => cats.includes(g.x.categorie)),
      nj = b.dim(M.cur) - M.day + 1, // aujourd'hui compris
      cad = (g) => avec(c, {m: 'depense', ents: [{t: 'cat', v: [g.x.categorie]}], per: [mPer(M.cur)]});
    if (cats.length && !S.length)
      return {
        gros: 0,
        phrase: "Tu n'as pas d'enveloppe " + sujet(c) + '. Ce mois-ci, tu y as mis ' + P(valeur(c, filtrer(c, mPer(M.cur)))) + '.',
        ops: montrables(c, filtrer(c, mPer(M.cur))),
        n: 0,
        suites: [['Mes enveloppes', avec(c, {ents: [], per: []})]]
      };
    // un mois dont ta banque n'a encore rien montré : pleines, elles mentiraient
    if (M.vieux && !M.jourVu)
      return {
        gros: b.sum(S.length ? S : L.filter((g) => g.x.type === 'variable'), (g) => g.bu),
        court: 'je ne sais pas',
        phrase: '<b>Je ne sais pas.</b> ' + maj(M.muet) + ' : rien de ' + b.fml(M.cur) + " ne m'est encore parvenu.",
        notes: ['Donne-moi le solde que ta banque affiche : je recale tout.'],
        ops: [],
        muet: 1,
        suites: [['Mois par mois', avec(c, {m: 'evolution', per: []})]],
        n: 0
      };
    if (S.length) {
      const d = b.sum(S, (g) => g.d),
        bu = b.sum(S, (g) => g.bu),
        r = b.r2(bu - d);
      return {
        gros: r,
        phrase:
          r >= 0
            ? 'Il te reste <b>' + P(r) + '</b> ' + sujet(c) + ' ce mois-ci, sur une enveloppe de ' + P(bu) + '.'
            : 'Tu as dépassé ton enveloppe ' + sujet(c) + ' de <b>' + P(-r) + '</b> : ' + P(d) + ' dépensés sur ' + P(bu) + '.',
        notes: r > 0 && nj > 1 ? ['Soit ' + P(r / nj) + ' par jour pendant ' + b.plural(nj, 'jour') + '.'] : [],
        ops: montrables(c, filtrer(c, mPer(M.cur))),
        jauge: bu ? d / bu : 0,
        suites: [
          ['Mois par mois', avec(c, {m: 'evolution', per: []})],
          ['Toutes mes enveloppes', avec(c, {ents: [], per: []})]
        ],
        n: filtrer(c, mPer(M.cur)).length
      };
    }
    const V = L.filter((g) => g.x.type === 'variable').sort((x, y) => x.r - y.r),
      t = V.filter((g) => g.r < -0.005),
      q = /depasse/.test(c.s0 || '');
    return {
      gros: b.sum(V, (g) => Math.max(0, g.r)),
      phrase: t.length
        ? '<b>' +
          b.plural(t.length, 'enveloppe') +
          ' dépassée' +
          (t.length > 1 ? 's' : '') +
          '</b> : ' +
          t.map((g) => e(g.x.categorie) + ' (' + P(-g.r) + ' en trop)').join(', ') +
          '.' +
          (q ? '' : ' Il reste ' + P(b.sum(V, (g) => Math.max(0, g.r))) + ' dans les autres.')
        : 'Aucune enveloppe dépassée. Il reste <b>' +
          P(b.sum(V, (g) => g.r)) +
          '</b> en tout pour ' +
          (nj > 1 ? b.plural(nj, 'jour') : "aujourd'hui") +
          '.',
      notes: [],
      graph: {
        t: 'rang',
        L: V.map((g) => ({
          nom: g.x.categorie,
          v: g.d,
          dit: g.r < -0.005 ? P(-g.r) + ' en trop' : 'reste ' + P(g.r),
          pc: g.bu ? Math.min(1, g.d / g.bu) : 1,
          mal: g.r < -0.005,
          c: cad(g)
        }))
      },
      ops: [],
      suites: [['Combien par jour ?', avec(c, {m: 'reste', per: []})]],
      n: (M.stat[M.cur] || {ops: []}).ops.length
    };
  };
  REP.prochain = (c) => {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      per = c.per[0],
      a = per ? Math.max(T.auj + 1, T.idx(per.a)) : T.auj + 1,
      z = per ? Math.min(T.N - 1, T.idx(per.b)) : c.ents.length ? Math.min(T.N - 1, T.auj + 400) : T.auj + 60,
      R = [],
      cats = new Set([].concat(...c.ents.filter((x) => x.t === 'cat').map((x) => x.v))),
      noms = c.ents
        .filter((x) => x.t === 'march')
        .map((x) => ' ' + NEO.plat(x.g ? x.g.nom.replace(/\(.*/, '') : '') + ' ')
        .concat(c.mots.map((w) => ' ' + w));
    // une échéance est rangée sous son propre libellé (« Solde du voyage »), pas sous le poste (« Voyage ») : tous les mots du poste doivent s'y lire
    const motsCat = [...cats]
        .map((x) =>
          NEO.plat(x)
            .split(' ')
            .filter((w) => w.length > 3)
        )
        .filter((L) => L.length),
      dansLibelle = (t) => motsCat.some((L) => L.every((w) => t.includes(' ' + w)));
    for (let i = a; i <= z; i++)
      (T.obl[i] || []).forEach((o) => {
        if (o.type === 'paye') return;
        if (c.ents.length || c.mots.length) {
          const t = ' ' + NEO.plat([o.label, o.cat, o.e && o.e.beneficiaire].filter(Boolean).join(' ')) + ' ',
            cm = c.ents.some(
              (x) => x.t === 'march' && x.g && Object.keys(x.g.cats).includes(o.cat) && !/virement|abonnement|achat/i.test(o.cat)
            );
          if (
            !cats.has(o.cat) &&
            !dansLibelle(t) &&
            !noms.some((w) => w.trim() && t.includes(w)) &&
            !cm &&
            !(noms.some((w) => /ta mere/.test(w)) && /maman|mere/.test(t))
          )
            return;
        }
        R.push({i, o});
      });
    if (!R.length)
      return {
        gros: 0,
        phrase:
          'Rien de prévu ' +
          (c.ents.length || c.mots.length ? sujet(c) + ' ' : '') +
          (per ? nomPer(per) : 'dans les 60 prochains jours') +
          '.',
        ops: [],
        n: 0,
        suites: [['Tout ce qui est prévu', avec(c, {ents: [], mots: [], per: []})]]
      };
    const f = R[0],
      tot = b.sum(R, (x) => Math.abs(x.o.montant)),
      lab = (o) => e(String(o.label).replace(/\s*\([^)]*\)/g, ''));
    return {
      gros: tot,
      phrase: per
        ? maj(nomPer(per)) + ', <b>' + P(tot) + '</b> doivent partir en ' + b.plural(R.length, 'paiement') + '.'
        : 'Prochain paiement : <b>' +
          lab(f.o) +
          '</b>, ' +
          P(Math.abs(f.o.montant)) +
          ', ' +
          (f.o.retard
            ? (f.o.note || '').replace(/^./, (x) => x.toLowerCase()) + '.'
            : 'le ' + b.fj(T.date(f.i)) + ' (' + NEO.dansJ(f.i - T.auj) + ').'),
      notes:
        per || R.length < 2 || c.ents.length
          ? []
          : ['Dans les 60 jours qui viennent : ' + b.plural(R.length, 'paiement') + ', ' + P(tot) + ' en tout.'],
      ops: [],
      due: R.slice(0, 40).map((x) => Object.assign({}, x.o, {date: T.date(x.i)})),
      jour: T.date(f.i),
      suites: [
        [
          'Avant la paye',
          avec(c, {
            ents: [],
            mots: [],
            per: [{a: b.addDays(M.today, 1), b: b.addDays(M.payDate, -1), nom: 'avant ' + M.payNom, futur: true}]
          })
        ],
        ['Le mois prochain', avec(c, {ents: [], mots: [], per: [mPer(b.nextM(M.cur))]})]
      ],
      n: R.length,
      prevu: true
    };
  };
  REP.paye = (c) => {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      L = NEO.base(M).L.filter((x) => x.k === 'revenu' && (x.cat === 'Revenus' || x.cat === 'Salaire')),
      d = L[L.length - 1],
      v = M.salaireMois(M.payMois),
      n = T.paye - T.auj,
      // arrivée : celle de ce mois-ci pendant ses deux premières semaines, ou celle du mois prochain déjà là
      la = c.arrivee && d && !M.payAttendue && !M.payPerdue && b.diffDays(d.date, M.today) <= 14 ? d : null,
      v0 = M.payPerdue ? M.salaireMois(M.payPerdue) : v,
      attente = M.aveugle
        ? 'Ta paye de <b>' +
          P(M.salaireMois(M.payDoute)) +
          '</b> était attendue le ' +
          b.fjj(M.payDouteLe) +
          ', et ' +
          M.muet +
          '. Donne-moi ton solde : je verrai si elle est là.'
        : M.payPerdue
          ? 'Ta paye de <b>' +
            P(v0) +
            '</b> était attendue le ' +
            b.fjj(M.payeLe(M.payPerdue)) +
            ". Je ne l'ai jamais vue passer. Si elle est sur ton compte, donne-moi ton solde ; sinon, demande à ton employeur."
          : M.payJour
            ? 'Ta paye de <b>' + P(v) + '</b> ' + M.payDit + '. Si elle est sur ton compte, donne-moi ton solde.'
            : M.payAttendue
              ? 'Ta paye de <b>' + P(v) + '</b> était attendue le ' + b.fjj(M.payPrevue) + " et n'est pas encore sur ton compte."
              : '';
    if (c.arrivee)
      return {
        gros: la ? la.v : M.aveugle ? M.salaireMois(M.payDoute) : v0,
        court: la ? 'oui' : M.aveugle ? 'je ne sais pas' : M.payPerdue ? 'non' : 'pas encore',
        phrase: la
          ? '<b>Oui</b> : ' +
            (la.o.environ ? 'environ ' + P(la.v, {rond: 1}) + ', lus dans ton solde' : P(la.v)) +
            ', le ' +
            b.fjj(la.date) +
            '.'
          : attente
            ? (M.aveugle ? '<b>Je ne sais pas.</b> ' : M.payPerdue ? '<b>Non.</b> ' : '<b>Pas encore.</b> ') + attente
            : "<b>Pas encore</b>, et c'est normal : " + P(v) + ' le ' + b.fjj(M.payDate) + ' au plus tard (' + NEO.dansJ(n) + ').',
        notes: [
          la && la.o.environ ? 'Ta banque donnera le chiffre exact avec le détail.' : '',
          la
            ? 'La prochaine : ' + P(v) + ', le ' + b.fjj(M.payDate) + ' au plus tard.'
            : d
              ? 'La dernière : ' + P(d.v) + ' le ' + b.fj(d.date) + '.'
              : ''
        ].filter(Boolean),
        ops: L.slice().reverse(),
        jour: la ? la.date : M.payDate,
        preuve: 'paye',
        suites: [
          ['Ma prochaine paye', avec(c, {arrivee: false})],
          ['Est-ce que je vais tenir ?', avec(c, {m: 'tenir', per: [], ents: [], arrivee: false})]
        ],
        n: L.length
      };
    return {
      gros: v,
      phrase: M.payAttendue
        ? attente
        : 'Ta prochaine paye : <b>' + P(v) + '</b>, le ' + b.fjj(M.payDate) + ' au plus tard (' + NEO.dansJ(n) + ').',
      notes: [
        'Tes dernières sont arrivées ' + M.payQuand + ". Le week-end et les jours fériés bancaires, aucun virement n'arrive.",
        d ? 'La dernière : ' + P(d.v) + ' le ' + b.fj(d.date) + '.' : '',
        M.payPerdue
          ? 'Celle du ' + b.fj(M.payeLe(M.payPerdue)) + " : je ne l'ai pas vue passer" + (M.aveugle ? ', ta banque se tait.' : '.')
          : '',
        "Montant calculé depuis ton contrat : il change avec le SMIC et ton année d'apprentissage."
      ].filter(Boolean),
      cles: [0, 1, 2].map((k) => {
        let m = M.payMois;
        for (let i = 0; i < [0, 6, 12][k]; i++) m = b.nextM(m);
        return [maj(b.fml(m)), P0(M.salaireMois(m)), k === 0 ? 'prochaine' : m >= M.traj.hireM ? 'hypothèse après embauche' : 'prévue'];
      }),
      ops: L.slice().reverse(),
      jour: M.payDate,
      preuve: 'paye',
      suites: [
        ['Est-ce que je vais tenir ?', avec(c, {m: 'tenir', per: [], ents: []})],
        ["Combien j'ai gagné cette année ?", avec(c, {m: 'recu', per: [aPer(M.cur.slice(0, 4))], ents: [], sens: 'recu'})]
      ],
      n: L.length
    };
  };
  REP.dettes = (c) => {
    const b = B(),
      M = NEO.M,
      D = M.dettes;
    if (!D || D.reste <= 0) return {gros: 0, phrase: 'Tu ne dois plus rien à personne.', ops: [], n: 0, suites: []};
    const q = c.ents.filter((x) => x.t === 'march' && x.g).map((x) => NEO.plat(x.g.nom)),
      V = D.list.map((x, k) => Object.assign({k}, x)).filter((x) => x.reste > 0),
      sel = q.length
        ? V.filter((x) =>
            q.some((n) => {
              const t = NEO.plat(x.nom);
              return t.includes(n) || n.includes(t) || (n === 'ta mere' && /maman|mere/.test(t) && !/belle/.test(t));
            })
          )
        : V;
    if (q.length && !sel.length)
      return {
        gros: 0,
        phrase: 'Tu ne dois rien ' + sujet(c) + '.',
        notes: ['En tout, il te reste ' + P(D.reste) + ' à rendre.'],
        ops: [],
        n: 0,
        suites: [['Toutes mes dettes', avec(c, {ents: []})]]
      };
    const r = b.r2(b.sum(sel, (x) => x.reste)),
      pr = []
        .concat(
          ...sel.map((x) =>
            (x.prochaines || []).map((y) => ({e: y, date: String(y.date).slice(0, 10), montant: b.n(y.montant), nom: x.nom}))
          )
        )
        .sort((x, y) => (x.date < y.date ? -1 : 1)),
      der = pr[pr.length - 1];
    const quand = der && /\b(quand|fini|finir|date|combien de temps)\b/.test(c.s0 || '');
    return {
      gros: r,
      phrase: quand
        ? 'Tu auras fini de rembourser' +
          (q.length ? ' ' + sujet(c) : '') +
          ' le <b>' +
          b.fj(der.date) +
          ' ' +
          der.date.slice(0, 4) +
          "</b>. D'ici là, il reste " +
          P(r) +
          ' à rendre.'
        : 'Il te reste <b>' +
          P(r) +
          '</b> à rendre' +
          (q.length ? ' ' + sujet(c) : '') +
          (der ? ", et c'est fini le " + b.fj(der.date) + ' ' + der.date.slice(0, 4) : '') +
          '.',
      notes: pr[0]
        ? [
            'Prochain versement : ' +
              P(pr[0].montant) +
              ' à ' +
              e(pr[0].nom) +
              ', ' +
              b.quandDu(M, pr[0].e) +
              (pr[0].date > M.today ? ' ' + pr[0].date.slice(0, 4) : '') +
              '.'
          ]
        : [],
      graph: {
        t: 'rang',
        L: sel.map((x) => ({
          nom: x.nom,
          v: x.reste,
          pc: x.rendu + x.reste ? x.rendu / (x.rendu + x.reste) : 0,
          dit: 'reste ' + P(x.reste),
          dette: x.k
        }))
      },
      ops: [],
      preuve: 'dettes',
      jour: pr[0] ? pr[0].date : null,
      suites: [["Combien j'ai déjà rendu ?", avec(c, {m: 'depense', ents: [{t: 'cat', v: ['Remboursement']}], per: [toutPer()]})]],
      n: pr.length,
      prevu: true
    };
  };
  REP.abos = (c) => {
    const b = B(),
      M = NEO.M,
      L = M.rec.slice().sort((x, y) => y.montant - x.montant),
      t = b.sum(L, (r) => r.montant),
      pv = L.filter((r) => r.statut === 'pas vu');
    return {
      gros: t,
      phrase:
        '<b>' + b.plural(L.length, 'abonnement') + '</b> et prélèvements réguliers : ' + P(t) + ' par mois, ' + P0(t * 12) + ' par an.',
      notes: pv.length ? ['Pas vu ce mois-ci : ' + pv.map((r) => e(r.libelle)).join(', ') + '.'] : [],
      graph: {
        t: 'rang',
        L: L.map((r) => ({
          nom: r.libelle,
          v: r.montant,
          pc: r.montant / L[0].montant,
          dit: P(r.montant) + (r.statut === 'payé' ? ', payé' : r.statut === 'attendu' ? ', à venir' : ', pas vu'),
          mal: r.statut === 'pas vu',
          abo: M.rec.indexOf(r)
        }))
      },
      ops: [],
      suites: [['Prochain prélèvement', avec(c, {m: 'prochain', per: [], ents: []})]],
      n: L.length,
      prevu: true
    };
  };
  // jours sous zéro, creux et sommets, jours sans dépense : lus jour par jour dans ton histoire
  const plageJ = (per) => {
    const T = NEO.T;
    return per ? [Math.max(0, T.idx(per.a)), Math.min(T.vu, T.idx(per.b))] : [0, T.vu];
  };
  const suitesDe = (i0, i1, f) => {
    let best = [0, -1],
      n = 0,
      tot = 0,
      a = i0;
    for (let i = i0; i <= i1; i++) {
      if (f(i)) {
        tot++;
        if (!n) a = i;
        n++;
        if (n > best[0]) best = [n, a];
      } else n = 0;
    }
    return {tot, best, fin: n};
  };
  /* devant toi : le premier jour sous zéro, à ton rythme puis enveloppes tenues, ou dans la période demandée */
  REP.souszero = (c) => {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      F = M.fdm,
      p = c.per[0] && c.per[0].b > M.today ? c.per[0] : null,
      i0 = p ? Math.max(T.auj + 1, T.idx(p.a)) : T.auj + 1,
      i1 = p ? Math.min(T.N - 1, T.idx(p.b)) : T.N - 1,
      premier = (V) => {
        for (let i = i0; i <= i1; i++) if (V[i] < -0.005) return i;
        return -1;
      },
      bas = (V) => {
        let k = i0;
        for (let i = i0; i <= i1; i++) if (V[i] < V[k]) k = i;
        return k;
      },
      dit = (i) => b.fj(T.date(i)) + (T.date(i).slice(0, 4) === (p ? p.a : M.today).slice(0, 4) ? '' : ' ' + T.date(i).slice(0, 4)),
      deja = (V, k) => k === i0 && i0 > T.auj + 1 && V[i0 - 1] < -0.005, // la période commence alors que le compte est déjà sous zéro
      k1 = premier(T.Bas),
      k2 = premier(T.A),
      S = b.suites(M),
      r = S ? S.risqueDes(0, 0) : null,
      hab = F.scen.find((x) => x.id === 'hab') || F.scen[1],
      avantPaye = (i) => i >= 0 && T.date(i) < M.payDate,
      C = !p && NEO.creux ? NEO.creux.phrase() : null,
      ou = p ? maj(nomPer(p)) + ' : ' : '';
    let phrase;
    if (M.solde < 0)
      phrase =
        'Tu y es déjà : ' +
        P(M.solde) +
        ' sur ton compte. ' +
        (M.payJour
          ? "Ta paye est attendue aujourd'hui."
          : M.payAttendue
            ? 'Ta paye devait arriver le ' + b.fj(M.payPrevue) + '.'
            : 'Ta paye arrive le ' + b.fj(M.payDate) + '.');
    else if (k1 < 0 && k2 < 0)
      phrase = ou + (p ? 'non' : "Jamais d'ici fin " + T.date(T.N - 1).slice(0, 4)) + ', ni à ton rythme actuel, ni enveloppes tenues.';
    else
      phrase =
        ou +
        (k1 < 0
          ? 'pas à ton rythme actuel'
          : deja(T.Bas, k1)
            ? 'à ton rythme actuel, <b>tu y es déjà le ' + dit(k1) + '</b>'
            : (p ? 'à ton rythme actuel, tu y passes le <b>' : 'À ton rythme actuel, le <b>') +
              dit(k1) +
              '</b>' +
              (avantPaye(k1) ? ', ' + b.plural(b.diffDays(T.date(k1), M.payDate), 'jour') + ' avant ta paye' : '')) +
        '. Si tu tiens tes enveloppes, ' +
        (k2 < 0
          ? p
            ? 'non : ton plus bas serait ' + P(T.A[bas(T.A)]) + ', le ' + dit(bas(T.A)) + '.'
            : 'jamais.'
          : deja(T.A, k2)
            ? 'aussi.'
            : k2 === k1
              ? 'le même jour.'
              : (p ? 'le <b>' : 'pas avant le <b>') + dit(k2) + '</b>.');
    return {
      gros: k1 < 0 ? T.A[bas(T.A)] : T.Bas[k1],
      court: k1 < 0 ? 'Non' : maj(dit(k1)),
      phrase,
      notes: [
        !p && r != null ? maj(b.risqueDit(M, r)) + '.' : '',
        F.reste < 0
          ? p
            ? ''
            : b.manque(M).dire(P(-F.reste))
          : !p || avantPaye(k1)
            ? "Pour ne pas y passer d'ici ta paye : " + P(F.parJour) + ' par jour au maximum. Ton habitude : ' + P(hab.parJour) + '.'
            : '',
        C
          ? 'Même enveloppes tenues, ' +
            b.plural(C.C.n, 'fin') +
            ' de mois sous zéro entre ' +
            b.fml(M.traj.months[C.C.de]) +
            ' et ' +
            b.fml(M.traj.months[C.C.a]) +
            ", jusqu'à " +
            P0(C.C.v) +
            ' : ' +
            P0(C.C.plus) +
            ' de plus par mois les effacent toutes.'
          : ''
      ].filter(Boolean),
      act: C ? ['Voir le creux à passer', 'creux', ''] : null,
      cles: [
        ['À ton rythme', k1 < 0 ? 'Jamais' : maj(dit(k1)), k1 < 0 ? '' : 'premier jour sous zéro'],
        ['Enveloppes tenues', k2 < 0 ? 'Jamais' : maj(dit(k2)), k2 < 0 ? '' : 'premier jour sous zéro'],
        ['La veille de ta paye', P(hab.soldePaye), "comme d'habitude"]
      ],
      ligne: [T.auj, Math.min(T.N - 1, p ? i1 : T.paye + 3)],
      jour: k1 >= 0 && (p || avantPaye(k1)) ? T.date(k1) : null,
      ops: [],
      suites: [
        ['Combien par jour ?', avec(c, {m: 'reste', per: []})],
        ['Est-ce que je vais tenir ?', avec(c, {m: 'tenir', per: []})],
        ['Mes jours sous zéro passés', avec(c, {m: 'decouvert', per: []})]
      ],
      n: M.ops.length
    };
  };
  /* « quand est-ce que je serai riche ? » : les mêmes paliers et les mêmes dates que l'île */
  REP.riche = (c) => {
    const b = B(),
      M = NEO.M,
      t = M.traj,
      I = NEO.ile,
      L = I ? I.paliers().filter((p) => p.v > M.solde) : [],
      date = (V, v) => {
        let i = V.length;
        while (i > 0 && V[i - 1] >= v) i--;
        return i < V.length ? i : -1;
      },
      dits = L.map((p) => ({p, k: date(t.A, p.v), k2: date(t.B, p.v)})),
      ici = dits.filter((x) => x.k >= 0),
      haut = ici[ici.length - 1],
      nomP = (x) => (x.p.nom ? x.p.nom + ' (' + P0(x.p.v) + ')' : P0(x.p.v)),
      fin = t.A[t.A.length - 1];
    return {
      gros: fin,
      phrase:
        '« Riche », personne ne peut fixer le chiffre à ta place. Mais ton chemin a des dates : ' +
        (haut ? '<b>' + P0(haut.p.v) + '</b> en <b>' + b.fml(t.months[haut.k]) + '</b>' : '<b>' + P0(fin) + '</b>') +
        ', si tu tiens tes enveloppes.',
      notes: [
        haut && haut.k2 < 0 ? 'À ton rythme actuel, ce palier-là ne vient pas avant fin 2034 : la différence, ce sont tes enveloppes.' : '',
        haut && t.months[haut.k] >= t.hireM
          ? "Presque tout se joue à l'embauche, prévue vers " +
            b.fml(t.hireM) +
            " : c'est là que chaque euro de salaire négocié compte des dizaines de fois."
          : '',
        "C'est l'argent sur ton compte, sans compter ni placements ni héritage, que je ne connais pas."
      ].filter(Boolean),
      cles: dits
        .filter((x) => x.k >= 0)
        .slice(0, 6)
        .map((x) => [
          nomP(x),
          maj(b.fml(t.months[x.k])),
          x.k2 < 0 ? 'pas avant 2035 à ton rythme' : x.k2 === x.k ? 'aux deux rythmes' : maj(b.fml(t.months[x.k2])) + ' à ton rythme'
        ]),
      act: haut ? ['Voir cette date sur ton île', 'l-date', ' data-x="' + (haut.k + 1) + '" data-f="tenir"'] : null,
      ops: [],
      suites: [
        [
          'Et avec 100 € de plus par mois ?',
          avec(c, {m: 'si', prix: null, si: {dits: [{k: 'plus', v: 100, u: null}], cible: haut ? haut.p.v : 10000}})
        ],
        ["Combien viser à l'embauche ?", avec(c, {m: 'negocier', prix: null})],
        ['Par où commencer ?', avec(c, {m: 'gagner', prix: null})]
      ],
      n: M.ops.length
    };
  };
  REP.decouvert = (c) => {
    const b = B(),
      T = NEO.T,
      per = c.per[0] || toutPer(),
      [i0, i1] = plageJ(per),
      S = suitesDe(i0, i1, (i) => T.A[i] < -0.005);
    let mn = i0;
    for (let i = i0; i <= i1; i++) if (T.A[i] < T.A[mn]) mn = i;
    const fr = NEO.bilan(filtrer(avec(c, {ents: [{t: 'cat', v: ['Frais bancaires']}], mots: [], m: 'depense', prix: null}), per)).dep,
      ms = {};
    for (let i = i0; i <= i1; i++) {
      const m = T.date(i).slice(0, 7);
      ms[m] = (ms[m] || 0) + (T.A[i] < -0.005 ? 1 : 0);
    }
    let k = i1;
    while (k >= i0 && T.A[k] >= -0.005) k--;
    const K = Object.keys(ms);
    return {
      gros: S.tot,
      phrase: S.tot
        ? 'Tu as fini <b>' +
          b.plural(S.tot, 'journée') +
          '</b> sous zéro ' +
          nomPer(per) +
          '. Le pire : ' +
          P(T.A[mn]) +
          ', le ' +
          b.fj(T.date(mn)) +
          ' ' +
          T.date(mn).slice(0, 4) +
          '.'
        : 'Aucune journée sous zéro ' + nomPer(per) + '.',
      notes: S.tot
        ? [
            'La plus longue période : ' +
              b.plural(S.best[0], 'jour') +
              ' de suite, à partir du ' +
              b.fj(T.date(S.best[1])) +
              ' ' +
              T.date(S.best[1]).slice(0, 4) +
              '.',
            fr > 0 ? 'Frais bancaires sur la même période : ' + P(fr) + '.' : '',
            i1 - k > 0 ? 'La dernière remonte à ' + b.plural(i1 - k, 'jour') + '.' : 'Tu y es en ce moment.'
          ].filter(Boolean)
        : [],
      graph:
        S.tot && K.length > 1
          ? {t: 'mois', jours: true, L: K.map((m) => ({m, v: ms[m], c: avec(c, {m: 'bilan', per: [mPer(m)], ents: []})}))}
          : null,
      ops: [],
      jour: S.tot ? T.date(mn) : null,
      suites: [
        ['Mes frais bancaires', avec(c, {m: 'depense', ents: [{t: 'cat', v: ['Frais bancaires']}], per: [per]})],
        ['Mon solde le plus haut', avec(c, {m: 'extreme', s0: ' plus haut ', per: []})]
      ],
      n: i1 - i0 + 1,
      jours: true
    };
  };
  REP.extreme = (c) => {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      bas = /\b(bas|pauvre|sec|minimum|min)\b/.test(c.s0 || ''),
      per = c.per[0],
      fut = per && per.b > M.today && per.a > M.today;
    let i0,
      i1,
      A = T.A;
    if (fut) {
      i0 = Math.max(T.auj + 1, T.idx(per.a));
      i1 = Math.min(T.N - 1, T.idx(per.b));
      A = bas ? T.Bas : T.A;
    } else [i0, i1] = plageJ(per);
    let k = i0;
    for (let i = i0; i <= i1; i++) if (bas ? A[i] < A[k] : A[i] > A[k]) k = i;
    return {
      gros: A[k],
      phrase:
        'Ton solde le plus ' +
        (bas ? 'bas' : 'haut') +
        ' ' +
        (per ? nomPer(per) : 'depuis ' + b.fml(M.months[0])) +
        ' : <b>' +
        P(A[k]) +
        '</b>, le ' +
        b.fj(T.date(k)) +
        ' ' +
        T.date(k).slice(0, 4) +
        '.',
      notes: ["Aujourd'hui : " + P(M.solde) + '.'],
      jour: T.date(k),
      ligne: [Math.max(0, k - 30), Math.min(T.N - 1, k + 30)],
      ops: NEO.base(M).L.filter((x) => x.date === T.date(k)),
      suites: [
        ['Jours à découvert', avec(c, {m: 'decouvert'})],
        [bas ? 'Le plus haut' : 'Le plus bas', avec(c, {s0: bas ? ' plus haut ' : ' plus bas '})]
      ],
      n: i1 - i0 + 1,
      jours: true
    };
  };
  REP.sans = (c) => {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      per = c.per[0] || toutPer(),
      [i0, i1] = plageJ(per),
      J = new Set(
        NEO.base(M)
          .L.filter((x) => x.v < 0 && x.k === 'depense')
          .map((x) => x.j - T.d0)
      ),
      S = suitesDe(i0, i1, (i) => !J.has(i)),
      n = i1 - i0 + 1;
    let k = T.vu;
    while (k >= 0 && !J.has(k)) k--;
    return {
      gros: S.tot,
      phrase:
        '<b>' + b.plural(S.tot, 'jour') + ' sans dépense</b> ' + nomPer(per) + ', soit ' + Math.round((S.tot / n) * 100) + ' % des jours.',
      notes: [
        'Ta plus longue série : ' +
          b.plural(S.best[0], 'jour') +
          ', à partir du ' +
          b.fj(T.date(S.best[1])) +
          ' ' +
          T.date(S.best[1]).slice(0, 4) +
          '.',
        M.vieux ? '' : T.auj - k > 0 ? 'En ce moment : ' + b.plural(T.auj - k, 'jour') + ' de suite.' : "Tu as dépensé aujourd'hui."
      ],
      ops: [],
      jour: T.date(S.best[1]),
      suites: [
        ['Ce mois-ci', avec(c, {per: [mPer(M.cur)]})],
        ['En ' + M.cur.slice(0, 4), avec(c, {per: [aPer(M.cur.slice(0, 4))]})]
      ],
      n,
      jours: true
    };
  };
  /* ---------- décider ---------- */
  REP.acheter = (c) => {
    const b = B(),
      M = NEO.M,
      v = c.prix,
      F = M.fdm,
      r = b.r2(F.reste - v),
      pj = b.r2(r / F.jours),
      s0 = b.r2(F.scen[0].soldePaye - v),
      s1 = b.r2(F.scen[1].soldePaye - v),
      J = b.jugerAchat(M, v),
      S = b.suites(M),
      ok = J ? J.verdict === 'oui' : s0 >= 30 && s1 >= 0,
      juste = J ? J.verdict === 'juste' : s0 >= 0,
      ef = S && !ok ? S.effort(0, v, b.SUR) : null,
      A = M.traj.A,
      B2 = M.traj.B,
      sur = (Z) => {
        let mn = Infinity,
          k = -1;
        for (let i = Z.length - 1; i >= 0; i--) {
          mn = Math.min(mn, Z[i]);
          if (mn - v >= 0) k = i;
          else break;
        }
        return k;
      },
      k = sur(A),
      k2 = sur(B2);
    const quoi = c.mots.length ? e(c.mots.join(' ')) + ' à ' : '',
      L = filtrer(avec(c, {m: 'depense', ents: [], mots: [], prix: v}), null);
    return {
      gros: v,
      verdict: ok ? 'oui' : juste ? 'juste' : 'non',
      phrase:
        (ok
          ? '<b>Oui</b>, ' + quoi + P(v) + ' ça passe.'
          : juste
            ? '<b>Juste</b> : ' + quoi + P(v) + ' passe, mais tu finis ric-rac.'
            : '<b>Pas maintenant.</b> ' + maj(quoi) + P(v) + ", c'est trop avant la paye.") +
        (J
          ? ' Passer sous zéro avant ta paye : <b>' + b.chances(J.auj.risque) + '</b> avec cet achat, ' + b.chances(J.auj.sans) + ' sans.'
          : '') +
        (r >= 0
          ? ' Il te resterait ' + P(r) + ', soit ' + P(pj) + ' par jour au lieu de ' + P(F.parJour) + '.'
          : ' Il te manquerait ' + P(-r) + '.'),
      notes: [
        ef ? "Pour qu'il passe sans danger : pas plus de " + P(ef * F.scen[1].parJour) + " par jour jusqu'à la paye." : '',
        J && !ok && J.sur ? 'Meilleur jour : le ' + b.fjj(J.sur.date) + ' (' + b.chances(J.sur.risque) + ').' : '',
        'À la paye, tu arriverais avec ' + P(s0) + ' ' + e(F.scen[0].nom) + ', ou ' + P(s1) + ' ' + e(F.scen[1].nom) + '.',
        ok
          ? ''
          : k >= 0
            ? 'Sans jamais passer sous zéro ensuite : à partir ' +
              b.deM(M.traj.months[k]) +
              ' si tu tiens tes enveloppes' +
              (k2 >= 0 && k2 !== k ? ', ' + b.fml(M.traj.months[k2]) + ' à ton rythme actuel' : '') +
              '.'
            : 'Même en tenant tes enveloppes, pas sans passer sous zéro avant fin 2034.'
      ].filter(Boolean),
      ops: [],
      due: ok ? [] : F.list,
      cles: [
        ['Reste après', P(r), "jusqu'à la paye", r < 0 ? 'n-alerte' : ''],
        ['Par jour', P(pj), 'au lieu de ' + P(F.parJour), pj < 0 ? 'n-alerte' : '']
      ],
      act: ['Voir si je le prends', 'achat', ' data-v="' + v + '" data-n="' + e(c.mots.join(' ')) + '"'],
      suites: [
        ['La moitié ?', avec(c, {prix: b.r2(v / 2)})],
        [
          "Et si je l'achète dans un an ?",
          avec(c, {m: 'si', prix: null, mots: [], ents: [], per: [], si: {dits: [{k: 'achat', v, m: M.traj.months[11]}]}})
        ],
        ["Quand j'aurai " + b.eur0(v) + ' ?', avec(c, {m: 'atteindre'})]
      ].concat(L.length ? [['Mes paiements de ' + b.eur(v), avec(c, {m: 'depense', ents: [], mots: [], per: [toutPer()]})]] : []),
      n: M.ops.length
    };
  };
  // « pour de bon » : le premier mois après lequel ton compte ne repasse plus dessous (la même règle que ton île et tes futurs)
  REP.atteindre = (c) => {
    const b = B(),
      M = NEO.M,
      v = c.prix,
      t = M.traj,
      f = (Z) => {
        let i = Z.length;
        while (i > 0 && Z[i - 1] >= v) i--;
        return i < Z.length ? i : -1;
      },
      k = f(t.A),
      k2 = f(t.B),
      k0 = t.A.findIndex((x) => x >= v),
      an = (i) => b.fml(t.months[i]);
    if (M.solde >= v)
      return {
        gros: v,
        phrase:
          'Tu as déjà plus que ' +
          P(v) +
          ' sur ton compte : ' +
          P(M.solde) +
          '. Mais une fois tout payé avant la paye, il te reste ' +
          P(M.fdm.reste) +
          '.',
        ops: [],
        n: 0,
        suites: [['Je peux dépenser ' + b.eur0(v) + ' ?', avec(c, {m: 'acheter'})]]
      };
    return {
      gros: v,
      phrase:
        k < 0
          ? 'Pas avant fin 2034, même en tenant tes enveloppes.'
          : 'Tu aurais ' +
            P(v) +
            ' sur ton compte en <b>' +
            an(k) +
            '</b> si tu tiens tes enveloppes' +
            (k2 < 0 ? ', et pas avant fin 2034 à ton rythme actuel' : k2 === k ? '' : ', en <b>' + an(k2) + '</b> à ton rythme actuel') +
            '.',
      act: k < 0 ? null : ['Voir cette date sur ton île', 'l-date', ' data-x="' + (k + 1) + '" data-f="tenir"'],
      notes: [
        "C'est l'argent sur ton compte à la fin du mois, pas de l'argent mis de côté.",
        k0 >= 0 && k0 !== k
          ? 'Tu y passerais une première fois en ' +
            an(k0) +
            ', avant de redescendre' +
            (k < 0 ? '' : ' : la date donnée est celle où tu y restes') +
            '.'
          : '',
        k >= 0 && t.months[k] >= t.hireM ? 'Ça dépend de ton embauche après le master, prévue vers ' + b.fml(t.hireM) + '.' : ''
      ].filter(Boolean),
      jour: k >= 0 ? b.mdate(t.months[k], b.dim(t.months[k])) : null,
      ligne: k >= 0 ? [NEO.T.auj, Math.min(NEO.T.N - 1, NEO.T.idx(b.mdate(t.months[k], b.dim(t.months[k]))) + 60)] : null,
      ops: [],
      suites: [
        ['Et avec 100 € de plus par mois ?', avec(c, {m: 'si', prix: null, si: {dits: [{k: 'plus', v: 100, u: null}], cible: v}})],
        ['Et ' + b.eur0(v * 2) + ' ?', avec(c, {prix: v * 2})],
        [
          'Et fin 2034 ?',
          avec(c, {m: 'solde', prix: null, per: [{a: '2034-12-31', b: '2034-12-31', jour: true, futur: true, nom: 'fin 2034'}]})
        ]
      ],
      n: M.ops.length
    };
  };
  REP.epargne = (c) => {
    const b = B(),
      M = NEO.M,
      v = c.prix,
      parM = c.par === 'semaine' ? (v * 52) / 12 : c.par === 'jour' ? (v * 365.25) / 12 : c.par === 'an' ? v / 12 : v,
      un = !c.par,
      t = M.traj,
      base = M.plan.base.v;
    if (un) {
      const x = REP.acheter(Object.assign({}, c, {m: 'acheter', mots: []}));
      x.phrase = x.phrase
        .replace('ça passe', 'tu peux les mettre de côté')
        .replace('passe, mais', "à mettre de côté, c'est possible, mais");
      return x;
    }
    const f = (Z) => {
        for (let i = 0; i < Z.length; i++) if (Z[i] - parM * (i + 1) < 0) return i;
        return -1;
      },
      k = f(t.A),
      k2 = f(t.B),
      m5 = parM * 60;
    return {
      gros: parM * 12,
      phrase:
        P(v) +
        ' par ' +
        (c.par === 'mois' ? 'mois' : c.par) +
        ', ça fait <b>' +
        P0(parM * 12) +
        '</b> en un an et ' +
        P0(m5) +
        ' en 5 ans.',
      notes: [
        'Entre maintenant et ' +
          b.fml(M.plan.rows[M.plan.rows.length - 1].m) +
          ', ta vie courante doit déjà tenir en ' +
          P0(base) +
          ' par mois : avec ça, il resterait ' +
          P0(base - parM) +
          '.',
        k < 0
          ? 'Enveloppes tenues, ton compte ne passe jamais sous zéro.'
          : 'Même enveloppes tenues, ton compte passe sous zéro en ' + b.fml(t.months[k]) + '.',
        k2 < 0 ? '' : 'À ton rythme actuel, il passe sous zéro en ' + b.fml(t.months[k2]) + '.'
      ].filter(Boolean),
      ops: [],
      cles: [
        ['En un an', P0(parM * 12), ''],
        ["D'ici fin 2034", P0(parM * t.months.length), b.plural(t.months.length, 'mois', 'mois')]
      ],
      suites: [
        ['Et ' + b.eur0(v * 2) + ' ?', avec(c, {prix: v * 2, par: c.par})],
        ['Et ' + b.eur0(v / 2) + ' ?', avec(c, {prix: b.r2(v / 2), par: c.par})],
        ['Combien je peux mettre ?', avec(c, {m: 'capacite', prix: null})]
      ],
      n: M.ops.length
    };
  };
  REP.capacite = (c) => {
    const b = B(),
      M = NEO.M,
      p = M.plan,
      base = p.base.v,
      env = p.env,
      reel = p.reel,
      z = p.rows[p.rows.length - 1].m,
      f = (Z, x) => {
        for (let i = 0; i < Z.length; i++) if (Z[i] - x * (i + 1) < 0) return false;
        return true;
      };
    let x = 0;
    while (x < 3000 && f(M.traj.A, x + 5)) x += 5;
    const d = b.r2(base - env);
    return {
      gros: Math.max(0, d),
      phrase:
        d > 5
          ? "Jusqu'en " + b.fml(z) + ', tu peux mettre <b>' + P0(d) + ' par mois</b> de côté en tenant tes enveloppes.'
          : "Jusqu'en " +
            b.fml(z) +
            ', <b>rien de sûr</b> : ta vie courante doit tenir en ' +
            P0(base) +
            ' par mois et tes enveloppes font déjà ' +
            P0(env) +
            '.',
      notes: [
        reel ? 'Ton rythme réel : ' + P0(reel) + ' par mois.' : '',
        x > 0
          ? "Sur toute la période jusqu'à fin 2034, enveloppes tenues, " + P0(x) + ' par mois passeraient sans jamais aller sous zéro.'
          : 'Ce qui débloque tout : tes dettes finies, puis ton embauche.'
      ].filter(Boolean),
      ops: [],
      suites: [
        ['Mes dettes', avec(c, {m: 'dettes', ents: []})],
        ['Si je mets 20 € par mois ?', avec(c, {m: 'epargne', prix: 20, par: 'mois'})]
      ],
      n: M.ops.length
    };
  };
  REP.lieu = (c) => {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      per = c.per[0] || mPer(M.cur),
      [i0, i1] = plageJ(per),
      V = {};
    let n = 0;
    for (let i = i0; i <= i1; i++)
      if (T.ville[i]) {
        V[T.ville[i]] = (V[T.ville[i]] || 0) + 1;
        n++;
      }
    const K = Object.keys(V).sort((x, y) => V[y] - V[x]);
    if (!K.length)
      return {gros: 0, phrase: 'Aucun paiement par carte ne me dit où tu étais ' + nomPer(per) + '.', ops: [], n: 0, suites: []};
    return {
      gros: V[K[0]],
      phrase:
        maj(nomPer(per)) +
        ', tu étais ' +
        (per.jour ? '' : 'surtout ') +
        '<b>' +
        e(aVille(K[0])) +
        '</b>' +
        (K.length > 1
          ? ', et aussi ' +
            K.slice(1, 4)
              .map((v) => e(aVille(v)))
              .join(', ')
          : '') +
        '.',
      notes: ["D'après la ville écrite sur tes paiements par carte."],
      graph:
        K.length > 1
          ? {
              t: 'rang',
              L: K.slice(0, 6).map((v) => ({
                nom: v,
                v: V[v],
                dit: b.plural(V[v], 'jour'),
                pc: V[v] / V[K[0]],
                c: avec(c, {m: 'depense', ents: [{t: 'ville', v: [v]}], per: [per]})
              }))
            }
          : null,
      ops: [],
      jour: per.a < M.months[0] ? null : per.a,
      suites: [["Ce que j'y ai dépensé", avec(c, {m: 'top', par: 'ville', per: [per]})]],
      n,
      jours: true
    };
  };
  /* ---------- le reste ---------- */
  REP.fiab = () => {
    const b = B(),
      M = NEO.M,
      A = M.audit,
      V = NEO.verdict,
      J = V ? V.juger() : null;
    return {
      gros: 1,
      phrase: M.vieux
        ? "Non, pas aujourd'hui : " + M.muet + '.'
        : A && A.explique
          ? 'Oui : ' +
            b.plural(A.nb, 'opération') +
            ' recalculées depuis ' +
            b.fml(A.baseMois) +
            ' retombent au centime sur le solde de ta banque.'
          : A
            ? 'Il y a un écart de ' + P(A.ecart) + " avec ta banque que je n'explique pas encore."
            : "Je n'ai pas encore de solde de ta banque à comparer.",
      notes: [
        M.lues.reste.length + M.lues.reconnues.length
          ? 'Dont ' +
            b.plural(M.lues.reste.length + M.lues.reconnues.length, 'somme lue', 'sommes lues') +
            " dans ton solde : ta banque n'a pas encore donné leur détail" +
            (M.lues.sans ? ', et ' + P(M.lues.sans) + ' restent sans nom' : '') +
            '.'
          : '',
        J ? 'Un deuxième moteur a refait ' + V.nf(J.n) + " chiffres de la page d'une autre façon : " + V.texte(J) + '.' : '',
        A && A.date ? 'Dernier solde de la banque : ' + b.fj(String(A.date).slice(0, 10)) + '.' : ''
      ].filter(Boolean),
      ops: [],
      act: J ? ['Voir le mur des chiffres', 'verdict'] : ['Voir tous les contrôles', 'frais'],
      preuve: 'solde',
      suites: [],
      n: A ? A.nb : 0
    };
  };
  REP.sansnom = () => {
    const b = B(),
      M = NEO.M,
      S = M.lues,
      L = NEO.base(M).L,
      R = L.filter((x) => x.o.reconnue === 'reste').reverse(),
      I = L.filter((x) => x.cat === 'À identifier' && !x.o.reconnue && x.date >= b.addDays(M.today, -60)).reverse(),
      ranger =
        b.plural(I.length, 'paiement') +
        " que je n'ai pas su ranger : " +
        I.slice(0, 4)
          .map((x) => e(x.nom) + ' ' + P(x.v))
          .join(', ') +
        '.';
    return {
      gros: S.sans || -b.sum(I, (x) => x.v),
      phrase: S.sans
        ? '<b>' +
          P(S.sans) +
          '</b> sont partis sans détail depuis le ' +
          b.fj(S.reste.filter((o) => o.montant < 0)[0].entre) +
          " : ta banque a donné ton solde, pas encore ce que c'était."
        : I.length
          ? 'Ta banque a tout détaillé. Il reste <b>' + ranger.replace(' que', '</b> que')
          : 'Tout ce qui a bougé sur ton compte a un nom.',
      notes: [
        S.recu ? P(S.recu) + ' sont arrivés sans détail.' : '',
        S.sans && I.length ? 'Et ' + ranger : '',
        S.sans ? 'Quand le détail arrivera, il prendra leur place : rien ne sera compté deux fois.' : ''
      ].filter(Boolean),
      ops: R.concat(I),
      act: S.sans ? ["Dire ce que c'était", 'lue-ouvrir', ''] : I.length ? ["Les trier d'un geste", 'tri', 'data-k="nom"'] : null,
      suites: [],
      n: R.length + I.length
    };
  };
  REP.ouvrir = (c) => ({
    gros: 0,
    phrase:
      "J'ouvre « " +
      (c.ecran[4] ||
        (NEO.NOMV || {})[c.ecran[2]] ||
        (NEO.ESPACES.find((x) => x[0] === c.ecran[2]) || [])[1] ||
        {
          tresor: 'La carte au trésor',
          attaque: "Plan d'attaque",
          appel: "Le simulateur d'appel",
          heures: 'Ta semaine de travail',
          levier: 'Le levier salaire'
        }[c.ecran[2]] ||
        c.ecran[2]) +
      ' ».',
    ecran: c.ecran,
    ops: [],
    suites: [],
    n: 0
  });
  REP.prouver = (c) => Object.assign(REP.reste(avec(c, {m: 'reste', per: []})), {ouvrePreuve: 'parJour'});
  REP.vigie = (c) => {
    const L = NEO.vigie ? NEO.vigie().actifs : [];
    if (!L.length)
      return {
        gros: 0,
        phrase: "Rien d'urgent. Je surveille tes comptes et je te préviens.",
        ops: [],
        suites: [['Combien par jour ?', avec(c, {m: 'reste', per: []})]],
        n: NEO.M.ops.length
      };
    return {
      gros: L.length,
      phrase: '<b>' + L[0].titre + '.</b> ' + L[0].phrase,
      notes:
        L.length > 1
          ? [
              'Ensuite : ' +
                L.slice(1, 4)
                  .map((x) => B().min1(x.titre))
                  .join(' ; ') +
                '.'
            ]
          : [],
      ops: [],
      vigie: true,
      suites: [],
      n: NEO.M.ops.length
    };
  };
  REP.salut = (c) => {
    const M = NEO.M,
      F = M.fdm;
    return Object.assign(REP.reste(avec(c, {m: 'reste', per: []})), {
      phrase:
        'Salut. ' +
        (F.reste >= 0
          ? 'Tu peux dépenser <b>' + P(F.parJour) + "</b> aujourd'hui, et il te reste " + P(F.reste) + " jusqu'à la paye."
          : 'Attention. ' + B().manque(M).dire(P(-F.reste)))
    });
  };
  REP.aide = (c) => ({
    gros: 0,
    phrase: "Demande-moi n'importe quoi sur ton argent, comme tu parles. Je réponds tout de suite, sans réseau.",
    exemples: true,
    ops: [],
    suites: [],
    n: 0
  });

  // ta banque se tait et une paye a pu arriver depuis : tout ce qui part de ton solde d'aujourd'hui serait inventé. Je dis ce que je sais, et ce qu'il me faut
  const DU_SOLDE = /^(reste|tenir|souszero|acheter)$/;
  function sansVue(c) {
    const b = B(),
      M = NEO.M,
      q = b.manque(M);
    return {
      gros: M.payPerdue ? M.solde : M.fdm.reste,
      court: 'je ne sais pas',
      phrase:
        '<b>Je ne peux pas te le dire.</b> ' +
        maj(M.aveugleDit) +
        '. Ce jour-là, ' +
        (M.payPerdue
          ? 'tu avais <b>' + P(M.solde) + '</b> sur ton compte.'
          : (q ? 'il allait te manquer <b>' + P(q.v) : 'il te restait <b>' + P(M.fdm.reste)) + '</b> ' + M.payJusqua + '.'),
      notes: ['Donne-moi le solde que ta banque affiche : je recale tout, et je te réponds pour de bon.'],
      ops: [],
      due: NEO.aVerifier(M),
      muet: 1,
      suites: [
        ['Ma paye est arrivée ?', avec(c, {m: 'paye', arrivee: true, per: [], ents: []})],
        ['Ce qui doit tomber', avec(c, {m: 'prochain', per: [], ents: []})]
      ],
      n: M.ops.length
    };
  }

  // d'une période commencée après son dernier message, je ne sais rien non plus : « aucune dépense » serait faux. Ce que tu as noté toi-même compte quand même
  const DU_PASSE =
      /^(?:depense|recu|nombre|moyenne|gros|top|part|comparer|pourquoi|bilan|jour|sans|evolution|lieu|decouvert|extreme|dernier|premier|record)$/,
    EN_ENTIER = /^(?:moyenne|part|comparer|pourquoi|sans|lieu|decouvert|extreme)$/;
  function inconnue(c) {
    const M = NEO.M,
      p = M.vieux && DU_PASSE.test(c.m) && (c.pus || c.per).find((x) => x.a > VU() && x.a <= M.today);
    return p && (EN_ENTIER.test(c.m) || !filtrer(c, p).length) ? p : null;
  }
  function sansNouvelles(c, p) {
    const b = B(),
      M = NEO.M,
      recu = c.m === 'recu' || c.sens === 'recu',
      compte = /^(?:depense|recu|nombre|gros|top|dernier|premier)$/.test(c.m),
      d =
        compte &&
        filtrer(c, null)
          .filter((x) => x.date < p.a && (recu ? x.v > 0 : x.v < 0))
          .pop(),
      quoi = recu
        ? 'ce que tu as reçu'
        : /^(?:bilan|jour)$/.test(c.m)
          ? "ce qui s'est passé"
          : c.m === 'lieu'
            ? 'où tu étais'
            : /^(?:decouvert|extreme)$/.test(c.m)
              ? 'où en était ton compte'
              : 'ce que tu as dépensé ' + sujet(c.type === 'achat' ? avec(c, {type: null}) : c);
    return {
      gros: null,
      court: 'je ne sais pas',
      phrase: '<b>Je ne sais pas</b> ' + quoi + ' ' + nomPer(p) + ' : ' + M.muet + '.',
      notes: [
        d ? 'La dernière que je connais : ' + P(Math.abs(d.v)) + ', ' + e(d.nom) + ', le ' + b.fj(d.date) + '.' : '',
        'Donne-moi le solde que ta banque affiche : je recale tout.'
      ],
      ops: [],
      muet: 1,
      suites: [
        ['En ' + b.fml(VUM()), avec(c, {m: /^(?:recu|bilan|gros|top|nombre)$/.test(c.m) ? c.m : 'depense', per: [mPer(VUM())]})],
        ['Ma paye est arrivée ?', avec(c, {m: 'paye', arrivee: true, per: [], ents: []})]
      ],
      n: M.ops.length
    };
  }

  function repondre(c) {
    if (!c) return null;
    const t0 = performance.now();
    let R;
    try {
      delete c.pus;
      R = NEO.M.aveugle && DU_SOLDE.test(c.m) ? sansVue(c) : (REP[c.m] || REP.depense)(c);
      const inc = inconnue(c);
      if (inc) R = sansNouvelles(c, inc);
    } catch (x) {
      console.error('cerveau ' + c.m, x);
      return null;
    }
    if (!R) return null;
    R.m = c.m;
    R.cadre = c;
    R.nom = nommer(c);
    R.phrase = lier(
      String(R.phrase || '')
        .replace(/ {2,}/g, ' ')
        .replace(/ ([.,])/g, '$1')
        .trim()
    );
    R.notes = (R.notes || []).filter(Boolean).map(lier);
    // ta banque se tait : la réponse le dit et propose de recaler, sauf si elle ne regarde pas ton compte ou seulement un passé déjà connu
    const x = ailleurs(c),
      P1 = c.pus || c.per,
      connu = !R.muet && P1.length && P1.every((p) => p.b && p.b <= VU());
    if (NEO.M.vieux && !connu && (!x || x === NEO.etsi) && !/^(vigie|aide|ouvrir|salut|mot)$/.test(c.m)) {
      if (c.m !== 'fiab' && !R.muet) R.notes.unshift('Attention : ' + NEO.M.muet + '. Je ne sais rien de ce que tu as dépensé après.');
      R.act = R.act || ['Donner mon solde', 'ph-ouvrir', 'data-t="solde "'];
    }
    R.cles = R.cles || [];
    R.ops = R.ops || [];
    R.suites = (R.suites || []).filter((x) => x && x[1]).slice(0, 5);
    if ((c.ignores || []).length && c.m !== 'ouvrir')
      R.notes.push("Je n'ai pas tenu compte de « " + e(c.ignores.join(' ')) + " » : ce mot n'est dans aucune de tes opérations.");
    R.source =
      R.source ||
      (R.jours
        ? 'Calculé sur ' + nbr(R.n) + ' jours de compte, sur ton appareil.'
        : R.prevu
          ? 'Calculé sur ce qui est connu : contrats, prélèvements habituels, échéances.'
          : R.n
            ? sources(R.n)
            : '');
    R.compris = comprisDe(c);
    R.court = R.court || courtDe(R);
    R.ms = performance.now() - t0;
    return R;
  }
  const lier = (t) =>
    String(t)
      .replace(/ ([:;?!»])/g, '\u00a0$1')
      .replace(/« /g, '«\u00a0'); // la ponctuation double ne passe jamais seule à la ligne
  const courtDe = (R) => {
    const m = R.phrase.match(/<b>(.*?)<\/b>/),
      t = m ? m[1].replace(/\.$/, '') : '';
    if (R.m === 'tenir') {
      const S = NEO.M.fdm.scen,
        k = S.filter((x) => x.soldePaye < 0).length;
      return !k ? 'oui' : k === S.length ? 'non' : 'ça dépend';
    }
    if (R.m === 'reste')
      return (NEO.M.fdm.reste >= 0 ? P(R.gros) + ' par jour' : 'manque ' + P(-R.gros)) + (NEO.M.vieux ? ', le ' + B().fjs(NEO.M.vuLe) : '');
    if (R.m === 'fiab')
      return NEO.M.vieux
        ? 'non, chiffres du ' + B().fjs(NEO.M.vuLe)
        : NEO.M.audit && NEO.M.audit.explique
          ? 'oui, au centime'
          : 'à vérifier';
    if (R.m === 'paye') return P0(R.gros) + ' le ' + B().fjs(NEO.M.payPrevue);
    if (/^(vigie|aide|ouvrir|salut)$/.test(R.m)) return '';
    return t || (R.gros ? P(R.gros) : '');
  };
  // ce que j'ai compris, morceau par morceau : chaque morceau se touche pour être changé
  const comprisDe = (c) => {
      const x = ailleurs(c);
      return x ? x.compris(c) : comprisDe0(c);
    },
    comprisDe0 = (c) =>
      [{r: 'm', nom: NOMM[c.m] || c.m}].concat(
        c.ents.map((x, k) => ({r: 'e', k, nom: nomEnt(x), corrige: x.corrige})),
        c.mots.length ? [{r: 'w', nom: '« ' + c.mots.join(' ') + ' »'}] : [],
        c.prix != null ? [{r: 'x', nom: B().eur(c.prix)}] : [],
        c.min != null || c.max != null
          ? [
              {
                r: 'b',
                nom:
                  c.min != null && c.max != null
                    ? 'de ' + B().eur0(c.min) + ' à ' + B().eur0(c.max)
                    : c.min != null
                      ? 'plus de ' + B().eur0(c.min)
                      : 'moins de ' + B().eur0(c.max)
              }
            ]
          : [],
        c.wd
          ? [{r: 'd', nom: c.wd.length === 2 ? 'week-ends' : c.wd.length === 5 ? 'en semaine' : JS[c.wd[0]].replace('le ', '') + 's'}]
          : [],
        c.per.map((p, k) => ({r: 'p', k, nom: p.nom.replace(/^en /, '').replace(/^./, (m) => m.toUpperCase())}))
      );
  const demander = (q, prec, o) => {
    const c = comprendre(q, prec, o);
    return c ? repondre(c) : null;
  };
  window.CERVEAU = {
    AVIS,
    norm,
    periodes,
    entites,
    lexique,
    comprendre,
    mesurer,
    repondre,
    demander,
    filtrer,
    valeur,
    compte,
    nommer,
    avec,
    sujet,
    enCat,
    nomEnt,
    mPer,
    aPer,
    toutPer,
    der12,
    parMois,
    REP,
    ECRANS,
    NMOIS,
    NJ,
    VIDES,
    ailleurs
  };
})();
