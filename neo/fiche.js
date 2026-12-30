'use strict';
/* Ta fiche de paie, ta carte resto et ta mutuelle, demandées simplement : « pourquoi ma paye a baissé ? », « j'aurai le reste quand ? »,
   « combien sur ma carte resto ? », « j'ai une mutuelle ? ».
   Tout vient de ce qui a été lu sur tes fiches et tes captures, gardé dans ton dépôt privé. Rien de lu : ce module se tait. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    B = () => window.BUDGET,
    M = () => NEO.M,
    P = (v, o) => NEO.prix(v, o),
    e = (s) => B().esc(s),
    n = (v) => B().n(v),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1),
    // « 6,44 » : les jours de congé comme sur ta fiche, au centième
    j2 = (v) => B().n(v).toLocaleString('fr-FR', {maximumFractionDigits: 2}),
    pf = () => M().profil || {};
  if (!NEO || !C) return;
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
        sens: null,
        m: 'fiche'
      },
      o
    );
  const vers = (c, ton, o) => cadre(Object.assign({q: c.q, s0: c.s0, ton}, o));

  /* ---------- 1. ce qui a été lu ---------- */
  // les fiches, de la plus ancienne à la plus récente : celles que tu as ouvertes sur la page, complétées par celles que l'agent a lues
  function fiches() {
    const X = {};
    (((window.BUDGET_PLUS_API || {}).REG || {get: () => []}).get('fiches', []) || []).concat(pf().fiches || []).forEach((f) => {
      if (f && /^\d{4}-\d{2}$/.test(f.mois || '')) X[f.mois] = Object.assign({}, X[f.mois], f);
    });
    return Object.keys(X)
      .sort()
      .map((m) => X[m]);
  }
  // tes payes arrivées sur le compte, chacune avec le mois où elle était attendue
  function payes() {
    const L = M()
        .ops.filter(B().estPaye)
        .sort((a, b) => (a.date < b.date ? -1 : 1)),
      T = B().moisPayes(L);
    return L.map((o, i) => ({o, v: o.montant, d: o.date, tour: T[i], tot: T[i] > o.date.slice(0, 7) && B().dayOf(o.date) < 25}));
  }
  const versee = (f) =>
    f && payes().find((p) => Math.abs(p.v - n(f.net)) < 0.01 && (p.d.slice(0, 7) === f.mois || p.d.slice(0, 7) === B().nextM(f.mois)));
  const ficheDe = (p) => p && fiches().find((f) => versee(f) && versee(f).o === p.o),
    rang = (f) => (f ? fiches().findIndex((x) => x.mois === f.mois) : -1); // relues à chaque fois : on les reconnaît par leur mois
  const items = (L) => {
    const S = new Set(L.filter(Boolean).map((p) => p.o));
    return NEO.base(M())
      .L.filter((x) => S.has(x.o))
      .reverse();
  };
  const prevue = () => n(M().salaireMois && M().payMois ? M().salaireMois(M().payMois) : 0); // la prochaine, d'après ton contrat
  const nbMois = (m) => B().fml(m).replace(/ \d+$/, '');
  // « les 23 et 24 novembre », « du 3 au 7 novembre », « le 16 novembre »
  function jours(l) {
    const b = B(),
      a = l.du || l.date,
      z = l.au || a;
    if (!a) return '';
    if (a === z) return 'le ' + b.fj(a);
    const meme = a.slice(0, 7) === z.slice(0, 7),
      d = meme ? String(b.dayOf(a)) : b.fj(a);
    return b.addDays(a, 1) === z ? 'les ' + d + ' et ' + b.fj(z) : 'du ' + d + ' au ' + b.fj(z);
  }
  const nbJours = (l) => (l.jours ? n(l.jours) : B().diffDays(l.du || l.date, l.au || l.du || l.date) + 1),
    motifDe = (l) => (l.motif ? ' pour ' + l.motif : ''),
    des = (F, t) => [].concat(...F.map((f) => (f.lignes || []).filter((l) => l.t === t).map((l) => Object.assign({fiche: f}, l)))),
    somme = (f, t) =>
      B().sum(
        (f.lignes || []).filter((l) => l.t === t),
        (l) => n(l.v)
      );
  const repas = (x) => B().plural(x.n, 'repas', 'repas') + ' à ' + P(x.part);
  // ce qui sépare deux fiches, ligne par ligne : la somme donne l'écart exact
  function ecarts(f, p) {
    const b = B(),
      L = [],
      met = (id, nom, v, sous) => Math.abs(v) >= 0.005 && L.push({id, nom, v: b.r2(v), sous: sous || ''}),
      T = ['absence', 'titres', 'prime', 'autre'];
    T.forEach((t) => {
      const v = b.r2(somme(f, t) - somme(p, t)),
        l = (f.lignes || []).filter((x) => x.t === t);
      if (t === 'absence')
        met(
          t,
          l.length ? 'Absence' + motifDe(l[0]) + ', ' + b.etListe(l.map(jours)) : "Plus d'absence cette fois",
          v,
          l.length ? (l[0].heures ? b.dec(b.sum(l, (x) => n(x.heures))) + ' h non payées' : '') : 'retirée la fois précédente'
        );
      else if (t === 'titres')
        met(
          t,
          'Ta part de la carte resto',
          v,
          f.titres && p.titres ? repas(f.titres) + ', contre ' + repas(p.titres) : f.titres ? repas(f.titres) : ''
        );
      else met(t, t === 'prime' ? 'Prime' : 'Autre ligne', v, l.map((x) => e(x.nom || '')).join(', '));
    });
    const base = (x) => (x.base != null ? n(x.base) : n(x.brut));
    if (f.base != null && p.base != null) met('base', 'Salaire de base', base(f) - base(p), P(base(p)) + ', puis ' + P(base(f)));
    if (f.cotisations != null && p.cotisations != null)
      met(
        'cot',
        n(f.cotisations) < n(p.cotisations) ? 'Cotisations plus basses' : 'Cotisations plus hautes',
        n(p.cotisations) - n(f.cotisations),
        P(n(p.cotisations)) + ', puis ' + P(n(f.cotisations))
      );
    met('reste', 'Autres lignes de la fiche', n(f.net) - n(p.net) - b.sum(L, (x) => x.v));
    return L.sort((x, y) => x.v - y.v);
  }

  /* ---------- 2. reconnaître ---------- */
  const SAL = '(?:paye|paie|salaire)',
    MA = '(?:ma |la |mon |le |cette |ce )?(?:derniere |dernier )?' + SAL + '(?: (?:de|d) (?:ce mois(?: ci)?|\\w+(?: \\d{4})?))?',
    MOINS =
      '(?:moins(?: \\w+)?|baiss\\w*|diminu\\w*|reduit\\w*|plus (?:bas|basse|petite?|faible)|(?:si|aussi|trop|tres) (?:bas|basse|petite?|peu|faible)|pas (?:pareille?|comme d habitude|normale?))',
    // « plus haute », « elle a monté » : la même explication, dans l'autre sens
    PLUS =
      '(?:plus (?:haute?|elevee?|grande?|grosse?|forte?|importante?)|augment\\w*|(?:re)?mont\\w*|(?:si|aussi|trop|tres) (?:haute?|elevee?|grosse?|grande?))',
    FUT = '(?:a |est |etait |avait |a t (?:elle|il) |est (?:elle|il) |a ete |avait ete )(?:autant |beaucoup |encore |bien |un peu )?',
    FIN = '(?: .{1,60})?',
    re1 = (...L) => new RegExp('^(?:' + L.join('|') + ')$');
  const BAISSE = re1(
      '(?:pourquoi (?:est ce que )?)?' + MA + ' (?:elle |il )?' + FUT + MOINS + FIN,
      'pourquoi (?:est ce que )?(?:j ai|ai je) (?:ete )?(?:payee?|recu|touche|eu|gagne) (?:beaucoup |bien |un peu |encore )?moins' + FIN,
      '(?:pourquoi (?:est ce qu |est ce que )?)?(?:on m a|ils m ont|mon (?:patron|employeur) m a|ma boite m a) (?:payee?|verse|donne) (?:beaucoup |bien |un peu )?moins' +
        FIN,
      'j ai ete payee? (?:beaucoup |bien |un peu )?moins' + FIN,
      '(?:pourquoi )?il (?:me )?manque (?:.{1,25} )?(?:sur|dans|a) ' + MA + FIN,
      'qu est ce qui (?:a (?:fait )?(?:baisser?|change)|change) (?:dans |sur |a )?' + MA + FIN,
      'pourquoi (?:une |cette )?(?:baisse|difference) (?:de |sur |dans )?' + MA + FIN
    ),
    HAUSSE = re1(
      '(?:pourquoi (?:est ce que )?)?' + MA + ' (?:elle |il )?' + FUT + PLUS + FIN,
      'pourquoi (?:est ce que )?(?:j ai|ai je) (?:ete )?(?:payee?|recu|touche|eu|gagne) (?:beaucoup |bien |un peu |encore )?plus' + FIN,
      'pourquoi (?:est ce que )?(?:j ai|ai je) (?:ete )?(?:beaucoup |bien |un peu |encore )?plus payee?' + FIN,
      'pourquoi (?:est ce qu |est ce que )?(?:on m a|ils m ont|mon (?:patron|employeur) m a|ma boite m a) (?:payee?|verse|donne) (?:beaucoup |bien |un peu )?plus' +
        FIN,
      'pourquoi (?:une |cette )?(?:hausse|augmentation) (?:de |sur |dans )?' + MA + FIN
    ),
    RECOIT =
      '\\b(?:aurais?|aura|recevr\\w+|recevoir|toucher\\w*|arrive\\w*|tombe\\w*|verse\\w*|donner\\w*|vient|viendra|attend\\w*|avoir)\\b',
    RESTE = [
      new RegExp('^(?=.*' + RECOIT + ').*\\b(?:reste|solde|complement|suite|reliquat|fin) de (?:ma |mon |la |cette )?' + SAL + '\\b'),
      /^(?:quand )?(?:est ce que |et )?(?:j aurais?|je vais (?:avoir|recevoir|toucher)|je recevrais?|je toucherais?|j ai droit a|(?:arrive|tombe|vient)) (?:quand |bien |aussi )?le reste(?: (?:fin|en|debut|le|au|quand|plus tard|apres|un jour|du mois|de l argent|bientot).*)?$/,
      new RegExp(
        '^(?:est ce que )?(?:c est|c etait|on m a verse) (?:juste |seulement |que |qu )?(?:une avance|un acompte|(?:une partie|toute|la totalite|l integralite)(?= .*' +
          SAL +
          '))(?: (?:sur|de) (?:ma |mon |la )?' +
          SAL +
          ')?' +
          FIN +
          '$'
      ),
      new RegExp(
        '^(?:est ce que )?(?:c est )?' +
          MA +
          ' (?:(?:est|elle est|est elle) )?(?:bien )?(?:complete|entiere|incomplete|partielle|pas (?:complete|entiere|finie))' +
          FIN +
          '$'
      ),
      new RegExp(
        '^(?=.*(?:' +
          SAL +
          '|\\bpayee?\\b|c est (?:parce|pour)|c est a cause)).*\\bmois n est pas (?:encore )?(?:fini|termine|complet)' +
          FIN +
          '$'
      )
    ],
    AVANCE = new RegExp(
      '^(?!.*\\b(?:demand\\w*|peu[xt]|pourrai\\w*|veux|voudrai\\w*|obtenir|faire|aurai\\w*|sera\\w*|cumul\\w*)\\b)(?=.*(?:' +
        SAL +
        '|\\bpayee?\\b)).*\\b(?:en avance|plus tot|avant (?:noel|les fetes|l heure)|(?:si|trop|aussi) tot)\\b'
    ),
    // « je peux avoir ma paye en avance ? », « demander un acompte »
    ACOMPTE = new RegExp(
      '^(?!.*\\b(?:verse|paye|donne|sejour|voyage|garage)\\b.*\\bacompte)(?=.*\\b(?:peu[xt]|puis|pourrai\\w*|demander|avoir|obtenir|droit|possible|comment)\\b).*(?:\\bacomptes?\\b(?! (?:pour|de la|du|de l) )|' +
        SAL +
        ' (?:\\w+ )?(?:en avance|plus tot)|avances? sur (?:ma |mon |la |le )?' +
        SAL +
        ')'
    ),
    ABSENCE =
      /^(?!.*\b(?:suis|serai\w*|tombe|tomber|serait|touche|toucherai\w*)\b).*\b(?:absent\w*|absences?|jours? (?:de )?maladie|(?:ete|etais) malade|arrets? maladie)\b/,
    ABS_MOI = /\b(?:ai ete|ai je ete|etais|etais je|mes|combien|quand|quels?|m a|m ont|pourquoi|compte\w*|fiche|paye|paie)\b/,
    CONGES = /\b(?:conges?(?: payes?)?|jours? de (?:repos|vacances)|rtt)\b/,
    CONGES_MOI = /\b(?:combien|reste\w*|mes|j ai|nombre|solde|droit|poser|acquis|cumule\w*)\b/,
    CONGES_NON =
      /\b(?:parental\w*|maternite|paternite|sans solde|sabbatique|scolaires?|donner|donne|partir|voyage|depens\w*|coute\w*|budget|pendant)\b/,
    LAFICHE = new RegExp(
      '^(?:(?:voir|montre|affiche|ouvre|donne|je (?:veux|voudrais) voir)(?: moi)? )?(?:ma |la |mon |mes |le |les )?(?:derniere |dernier |dernieres )?(?:fiches?|bulletins?) de ' +
        SAL +
        's?' +
        FIN +
        '$'
    ),
    FICHE = new RegExp(
      '^(?:explique|expliquer|lis|lire|detaille|resume|decrypte|comprendre|je (?:ne )?comprends (?:pas|rien a)|que dit|qu est ce que dit|il y a quoi (?:sur|dans)|qu est ce qu il y a (?:sur|dans)|c est quoi)(?: moi)? (?:ma |la |mon |le |cette )?(?:derniere |dernier )?(?:fiche|bulletin) de ' +
        SAL +
        FIN +
        '$|^(?:c est quoi |quel est |combien (?:est |fait )?)?mon (?:salaire )?brut(?: par mois)?$|^(?:combien|qu est ce) (?:de cotisations|on me (?:retire|preleve|prend)|qu on me (?:retire|preleve|prend)|(?:est ce )?qu on me retire)(?: .{0,12})? (?:sur|de) ' +
        MA +
        '$'
    );
  const CARTE = () => {
    const c = pf().carte_resto,
      nom = c && c.nom ? C.norm(c.nom).trim() : '';
    return new RegExp(
      '\\b(?:cartes?|tickets?|titres?|cheques?|appli) (?:de |du )?(?:restos?|restau\\w*|dejeuner|repas|cantine' +
        (nom ? '|' + nom : '') +
        ')\\b'
    );
  };
  const MS = 'janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre';
  // « ma paye de décembre » : la fiche de ce mois ; rien de lu pour lui, ce module se tait
  function visee(t) {
    const F = fiches(),
      x = new RegExp('\\b(' + MS + ')(?: (20\\d\\d))?\\b').exec(t.replace(/\b(?:que|qu en|qu au|contre|par rapport) .*$/, ''));
    if (!x) return F[F.length - 1];
    const k = String(MS.split('|').indexOf(x[1]) + 1).padStart(2, '0');
    return F.filter((f) => f.mois.slice(5) === k && (!x[2] || f.mois.slice(0, 4) === x[2])).pop();
  }
  // la paye dont on parle quand on dit qu'elle a bougé : celle du mois nommé (sa fiche, sinon le virement reçu ce mois-là), sinon la dernière
  function bougee(t) {
    const x = new RegExp('\\b(' + MS + ')(?: (20\\d\\d))?\\b').exec(t.replace(/\b(?:que|qu en|qu au|contre|par rapport) .*$/, '')),
      L = payes(),
      der = (P) => {
        const p = P[P.length - 1],
          f = ficheDe(p);
        return p ? (f ? {fiche: f.mois} : {recue: p.d}) : null;
      };
    if (!x) return der(L);
    const f = visee(t),
      k = String(MS.split('|').indexOf(x[1]) + 1).padStart(2, '0'),
      du = (d) => d.slice(5, 7) === k && (!x[2] || d.slice(0, 4) === x[2]);
    // sinon celle qui est arrivée en avance pour ce mois-là
    return f ? {fiche: f.mois} : der(L.filter((p) => du(p.d))) || der(L.filter((p) => p.tot && du(p.tour)));
  }
  function lire(s0, q, prec) {
    const t = s0.trim().replace(/^(?:(?:dis moi|et|mais|alors|du coup|svp|stp|bonjour|salut|en fait|euh) )+/, ''),
      X = pf(),
      fait = (ton, o) => cadre(Object.assign({q, s0, ton}, o));
    if (!t || t.length > 130 || /\bsi\b(?! (?:bas|basse|petite?|peu|faible|tot)\b)|\b(?:imagine|suppose)\w*/.test(t)) return null;
    if (X.carte_resto && CARTE().test(t)) {
      if (/\b(?:perdu\w*|vole\w*|bloque\w*|opposition)\b/.test(t)) return null;
      const R = (re) => re.test(t);
      return fait('carte', {
        // « j'ai dépensé combien avec ma carte resto ? » : ses paiements ne se voient pas à part
        dep: /\b(?:ai|avons|a) (?:deja )?(?:depense|paye|mis|utilise|claque|mange)\w*\b/.test(t) && /\b(?:combien|quoi)\b/.test(t) ? 1 : 0,
        sous: R(/^(?:c est quoi|qu est ce que(?: c est)?|a quoi (?:ca |elle )?sert|explique\w*|pourquoi j ai)\b/)
          ? 'quoi'
          : R(/\b(?:retir\w*|retenu\w*|preleve\w*|me coute\w*|coute\w*|ma part|je paye (?:combien|quoi)|gratuit\w*)\b/)
            ? 'part'
            : R(/\b(?:par jour|limite\w*|plafond\w*|maximum|maxi|max)\b/)
              ? 'jour'
              : R(/\b(?:dimanches?|feries?|samedis?|week ends?|weekends?)\b/)
                ? 'dimanche'
                : R(/\b(?:jusqu|expir\w*|perim\w*|valable\w*|valide\w*|perd\w*|fin d annee)\b/)
                  ? 'fin'
                  : R(/\b(?:tabac|cigarettes?|clopes?|alcool|biere|vin|essence|gazole|vetements?|lessive|jeux?)\b/)
                    ? 'non'
                    : R(
                          /\b(?:ouu?|magasins?|supermarches?|superettes?|boulangeries?|courses|accept\w*|acheter|achete\w*)\b|\bje peux (?:la |l |m en )?(?:payer|utiliser|servir|aller|manger)\b|\bca marche (?:a|au|aux|chez|dans|pour)\b/
                        )
                      ? 'ou'
                      : R(/\b(?:comment|rembours\w*|fonctionn\w*|marche\w*|utilis\w*|sert|servir|activer|relier|brancher)\b/) &&
                          !R(/\bcombien\b/)
                        ? 'comment'
                        : 'solde'
      });
    }
    if (
      X.mutuelle &&
      /\b(?:mutuelle|complementaire sante)\b/.test(t) &&
      !/\b(?:change\w*|resili\w*|prend\w*|choisir|meilleure?|moins chere?|assurances|forfaits|etudiante|chien|chat)\b/.test(t)
    )
      return fait('mutuelle', {
        sous: /\b(?:cout\w*|prix|paye\w*|retir\w*|preleve\w*|chere?)\b/.test(t)
          ? 'cout'
          : /\brembours\w*|\bcouv\w+|\bsert\b/.test(t)
            ? 'quoi'
            : ''
      });
    if (ACOMPTE.test(t)) return fait('acompte');
    // « combien il me reste de ma paye ? » : ce que tu peux encore dépenser
    if (
      new RegExp(
        '^(?:(?:combien|qu est ce qu|qu) )?(?:il )?(?:me |m en )?reste(?: t il)?(?: combien)? (?:de|sur) (?:ma |mon |la )?' + SAL + '$'
      ).test(t)
    )
      return cadre({q, s0, m: 'reste'});
    const F = fiches(),
      moins = /\bmoins\b/.test(t),
      // « payé moins parce que le mois n'est pas fini ? » : la vraie question est le reste ; « payé plus tôt » parle du jour, pas du montant
      reste = RESTE.some((re) => re.test(t)),
      tot = AVANCE.test(t) && !moins,
      // « mon salaire est trop bas ? » demande ce que tu devrais gagner ; « pourquoi est-il si bas ce mois-ci ? », ce qui a bougé
      niveau =
        /\b(?:si|aussi|trop|tres) (?:bas|basse|petite?|peu|faible)\b/.test(t) &&
        !/\bpourquoi\b/.test(t) &&
        !new RegExp('\\b(?:ce mois|cette fois|' + MS + ')\\b').test(t);
    if (F.length && reste) return fait('reste');
    // une paye qui a bougé s'explique même sans sa fiche : au moins les deux virements, côte à côte
    if (!tot && !niveau && (BAISSE.test(t) || (AVANCE.test(t) && moins) || (/\b(?:pourquoi|qu est ce qui)\b/.test(t) && HAUSSE.test(t)))) {
      const p = bougee(t);
      // la paye d'un mois qui n'est pas encore arrivé : quand elle arrive, et combien
      return p ? fait('baisse', p) : M().payDate && new RegExp('\\b(?:' + MS + ')\\b').test(t) ? cadre({q, s0, m: 'paye'}) : null;
    }
    if (!F.length) return null;
    if (prec && prec.m === 'fiche' && /^pourquoi(?: ca)?$/.test(t) && /^(?:fiche|avance|reste)$/.test(prec.ton)) return fait('baisse');
    if (AVANCE.test(t)) return fait('avance');
    if (ABSENCE.test(t) && ABS_MOI.test(t)) return fait('absence');
    if (CONGES.test(t) && CONGES_MOI.test(t) && !CONGES_NON.test(t) && F.some((f) => f.conges)) return fait('conges');
    if (FICHE.test(t) || (LAFICHE.test(t) && !/\b(?:ajout\w*|envoy\w*|import\w*|verifi\w*|lire)\b/.test(t))) {
      const f = visee(t);
      return f
        ? fait('fiche', {
            fiche: f.mois,
            sous: /\bbrut\b/.test(t)
              ? 'brut'
              : /\bcotisations?\b/.test(t)
                ? 'cotis'
                : /\b(?:retire|preleve|prend)\b/.test(t)
                  ? 'retenu'
                  : ''
          })
        : null;
    }
    return null;
  }

  /* ---------- 3. répondre ---------- */
  const SOURCE = 'Lu sur tes fiches de paie et sur ton compte.',
    DOSSIER = ' data-v="conseil" data-ancre="p6-fiches"',
    lien = (u, t) =>
      /^https:\/\//.test(u || '') ? '<a class="d-bt" href="' + e(u) + '" target="_blank" rel="noopener noreferrer">' + e(t) + '</a>' : '',
    boutons = (L) => (L.filter(Boolean).length ? '<div class="d-boutons">' + L.filter(Boolean).join('') + '</div>' : ''),
    leJour = (d) => 'le ' + B().fj(d);
  const prochaine = () => (M().payDate && !M().aveugle ? ' La prochaine arrive vers <b>' + leJour(M().payDate) + '</b>.' : '');
  // le message pour les RH, à n'envoyer que si ces jours étaient travaillés
  function message(L) {
    const f = L[0].fiche,
      objet =
        'Absence ' + B().etListe(L.map(jours)).replace(/^les /, 'des ').replace(/^le /, 'du ') + ' sur ma fiche de paie ' + B().deM(f.mois),
      corps =
        'Bonjour,\n\nMa fiche de paie ' +
        B().deM(f.mois) +
        ' compte une absence' +
        motifDe(L[0]) +
        ' ' +
        B().etListe(L.map(jours)) +
        ' (' +
        B().eur(-B().sum(L, (l) => n(l.v))) +
        " retirés).\n\nJ'ai travaillé " +
        (nbJours(L[0]) > 1 || L.length > 1 ? 'ces jours-là' : 'ce jour-là') +
        ". Pouvez-vous vérifier et corriger sur la prochaine paye, s'il vous plaît ?\n\nMerci d'avance.";
    return (
      '<details class="fp-let"><summary>Le message pour les RH, si tu travaillais</summary><p><b>' +
      e(objet) +
      '</b></p><pre>' +
      e(corps) +
      '</pre></details>' +
      boutons([
        '<button type="button" class="d-bt" data-act="fi-copier" data-t="' + e(corps) + '">Copier le message</button>',
        '<a class="d-bt" href="mailto:?subject=' +
          encodeURIComponent(objet) +
          '&amp;body=' +
          encodeURIComponent(corps) +
          '">L\'ouvrir dans mes mails</a>'
      ])
    );
  }
  const enMots = (x) =>
    x.id === 'absence'
      ? x.dit
      : x.id === 'titres'
        ? 'ta part de la carte resto'
        : x.id === 'base'
          ? 'ton salaire de base'
          : x.id === 'cot'
            ? 'des cotisations ' + (x.v < 0 ? 'plus hautes' : 'plus basses')
            : x.id === 'prime'
              ? "une prime qui n'y est plus"
              : 'une autre ligne de la fiche';
  // « deux jours de maladie (23 et 24 novembre) »
  const absDite = (L) =>
    B().etListe(
      L.map((l) => {
        const k = nbJours(l);
        return (
          (k > 1 ? j2(k) + ' jours' : k === 1 ? 'un jour' : 'une demi-journée') +
          (l.motif === 'maladie' ? ' de maladie' : " d'absence") +
          ' (' +
          jours(l).replace(/^les? /, '') +
          ')'
        );
      })
    );
  // la première fiche lue : la paye d'avant se lit sur le compte, mais pas ce qui a changé
  // « Elle a monté de 138 € », « Oui, de 117 € » : la tête de la réponse, selon ce qui est demandé
  function tete(c, d) {
    const pq = / pourquoi | qu est ce qui /.test(c.s0),
      // le sens que la question annonce : 1 elle aurait monté, -1 elle aurait baissé, 0 rien de dit
      sens = / (?:augment\w*|(?:re)?mont\w*|hausse|plus (?:haute?|elevee?|grande?|grosse?|forte?|importante?|payee?)|plus que|mieux) /.test(
        c.s0
      )
        ? 1
        : / (?:moins|baiss\w*|bas|basse|petite?|diminu\w*|manque|faible|reduit\w*) /.test(c.s0)
          ? -1
          : 0;
    return Math.abs(d) < 1
      ? "Elle n'a presque pas bougé"
      : (sens && sens !== Math.sign(d)
          ? d < 0
            ? 'Non, elle a baissé de '
            : 'Non, elle a monté de '
          : !pq && sens
            ? 'Oui, de '
            : d < 0
              ? 'Ta paye a baissé de '
              : 'Ta paye a monté de ') + P(Math.abs(d));
  }
  function sansFiche(c, f) {
    const b = B(),
      L = payes(),
      F = fiches(),
      a = c.recue ? L.find((p) => p.d === c.recue) : f && versee(f),
      z = a && L[L.findIndex((p) => p.o === a.o) - 1],
      der = F[F.length - 1];
    if (!z) return null;
    const d = b.r2(a.v - z.v),
      deb = String((M().profil.contrat || {}).debut || '').slice(0, 10);
    // la première paye d'un contrat ne se compare pas à celle d'un autre employeur
    if (deb && z.d < deb && a.d >= deb && a.d.slice(0, 7) <= b.nextM(b.nextM(deb.slice(0, 7))))
      return {
        gros: a.v,
        phrase:
          "<b>C'était ta première paye ici</b> : " +
          P(a.v) +
          ' ' +
          leJour(a.d) +
          '. Ton contrat a commencé ' +
          leJour(deb) +
          (b.dayOf(deb) > 3 ? " : ce mois-là n'était pas entier." : '.'),
        notes: [
          (() => {
            const s = L[L.findIndex((p) => p.o === a.o) + 1];
            return s ? 'La suivante, ' + leJour(s.d) + ' : ' + P(s.v) + '.' : '';
          })()
        ],
        ops: items([a]),
        source: 'Lu sur ton compte et dans ton contrat.'
      };
    return {
      gros: d,
      phrase: '<b>' + tete(c, d) + '</b> : ' + P(a.v) + ' ' + leJour(a.d) + ', contre ' + P(z.v) + ' ' + leJour(z.d) + '.',
      notes: [
        "Je n'ai pas lu la fiche " +
          (c.recue ? 'de cette paye' : "d'avant") +
          " : je ne peux pas dire quelle ligne a changé. Tu peux l'ajouter dans « Tes fiches de paie »."
      ],
      act: ['Ajouter une fiche', 'dossier', DOSSIER],
      ops: items([a, z]),
      // la dernière fiche lue explique encore la paye d'avant
      suites:
        c.recue && der && rang(der) > 0 && versee(der)
          ? [['Et celle ' + b.deM(der.mois) + ' ?', vers(c, 'baisse', {fiche: der.mois, recue: null})]]
          : [],
      source: F.length ? SOURCE : 'Lu sur ton compte.'
    };
  }
  function acompte(c) {
    const b = B(),
      s = prevue();
    return {
      gros: null,
      court: 'oui, dès le 15',
      phrase:
        "<b>Oui : un acompte, à partir du 15 du mois.</b> C'est jusqu'à la moitié de ta paye du mois" +
        (s > 0 ? ', environ ' + NEO.prix(b.r2(s / 2), {rond: 1}) : '') +
        ', et ton employeur ne peut pas refuser.',
      notes: [
        "Il est retiré de ta paye suivante : tu n'as pas plus d'argent, tu l'as plus tôt.",
        "Une avance, c'est pour du travail pas encore fait : là, il peut dire non."
      ],
      bas: boutons([
        lien(
          'https://code.travail.gouv.fr/information/demande-dacompte-ou-davance-sur-salaire-les-regles-a-savoir',
          'La règle, sur le Code du travail numérique'
        )
      ]),
      ops: [],
      source: 'Règle publique, page du 31 juillet 2026.'
    };
  }
  function baisse(c) {
    if (c.recue) return sansFiche(c);
    const b = B(),
      F = fiches(),
      k = Math.max(1, c.fiche ? F.findIndex((f) => f.mois === c.fiche) : F.length - 1),
      f = F[k],
      p = F[k - 1];
    if (!f || !p || (c.fiche && F.findIndex((x) => x.mois === c.fiche) < 1)) return sansFiche(c, F.find((x) => x.mois === c.fiche) || f);
    const d = b.r2(n(f.net) - n(p.net)),
      E = ecarts(f, p),
      a = versee(f),
      z = versee(p),
      A = des([f], 'absence'),
      quand = (x, y) => P(n(y.net)) + (x ? ' ' + leJour(x.d) : ' ' + b.deM(y.mois).replace(/^(?:de |d')/, 'en ')),
      causes = E.filter((x) => (d < 0 ? x.v < 0 : x.v > 0)).map((x) =>
        Object.assign({dit: A.length ? absDite(A) : "l'absence de la fois précédente"}, x)
      ),
      mu = Math.abs(d) < 1;
    return {
      gros: d,
      raison:
        mu || !causes.length
          ? ''
          : 'La dernière a ' + (d < 0 ? 'baissé' : 'monté') + ' de ' + P(Math.abs(d)) + ' : ' + b.etListe(causes.map(enMots)) + '.',
      phrase:
        '<b>' +
        tete(c, d) +
        '</b> : ' +
        quand(a, f) +
        ', contre ' +
        quand(z, p) +
        '.' +
        (mu || !causes.length ? '' : (causes.length > 1 ? ' Les raisons : ' : ' La raison : ') + b.etListe(causes.map(enMots)) + '.'),
      cles: E.map((x) => [e(x.nom), P(x.v, {signe: 1}), x.sous]),
      notes: [
        A.length && String(A[0].du || A[0].date).slice(0, 7) < f.mois
          ? (nbJours(A[0]) > 1 ? 'Ces jours tombent' : 'Ce jour tombe') +
            ' en ' +
            nbMois(String(A[0].du || A[0].date).slice(0, 7)) +
            ' : la paye de ce mois-là était déjà faite, ils sont retirés un mois plus tard.'.replace(
              'ils sont retirés',
              nbJours(A[0]) > 1 ? 'ils sont retirés' : 'il est retiré'
            )
          : '',
        A.length
          ? "Tu travaillais ces jours-là ? Alors c'est une erreur : on te doit <b>" +
            P(-b.sum(A, (l) => n(l.v))) +
            '</b>. Demande aux RH de corriger.'
          : '',
        f.titres && somme(f, 'titres')
          ? "La carte resto n'est pas une perte : " +
            P(-somme(f, 'titres')) +
            ' retirés, ' +
            P(n(f.titres.n) * n(f.titres.valeur)) +
            ' de repas remboursés.'
          : '',
        k === F.length - 1 && prevue() > 0 && !M().aveugle && M().payDate
          ? 'La prochaine, vers ' +
            leJour(M().payDate) +
            ', devrait faire environ ' +
            NEO.prix(prevue(), {rond: 1}) +
            (A.length ? ', sans absence.' : '.')
          : ''
      ],
      bas: A.length ? message(A) : '',
      ops: items([a, z]),
      suites: [
        ["J'aurai le reste ?", vers(c, 'reste')],
        f.titres ? ['Ma carte resto', vers(c, 'carte', {sous: 'solde'})] : null,
        ['Ma fiche en entier', vers(c, 'fiche', {fiche: f.mois})]
      ].filter(Boolean),
      source: SOURCE
    };
  }
  function reste(c) {
    const b = B(),
      L = payes(),
      a = L[L.length - 1],
      f = ficheDe(a);
    if (!a) return null;
    if (!f)
      return {
        gros: null,
        phrase: "<b>Je ne peux pas encore le dire.</b> Je n'ai pas lu la fiche de ta paye du " + b.fj(a.d) + ' (' + P(a.v) + ').',
        notes: [
          'Une paye est versée en entier, sauf si tu as demandé un acompte. Ta fiche de paie le montre : ajoute-la dans « Tes fiches de paie ».'
        ],
        act: ['Ajouter ma fiche', 'dossier', DOSSIER],
        ops: items([a]),
        source: SOURCE
      };
    const F = fiches(),
      p = F[rang(f) - 1],
      E = p ? ecarts(f, p) : [],
      d = p ? b.r2(n(f.net) - n(p.net)) : 0;
    return {
      gros: a.v,
      phrase:
        "<b>Non, il n'y a pas de reste : c'est ta paye entière " +
        b.deM(f.mois) +
        '.</b> ' +
        (a.tot ? "Elle est seulement arrivée plus tôt que d'habitude, " + leJour(a.d) + '.' : 'Elle est arrivée ' + leJour(a.d) + '.') +
        prochaine(),
      cles: d < -1 ? E.map((x) => [e(x.nom), P(x.v, {signe: 1}), x.sous]) : [],
      notes: [
        d < -1 ? 'Elle fait ' + P(-d) + ' de moins que celle ' + b.deM(p.mois) + ' : le détail est juste au-dessus.' : '',
        'Ta fiche compte tout le mois ' + b.deM(f.mois) + ', du premier au dernier jour.'
      ],
      ops: items([a]),
      suites: [
        d < -1 ? ['Pourquoi elle a baissé ?', vers(c, 'baisse', {s0: ' pourquoi '})] : null,
        ['Ma fiche en entier', vers(c, 'fiche', {fiche: f.mois})]
      ].filter(Boolean),
      source: SOURCE
    };
  }
  function avance(c) {
    const b = B(),
      L = payes(),
      a = L[L.length - 1],
      f = ficheDe(a);
    if (!a) return null;
    const r = M().payRangs,
      x = r ? b.jourOuvre(a.tour, r.tot) : '',
      y = r ? b.jourOuvre(a.tour, r.tard) : '',
      dit = !x ? '' : x === y ? leJour(x) : 'entre le ' + (x.slice(0, 7) === y.slice(0, 7) ? b.dayOf(x) : b.fj(x)) + ' et ' + leJour(y);
    return {
      gros: a.v,
      phrase: a.tot
        ? '<b>Oui : elle est arrivée ' +
          leJour(a.d) +
          "</b>, alors que je l'attendais " +
          dit +
          '.' +
          (f ? " C'est ta paye " + b.deM(f.mois) + ', en entier.' : '') +
          prochaine()
        : '<b>Non, elle est arrivée ' + leJour(a.d) + '</b>, dans ses jours habituels.' + prochaine(),
      notes: [
        a.tot
          ? "Rien n'arrive donc début " +
            nbMois(a.tour) +
            ' : ce que tu as doit tenir plus longtemps, et ton budget par jour le compte déjà.'
          : ''
      ],
      ops: items([a]),
      suites: [
        ['Combien par jour ?', cadre({q: c.q, s0: c.s0, m: 'reste', ton: undefined})],
        rang(f) > 0 ? ['Pourquoi ce montant ?', vers(c, 'baisse', {s0: ' pourquoi '})] : null
      ].filter(Boolean),
      source: SOURCE
    };
  }
  const b2 = (L) => B().etListe(L);
  function absence(c) {
    const b = B(),
      F = fiches(),
      A = des(F, 'absence'),
      G = des(F, 'conge');
    if (!A.length)
      return {
        gros: null,
        phrase:
          '<b>Aucune absence comptée</b> sur tes fiches ' +
          b.deM(F[0].mois) +
          (F.length > 1 ? ' à ' + b.fml(F[F.length - 1].mois) : '') +
          '.',
        notes: [G.length ? 'Seulement des congés : ' + b2(G.map(jours)) + '.' : ''],
        ops: [],
        source: SOURCE
      };
    const v = -b.sum(A, (l) => n(l.v)),
      L = A.slice(-1)[0];
    return {
      gros: null,
      court: j2(b.sum(A, nbJours)) + ' j',
      phrase: '<b>' + maj(absDite(A)) + "</b>, d'après ta fiche " + b.deM(L.fiche.mois) + '. ' + P(v) + ' retirés de ta paye.',
      cles: A.map((l) => [
        maj(jours(l)),
        P(n(l.v), {signe: 1}),
        (l.heures ? b.dec(l.heures) + ' h, ' : '') + 'fiche ' + b.deM(l.fiche.mois)
      ]).concat(
        G.map((l) => [
          maj(jours(l)),
          P(n(l.v)),
          (n(l.jours) === 0.5 ? 'une demi-journée' : b.plural(n(l.jours), 'jour')) + ' de congé, rien de retiré'
        ])
      ),
      notes: [
        "Tu travaillais ? Alors c'est une erreur : demande aux RH de te rendre " + P(v) + '.',
        A.some((l) => l.motif === 'maladie' && nbJours(l) <= 3)
          ? "La Sécu ne paie rien pour ces jours : elle commence au 4e jour d'arrêt."
          : ''
      ],
      bas:
        message(A.filter((l) => l.fiche === L.fiche)) +
        boutons([lien('https://www.service-public.gouv.fr/particuliers/vosdroits/F3053', 'La règle, sur Service-public.fr')]),
      ops: [],
      suites: [['Pourquoi ma paye a baissé ?', vers(c, 'baisse', {s0: ' pourquoi '})]],
      source: SOURCE
    };
  }
  function conges(c) {
    const b = B(),
      F = fiches().filter((f) => f.conges && f.conges.solde != null),
      f = F[F.length - 1],
      p = F[F.length - 2],
      k = f.conges,
      gain = p && k.acquis != null && p.conges.acquis != null ? b.r2(n(k.acquis) - n(p.conges.acquis)) : 0,
      suites = [
        ['Mes absences', vers(c, 'absence')],
        ['Ma fiche en entier', vers(c, 'fiche', {fiche: f.mois})]
      ];
    // « combien j'en gagne par mois ? »
    if (c.sous === 'gain' && gain > 0)
      return {
        gros: null,
        court: j2(gain) + ' j',
        phrase:
          'Tu gagnes <b>' + j2(gain) + " jours de congé par mois</b>, d'après tes fiches " + b.deM(p.mois) + ' et ' + b.deM(f.mois) + '.',
        notes: ["Aujourd'hui, il t'en reste " + j2(k.solde) + '.'],
        ops: [],
        suites,
        source: SOURCE
      };
    // « si je pose une semaine, je perds de l'argent ? » : tes propres fiches le montrent
    if (/^paye/.test(c.sous || '')) {
      const G = des(F, 'conge').filter((l) => Math.abs(n(l.v)) < 0.005),
        A = des(F, 'absence'),
        nA = b.sum(A, nbJours),
        g = G[G.length - 1];
      return {
        gros: null,
        court: c.sous === 'paye' ? 'Non' : 'Oui',
        phrase:
          '<b>' +
          (c.sous === 'paye' ? 'Non' : 'Oui') +
          ", un congé payé est payé comme un jour travaillé.</b> Il t'en reste " +
          j2(k.solde) +
          " jours, d'après ta fiche " +
          b.deM(f.mois) +
          '.',
        notes: [
          g
            ? 'Ta fiche ' +
              b.deM(g.fiche.mois) +
              ' le montre : ' +
              jours(g) +
              ', ' +
              (n(g.jours) === 0.5 ? 'une demi-journée' : b.plural(nbJours(g), 'jour')) +
              ' de congé, rien de retiré.'
            : '',
          nA ? 'Au-delà de ces jours, chaque jour sans solde te retirerait environ ' + P(-b.sum(A, (l) => n(l.v)) / nA) + '.' : ''
        ],
        ops: [],
        suites,
        source: SOURCE
      };
    }
    return {
      gros: null,
      court: j2(k.solde) + ' j',
      phrase:
        '<b>' +
        j2(k.solde) +
        " jours de congé</b> te restent, d'après ta fiche " +
        b.deM(f.mois) +
        (k.acquis != null ? ' : ' + j2(k.acquis) + ' gagnés, ' + j2(k.pris || 0) + ' pris' : '') +
        '.',
      notes: [gain > 0 ? 'Tu en gagnes ' + j2(gain) + ' par mois.' : ''],
      ops: [],
      suites: [
        ['Mes absences', vers(c, 'absence')],
        ['Ma fiche en entier', vers(c, 'fiche', {fiche: f.mois})]
      ],
      source: SOURCE
    };
  }
  function fiche(c) {
    const b = B(),
      F = fiches(),
      f = F.find((x) => x.mois === c.fiche) || F[F.length - 1],
      a = versee(f),
      V = (id, t) => (f.lignes || []).filter((l) => l.t === t).map((l) => [id(l), P(n(l.v), {signe: 1}), jours(l) ? maj(jours(l)) : '']);
    const base = n(f.base != null ? f.base : f.brut),
      parti = b.r2(base - n(f.net)),
      tete =
        c.sous === 'brut' && base
          ? {
              gros: base,
              phrase:
                '<b>' + P(base) + ' brut par mois</b>, sur ta fiche ' + b.deM(f.mois) + '. Tu as reçu ' + P(n(f.net)) + ' sur ton compte.'
            }
          : c.sous === 'cotis' && f.cotisations != null
            ? {
                gros: n(f.cotisations),
                phrase:
                  '<b>' +
                  P(n(f.cotisations)) +
                  ' de cotisations</b> sur ta fiche ' +
                  b.deM(f.mois) +
                  " : un apprenti n'en paie que sur ce qui dépasse la moitié du SMIC."
              }
            : c.sous === 'retenu' && base
              ? {
                  gros: parti,
                  phrase:
                    '<b>' +
                    P(parti) +
                    ' retirés</b> sur ta fiche ' +
                    b.deM(f.mois) +
                    ' : ' +
                    P(base) +
                    ' de base, ' +
                    P(n(f.net)) +
                    ' versés.'
                }
              : null;
    return Object.assign(
      {
        gros: n(f.net),
        phrase:
          'Ta fiche ' +
          b.deM(f.mois) +
          ' : <b>' +
          P(n(f.net)) +
          '</b> ' +
          (a ? 'arrivés sur ton compte ' + leJour(a.d) + '.' : 'à verser. Je ne les ai pas encore vus sur ton compte.'),
        cles: [f.base != null || f.brut ? ['Salaire de base', P(n(f.base != null ? f.base : f.brut)), 'avant cotisations'] : null]
          .concat(
            V((l) => 'Absence' + motifDe(l), 'absence'),
            V(() => 'Congé', 'conge').map((x) => [x[0], '0,00\u00a0€', x[2] + ', rien de retiré']),
            V((l) => 'Prime' + (l.nom ? ' : ' + e(l.nom) : ''), 'prime'),
            [f.cotisations != null ? ['Cotisations', P(-n(f.cotisations), {signe: 1}), 'retraite, CSG'] : null],
            f.titres ? [['Ta part de la carte resto', P(somme(f, 'titres'), {signe: 1}), repas(f.titres)]] : []
          )
          .filter(Boolean),
        notes: [
          f.mutuelle_employeur
            ? 'Ton employeur paie aussi ' + P(n(f.mutuelle_employeur)) + ' de mutuelle pour toi, sans rien te retirer.'
            : '',
          f.conges && f.conges.solde != null ? 'Il te reste ' + j2(f.conges.solde) + ' jours de congé.' : ''
        ],
        act: ['Voir mes fiches', 'dossier', DOSSIER],
        ops: items([a]),
        suites: [
          rang(f) > 0 ? ['Comparée à la précédente', vers(c, 'baisse', {fiche: f.mois, s0: ' pourquoi '})] : null,
          f.conges ? ['Mes congés', vers(c, 'conges')] : null
        ].filter(Boolean),
        source: SOURCE
      },
      tete
    );
  }
  /* la carte resto : ce qu'elle contient, ce qu'elle coûte, ses règles et leur source */
  // l'argent que l'appli annonçait, et ce qui en est déjà arrivé : sous son nom, ou pile la somme dans ton solde, avant que ta banque la nomme
  function versements() {
    const X = pf().carte_resto,
      r = X && (X.releves || []).slice(-1)[0],
      motif = X && X.motif ? new RegExp(X.motif, 'i') : null;
    if (!motif || !r) return {r: r || null, recus: [], muet: null};
    const L = M().ops.filter((o) => o.montant > 0 && o.date >= r.date),
      nommes = L.filter((o) => !o.reconnue && motif.test(o.libelle)),
      reste = B().r2(n(r.a_recevoir) - B().sum(nommes, (o) => o.montant)),
      cle = 'recu:carte-resto:' + r.date,
      // « ce n'est pas ça » : je ne le redis plus
      non = (window.BUDGET_PLUS_API ? BUDGET_PLUS_API.REG.get('pas', {}) : {})[cle],
      muet =
        (reste > 0.5 &&
          (L.find((o) => o.reconnue === cle) || (!non && L.find((o) => o.reconnue === 'reste' && Math.abs(o.montant - reste) < 0.005)))) ||
        null;
    return {r, recus: muet ? nommes.concat([muet]) : nommes, muet};
  }
  function carte(c) {
    const b = B(),
      X = pf().carte_resto,
      F = fiches().filter((f) => f.titres),
      f = F[F.length - 1],
      nom = X.nom ? ' (' + e(X.nom) + ')' : '',
      V = versements(),
      r = V.r,
      regle = (re) => (X.regles || []).find((x) => re.test(x.t)),
      R = {
        manger: regle(/par jour/),
        dimanche: regle(/dimanche/i),
        lieu: regle(/département/i),
        courses: regle(/courses/i),
        fin: regle(/servent jusqu/i),
        part: regle(/paie \d+ à \d+/)
      },
      dit = (L) => L.filter(Boolean).map((x) => x.t.replace(/[.\s]+$/, '') + '.'),
      src = (L) => boutons([...new Map(L.filter(Boolean).map((x) => [x.u, x])).values()].slice(0, 3).map((x) => lien(x.u, x.s))),
      recus = V.recus,
      recu = b.r2(b.sum(recus, (o) => o.montant)),
      jour = X.par_jour ? P(X.par_jour) : '',
      Q = (sous, t) => [t, vers(c, 'carte', {sous})],
      part = f
        ? '<b>' +
          P(f.titres.part) +
          ' par repas</b>, retirés de ta paye : ' +
          P(-somme(f, 'titres')) +
          ' en ' +
          nbMois(f.mois) +
          ' pour ' +
          b.plural(f.titres.n, 'repas', 'repas') +
          '. Ils valent ' +
          P(n(f.titres.n) * n(f.titres.valeur)) +
          ' : tu y gagnes ' +
          P(n(f.titres.n) * n(f.titres.employeur)) +
          '.'
        : '';
    const base = {gros: null, ops: [], source: "Tes captures de l'appli, ta fiche de paie et les règles publiques."};
    if (c.sous === 'part' && f)
      return Object.assign(base, {
        gros: n(f.titres.part),
        phrase: part,
        notes: dit([R.part]),
        bas: src([R.part]),
        suites: [Q('solde', 'Combien dessus ?'), Q('ou', 'Où ça marche ?')]
      });
    if (c.sous === 'jour' && jour)
      return Object.assign(base, {
        gros: n(X.par_jour),
        phrase: '<b>' + jour + ' par jour au plus</b>, seulement pour manger.',
        notes: dit([R.dimanche, R.lieu]),
        bas: src([R.manger, R.dimanche]),
        suites: [Q('ou', 'Où ça marche ?'), Q('fin', "Jusqu'à quand ?")]
      });
    if (c.sous === 'dimanche' && R.dimanche)
      return Object.assign(base, {
        court: 'pas le dimanche',
        phrase:
          "<b>Du lundi au samedi, oui. Ni le dimanche ni les jours fériés</b>, sauf si tu travailles ces jours-là et que ton entreprise l'autorise.",
        notes: dit([R.lieu]),
        bas: src([R.dimanche]),
        suites: [Q('ou', 'Où ça marche ?'), Q('jour', 'Combien par jour ?')]
      });
    if (c.sous === 'fin' && X.valable_jusqu)
      return Object.assign(base, {
        court: b.fj(X.valable_jusqu),
        phrase: "<b>Jusqu'au " + b.fj(X.valable_jusqu) + ' ' + X.valable_jusqu.slice(0, 4) + '</b> pour les repas ' + 'de cette année.',
        notes: dit([R.fin]),
        bas: src([R.fin]),
        suites: [Q('solde', 'Combien dessus ?')]
      });
    if (c.sous === 'non')
      return Object.assign(base, {
        court: 'non',
        phrase: '<b>Non : seulement à manger.</b> ' + (jour ? 'Et ' + jour + ' par jour au plus.' : ''),
        notes: dit([R.courses]),
        bas: src([R.manger, R.courses]),
        suites: [Q('ou', 'Où ça marche ?')]
      });
    if (c.sous === 'ou')
      return Object.assign(base, {
        court: 'où on vend à manger',
        phrase:
          '<b>Là où on vend à manger</b> : restos, boulangeries, supermarchés.' +
          (X.rembourse ? " Tu payes avec ta carte habituelle, l'appli te rembourse." : ''),
        notes: dit([R.manger, R.courses, R.dimanche, R.lieu]),
        bas: src([R.manger, R.courses]),
        suites: [Q('comment', 'Comment être remboursé ?'), Q('jour', 'Combien par jour ?')]
      });
    if (c.sous === 'comment')
      return Object.assign(base, {
        court: 'remboursé sur ton compte',
        phrase: e(X.rembourse || ''),
        notes: X.liee_le ? ['Ta banque est reliée depuis le ' + b.fj(X.liee_le) + '.'] : [],
        bas: boutons([lien(X.aide, "L'aide de l'appli")]),
        suites: [Q('ou', 'Où ça marche ?'), Q('solde', 'Combien dessus ?')]
      });
    if (c.sous === 'quoi' && f)
      return Object.assign(base, {
        court: "de l'argent pour manger",
        phrase:
          "<b>De l'argent pour manger, qui arrive avec ta paye.</b> Ton employeur met " +
          P(f.titres.employeur) +
          ' par repas, toi ' +
          P(f.titres.part) +
          ' : ' +
          b.plural(f.titres.n, 'repas', 'repas') +
          ' de ' +
          P(f.titres.valeur) +
          ' en ' +
          nbMois(f.mois) +
          ', soit ' +
          P(n(f.titres.n) * n(f.titres.valeur)) +
          '.',
        notes: X.rembourse ? [e(X.rembourse)] : [],
        bas: boutons([lien(X.aide, "L'aide de l'appli")]),
        suites: [Q('solde', 'Combien dessus ?'), Q('ou', 'Où ça marche ?'), Q('fin', "Jusqu'à quand ?")]
      });
    const attendu = r ? b.r2(n(r.a_recevoir) - recu) : 0,
      depuis = r ? F.filter((x) => (x.recue_le || '') > r.date) : [];
    return Object.assign(base, {
      gros: r ? (n(r.a_recevoir) > 0.5 ? n(r.a_recevoir) : n(r.solde)) : null,
      phrase:
        (c.dep
          ? '<b>Je ne peux pas le compter à part.</b> ' +
            (X.rembourse
              ? "Tu payes tes repas avec ta carte habituelle, l'appli te rembourse après : ils sont dans tes dépenses de tous les jours. "
              : 'Ses paiements ne passent pas par ton compte. ')
          : '') +
        (!r
          ? "<b>Je n'ai pas encore vu son solde.</b> Il est écrit dans l'appli" + nom + '.'
          : n(r.a_recevoir) > 0.5
            ? attendu > 0.5
              ? '<b>' +
                P(attendu) +
                ' vont arriver sur ton compte</b>, et il reste ' +
                P(n(r.solde)) +
                ' à utiliser sur la carte' +
                nom +
                '.'
              : '<b>' +
                P(recu) +
                ' sont arrivés sur ton compte</b>, le dernier versement ' +
                leJour(recus[recus.length - 1].date) +
                '.' +
                (V.muet ? " Ta banque n'a pas encore écrit d'où vient cet argent : c'est la somme exacte que l'appli annonçait." : '')
            : '<b>' + P(n(r.solde)) + ' à utiliser</b> sur ta carte resto' + nom + '.'),
      notes: [
        r
          ? "Vu dans l'appli " +
            leJour(r.date) +
            (r.heure
              ? ' à ' +
                r.heure
                  .replace(/^0(?=\d)/, '')
                  .replace(':', ' h ')
                  .replace(/ h 00$/, ' h')
              : '') +
            ". Je ne peux pas l'ouvrir moi-même."
          : '',
        depuis.length
          ? 'Depuis, ta paye a ajouté ' +
            b.plural(
              b.sum(depuis, (x) => n(x.titres.n)),
              'repas',
              'repas'
            ) +
            ' de ' +
            P(depuis[0].titres.valeur) +
            '.'
          : f
            ? 'Elle se recharge avec ta paye : ' +
              b.plural(f.titres.n, 'repas', 'repas') +
              ' de ' +
              P(f.titres.valeur) +
              ' en ' +
              nbMois(f.mois) +
              '.'
            : '',
        attendu > 0.5 ? "Ton budget ne compte pas cet argent tant qu'il n'est pas arrivé." : ''
      ],
      ops: recus.length
        ? NEO.base(M())
            .L.filter((x) => recus.includes(x.o))
            .reverse()
        : [],
      suites: [
        Q('ou', 'Où ça marche ?'),
        f ? Q('part', 'Combien elle me coûte ?') : null,
        Q('comment', 'Comment être remboursé ?'),
        Q('fin', "Jusqu'à quand ?")
      ].filter(Boolean)
    });
  }
  function mutuelle(c) {
    const b = B(),
      X = pf().mutuelle,
      deb = String((pf().contrat || {}).debut || '').slice(0, 10),
      L = deb ? NEO.base(M()).L.filter((x) => x.cat === 'Santé' && x.v < 0 && x.date >= deb) : [],
      s = b.r2(-b.sum(L, (x) => x.v)),
      R = deb ? NEO.soinsRendus(M()).filter((x) => x.date >= deb) : [],
      r = b.r2(b.sum(R, (x) => x.v)),
      moi = n(X.part_salarie);
    return {
      gros: null,
      court: c.sous === 'cout' && !(moi > 0) ? 'rien' : c.sous === 'quoi' ? 'ta part chez le médecin' : 'oui',
      phrase:
        c.sous === 'cout' && !(moi > 0)
          ? "<b>Rien : c'est ton employeur qui la paie</b>, " + P(n(X.mois)) + ' par mois.'
          : c.sous === 'quoi' && X.soins_min
            ? '<b>Au moins ta part chez le médecin</b>, celle que la Sécu ne rembourse pas. Ton employeur la paie pour toi, ' +
              P(n(X.mois)) +
              ' par mois.'
            : '<b>Oui.</b> Ton employeur en paie une pour toi : ' +
              P(n(X.mois)) +
              ' par mois' +
              (moi > 0 ? ', et ' + P(moi) + ' sont retirés de ta paye.' : ", et rien ne t'est retiré pour elle."),
      notes: [
        X.carte ? '' : "Je n'ai jamais vu sa carte : demande-la aux RH, puis donne-la au médecin et à la pharmacie.",
        X.soins_min && c.sous !== 'quoi' ? e(X.soins_min) : '',
        s > 0.5
          ? 'Tu as payé ' +
            P(s) +
            ' de santé depuis ton embauche' +
            (r > 0
              ? ', et ' + P(r) + ' en sont revenus.'
              : ", et rien n'en est revenu sur ton compte. Garde les factures : une partie peut t'être remboursée.")
          : ''
      ],
      act: NEO.versPiste('mutuelle-travail', 'Demander ma carte'),
      bas: boutons([lien(X.u, 'La règle, sur ' + (X.s || 'le site officiel'))]),
      ops: L.concat(R)
        .sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0))
        .filter((x, i, T) => T.indexOf(x) === i),
      opsVu: 4,
      suites: [['Ma dernière fiche de paie', vers(c, 'fiche')]],
      source: 'Lu sur tes fiches de paie et ton compte.'
    };
  }
  const TONS = {baisse, reste, avance, acompte, absence, conges, fiche, carte, mutuelle};
  C.REP.fiche = (c) => (TONS[c.ton] ? TONS[c.ton](c) : null);

  /* ---------- 4. les titres et les choix ---------- */
  const NOMS = {
    baisse: 'Ta paye a bougé',
    reste: 'Ta paye est entière ?',
    avance: 'Ta paye en avance',
    acompte: 'Demander un acompte',
    absence: 'Tes absences',
    conges: 'Tes congés',
    fiche: 'Ta fiche de paie',
    carte: 'Ta carte resto',
    mutuelle: 'Ta mutuelle'
  };
  const compris = (c) => [{r: 'm', nom: NOMS[c.ton]}],
    choix = (c, x) =>
      x.r === 'm'
        ? Object.keys(NOMS)
            .filter((k) =>
              k === 'carte' ? pf().carte_resto : k === 'mutuelle' ? pf().mutuelle : k === 'baisse' ? fiches().length > 1 : fiches().length
            )
            .map((k) => [NOMS[k], vers(c, k, k === 'baisse' ? {s0: ' pourquoi '} : {}), k === c.ton])
        : [];
  NEO.ACTES['fi-copier'] = (b) => {
    const t = b.dataset.t,
      dit = (x) => B().toast(x);
    try {
      navigator.clipboard.writeText(t).then(
        () => dit('Message copié.'),
        () => dit('Copie impossible : sélectionne le texte.')
      );
    } catch (x) {
      dit('Copie impossible : sélectionne le texte.');
    }
  };
  // « ma paye a augmenté ? » : les vraies fiches d'abord, quand les deux dernières payes en ont une
  const bouge = (c) => {
    const L = payes(),
      F = fiches(),
      f = ficheDe(L[L.length - 1]);
    return rang(f) > 0 && Math.abs(n(f.net) - n(F[rang(f) - 1].net)) >= 1 ? baisse(Object.assign({}, c, {fiche: f.mois})) : null;
  };
  // les raisons d'une paye qui change, en une ligne : pour le veilleur, qui n'a plus à te renvoyer vers ta fiche
  const raisons = (o) => {
    const f = fiches().find((x) => versee(x) && versee(x).o === o),
      p = f && fiches()[rang(f) - 1];
    if (!p) return null;
    const d = n(f.net) - n(p.net),
      A = des([f], 'absence'),
      L = ecarts(f, p)
        .filter((x) => (d < 0 ? x.v < 0 : x.v > 0))
        .sort((x, y) => Math.abs(y.v) - Math.abs(x.v))
        .slice(0, 2)
        .map((x) => enMots(Object.assign({dit: A.length ? absDite(A) : "l'absence de la fois précédente"}, x)));
    return L.length ? {d, texte: B().etListe(L)} : null;
  };
  NEO.fiche = {
    // les primes écrites sur tes fiches de paie, et combien de fiches ont été lues
    primes: () => {
      const F = fiches();
      return {n: F.length, L: des(F, 'prime').map((l) => ({mois: l.fiche.mois, nom: l.nom || '', v: n(l.v)}))};
    },
    // « de l'argent reçu, sans détail » : pile ce que l'appli de ta carte resto devait te verser
    versee: (o) => {
      const V = pf().carte_resto ? versements() : null;
      return V && V.muet === o
        ? 'Sans doute ta carte resto : le ' + B().fj(V.r.date) + ', son appli annonçait ' + P(n(V.r.a_recevoir)) + ' à recevoir.'
        : '';
    },
    // l'argent de ta carte resto, sous son nom ou reconnu à sa somme : tes repas, pas un revenu gagné en plus
    repas: (o) => {
      const X = pf().carte_resto;
      return !!X && o.montant > 0 && ((!!X.motif && new RegExp(X.motif, 'i').test(o.libelle)) || !!NEO.fiche.versee(o));
    },
    lire,
    raisons,
    sait: (c) => c.m === 'fiche',
    compris,
    choix,
    nom: (c) => NOMS[c.ton],
    fiches,
    conges: () => fiches().some((f) => f.conges && f.conges.solde != null),
    payes,
    bouge
  };
})();
