'use strict';
/* « Et si… » : une hypothèse dite avec tes mots devient un futur complet, calculé par le même moteur que les Futurs parallèles,
   mois par mois jusqu'en décembre 2034. Chaque morceau compris règle un seul réglage, et se touche pour être changé.
   Ce qui n'est pas compris n'est jamais deviné : la question repart alors dans le cerveau ordinaire. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    B = () => window.BUDGET,
    FU = NEO.futurs,
    NB = '\u00a0';
  const P = (v, o) => NEO.prix(v, o),
    P0 = (v) => P(v, {rond: 1}),
    e = (s) => B().esc(s),
    eur = (v) => (Math.abs(v % 1) > 0.004 ? B().eur(v) : B().eur0(v)),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------- 1. séparer l'hypothèse de la question ---------- */
  const DEBUT =
    / (?:et si|si|imagine(?: que)?|imaginons(?: que)?|suppose(?: que)?|supposons(?: que)?|admettons(?: que)?|mettons(?: que)?|disons(?: que)?) (?=(?:je|j|on|mon|ma|mes|l|la|le|un|une|demain|tout|il|y|c|\w+(?: \w+){0,3} (?:passe\w*|augment\w*|baiss\w*|mont\w*|descend\w*|cout\w*)) )/;
  const GERONDIF = / en (?=(?:gagnant|touchant|depensant|vivant|restant|arretant|supprimant|payant|vendant|divisant|travaillant) )/;
  const FIN =
    / (?:combien|quand|est ce que|qu est ce|j aurai|j aurais|j en serai|je serai|je serais|ca (?:donne|fait|ferait|fera|change|changerait|donnerait)|a quelle date|quelle date|je finis|je finirai|aurai je|puis je|peux je|il me) /;
  function decouper(s) {
    let m = s.match(DEBUT),
      d;
    if (m) d = m.index + m[0].length - 1;
    else {
      m = s.match(GERONDIF);
      if (!m) return null;
      d = m.index + 3;
    }
    let h = s.slice(d),
      q = s.slice(0, m.index + 1);
    const f = h.slice(1).search(FIN);
    if (f >= 0) {
      q += h.slice(f + 1);
      h = h.slice(0, f + 2);
    }
    return {h, q};
  }

  /* ---------- 2. reconnaître chaque morceau ---------- */
  const MT =
    /(\d+(?:\.\d+)?)( (?:euros?|balles))?((?: (?:de plus|en plus|supplementaires?|de moins|en moins|nets?|bruts?|seulement|max|maximum|environ))*)(?! (?:jours?|mois|ans?|annees?|semaines?|fois|heures?|personnes?|km|kilometres?|pour cent|pourcent)\b)(?: (?:par|chaque|la|tous les|toutes les|a l|au|le|l) (mois|semaines?|jours?|ans?|annees?)(?= ))?((?: (?:de plus|en plus|supplementaires?|de moins|en moins|nets?|bruts?))*)(?: de (loyer|salaire))?/g;
  const parMois = (v, u) => B().r2(!u || u === 'mois' ? v : u === 'semaine' ? (v * 52) / 12 : u === 'jour' ? (v * 365.25) / 12 : v / 12),
    unite = (u) => (!u || /^mois/.test(u) ? null : /^sem/.test(u) ? 'semaine' : /^jour/.test(u) ? 'jour' : 'an'),
    men = (d) => parMois(d.v, d.u);
  const LOGER = /\b(?:loyer|appart\w*|logement|studio|chambre|coloc\w*|louer|loue|louais)\b/,
    STOP =
      /\b(?:arret\w*|stopp\w*|suppri\w*|enlev\w*|resili\w*|sans|lach\w*|(?:prends|paie|paye|mange|fume|bois|depense|achete|vais|joue|sors|roule|command|regarde)\w* plus|plus de|plus d|zero)\b/g,
    DEMI =
      /\b(?:(?:la )?moitie(?: de| du| des)?|divis\w*(?: mes| le| la| les| mon| ma)?(?: \w+)?(?: \w+)? par (?:deux|2)|divis\w* par (?:deux|2)|(?:deux|2) fois moins(?: de| d)?)\b/g;
  const FAMILLE =
      /\b(?:rest\w*|vis|vivais|vivre|habit\w*|log\w*) (?:\w+ ){0,3}(?:chez|avec) (?:ma mere|maman|mon pere|papa|mes parents|ma famille|ma tante|ma grand mere|mes grands parents)\b/,
    PARTIR =
      /\b(?:pars|partais|partir|demenag\w*|quitt\w*|(?:prends|prenais|ai|avais|trouve|trouvais|loue|louais) (?:un |mon |une |ma )?(?:propre )?(?:appart\w*|logement|studio|chambre|coloc\w*))\b/;
  const RIEN =
      /\b(?:continue|continuais|reste|restais) (?:comme ca|ainsi|pareil|a ce rythme|sur ce rythme)\b|\brythme actuel\b|\b(?:change|changeais|bouge|bougeais) rien\b/,
    TENIR = /\b(?:tiens|tenais|respect\w*|garde|gardais) (?:bien )?(?:mes |les |toutes mes )?(?:enveloppes?|budgets?)\b/;
  const TRAIN = /\btrain de vie\b/,
    GAGNE = /\b(?:gagn\w*|touch\w*|recev\w*|recoi\w*|recu|encaiss\w*|herit\w*|vend\w*|rapport\w*|rembours\w*)\b/,
    BOULOT =
      /\b(?:embauch\w*|salaire|cdi|cdd|premier (?:poste|job|emploi|boulot)|(?:ma|une|la) (?:paye|paie)|(?:me|m|est|suis|etais) (?:paye|paie|paient|payent)|apres (?:mon|le|mes) (?:master|etudes?|contrat|alternance|diplome))\b/,
    FIN_ETUDES = /\b(?:embauch\w*|cdi|premier (?:poste|job|emploi|boulot)|master|etudes?|diplome|apres mon contrat)\b/;
  const ACHAT =
      /\b(?:achet\w*|achat|offr\w*|voiture|scooter|moto|permis|voyage\w*|vacances|craqu\w*|command\w*|depens\w*|pay\w*|paie|cout\w*|prends|prendre|me fais|ordi\w*|telephone|console)\b/,
    VIVRE = /\b(?:depens\w*|vi[st]|vivre|vivais|vivant|vie courante|budget|limit\w*|tiens|tenais|m en sors)\b/,
    JOB =
      /\b(?:revenus? en plus|a cote|freelance|missions?|petit boulot|job\w*|boulot|travail|heures? sup\w*|prime|complement|travaill\w*|boss\w*)\b/;

  // ce qu'on fait dit où part l'argent
  const VERBES = [
    [/\bfum\w*\b/g, 'tabac'],
    [/\bmang\w* (?:dehors|au resto|au restaurant|au fast food)\b/g, 'restauration rapide'],
    [/\b(?:roul\w*|condui\w*)\b/g, 'essence'],
    [/\b(?:sors|sort|sortais|sortir)\b/g, 'sorties']
  ];

  function morceaux(h) {
    // chaque proposition est lue à part : sa date ne déborde pas sur la suivante
    const L = h.split(/ (?:et|puis|mais)(?: (?:que|qu|si))?(?= (?:je|j|on|mon|ma|mes|l|la|le) )/).map((x) => ' ' + x.trim() + ' '),
      D = [];
    for (const x of L) {
      const d = proposition(x);
      if (d) D.push(...d);
    }
    return D.length ? D : null;
  }
  // « 4 samedis par mois à 90 € » : 360 € par mois ; « 90 € le samedi » : 90 € par semaine
  const JOURS =
    '(?:samedis?|dimanches?|lundis?|mardis?|mercredis?|jeudis?|vendredis?|week ends?|weekends?|soirs?|jours?|journees?|fois|missions?|heures?)';
  const compter = (h) =>
    h
      .replace(
        new RegExp(
          ' (\\d+) ' +
            JOURS +
            ' (?:par|chaque) (mois|semaine) (?:a|pour) (\\d+(?:\\.\\d+)?) euros(?: (?:chacune?|l un|l une|par ' +
            JOURS +
            '|la journee|le samedi))?(?= )',
          'g'
        ),
        (q, n, u, v) => (/ (?:samedi|dimanche|week|soir|mission|heure)/.test(q) ? ' mission ' : ' ') + B().r2(n * v) + ' euros par ' + u
      )
      .replace(/ (?:par|le|chaque|tous les) (?:samedis?|dimanches?|week ends?|weekends?)(?= )/g, ' par semaine')
      .replace(/ par semaine (?:pour|a) (\d+(?:\.\d+)?) euros(?= )/, ' $1 euros par semaine');
  function proposition(h) {
    h = compter(h);
    const M = NEO.M,
      b = B();
    let duree = 0;
    h = h.replace(/ (?:pendant|durant|sur) (\d+) (mois|ans?|annees?)(?= )/, (q, n, u) => {
      duree = +n * (/^m/.test(u) ? 1 : 12);
      return '';
    });
    const an = C.periodes(h.replace(/ (?:a partir (?:de|du|d)|a compter (?:de|du|d)|des|depuis) /g, ' en '), M, true),
      p = an.P[0],
      n1 = b.nextM(M.cur),
      t = an.s.replace(
        /(\d+(?:\.\d+)?)( euros| balles)? (?:de|d|en) (?!plus|moins|cote|loyer|salaire|supp)\w+(?: (?!de|en|par|chaque|d|tous|toutes)\w+)? ((?:de|en) (?:moins|plus))/g,
        '$1$2 $3'
      ),
      D = [],
      g0 = h.replace(/ a partir (?=de |du |d )/g, ' des ');
    let mois = null,
      jusque = false;
    if (p) {
      jusque = /^jusqu/.test(p.nom);
      mois = jusque ? b.nextM(String(p.b).slice(0, 7)) : String(p.a).slice(0, 7);
      if (mois > '2034-12') mois = '2034-12';
    }
    const tard = mois && !jusque && mois > M.payDate.slice(0, 7) ? mois : null,
      avance = (m, k) => {
        for (let i = 0; i < k; i++) m = b.nextM(m);
        return m;
      },
      somme = (k, v, u) => {
        const d = {k, v, u: unite(u)};
        if (/^(plus|moins|depmoins|depplus|vie|loyer|embauche)$/.test(k)) {
          if (tard) d.m = tard;
          if (duree) d.z = avance(d.m || n1, duree - 1);
          else if (jusque) d.z = String(p.b).slice(0, 7);
        }
        return d;
      };
    if (/\b(?:paye|paie|fin de mois|fin du mois)\b/.test(h) && /\b(?:jusqu|avant|d ici)\b/.test(h)) return courtTerme(h);
    if (p && !tard && !jusque && mois < M.payDate.slice(0, 7) && !p.an) return null; // c'est pour maintenant : le conseil d'achat répond mieux
    if (RIEN.test(h)) return [{k: 'actuel'}];
    if (TENIR.test(h)) return [{k: 'tenir'}];
    if (
      FAMILLE.test(h) ||
      /\b(?:pas|jamais|aucun|sans|zero) (?:de |payer (?:de )?)?loyer\b/.test(h) ||
      /\b(?:pars|partais|demenage\w*|quitte\w*) (?:pas|jamais)\b/.test(h)
    )
      D.push(jusque || duree ? {k: 'depart', m: duree ? avance(n1, duree) : mois} : {k: 'jamais'});
    else if (PARTIR.test(g0) && (tard || (p && p.an)) && !/\b(?:vacances|voyage)\b/.test(h))
      D.push({k: 'depart', m: mois < n1 ? n1 : mois});
    if (
      /\bmeme train de vie\b|\btrain de vie (?:ne )?(?:change|bouge|augmente|monte) (?:pas|rien)\b|\btrain de vie (?:identique|stable|pareil)\b/.test(
        h
      )
    )
      D.push({k: 'hausse', v: 0});
    if (
      /\b(?:perd\w*|vire\w*|licenci\w*|demission\w*|chomage|(?:plus|pas) de (?:travail|boulot|salaire|paye|job))\b/.test(h) &&
      !/ \d+ euros /.test(h)
    )
      return [{k: 'sanspaye', nb: duree || 3, m: tard || M.payDate.slice(0, 7), dit: !!duree}];
    const ta = tarif(h, t);
    if (ta) return [ta];
    MT.lastIndex = 0;
    let m,
      fin = 0;
    while ((m = MT.exec(t))) {
      const g = ' ' + t.slice(fin, m.index).trim() + ' ',
        v = +m[1],
        q = (m[3] || '') + (m[5] || ''),
        u = m[4],
        plus = /plus|supp/.test(q) || / (?:plus|(?:augment|mont)\w*(?: encore)?) de $/.test(g),
        moins = /moins/.test(q) || / (?:moins|(?:baiss|diminu|descend|redui)\w*) de $/.test(g),
        net = /net/.test(q),
        ap = ' ' + t.slice(m.index + m[0].length, m.index + m[0].length + 22) + ' ',
        w = parMois(v, unite(u));
      fin = m.index + m[0].length;
      if (!m[2] && v < 20 && !TRAIN.test(g)) continue;
      if (/brut/.test(q)) {
        D.push({k: 'brut'});
        continue;
      }
      if (TRAIN.test(g) && !m[2] && v <= 100) {
        D.push({k: 'hausse', v});
        continue;
      }
      if (m[6] === 'loyer' || (LOGER.test(g) && !plus && !moins)) {
        D.push(somme('loyer', v, u));
        continue;
      }
      if (!u && (plus || moins) && / (?:ai|avais|aurais|perds|perdais) (?:\w+ )?$/.test(g)) {
        D.push({k: plus ? 'recu' : 'perte', v, m: tard});
        continue;
      }
      if (/ perd\w* (?:\w+ )?$/.test(g)) {
        D.push(u ? somme('moins', v, u) : {k: 'perte', v, m: tard});
        continue;
      }
      if ((plus || moins) && !/\b(?:depens\w*|cout\w*)\b/.test(g) && / (?:a|des|pour|apres|lors de) (?:l|mon) embauche /.test(h)) {
        D.push(somme('embauche', b.r2((b.n(b.simDefaut(M).embauche) || 2000) + (plus ? v : -v)), u));
        continue;
      } // « 100 € de plus à l'embauche » : au-dessus de ce que ta prévision compte déjà
      if (plus || moins) {
        const rev = /\b(?:gagn\w*|touch\w*|salaire|paye|paie|recoi\w*|recev\w*|revenus?|rentr\w*)\b/.test(g),
          dep = /\b(?:depens\w*|cout\w*|claqu\w*|consomm\w*)\b/.test(g) || (!rev && / (?:augment|mont)\w*(?: encore)? de $/.test(g));
        D.push(somme(plus ? (dep ? 'depplus' : 'plus') : rev ? 'moins' : 'depmoins', v, u));
        continue;
      }
      if ((JOB.test(g) || JOB.test(ap)) && !/\bpremier\b/.test(g) && w < 900) {
        D.push(u ? somme('plus', v, u) : {k: 'recu', v, m: tard});
        continue;
      }
      if (net || m[6] === 'salaire' || BOULOT.test(g) || JOB.test(g) || (u && GAGNE.test(g))) {
        if (w >= 1500 || (FIN_ETUDES.test(h) && w >= 600)) D.push(somme('embauche', v, u));
        else if (w >= M.salaireMois(n1) * 0.98) D.push(somme('paye', v, u));
        else if (u) D.push(somme('plus', v, u));
        continue;
      }
      if (u && VIVRE.test(g)) {
        D.push(somme('vie', v, u));
        continue;
      }
      if (GAGNE.test(g) && !/\bde cote\b/.test(h)) {
        D.push({k: 'recu', v, m: tard});
        continue;
      }
      if (ACHAT.test(g + ap) && tard) {
        D.push({k: 'achat', v, m: tard});
        continue;
      }
    }
    if (!D.length) {
      const demi = DEMI.test(h);
      DEMI.lastIndex = 0;
      if (demi || STOP.test(h)) {
        STOP.lastIndex = 0;
        const E = C.entites(
          ' ' +
            VERBES.reduce((s, x) => s.replace(x[0], x[1]), t.replace(DEMI, ' '))
              .replace(/\bdivis\w*\b/g, ' ')
              .replace(STOP, ' ')
              .replace(/ +/g, ' ')
              .trim() +
            ' ',
          M,
          false
        ).E.filter((x, i, A) => /^(cat|march|grp)$/.test(x.t) && A.findIndex((y) => y.t === x.t && y.v.join() === x.v.join()) === i);
        if (E.length) D.push(part(E, demi ? 0.5 : 1));
      }
      STOP.lastIndex = 0;
    }
    return D.length ? D : null;
  }
  // « si je passe chez Free à 20 € », « si mon forfait passe à 25 € » : le prix d'aujourd'hui se lit dans tes charges
  const OPERATEUR = /\b(?:free|sosh|red|sfr|bouygues|orange|digicel|only|lebara|syma|prixtel|la poste mobile|coriolis|auchan telecom)\b/;
  function tarif(h, t) {
    const m = t.match(/ (?:a|pour) (\d+(?:\.\d+)?) euros(?: (?:par|le) mois)? /);
    if (
      !m ||
      !/\b(?:passe\w*|chang\w*|baiss\w*|descend\w*|augment\w*|monte|renegoci\w*|negoci\w*|vais|prends|trouve)\b/.test(h) ||
      /\bloyer\b|\bchang\w* de (?:telephone|mobile|voiture|ordi\w*|pc|console|tele)\b/.test(h)
    )
      return null;
    let E = C.entites(
      ' ' +
        t
          .replace(m[0], ' ')
          .replace(/\b(?:passe\w*|chang\w*|vais|prends|trouve|chez)\b/g, ' ')
          .replace(/ +/g, ' ')
          .trim() +
        ' ',
      NEO.M,
      false
    ).E.filter((x) => /^(cat|march)$/.test(x.t));
    const op =
        OPERATEUR.test(h) ||
        /\b(?:forfait|operateur|abonnement (?:telephone|mobile)|(?:mon|le|ma) (?:telephone|mobile|ligne) (?:passe|descend|baisse|augmente|monte))\b/.test(
          h
        ),
      tel = (NEO.M.D.enveloppes || []).find((q) => q.type === 'fixe' && /^T[ée]l[ée]phone/.test(q.categorie || ''));
    if (op && tel) E = [{t: 'cat', v: [tel.categorie]}];
    else {
      // une charge prévue mais pas encore payée n'est dans aucune opération : on la cherche dans tes enveloppes
      const L = (NEO.M.D.enveloppes || [])
        .filter((q) => q.type === 'fixe')
        .map((q) => ({
          q,
          n: C.norm(q.categorie)
            .split(' ')
            .filter((w) => w.length > 2 && h.includes(' ' + w + ' ')).length
        }))
        .filter((q) => q.n)
        .sort((x, y) => y.n - x.n);
      if (L.length && (L.length < 2 || L[0].n > L[1].n)) E = [{t: 'cat', v: [L[0].q.categorie]}];
    }
    if (E.length !== 1) return null;
    const p = part(E, 1),
      q = E[0].t === 'cat' && (NEO.M.D.enveloppes || []).find((x) => x.type === 'fixe' && x.categorie === E[0].v[0]),
      de = q ? B().n(q.budget) : p.fixe ? p.f : 0;
    if (de < 1) return null;
    return {
      k: 'tarif',
      v: +m[1],
      de,
      m: q && String(q.debut || '') > NEO.M.cur ? String(q.debut).slice(0, 7) : null,
      nom: C.nomEnt(E[0]),
      ents: E
    };
  }
  // « 10 € par jour jusqu'à la paye » : pas besoin de 2034, le compte est vite fait
  function courtTerme(h) {
    const m = h.match(/(\d+(?:\.\d+)?)(?: euros)? (?:par|chaque|le|la|tous les) (jours?|semaines?)/);
    return m ? [{k: 'jour', v: B().r2(/^s/.test(m[2]) ? m[1] / 7 : +m[1])}] : null;
  }

  /* ce que pèse un poste ou une enseigne. Face à ton rythme actuel : les trois mêmes mois et la même règle que le moteur (deux mois complets et le mois en cours, prolongé).
   Face à tes enveloppes : ce qu'elles prévoient pour lui. Un abonnement ou une charge compte pareil des deux côtés */
  function part(E, x) {
    const M = NEO.M,
      b = B(),
      m1 = b.prevM(M.cur),
      m2 = b.prevM(m1),
      L = C.filtrer(cadre({m: 'depense', ents: E}), null),
      fixe = (o) => b.groupOf(o.cat).nom === 'Charges fixes',
      som = (F, m) =>
        -b.sum(
          L.filter((o) => o.mois === m && F(o)),
          (o) => o.v
        ),
      vie = (o) => (o.k === 'depense' || o.k === 'rembachat') && !fixe(o),
      env = (c, t) => (M.D.enveloppes || []).find((q) => q.type === t && q.categorie === c);
    const seul = (c) =>
        NEO.base(M)
          .L.filter((o) => o.cat === c && o.mois >= m2)
          .every((o) => L.includes(o)),
      r = Math.max(0, (som(vie, m1) + som(vie, m2) + (som(vie, M.cur) / Math.max(M.day, 1)) * b.dim(M.cur)) / 3);
    let f = 0,
      n = 0;
    new Set(L.filter((o) => fixe(o) && o.mois >= m2).map((o) => o.cat)).forEach((c) => {
      const q = env(c, 'fixe');
      f += q && seul(c) ? b.n(q.budget) : (som((o) => fixe(o) && o.cat === c, m1) + som((o) => fixe(o) && o.cat === c, m2)) / 2;
    });
    new Set(
      E.filter((q) => q.t === 'cat')
        .flatMap((q) => q.v)
        .concat(L.filter((o) => vie(o) && o.mois >= m2).map((o) => o.cat))
    ).forEach((c) => {
      const q = env(c, 'variable');
      if (q)
        n += E.some((y) => y.t !== 'march' && (y.v.includes(c) || y.t === 'grp')) || seul(c) ? b.n(q.budget) : Math.min(b.n(q.budget), r);
    });
    return {
      k: 'sans',
      r: b.r2(r),
      f: b.r2(f),
      n: b.r2(n),
      part: x,
      ents: E,
      nom: E.map(C.nomEnt).join(' et '),
      fixe: f > 0 && r < 0.5,
      m1,
      m2
    };
  }
  const poids = (d, reel) => B().r2(d.part * (d.f + (reel ? d.r : d.n)));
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

  /* ---------- 3. des morceaux aux réglages du simulateur ---------- */
  const mD = (m) => 'en ' + B().fml(m),
    par = (d) => ' par ' + (d.u || 'mois'),
    dates = (d) => (d.m ? ' dès ' + B().fml(d.m) : '') + (d.z ? " jusqu'en " + B().fml(d.z) : '');
  const DIT = {
    plus: (d) => eur(d.v) + ' de plus' + par(d) + dates(d),
    moins: (d) => eur(d.v) + ' de revenus en moins' + par(d) + dates(d),
    depmoins: (d) => eur(d.v) + ' de dépenses en moins' + par(d) + dates(d),
    depplus: (d) => eur(d.v) + ' de dépenses en plus' + par(d) + dates(d),
    vie: (d) => 'vivre avec ' + eur(d.v) + par(d) + dates(d),
    embauche: (d) => 'embauche à ' + eur(d.v) + ' net' + (d.u ? par(d) : '') + ' en ' + B().fml(d.m || NEO.M.traj.hireM),
    paye: (d) => 'salaire de ' + eur(d.v) + (d.u ? par(d) : '') + " jusqu'à l'embauche",
    loyer: (d) => 'loyer de ' + eur(d.v) + dates(d),
    depart: (d) => 'ton logement ' + mD(d.m),
    jamais: () => 'pas de loyer',
    hausse: (d) => (d.v ? 'train de vie +' + d.v + NB + "% à l'embauche" : "même train de vie à l'embauche"),
    achat: (d) => 'achat de ' + eur(d.v) + ' ' + mD(d.m),
    recu: (d) => eur(d.v) + ' reçus ' + mD(d.m || NEO.M.cur),
    perte: (d) => eur(d.v) + ' en moins, une fois, ' + mD(d.m || NEO.M.cur),
    sanspaye: (d) => B().plural(d.nb, 'mois', 'mois') + ' sans salaire dès ' + B().fml(d.m),
    tarif: (d) => d.nom + ' à ' + eur(d.v) + ' au lieu de ' + eur(d.de),
    sans: (d) => (d.part < 1 ? 'moitié moins : ' : 'sans ') + d.nom,
    tenir: () => 'tu tiens tes enveloppes',
    actuel: () => 'tu continues comme ça',
    jour: (d) => eur(d.v) + " par jour jusqu'à la paye"
  };
  // à quoi on compare : ce qui touche à ta façon de vivre se compare à ton rythme actuel, le reste à tes enveloppes
  const BASE = /^(tenir|actuel)$/,
    parRapport = (H) => {
      const q = H.dits.find((d) => BASE.test(d.k));
      return q
        ? q.k === 'tenir'
          ? 'actuel'
          : 'tenir'
        : H.ref || (H.dits.some((d) => /^(depmoins|depplus|vie)$/.test(d.k) || (d.k === 'sans' && !d.fixe)) ? 'actuel' : 'tenir');
    };
  function regler(H) {
    // un seul réglage par morceau ; les sommes par mois s'ajoutent ; tout le reste est identique des deux côtés
    const S = {},
      nx = B().nextM(NEO.M.cur),
      S0 = B().simDefaut(NEO.M),
      L = [],
      date = (d, v) => L.push(Object.assign({v: B().r2(v), du: d.m || nx}, d.z ? {au: d.z} : {}));
    let x = 0,
      vie;
    H.dits.forEach((d) => {
      const s = {plus: 1, depmoins: 1, sans: 1, moins: -1, depplus: -1}[d.k];
      if (s && d.k !== 'sans') {
        if (d.m || d.z) date(d, s * men(d));
        else x += s * men(d);
      }
      if (d.k === 'vie') {
        if (d.m || d.z) S.vieM = Object.assign({v: men(d), du: d.m || nx}, d.z ? {au: d.z} : {});
        else vie = men(d);
      }
      if (d.k === 'embauche') {
        S.embauche = men(d);
        if (d.m && d.m !== NEO.M.traj.hireM) S.embaucheM = d.m;
      }
      if (d.k === 'paye') S.paye = men(d);
      if (d.k === 'loyer') {
        if (d.m && S0.depart !== 'jamais' && d.m > S0.depart && !H.dits.some((q) => q.k === 'depart')) date(d, S0.loyer - men(d));
        else {
          S.loyer = men(d);
          if (d.m) S.depart = d.m;
        }
      }
      if (d.k === 'depart') S.depart = d.m;
      if (d.k === 'jamais') S.depart = 'jamais';
      if (d.k === 'hausse') S.hausse = d.v;
      if (d.k === 'achat') {
        S.achat = d.v;
        S.achatM = d.m || nx;
      }
      if (d.k === 'recu') {
        S.achat = -d.v;
        S.achatM = d.m || NEO.M.cur;
      }
      if (d.k === 'perte') {
        S.achat = d.v;
        S.achatM = d.m || NEO.M.cur;
      }
      if (d.k === 'tarif') {
        if (d.m) date(d, d.de - d.v);
        else x += d.de - d.v;
      }
      if (d.k === 'sanspaye') {
        let m = d.m;
        for (let i = 0; i < d.nb; i++) {
          L.push({v: B().r2(-NEO.M.salaireMois(m)), du: m, au: m});
          m = B().nextM(m);
        }
      }
    });
    const q = H.dits.find((d) => BASE.test(d.k));
    if (vie !== undefined) S.vie = vie;
    else if (q ? q.k === 'actuel' : parRapport(H) === 'actuel') S.vie = null;
    H.dits.forEach((d) => {
      if (d.k === 'sans') x += poids(d, S.vie === null);
    });
    if (x) S.extra = B().r2(x);
    if (L.length) S.plus = L;
    return S;
  }
  const nomDe = (H) => maj(H.dits.map((d) => DIT[d.k](d)).join(', '));

  /* ---------- 4. lire une question ---------- */
  function lire(s0, q, prec) {
    if (prec && prec.m === 'si' && prec.si) {
      const m = s0.match(
        /^ (?:(?:et|ou|plutot|sinon|alors|avec|a|pour|si c est|si c etait) )*(\d+(?:\.\d+)?)(?: euros)?(?: (?:par mois|de plus|de moins|net))*(?: ?)$/
      );
      if (m) {
        const D = prec.si.dits.map((d) => Object.assign({}, d)),
          d = D.find((x) => x.v != null && x.k !== 'sans');
        if (d) {
          d.v = +m[1];
          return cadre({q, s0, m: 'si', si: Object.assign({}, prec.si, {dits: D})});
        }
      }
    }
    if (/\b(?:paye|paie|fin (?:de|du) mois)\b/.test(s0) && /\b(?:jusqu|avant|d ici)\b/.test(s0)) {
      const J = courtTerme(s0);
      if (J) return cadre({q, s0, m: 'si', si: {dits: J}});
    }
    const c = decouper(s0);
    if (!c) return null;
    const D = morceaux(c.h);
    if (!D) {
      const t = c.h,
        nb = / \d+(?:\.\d+)? euros /.test(t);
      return !/\b(?:de cote|epargn\w*|economis\w*|plac\w*|virement)\b/.test(t) &&
        (nb ? !ACHAT.test(t) : GAGNE.test(t) || JOB.test(t) || BOULOT.test(t)) &&
        !C.periodes(t, NEO.M, true).P.length
        ? cadre({q, s0, m: 'si', si: {dits: [], brut: nb ? 'flou' : 'combien'}})
        : null;
    }
    if (D.some((d) => d.k === 'brut') || (/%|pour ?cents?/i.test(q) && !D.some((d) => d.k === 'hausse')))
      return cadre({q, s0, m: 'si', si: {dits: [], brut: D.some((d) => d.k === 'brut') ? 'brut' : 'pc'}});
    const H = {dits: D.filter((d, i) => D.findIndex((x) => x.k === d.k) === i || /^(plus|moins|depmoins|depplus|sans)$/.test(d.k))};
    if (H.dits.filter((d) => /^(achat|recu|perte)$/.test(d.k)).length > 1)
      H.dits = H.dits.filter(
        (d, i) => !/^(achat|recu|perte)$/.test(d.k) || H.dits.findIndex((q) => /^(achat|recu|perte)$/.test(q.k)) === i
      ); // une seule grosse somme à la fois
    const de = H.dits.find((d) => d.k === 'depart'),
      lo = H.dits.find((d) => d.k === 'loyer');
    if (de && lo && lo.m === de.m) delete lo.m; // « un logement à 350 € en septembre » : une seule date
    // la question posée avec : une date (« fin 2030 ») ou une somme à atteindre (« quand j'aurai 10 000 € »)
    const an = C.periodes(c.q, NEO.M, true),
      p = an.P[0],
      a = an.s.match(/ (\d+(?:\.\d+)?) euros /);
    if (a && /\b(?:quand|date|combien de temps|j aurai|j aurais|atteind\w*|arriv\w*|avoir)\b/.test(c.q)) H.cible = +a[1];
    else if (p && String(p.b || p.a).slice(0, 7) > NEO.M.cur) H.m = String(p.b || p.a).slice(0, 7);
    return cadre({q, s0, m: 'si', si: H});
  }

  /* ---------- 5. répondre ---------- */
  const depuis = (V, v) => {
    let k = V.length;
    while (k > 0 && V[k - 1] >= v) k--;
    return k < V.length ? k : -1;
  }; // premier mois après lequel on ne repasse plus dessous
  const ecartMois = (a, z) => {
    const n = z - a;
    return n > 0 ? B().plural(n, 'mois', 'mois') + ' plus tôt' : n < 0 ? B().plural(-n, 'mois', 'mois') + ' plus tard' : 'même mois';
  };
  C.REP.si = (c) => {
    const H = c.si,
      b = B(),
      M = NEO.M;
    if (H.brut)
      return {
        gros: 0,
        phrase: {
          pc: "Dis-moi la somme en euros par mois plutôt qu'un pourcentage : je calcule le reste.",
          brut: 'Dis-moi le montant <b>net</b> par mois, celui qui arrive sur ton compte : je ne devine pas le net à partir du brut.',
          combien: 'Dis-moi <b>combien</b>, en euros, et je calcule tout le reste.',
          flou: "Je vois la somme, mais pas ce qu'elle change. Dis-moi si tu la <b>gagnes</b>, si tu la <b>dépenses</b> ou si tu l'<b>économises</b>, et si c'est chaque mois."
        }[H.brut],
        notes:
          H.brut === 'combien' || H.brut === 'flou'
            ? [
                'Par exemple : « et si je gagne 100 € de plus par mois », « si je dépense 50 € de moins par mois » ou « si je reçois 500 € en juin ».'
              ]
            : [],
        ops: [],
        suites: [],
        n: 0,
        prevu: true,
        court: ''
      };
    const J = H.dits.find((d) => d.k === 'jour');
    if (J) return jour(c, J.v);
    const S = regler(H),
      r = parRapport(H),
      x = FU.calcul({S}),
      y = FU.calcul({S: r === 'actuel' ? {vie: null} : {}}),
      V = x.V,
      W = y.V,
      ms = x.mois,
      n = V.length,
      k = H.m ? Math.max(0, Math.min(n - 1, ms.indexOf(H.m) < 0 ? (H.m < ms[0] ? 0 : n - 1) : ms.indexOf(H.m))) : n - 1,
      d = V[k] - W[k],
      quand = 'fin ' + (ms[k].slice(5) === '12' ? ms[k].slice(0, 4) : b.fml(ms[k]));
    const un = NEO.ile ? NEO.ile.paliers()[0].v : 780,
      i1 = depuis(V, un),
      i2 = depuis(W, un),
      bas = V.reduce((q, v, i) => (v < V[q] ? i : q), 0),
      fm = (i) => (i < 0 ? 'pas avant 2035' : b.fml(ms[i])),
      face = (i, j) =>
        i < 0 && j < 0 ? "comme aujourd'hui" : j < 0 ? "au lieu d'après 2034" : i < 0 ? 'au lieu de ' + fm(j) : ecartMois(i, j),
      sz = H.dits.find((q) => q.k === 'sans');
    const reel = S.vie === null,
      pz = sz ? poids(sz, reel) : 0;
    if (sz && H.dits.length === 1 && pz < 1)
      return {
        gros: 0,
        phrase:
          reel || sz.r < 1
            ? "Rien ne changerait : tu n'y mets presque plus rien en ce moment."
            : 'Rien ne changerait : tes enveloppes ne prévoient déjà rien pour ça.',
        notes: ['Sur ' + b.fml(sz.m2) + ', ' + b.fml(sz.m1) + ' et ce mois-ci : ' + P(sz.r + sz.f) + ' par mois.'],
        ops: [],
        suites: reel ? [] : [['Face à ton rythme actuel', C.avec(c, {si: Object.assign({}, H, {ref: 'actuel'})})]],
        n: 0,
        prevu: true,
        court: 'rien'
      };
    const sous = (A) => A.slice(0, k + 1).filter((v) => v < 0).length,
      s1 = sous(V),
      s2 = sous(W);
    let phrase;
    if (H.cible) {
      const a = depuis(V, H.cible),
        z = depuis(W, H.cible);
      phrase =
        a < 0
          ? P0(H.cible) + ' : <b>pas avant 2035</b>, même comme ça.' + (z >= 0 ? " Sans rien changer, c'était " + fm(z) + '.' : '')
          : P0(H.cible) +
            ' pour de bon en <b>' +
            fm(a) +
            '</b>' +
            (z < 0
              ? ", au lieu d'après 2034."
              : a === z
                ? ', le même mois que sans rien changer.'
                : ', ' + ecartMois(a, z) + ' (' + fm(z) + ' sinon).');
    } else
      phrase =
        Math.abs(d) < 1
          ? '<b>Aucune différence</b> ' + quand + ' : ' + P0(V[k]) + ' dans les deux cas.'
          : '<b>' + P(d, {signe: 1, rond: 1}) + '</b> ' + maj(quand) + ', tu aurais ' + P0(V[k]) + ' au lieu de ' + P0(W[k]) + '.';
    const nn = [
      !sz
        ? ''
        : (sz.part < 1 ? 'La moitié de ce que ' : 'Ce que ') +
          (reel || sz.fixe
            ? 'tu y mets en ce moment : ' + P(pz) + " par mois, d'après " + b.fml(sz.m2) + ', ' + b.fml(sz.m1) + ' et le mois en cours.'
            : 'tes enveloppes prévoient pour ça : ' + P(pz) + ' par mois.'),
      'Comparé à ' +
        (r === 'actuel'
          ? 'ton rythme actuel, ' + P0(M.proj.reel) + ' par mois pour vivre.'
          : 'tes enveloppes tenues, ' + P0(M.proj.budVar) + ' par mois pour vivre.'),
      s1 === s2
        ? ''
        : s1
          ? b.plural(s1, 'fin de mois', 'fins de mois') + " sous zéro d'ici là, au lieu de " + (s2 || 'aucune') + '.'
          : 'Plus aucune fin de mois sous zéro, au lieu de ' + s2 + '.'
    ];
    const sp = H.dits.find((q) => q.k === 'sanspaye'),
      ta = H.dits.find((q) => q.k === 'tarif');
    if (sp)
      nn.unshift(
        (sp.dit ? '' : "J'ai pris " + b.plural(sp.nb, 'mois', 'mois') + ' : touche-les pour changer. ') +
          "Sans compter le chômage ni une prime : je n'invente pas ce que tu toucherais."
      );
    if (ta)
      nn.unshift(
        (ta.m ? 'Prévu à ' + P(ta.de) + ' par mois dès ' + b.fml(ta.m) + ' : ' : 'Tu paies ' + P(ta.de) + " par mois aujourd'hui : ") +
          (ta.v <= ta.de ? P(ta.de - ta.v) + ' de moins' : P(ta.v - ta.de) + ' de plus') +
          ' chaque mois, ' +
          P((ta.v <= ta.de ? 1 : -1) * (ta.de - ta.v) * 12) +
          ' par an. Sans compter des frais pour partir.'
      );
    const D1 = H.dits.find((q) => q.v != null && !/^(sans|hausse)$/.test(q.k)),
      autre = (o) => C.avec(c, {si: Object.assign({}, H, o)}),
      avecV = (v) => autre({dits: H.dits.map((q) => (q === D1 ? Object.assign({}, q, {v: b.r2(v)}) : q))}),
      Q = [];
    if (D1) {
      const sal = /^(embauche|paye)$/.test(D1.k);
      [sal ? D1.v + 200 : D1.v * 2, sal ? D1.v - 200 : D1.v / 2].forEach((v) => Q.push(['Et ' + eur(v) + ' ?', avecV(v)]));
    }
    if (sz && sz.part === 1) Q.push(['La moitié ?', autre({dits: H.dits.map((q) => (q === sz ? Object.assign({}, q, {part: 0.5}) : q))})]);
    if (!H.cible) Q.push(["Quand j'aurai 10 000 € ?", autre({cible: 10000, m: null})]);
    else Q.push(['Et fin 2034 ?', autre({cible: null, m: null})]);
    if (!H.dits.some((q) => BASE.test(q.k)))
      Q.push(r === 'actuel' ? ['Face à tes enveloppes', autre({ref: 'tenir'})] : ['Face à ton rythme actuel', autre({ref: 'actuel'})]);
    return {
      gros: Math.abs(d),
      verdict: H.cible ? null : d > 0.99 ? 'oui' : d < -0.99 ? 'non' : null,
      phrase,
      notes: nn,
      cles: [
        ['Dans un an', P0(V[11]), Math.abs(V[11] - W[11]) < 0.5 ? 'comme sans rien changer' : 'au lieu de ' + P0(W[11])],
        ["Un mois d'avance", maj(fm(i1)), face(i1, i2)],
        ['Le plus bas', P0(V[bas]), mD(ms[bas]), V[bas] < 0 ? 'n-alerte' : '']
      ],
      graph: {t: 'deux', V, W, mois: ms, sel: H.cible && depuis(V, H.cible) >= 0 ? depuis(V, H.cible) : k, cible: H.cible || 0},
      act: ['Le garder dans tes futurs', 'futurs', ' data-s="' + e(JSON.stringify({S, nom: nomDe(H).slice(0, 48)})) + '"'],
      ops: [],
      suites: Q,
      n: M.ops.length,
      prevu: true
    };
  };
  function jour(c, v) {
    const b = B(),
      F = NEO.M.fdm,
      r = b.r2(F.reste - v * F.jours),
      S = b.suites(NEO.M),
      avecV = (x) => C.avec(c, {si: {dits: [{k: 'jour', v: b.r2(x)}]}});
    return {
      gros: r,
      verdict: r >= 0 ? 'oui' : 'non',
      phrase:
        '<b>' +
        (r >= 0 ? 'Reste ' + P(r) : 'Manque ' + P(-r)) +
        '</b> à la paye du ' +
        b.fj(NEO.M.payDate) +
        ', si tu dépenses ' +
        P(v) +
        ' par jour.',
      notes: [
        'Tout ce qui doit encore tomber est déjà retiré. Pour arriver pile à zéro : ' + P(F.parJour) + ' par jour.',
        S ? 'Ton rythme habituel : ' + P(F.scen[1].parJour) + ' par jour.' : ''
      ],
      cles: [
        ['Sur ' + b.plural(F.jours, 'jour'), P(v * F.jours), 'dépensés'],
        ['Il reste', P(F.reste), 'avant de dépenser']
      ],
      ops: [],
      due: F.list,
      suites: [
        ['Et ' + eur(v / 2) + ' ?', avecV(v / 2)],
        ['Et ' + eur(v * 2) + ' ?', avecV(v * 2)]
      ],
      n: NEO.M.ops.length,
      prevu: true
    };
  }

  /* ---------- 6. changer un morceau du bout du doigt ---------- */
  function choix(c, x) {
    // [texte, cadre, choisi, classe]
    const H = c.si,
      b = B(),
      L = [],
      met = (o) => C.avec(c, {si: Object.assign({}, H, o)});
    if (x.r === 'm') {
      const r = parRapport(H);
      return (
        H.dits.some((q) => BASE.test(q.k))
          ? []
          : [
              ['Face à tes enveloppes', met({ref: 'tenir'}), r === 'tenir'],
              ['Face à ton rythme actuel', met({ref: 'actuel'}), r === 'actuel']
            ]
      ).concat(
        [
          ['Fin 2034', null],
          ['Dans un an', NEO.M.traj.months[11]],
          ['Fin 2030', '2030-12']
        ].map((q) => [q[0], met({m: q[1], cible: null}), !H.cible && (H.m || null) === q[1]])
      );
    }
    const d = H.dits[x.k],
      mets = (o) => met({dits: H.dits.map((q) => (q === d ? Object.assign({}, q, o) : q))});
    if (H.dits.length > 1) L.push(['Retirer', met({dits: H.dits.filter((q) => q !== d)}), false, 'non']);
    if (!d) return L;
    if (d.v != null && d.k !== 'sans' && d.k !== 'hausse') {
      const p = /^(embauche|paye)$/.test(d.k)
        ? [-200, -100, 100, 200]
        : d.v >= 1000
          ? [-500, -100, 100, 500]
          : d.k === 'jour'
            ? [-5, -1, 1, 5]
            : [-50, -10, 10, 50];
      p.forEach((v) => {
        if (d.v + v > 0) L.push([(v > 0 ? '+' : '−') + Math.abs(v) + NB + '€', mets({v: b.r2(d.v + v)})]);
      });
      if (!/^(embauche|paye)$/.test(d.k)) L.push(['moitié', mets({v: b.r2(d.v / 2)})], ['double', mets({v: b.r2(d.v * 2)})]);
    }
    if (d.k === 'sanspaye') [1, 2, 3, 6, 12].forEach((v) => L.push([b.plural(v, 'mois', 'mois'), mets({nb: v, dit: true}), d.nb === v]));
    if (d.k === 'hausse') [0, 10, 20, 30, 50].forEach((v) => L.push(['+' + v + NB + '%', mets({v}), d.v === v]));
    if (d.k === 'sans') L.push(['Tout arrêter', mets({part: 1}), d.part === 1], ['Moitié moins', mets({part: 0.5}), d.part < 1]);
    if (d.m)
      [-12, -3, 3, 12].forEach((v) => {
        let m = d.m;
        for (let i = 0; i < Math.abs(v); i++) m = v > 0 ? b.nextM(m) : b.prevM(m);
        if (m > NEO.M.cur && m <= '2034-12')
          L.push([
            Math.abs(v) === 12 ? (v > 0 ? 'un an plus tard' : 'un an plus tôt') : v > 0 ? '3 mois plus tard' : '3 mois plus tôt',
            mets({m})
          ]);
      });
    return L;
  }
  NEO.etsi = {
    lire,
    choix,
    morceaux,
    regler,
    nom: (c) => (c.si.brut ? 'Et si' : 'Et si : ' + c.si.dits.map((d) => DIT[d.k](d)).join(', ')),
    compris: (c) => [{r: 'm', nom: 'Et si'}].concat(c.si.dits.map((d, k) => ({r: 'h', k, nom: maj(DIT[d.k](d))})))
  };
})();
