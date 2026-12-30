'use strict';
/* Les pistes d'argent : une seule lecture de ta veille pour toute la page (rue des gains, plan d'attaque, veille classée, vigie, réponses de l'agent).
   Une piste = un gain possible, une chance que ça marche, un temps à y passer, des étapes datées, une preuve et un doute.
   Rien n'est inventé ici : chaque nombre vient d'une fiche de veille vérifiée et datée, ou de tes opérations. */
(function () {
  const B = () => window.BUDGET,
    AN = 365;
  const GROUPES = {
    banque: 'Banques',
    telephone: 'Téléphone',
    voiture: 'Voiture',
    logement: 'Logement',
    abonnement: 'Abonnements',
    rh: 'Ton employeur',
    aides: 'Aides'
  };
  // fiches qui informent sans rien demander, et notes de secours pour une fiche écrite sans certitude ni durée
  const SANS_ACTION = [
    'smic',
    'smic-janvier',
    'livrets',
    'prime-activite',
    'contrat-telephone',
    'micro-entreprise',
    'salaire-junior',
    'carburant',
    'ecartees'
  ];
  const SECOURS = {
    'free-caraibe': [0.7, 45],
    'bforbank': [0.6, 35],
    'monabanq': [0.6, 45],
    'fortuneo': [0.7, 30],
    'prime-carburant': [0.2, 5],
    'syntec-minimum': [0.3, 15],
    'prime-vacances': [0.7, 5],
    'entrainement-ia': [0.2, 4800],
    'frais-bancaires': [0.6, 10],
    'livret-jeune': [0.5, 20],
    'ppv': [0.3, 5],
    'mobili-jeune': [0.5, 60]
  };
  // le nom d'une piste au milieu d'une phrase : « avec ta mutuelle », pas « avec Ta mutuelle »
  const auMilieu = (nom) => String(nom || '').replace(/^(?:T(?:a|on|es) |L(?:a |e |es |'))/, (a) => a.toLowerCase());
  const norm = (s) =>
    String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  // tes fiches privées portent le nom de ton assureur ou de ton opérateur ; ici, une piste et un appel ne connaissent que leur métier
  const metier = (x) => {
    const P = (window.BUDGET && window.BUDGET.PERSO) || {};
    return ['assureur', 'operateur', 'banque']
      .reduce((s, k) => (P[k] ? s.replace('-' + norm(P[k]).replace(/ /g, '-') + '-', '-' + k + '-') : s), '-' + String(x || '') + '-')
      .replace(/-(?:live|free|b)box-/, '-box-')
      .slice(1, -1);
  };
  // l'identifiant court d'une piste : sans sa date, avec le métier à la place du nom
  const cle = (id) => metier(String(id || '').replace(/^\d{4}-\d{2}-\d{2}-/, ''));
  const lire = (x, d) => {
    if (typeof x === 'string' && /^[[{]/.test(x)) {
      try {
        return JSON.parse(x);
      } catch (e) {
        return d;
      }
    }
    return x == null ? d : x;
  };
  const jourDe = (s) => (/^\d{4}-\d{2}-\d{2}/.test(String(s || '')) ? String(s).slice(0, 10) : null);

  /* ---------- ce que tu as coché, noté, écarté (dans ton dépôt privé, avec tes autres réglages) ---------- */
  const REG = () => (window.BUDGET_PLUS_API || {}).REG || null;
  const etats = () => (REG() ? REG().get('pistes', {}) : null) || {};
  let SIG = 0; // change à chaque note : les listes gardées en mémoire se refont
  function noter(id, f) {
    if (!REG()) return null;
    const T = JSON.parse(JSON.stringify(etats())),
      e = T[id] || {};
    f(e);
    if (e.e && !Object.keys(e.e).length) delete e.e;
    if (Object.keys(e).length) T[id] = e;
    else delete T[id];
    REG().set('pistes', T);
    SIG++;
    return e;
  }

  // cocher une étape la coche aussi dans les pistes qui partagent le même appel ou la même lettre ; rend ce qui a été coché
  function cocher(M, id, etape, o) {
    o = o || {};
    const p = trouver(M, id),
      s = p && p.E.L.find((x) => x.id === etape),
      R = [];
    if (!s) return R;
    const jour = o.jour || M.today;
    const poser = (q, x) => {
      noter(q.id, (e) => {
        e.e = e.e || {};
        if (x.fois > 1) e.e[x.id] = [].concat(e.e[x.id] || []).concat(jour);
        else e.e[x.id] = jour;
        if (!e.debut) e.debut = jour;
        if (o.choix != null && q === p) {
          e.c = e.c || {};
          e.c[x.id] = o.choix;
        }
      });
      R.push({p: q, s: x, action: q.actionLiee && q.actionEtape === x.id ? q.actionLiee : null});
    };
    const freres = s.acte
      ? liste(M)
          .filter((q) => q !== p && /faire|encours|plustard/.test(q.statut))
          .map((q) => ({q, x: q.E.L.find((y) => y.acte === s.acte && !y.fait), k: q.E.L.findIndex((y) => !y.fait && !y.conseil)}))
          .filter((z) => z.x && z.q.E.L[z.k] === z.x)
      : [];
    poser(p, s);
    freres.forEach((z) => poser(z.q, z.x));
    // une action de ta liste « à faire » n'est finie que si toutes les pistes qui la portent ont fait leur part
    const L = liste(M);
    R.forEach((x) => {
      if (
        x.action &&
        L.some((q) => q.actionLiee === x.action && q.statut !== 'ecartee' && !(q.E.L.find((y) => y.id === q.actionEtape) || {}).fait)
      )
        x.action = null;
    });
    return R;
  }
  function decocher(M, id, etape) {
    noter(id, (e) => {
      if (!e.e) return;
      const x = e.e[etape];
      if (Array.isArray(x) && x.length > 1) e.e[etape] = x.slice(0, -1);
      else delete e.e[etape];
      if (e.c) {
        delete e.c[etape];
        if (!Object.keys(e.c).length) delete e.c;
      }
      if (e.m && e.m.etape === etape) delete e.m;
      if (e.recu && e.recu.etape === etape) delete e.recu;
      if (!Object.keys(e.e).length) {
        delete e.e;
        delete e.debut;
      }
    });
  }
  // le montant annoncé : un prix par mois, un gain par an ou par mois, ou une somme rendue
  function chiffrer(M, id, etape, v) {
    const p = trouver(M, id),
      s = p && p.E.L.find((x) => x.id === etape);
    if (!s) return;
    noter(id, (e) => {
      if (s.unite === 'recu') {
        if (v > 0) e.recu = {v, d: M.today, etape};
        else delete e.recu;
      } else e.m = {v, u: s.unite || 'gain_an', avant: s.avant_prix || 0, d: M.today, etape};
    });
    return cocher(M, id, etape);
  }
  /* ---------- ce qu'il faut pour l'avoir : chaque condition, cochée contre ce que je sais de toi ---------- */
  // une condition : {id, t, ok : 1 remplie, 0 à vérifier, 2 papier à préparer, -1 pas remplie ; n : la preuve ; u : la page officielle ;
  //   etape : l'étape qui la vérifie ; p : le papier, le même pour toutes les pistes ; age : son âge maximum en jours ; q et bon : la question à te poser et la bonne réponse ;
  //   cert : les chances une fois la bonne réponse donnée ; ios : la version d'iOS que demande l'application }
  const PAPIERS = {
    identite: "Ta carte d'identité ou ton passeport",
    domicile: 'Un justificatif de domicile à ton nom',
    hebergement: "L'attestation de la personne qui t'héberge, avec sa pièce d'identité et son justificatif",
    rib: 'Le RIB de ton compte actuel',
    paie: 'Ta dernière fiche de paie',
    impot: "Ton dernier avis d'impôt",
    scolarite: 'Ton certificat de scolarité'
  };
  const COURTS = {
    identite: "ta carte d'identité",
    domicile: 'ton justificatif de domicile',
    hebergement: "l'attestation d'hébergement",
    rib: 'ton RIB',
    paie: 'ta dernière fiche de paie',
    impot: "ton avis d'impôt",
    scolarite: 'ton certificat de scolarité'
  };
  const NEUF = 31; // un papier que tu viens de sortir a déjà un mois au plus : il reste valable son âge maximum moins un mois
  const papiers = () => (REG() ? REG().get('papiers', {}) : null) || {};
  function papier(code, jour) {
    // prêt une fois, prêt pour toutes les pistes qui le demandent
    if (!REG()) return;
    const D = Object.assign({}, papiers());
    if (jour) D[code] = jour;
    else delete D[code];
    REG().set('papiers', D);
    SIG++;
  }
  function repondre(id, c, v) {
    // la même réponse une deuxième fois l'enlève
    return noter(id, (e) => {
      const K = Object.assign({}, e.k);
      if (K[c] === v) delete K[c];
      else K[c] = v;
      if (Object.keys(K).length) e.k = K;
      else delete e.k;
    });
  }
  function telephone() {
    // la version d'iOS : lue ici sur un iPhone, sinon la dernière que ton téléphone a notée
    const lu = (s) => String(s || '').match(/(\d+)[._](\d+)/),
      u = typeof navigator === 'undefined' ? null : String(navigator.userAgent || '').match(/iPhone OS (\d+_\d+)/),
      f = REG() ? (REG().get('fluidite', {}) || {}).iphone : null,
      v = lu(u ? u[1] : f && f.systeme);
    // depuis iOS 26, Safari dit toujours 18.6 ou 18.7 : c'est un minimum
    return v ? {v: +v[1], t: v[1] + '.' + v[2] + (+v[1] === 18 && +v[2] >= 6 ? ' ou plus récent' : '')} : null;
  }
  function conditions(M, id, L) {
    const b = B(),
      K = (etats()[id] || {}).k || {},
      D = papiers(),
      T = Array.isArray(L) ? L.filter((c) => c && typeof c === 'object' && String(c.t || '').trim()) : [];
    return T.map((c, i) => {
      const x = Object.assign({}, c, {id: String(c.id || 'c' + i), t: String(c.t), n: String(c.n || '')}),
        ok = b.n(c.ok);
      if (c.ios) {
        const v = telephone();
        x.etat = v && v.v >= c.ios ? 'ok' : 'voir';
        x.n = !v
          ? 'Je le saurai quand tu ouvriras cette page sur ton téléphone.'
          : 'Ton iPhone est sous iOS ' + v.t + (v.v >= c.ios ? '.' : ' : mets-le à jour avant de commencer.');
      } else if (c.p || ok === 2) {
        x.p = c.p || id + '.' + x.id;
        const d = jourDe(D[x.p]),
          vieux = !!d && b.n(c.age) > 0 && b.diffDays(d, M.today) > c.age - NEUF;
        x.pret = d && !vieux ? d : null;
        x.vieux = vieux ? d : null;
        x.etat = x.pret ? 'ok' : 'papier';
      } else if (c.q) {
        x.repondu = K[x.id] || null;
        x.etat = x.repondu ? (x.repondu === (c.bon || 'oui') ? 'ok' : 'non') : ok === 1 ? 'ok' : 'voir';
      } else if (c.etape) x.etat = nbFait(((etats()[id] || {}).e || {})[c.etape]) ? 'ok' : 'voir';
      else x.etat = ok === 1 ? 'ok' : ok === -1 ? 'non' : 'voir';
      return x;
    });
  }

  /* ---------- une fiche de veille devient une piste ---------- */
  function groupeDe(v) {
    if (GROUPES[v.groupe]) return v.groupe;
    const t = norm(v.titre + ' ' + (v.theme || ''));
    return /banque|compte|livret|prime de bienvenue|frais/.test(t)
      ? 'banque'
      : /forfait|mobile|operateur|telephone|internet/.test(t)
        ? 'telephone'
        : /voiture|assurance|essence|gazole|carburant|permis/.test(t)
          ? 'voiture'
          : /loyer|logement|bail|appartement/.test(t)
            ? 'logement'
            : /abonnement|music|netflix/.test(t)
              ? 'abonnement'
              : /salaire|syntec|employeur|prime|rh/.test(t)
                ? 'rh'
                : 'aides';
  }
  function piste(M, v) {
    const b = B(),
      id = cle(v.id),
      s = SECOURS[id] || [],
      ty = v.impact_type || 'info',
      E = lire(v.etapes, []) || [];
    let mois = b.n(v.impact_mensuel),
      avant = null;
    // tes frais d'incident sont recomptés sur ton relevé, pas recopiés de la fiche
    if (id === 'frais-bancaires')
      try {
        const F = window.BUDGET_PLUS4_API.fraisBancaires(M);
        if (F.totEvit > 0) mois = b.r2(F.totEvit / 12);
        avant = F.totEvit;
      } catch (e) {}
    const p = {
      id,
      vid: v.id,
      nom:
        v.nom ||
        String(v.titre || '')
          .split(/ ?[:,(]/)[0]
          .slice(0, 28),
      titre: v.titre || '',
      groupe: groupeDe(v),
      mois,
      unique: b.n(v.impact_unique),
      plafond: b.n(v.plafond_an), // une aide qui s'arrête à tant par an, même versée tous les mois
      cert: v.certitude != null ? b.n(v.certitude) : s[0] != null ? s[0] : ty === 'gain' ? 0.5 : ty === 'economie' ? 0.6 : 0.2,
      effort: v.effort_min != null ? b.n(v.effort_min) : s[1] || 30,
      debut: jourDe(v.debut),
      fin: jourDe(v.fin),
      gainDu: jourDe(v.gain_du),
      plusTard: v.plus_tard || '',
      doute: v.doute || '',
      garder: v.garder || '',
      mise: b.n(v.mise),
      voies: lire(v.voies, []) || [],
      voiesTitre: v.voies_titre || '',
      preuve: lire(v.preuve, null),
      action: v.action || '',
      actionLiee: v.action_liee || '',
      resume: v.resume || '',
      pourToi: v.pour_toi || '',
      lien: /^https:\/\//.test(v.lien || '') ? v.lien : '',
      source: v.source || '',
      sources: lire(v.sources, []) || [],
      verifie: jourDe(v.verifie_le) || jourDe(v.date),
      date: jourDe(v.date) || M.today,
      fraisAn: avant,
      lettres: lire(v.lettres, []) || [],
      donnees: lire(v.donnees, {}) || {}
    };
    const m = (etats()[id] || {}).m; // le montant que tu as noté après ta réponse ou ton appel remplace l'estimation
    if (m && m.v != null) {
      const x = b.n(m.v);
      p.note = m;
      p.mois = m.u === 'prix_mois' ? Math.max(0, b.r2(b.n(m.avant) - x)) : m.u === 'gain_mois' ? x : 0;
      p.unique = m.u === 'gain_an' ? x : 0;
      p.cert = p.mois || p.unique ? 0.9 : 0;
    }
    const n = (etats()[id] || {}).n; // ce qu'on t'a répondu au téléphone : le prix de sortie se paie au départ, la remise obtenue remplace l'estimation
    if (n) {
      p.reponses = n;
      if (b.n(n.sortie) > 0) p.unique = b.r2(p.unique - b.n(n.sortie));
      if (n.remise != null && p.voies.length > 1)
        p.voies = p.voies.map((x, k) => (k ? Object.assign({}, x, {gain_mois: b.n(n.remise), certitude: b.n(n.remise) ? 1 : 0}) : x));
    }
    // une condition pas remplie ferme la piste ; une bonne réponse à ce qui n'était pas sûr relève ses chances
    p.C = conditions(M, id, lire(v.conditions, []) || []);
    p.ferme = (!p.plusTard && p.C.find((c) => c.etat === 'non')) || null;
    if (!p.note && p.cert) p.cert = Math.max(p.cert, ...p.C.map((c) => (c.repondu && c.etat === 'ok' ? b.n(c.cert) : 0)));
    p.inconnu = !p.mois && p.unique <= 0 && !p.note;
    p.etapes = (
      E.length ? E : [{id: 'faire', t: p.action || p.titre, min: p.effort, type: p.lien ? 'site' : 'regarder', lien: p.lien}]
    ).map((x, k) =>
      Object.assign(
        {},
        x,
        {id: String(x.id || 'e' + k), min: b.n(x.min), type: x.type || 'regarder', k},
        x.appel && {appel: metier(x.appel)}
      )
    );
    if (E.length)
      p.effort = b.sum(
        p.etapes.filter((x) => !passive(x)),
        duree
      );
    p.actionEtape = v.action_etape || (p.etapes.filter((x) => !passive(x)).pop() || {}).id;
    return p;
  }
  // ce qui ne demande rien : attendre une preuve, ou un conseil à garder en tête
  const passive = (x) => x.type === 'recu' || !!x.conseil,
    duree = (x) => B().n(x.min) * (x.type === 'carte' ? Math.max(1, B().n(x.fois) || 1) : 1);
  // une même lettre ou un même appel sert à plusieurs pistes : on ne le compte et on ne le fait qu'une fois (une relance est un autre envoi)
  const acte = (x) => (x.lettre && !x.delai ? 'lettre:' + x.lettre : x.appel ? 'appel:' + x.appel : null);
  const estPiste = (v) => {
    const ty = v.impact_type || 'info',
      id = cle(v.id);
    return (
      ty !== 'attention' &&
      SANS_ACTION.indexOf(id) < 0 &&
      !(lire(v.remplacee_par, []) || []).length &&
      ((lire(v.etapes, []) || []).length > 0 || (/gain|economie/.test(ty) && (B().n(v.impact_mensuel) || B().n(v.impact_unique))))
    );
  };

  /* ---------- le gain d'ici un an, en commençant tel jour ---------- */
  // un versement par mois, le même jour que le premier, jusqu'à la veille du même jour l'an prochain
  function versements(M, p, d0) {
    if (!p.mois) return {n: 0, du: null, au: null};
    const b = B(),
      fin = b.addDays(M.today, AN),
      du = p.gainDu && p.gainDu > d0 ? p.gainDu : d0,
      j = +du.slice(8, 10);
    let m = du.slice(0, 7),
      n = 0,
      au = null;
    for (;;) {
      const x = b.mdate(m, j);
      if (x >= fin) break;
      n++;
      au = x;
      m = b.nextM(m);
    }
    return {n, du, au};
  }
  // la fin d'une offre ferme la porte à qui n'est pas entré : une piste commencée à temps vaut toujours son gain, et n'a plus cette date à tenir
  const commencee = (p) => Object.keys((p.etat || {}).e || {}).length > 0,
    finOffre = (p) => (commencee(p) ? null : p.fin);
  // la date à ne pas laisser passer : la fin de l'offre, ou la limite d'une étape qui reste à faire. Une seule règle pour toute la page
  const limite = (p) =>
    [finOffre(p)]
      .concat(p.E.L.filter((s) => !s.fait).map((s) => s.limite))
      .filter(Boolean)
      .sort()[0] || null;
  function gain(M, p, d0) {
    const d = d0 || M.today;
    if (finOffre(p) && d > p.fin) return 0;
    const fin = B().addDays(M.today, AN),
      u = p.gainDu && !p.mois && p.gainDu >= fin ? 0 : p.unique,
      v = versements(M, p, d);
    const t = p.mois && !v.n ? 0 : B().r2(u + v.n * p.mois);
    return p.plafond ? Math.min(t, p.plafond) : t;
  }
  function calcul(M, p, d0) {
    // la phrase qui refait le compte
    const b = B(),
      v = versements(M, p, d0 || M.today),
      baisse = p.preuve && b.n(p.preuve.avant) > 0, // un prix qui baisse ne te verse rien : ce sont des mois d'économie
      L = [];
    if (v.n)
      L.push(
        b.eur(p.mois) +
          (baisse ? (p.mois < 2 ? ' économisé' : ' économisés') : '') +
          ' × ' +
          v.n +
          (baisse ? ' mois' : v.n > 1 ? ' versements' : ' versement') +
          ', du ' +
          jma(v.du) +
          ' au ' +
          jma(v.au)
      );
    if (p.unique > 0) L.push((L.length ? 'plus ' : '') + b.eur(p.unique) + ' en une fois');
    if (p.unique < 0) L.push('moins ' + b.eur(-p.unique) + ' à payer au départ');
    const plein = p.plafond && b.r2(p.unique + v.n * p.mois) > p.plafond;
    return (
      L.join(', ') +
      (plein
        ? ', arrêté à ' + b.eur(p.plafond) + " par an, le maximum de l'aide"
        : L.length && (v.n > 1 || L.length > 1)
          ? ' = ' + b.eur(gain(M, p, d0))
          : '')
    );
  }
  const jma = (d) => {
    const b = B();
    return b.fj(d) + ' ' + String(d).slice(0, 4);
  };

  /* ---------- les preuves : l'argent vraiment arrivé, lu dans tes opérations ---------- */
  function preuve(M, p, e) {
    const q = p.preuve;
    if (!q) return null;
    const b = B();
    if (q.mots && q.mots.length) {
      const du = e.debut && e.debut < p.date ? e.debut : p.date,
        W = q.mots.map(norm),
        S = (q.sauf || []).map(norm), // « mutuelle » : la santé, pas l'assurance auto
        a = q.min != null ? b.n(q.min) : 0.01,
        z = q.max != null ? b.n(q.max) : 1e9;
      const L = M.ops
        .filter((o) => {
          if (o.dictee || o.date < du || (q.signe < 0 ? o.montant >= 0 : o.montant <= 0)) return false;
          const l = ' ' + norm(o.libelle) + ' ';
          return W.some((w) => l.indexOf(' ' + w) >= 0) && !S.some((w) => l.indexOf(' ' + w) >= 0);
        })
        .map((o) => {
          let v = Math.abs(o.montant);
          if (v > z && p.mise && v - p.mise >= a) v -= p.mise;
          return {o, v: b.r2(v)};
        })
        .filter((x) => x.v >= a && x.v <= z); // la mise qui revient avec la prime n'est pas un gain
      return L.length ? {type: 'arrivee', v: b.r2(b.sum(L, (x) => x.v)), date: L[L.length - 1].o.date, ops: L.map((x) => x.o)} : null;
    }
    const dates = Object.keys(e.e || {})
        .map((k) => derniere(e.e[k]))
        .filter(Boolean)
        .sort(),
      du = dates[0];
    if (!du) return null; // une économie ne se compte qu'après ta première étape
    const mois = M.months.filter((m) => m > du.slice(0, 7) && m <= M.cur),
      P = [];
    if (q.poste === 'salaire')
      mois.forEach((m) => {
        // la paye de ce mois-là : deux payes le même mois, dont une en avance, ne font pas une augmentation
        const v = b.payesPour(M, [m]).tot,
          r = ((M.profil || {}).revenus || []).find((x) => String(x.du) <= m && m <= String(x.au || '9999'));
        if (v && r && v - b.n(r.net) > 5) P.push({m, v: b.r2(v - b.n(r.net))});
      });
    else if (q.poste && b.n(q.avant) > 0)
      mois.forEach((m) => {
        const s = M.stat[m],
          c = s ? b.n(s.cat[q.poste]) : 0;
        if (!s || (m === M.cur && !c)) return;
        const v = b.n(q.avant) - c;
        if (v > 0.5) P.push({m, v: b.r2(v)});
      });
    return P.length ? {type: 'economie', v: b.r2(b.sum(P, (x) => x.v)), date: P[P.length - 1].m, mois: P} : null;
  }
  const derniere = (x) => (Array.isArray(x) ? x[x.length - 1] : typeof x === 'string' ? x : null),
    nbFait = (x) => (Array.isArray(x) ? x.length : x ? 1 : 0);

  /* ---------- les étapes, chacune à sa date ---------- */
  // le premier jour où une somme peut quitter ton compte quelques jours sans le mettre en danger : d'abord à ton rythme habituel, sinon en tenant ton plan
  function fenetre(M, T, depuis, jusque, somme, duree, marge) {
    const b = B();
    if (!T || !T.A) return {date: depuis, sur: null, bas: 0};
    const a = Math.max(T.auj, T.idx(depuis)),
      z = Math.min(T.N - 1, Math.max(a, T.idx(jusque))),
      bas = (L, i) => {
        let m = 1e9;
        for (let k = i; k <= Math.min(T.N - 1, i + duree); k++) m = Math.min(m, L[k]);
        return m - somme;
      };
    for (const [L, sur] of [
      [T.Bas, 'oui'],
      [T.A, 'plan']
    ])
      for (let i = a; i <= z; i++) {
        const v = Math.min(bas(L, i), sur === 'oui' ? bas(T.A, i) : 1e9);
        if (v >= marge) return {date: T.date(i), sur, bas: b.r2(v)};
      }
    let mieux = a;
    for (let i = a; i <= z; i++) if (bas(T.A, i) > bas(T.A, mieux)) mieux = i;
    return {date: T.date(mieux), sur: 'non', bas: b.r2(bas(T.A, mieux))};
  }
  const MARGE = 50,
    SEJOUR = 5; // garder au moins 50 € sur le compte ; aller-retour d'une mise en 5 jours
  function etapes(M, p, e, T, occupe) {
    const b = B(),
      fait = e.e || {},
      R = [],
      dates = {},
      faites = {};
    let av = null,
      avant = null,
      fini = true,
      plein = null; // plein : le jour où l'argent arrive sur le nouveau compte
    const arret = !!p.ferme || p.etapes.some((s) => s.arret && s.arret.indexOf((e.c || {})[s.id]) >= 0);
    p.etapes.forEach((s) => {
      const n = nbFait(fait[s.id]),
        fois = Math.max(1, b.n(s.fois) || 1),
        d = derniere(fait[s.id]),
        ok = n >= fois,
        base = (s.apres && dates[s.apres]) || av || M.today;
      const x = Object.assign({}, s, {
        n,
        fois,
        fait: ok ? d : null,
        dernier: d,
        auto: passive(s),
        acte: acte(s),
        choisi: (e.c || {})[s.id] || null
      });
      if (ok) {
        x.prevu = d;
      } else {
        let q = [M.today, p.debut, jourDe(s.date), b.addDays(base, b.n(s.delai) || 0)].filter(Boolean).sort().pop();
        if (s.rythme === 'mois' && n) q = b.addDays(d, 30) > q ? b.addDays(d, 30) : q;
        if (s.type === 'carte' && plein && plein > q) q = plein; // on ne paie pas avec une carte dont le compte est encore vide
        if (s.mise) {
          const lim = s.sous ? b.addDays(base, b.n(s.sous)) : b.addDays(q, 60),
            dep = occupe && occupe.fin > q ? occupe.fin : q,
            f = fenetre(M, T, dep, lim > dep ? lim : dep, b.n(s.mise), SEJOUR, MARGE);
          x.fenetre = f;
          q = f.date;
          if (occupe) {
            occupe.fin = b.addDays(q, SEJOUR);
            occupe.L.push({p, date: q, retour: occupe.fin, somme: b.n(s.mise), sur: f.sur, bas: f.bas});
          }
        }
        x.prevu = q;
        if (!x.auto) fini = false;
      }
      // « dans les 30 jours » part du jour où l'étape d'avant est faite. Tant qu'elle ne l'est pas, aucune date ne court : la dire, ce serait l'inventer
      const ref = s.apres || avant,
        court = s.sous && ref ? b.addDays(base, b.n(s.sous)) : null;
      x.limite = jourDe(s.avant) || (court && faites[ref] ? court : null);
      x.butoir = x.limite || court; // la même, supposée : elle sert seulement à ranger les étapes dans le calendrier
      x.delaiSuit = court && !x.limite ? ref : null;
      if (x.limite && x.limite < M.today && !x.fait) {
        // la date est passée sans que ce soit fait : elle ne presse plus, elle se dit
        x.tard = x.limite;
        x.limite = null;
      }
      dates[s.id] = x.prevu;
      faites[s.id] = ok;
      avant = s.id;
      if (s.mise) plein = x.prevu;
      av = s.rythme === 'mois' && !ok ? b.addDays(x.prevu, 30 * (fois - n - 1)) : x.prevu;
      R.push(x);
    });
    const k = R.findIndex((x) => !x.fait);
    return {
      L: R,
      arret,
      fini,
      prochaine: k < 0 || arret ? null : R[k],
      minutes: b.sum(
        R.filter((x) => !x.fait && !x.auto),
        (x) => x.min * (x.type === 'carte' ? x.fois - x.n : 1)
      )
    };
  }

  /* ---------- la liste ---------- */
  let memo = {};
  function liste(M, T) {
    const c = memo;
    if (c.M === M && c.sig === SIG && c.T === (T || c.T) && c.v === (REG() ? REG().get('maj', '') : '')) return c.L;
    const b = B(),
      E = etats(),
      t = T || c.T || (window.NEO && window.NEO.T) || null,
      occupe = {fin: '', L: []};
    const L = (M.D.veille || []).filter((v) => estPiste(v) && !b.refuse(M, v.titre, v.id)).map((v) => piste(M, v));
    L.forEach((p) => {
      const e = E[p.id] || {};
      p.etat = e;
      p.gain = gain(M, p);
      p.attendu = b.r2(p.gain * p.cert);
      p.parHeure = b.r2(p.attendu / Math.max(p.effort / 60, 1 / 12));
      p.vu = preuve(M, p, e);
      p.dit = e.recu && b.n(e.recu.v) ? {v: b.n(e.recu.v), date: jourDe(e.recu.d)} : null;
    });
    // les mises passent l'une après l'autre : la même somme fait le tour, dans l'ordre des dates limites
    L.slice()
      .sort((x, y) => String(x.fin || x.debut || '9').localeCompare(String(y.fin || y.debut || '9')))
      .sort((x, y) => (x.fin ? 0 : x.debut ? 2 : 1) - (y.fin ? 0 : y.debut ? 2 : 1))
      .forEach((p) => {
        p.E = etapes(M, p, p.etat, t, p.mise ? occupe : null);
      });
    L.forEach((p) => {
      const e = p.etat,
        commence = Object.keys(e.e || {}).length > 0;
      const rien = p.note && !p.mois && !p.unique; // tu as noté que ça ne rapporterait rien
      p.statut =
        e.stop || p.E.arret || rien
          ? 'ecartee'
          : (p.vu && (p.vu.type === 'arrivee' || p.E.fini)) || p.dit
            ? 'touchee'
            : p.fin && p.fin < M.today && !commence
              ? 'coulee'
              : p.plusTard && !commence
                ? 'plustard'
                : p.E.fini
                  ? p.E.L.some((x) => !x.fait)
                    ? 'attente'
                    : 'faite'
                  : commence
                    ? 'encours'
                    : 'faire';
      p.active = /faire|encours/.test(p.statut);
      p.fait = b.sum(
        p.E.L.filter((x) => x.fait && !x.auto),
        (x) => x.min
      );
    });
    L.sort((x, y) => x.inconnu - y.inconnu || y.parHeure - x.parHeure || y.gain - x.gain || x.id.localeCompare(y.id));
    memo = {M, T: t, sig: SIG, v: REG() ? REG().get('maj', '') : '', L, tour: occupe.L};
    return L;
  }
  const trouver = (M, id) => liste(M).find((p) => p.id === cle(id)) || null;
  // la fiche qui demande un découvert autorisé à ta banque : ça se demande avant d'être sous zéro, et tant que sa lettre n'est pas partie
  const filet = (M) => {
    const p = M.solde > 0 ? trouver(M, 'frais-bancaires') : null;
    return p && p.active && B().n(p.donnees.decouvert) > 0 && p.E.L.some((x) => x.lettre && !x.fait) ? p : null;
  };
  // ce qui a été vérifié et n'est pas pour toi ; une offre finie n'a plus rien à dire
  function ecartees(M) {
    const v = (M.D.veille || []).find((x) => cle(x.id) === 'ecartees'),
      L = v ? lire(v.ecartees, []) : [];
    return Array.isArray(L)
      ? L.filter((x) => x && x.nom && (!x.fin || String(x.fin).slice(0, 10) >= M.today)).map((x) => Object.assign({le: v.date}, x))
      : [];
  }
  // les papiers que demandent les pistes à commencer dans le mois, chacun une seule fois, avec toutes celles qu'il ouvre
  function dossier(M) {
    const b = B(),
      T = {};
    liste(M)
      .filter((p) => p.active && p.C.some((c) => PAPIERS[c.p]) && p.E.prochaine && p.E.prochaine === p.E.L.find((s) => !s.auto))
      .filter((p) => b.diffDays(M.today, p.E.prochaine.prevu) <= 31)
      .forEach((p) =>
        p.C.filter((c) => PAPIERS[c.p]).forEach((c) => {
          const x = T[c.p] || (T[c.p] = {p: c.p, t: PAPIERS[c.p], n: '', age: 0, L: [], pret: null, vieux: null});
          x.L.push(p);
          // la demande la plus stricte vaut pour toutes
          if (b.n(c.age) && (!x.age || c.age < x.age)) x.age = c.age;
          if (c.n && (!x.n || c.age === x.age)) x.n = c.n;
          if (c.vieux) x.vieux = c.vieux;
          x.pret = c.pret;
        })
      );
    const L = Object.keys(T).map((k) => T[k]);
    L.forEach((x) => {
      if (x.vieux) x.pret = null;
    });
    const P = liste(M).filter((p) => L.some((x) => x.L.indexOf(p) >= 0));
    return {
      L: L.sort((x, y) => y.L.length - x.L.length),
      P: P.sort((x, y) => String(x.fin || '9').localeCompare(String(y.fin || '9')) || y.gain - x.gain),
      gain: b.r2(b.sum(P, (p) => p.gain))
    };
  }
  function total(M, d0) {
    // ce qu'il y a à prendre d'ici un an, en commençant tel jour
    const b = B(),
      L = liste(M).filter((p) => p.active && !p.inconnu),
      d = d0 || M.today,
      v = b.r2(b.sum(L, (p) => gain(M, p, d))),
      a = b.r2(b.sum(L, (p) => gain(M, p, d) * p.cert));
    return {n: L.filter((p) => gain(M, p, d) > 0).length, v, attendu: a, minutes: minutesDe(L)};
  }
  function minutesDe(L) {
    const vus = {};
    let m = 0;
    L.forEach((p) =>
      p.E.L.forEach((s) => {
        if (s.fait || s.auto) return;
        if (s.acte) {
          if (vus[s.acte]) return;
          vus[s.acte] = 1;
        }
        m += s.min * (s.type === 'carte' ? s.fois - s.n : 1);
      })
    );
    return m;
  }
  const meilleure = (M) =>
    liste(M).find((p) => p.active && !p.inconnu && p.gain > 0 && p.E.prochaine && p.E.prochaine.prevu <= M.today) || null;
  function compteur(M) {
    // l'argent vraiment touché : d'abord ce que je vois sur ton compte, ensuite ce que tu m'as dit
    const b = B(),
      L = liste(M)
        .filter((p) => p.vu || p.dit)
        .map((p) => (p.vu ? {p, v: p.vu.v, date: p.vu.date, type: 'vu'} : {p, v: p.dit.v, date: p.dit.date, type: 'dit'}));
    const vu = b.r2(
        b.sum(
          L.filter((x) => x.type === 'vu'),
          (x) => x.v
        )
      ),
      dit = b.r2(
        b.sum(
          L.filter((x) => x.type === 'dit'),
          (x) => x.v
        )
      );
    return {vu, dit, total: b.r2(vu + dit), L};
  }

  /* ---------- appeler au bon moment ---------- */
  function paques(y) {
    const a = y % 19,
      c = Math.floor(y / 100),
      d = y % 100,
      e = Math.floor(c / 4),
      f = c % 4,
      g = Math.floor((8 * c + 13) / 25),
      h = (19 * a + c - e - g + 15) % 30,
      i = Math.floor(d / 4),
      k = d % 4,
      l = (32 + 2 * f + 2 * i - h - k) % 7,
      m = Math.floor((a + 11 * h + 19 * l) / 433),
      mo = Math.floor((h + l - 7 * m + 90) / 25),
      j = (h + l - 7 * m + 33 * mo + 19) % 32;
    return y + '-' + String(mo).padStart(2, '0') + '-' + String(j).padStart(2, '0');
  }
  const FERIES = {}; // les jours fériés d'une année, calculés une fois
  function ferie(d) {
    const y = d.slice(0, 4),
      b = B();
    if (!FERIES[y]) {
      const p = paques(+y),
        L = (FERIES[y] = {});
      ['01-01', '05-01', '05-08', '07-14', '08-15', '11-01', '11-11', '12-25'].forEach((x) => {
        L[y + '-' + x] = 1;
      });
      [1, 39, 50].forEach((k) => {
        L[b.addDays(p, k)] = 1;
      });
    }
    return !!FERIES[y][d];
  }
  const chome = (d) => ferie(d) || B().wd(d) === 0; // un standard sans horaires connus : jamais le dimanche ni un jour férié
  const FORMATS = {},
    DECALAGES = {};
  function decalage(t, tz) {
    // l'écart entre l'heure de là-bas et l'heure universelle ; il ne change qu'à une heure pile, donc une mesure par heure suffit
    const k = tz + Math.floor(t / 36e5);
    if (DECALAGES[k] !== undefined) return DECALAGES[k];
    const f =
        FORMATS[tz] ||
        (FORMATS[tz] = new Intl.DateTimeFormat('en-GB', {
          timeZone: tz,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        })),
      q = {};
    f.formatToParts(new Date(t)).forEach((x) => {
      q[x.type] = +x.value;
    });
    return (DECALAGES[k] = Date.UTC(q.year, q.month - 1, q.day, q.hour % 24, q.minute) - Math.floor(t / 6e4) * 6e4);
  }
  function heureA(t, tz) {
    try {
      const x = new Date(t + decalage(t, tz)).toISOString();
      return {d: x.slice(0, 10), h: x.slice(11, 16)};
    } catch (e) {
      return null;
    }
  }
  function ouvertA(H, t) {
    const ici = B().TZ || 'America/Guadeloupe',
      q = heureA(t, H.tz || ici);
    if (!q || (H.tz !== ici && ferie(q.d))) return false;
    const j = new Date(q.d + 'T12:00:00Z').getUTCDay() || 7;
    return H.plages.some((p) => p.j.indexOf(j) >= 0 && q.h >= p.de && q.h < p.a);
  }
  function horaires(H, t0) {
    // ouvert maintenant ? sinon, quand ? les heures sont rendues à l'heure de Guadeloupe
    if (!H || !H.plages) return null;
    const t = t0 || Date.now(),
      ici = B().TZ || 'America/Guadeloupe',
      pas = 15 * 6e4;
    const ouvert = (x) => ouvertA(H, x);
    const t1 = Math.floor(t / pas) * pas,
      bout = (x0, etat) => {
        for (let k = 1; k < 4 * 24 * 6; k++) if (ouvert(x0 + k * pas) !== etat) return x0 + k * pas;
        return null;
      },
      o = ouvert(t);
    const f = o ? bout(t1, true) : null,
      de = o ? null : bout(t1, false),
      a = de ? bout(de, true) : null,
      L = (x) => heureA(x, ici);
    return {ouvert: o, jusque: f ? L(f) : null, ouvre: de ? L(de) : null, ferme: a ? L(a) : null};
  }

  /* ---------- le plan d'attaque : que faire avec tant de minutes ? ---------- */
  const URGENT = 21; // une date limite à moins de trois semaines passe devant
  function attaque(M, minutes, t0) {
    const b = B(),
      t = t0 || Date.now(),
      C = [];
    let reste = minutes,
      plusTot = null;
    liste(M)
      .filter((p) => p.active)
      .forEach((p) => {
        const L = [];
        let k = p.E.L.findIndex((x) => !x.fait),
          ferme = null;
        while (k >= 0 && k < p.E.L.length) {
          const x = p.E.L[k];
          if (x.fait || (x.conseil && !x.fait)) {
            k++;
            continue;
          }
          if (x.auto || x.prevu > M.today || x.min <= 0) break;
          const h = x.horaires ? horaires(x.horaires, t) : null;
          if (h && !h.ouvert) {
            ferme = h;
            break;
          }
          if (!h && x.type === 'appel' && chome(M.today)) break;
          L.push(x);
          if (x.fois > 1) break;
          k++;
        }
        if (!L.length) {
          if (ferme && (!plusTot || ferme.ouvre.d + ferme.ouvre.h < plusTot.h.ouvre.d + plusTot.h.ouvre.h)) plusTot = {p, h: ferme};
          return;
        }
        const min = Math.max(1, p.E.minutes),
          lim =
            [finOffre(p)]
              .concat(L.map((x) => x.limite))
              .filter(Boolean)
              .sort()[0] || null;
        C.push({p, L, dens: p.attendu / min, urgent: !!lim && b.diffDays(M.today, lim) <= URGENT, lim});
      });
    C.sort((x, y) => y.urgent - x.urgent || y.dens - x.dens || x.p.inconnu - y.p.inconnu || x.p.id.localeCompare(y.p.id));
    const R = [],
      actes = {};
    C.forEach((c) => {
      const pris = [];
      for (const s of c.L) {
        const deja = s.acte && actes[s.acte];
        if (deja) {
          if (deja.p !== c.p) deja.avec.push({p: c.p, s});
          continue;
        }
        if (s.min > reste) break;
        reste -= s.min;
        const x = {p: c.p, s, min: s.min, avec: []};
        if (s.acte) actes[s.acte] = x;
        pris.push(x);
      }
      if (pris.length) R.push(Object.assign({}, c, {L: pris, min: b.sum(pris, (x) => x.min)}));
    });
    return {R, pris: minutes - reste, reste, attendu: b.r2(b.sum(R, (c) => c.dens * c.min)), attente: C.length - R.length, ferme: plusTot};
  }
  // ton agenda : tant de minutes par jour, chaque étape à son premier jour possible, les dates limites d'abord
  function agenda(M, minutes, jusque, t0) {
    const b = B(),
      F = jusque || b.addDays(M.today, 150),
      t = t0 || Date.now(),
      P = liste(M).filter((p) => p.active || p.statut === 'attente'),
      J = {},
      fait = {},
      rates = [],
      mises = [],
      T = memo.T;
    let der = M.today,
      banque = 0,
      occ = '';
    const noter = (d, p, s, k, avec) => {
        (J[d] || (J[d] = {d, S: [], min: 0})).S.push({p, s, k: k || 0, avec: avec || []});
        if (!k) J[d].min += s.min;
      },
      cl = (p, s) => p.id + ':' + s.id,
      reste = (p) => p.E.L.filter((s) => !s.fait && !s.auto && !fait[cl(p, s)]);
    const poser = (d, p, s) => {
      const avec = [];
      fait[cl(p, s)] = d;
      if (s.acte)
        P.forEach((q) => {
          if (q === p || !q.active) return;
          const x = reste(q)[0];
          if (x && x.acte === s.acte && dispo(q, x) <= d) {
            fait[cl(q, x)] = d;
            avec.push(q);
          }
        });
      if (s.rythme === 'mois') {
        for (let k = 0; k < s.fois - s.n; k++) {
          const e = b.addDays(d, 30 * k);
          if (e <= F) noter(e, p, s, s.n + k + 1);
        }
      } else {
        noter(d, p, s, 0, avec);
        if (d > der) der = d;
      }
      if (s.mise) {
        occ = b.addDays(d, SEJOUR);
        const f = fenetre(M, T, d, d, b.n(s.mise), SEJOUR, MARGE);
        mises.push({p, s, date: d, retour: occ, somme: b.n(s.mise), sur: f.sur, bas: f.bas});
      }
    };
    const dispo = (p, s) => {
      const i = p.E.L.indexOf(s),
        av = s.apres
          ? p.E.L.find((x) => x.id === s.apres)
          : p.E.L.slice(0, i)
              .reverse()
              .find((x) => !x.auto),
        f = av && (av.fait || fait[cl(p, av)]);
      const q = [s.prevu, f ? b.addDays(f, b.n(s.delai) || 0) : null, s.mise ? occ : null].filter(Boolean).sort().pop();
      return s.mise && T ? fenetre(M, T, q, s.butoir && s.butoir > q ? s.butoir : b.addDays(q, 60), b.n(s.mise), SEJOUR, MARGE).date : q;
    };
    const tenir = (p, s) =>
        [p.statut === 'faire' && !p.E.L.some((x) => fait[cl(p, x)]) ? p.fin : null, s.butoir].filter(Boolean).sort()[0] || null,
      ouvertLe = (s, d) => {
        if (!s.horaires) return !(s.type === 'appel' && chome(d));
        if (!s.horaires.plages) return false;
        const j0 = Date.parse(d + 'T00:30:00Z');
        for (let h = 4; h < 28; h++) if (ouvertA(s.horaires, j0 + h * 36e5)) return true;
        return false;
      };
    // aujourd'hui, c'est exactement le plan d'attaque
    attaque(M, minutes, t).R.forEach((c) =>
      c.L.forEach((x) => {
        if (!fait[cl(x.p, x.s)]) poser(M.today, x.p, x.s);
      })
    );
    for (let k = 1; k <= b.diffDays(M.today, F); k++) {
      const d = b.addDays(M.today, k);
      banque = Math.min(Math.max(minutes, 60), banque + minutes);
      let encore = true,
        garde = 60;
      while (encore && garde--) {
        encore = false;
        const C = P.map((p) => {
          const s = reste(p)[0];
          if (!s || dispo(p, s) > d) return null;
          const l = tenir(p, s);
          if (l && l < d) {
            if (p.fin === l && rates.indexOf(p) < 0) rates.push(p);
            return p.fin === l ? null : {p, s, l: null, u: false};
          }
          return ouvertLe(s, d) ? {p, s, l, u: !!l && b.diffDays(d, l) <= URGENT} : null;
        })
          .filter(Boolean)
          .sort(
            (x, y) =>
              y.u - x.u ||
              (x.u && y.u ? (x.l < y.l ? -1 : x.l > y.l ? 1 : 0) : 0) ||
              y.p.parHeure - x.p.parHeure ||
              x.p.inconnu - y.p.inconnu ||
              x.p.id.localeCompare(y.p.id)
          );
        for (const c of C) {
          const long = c.s.rythme === 'mois' ? 0 : c.s.min;
          if (long <= banque) {
            banque -= long;
            poser(d, c.p, c.s);
            encore = true;
            break;
          }
          if (c.u) break;
        }
      } // une étape pressée trop longue pour aujourd'hui garde ses minutes pour demain
      if (!P.some((p) => reste(p).length)) break;
      if (banque > minutes && !Object.keys(J).length) banque = minutes;
    }
    P.forEach((p) => {
      if (
        p.statut === 'faire' &&
        p.fin &&
        p.fin <= F &&
        p.fin >= M.today &&
        !p.E.L.some((x) => x.fait || fait[cl(p, x)]) &&
        rates.indexOf(p) < 0
      )
        rates.push(p);
    });
    return {
      J: Object.keys(J)
        .sort()
        .map((d) => J[d]),
      fin: der,
      rates,
      mises,
      reste: b.sum(P, (p) => reste(p).length),
      debut: (p) => {
        const L = p.E.L.map((s) => s.fait || fait[cl(p, s)])
          .filter(Boolean)
          .sort();
        return L[0] || null;
      },
      dernier: (p) => {
        const L = p.E.L.filter((s) => s.rythme !== 'mois')
          .map((s) => s.fait || fait[cl(p, s)])
          .filter(Boolean)
          .sort();
        return L[L.length - 1] || null;
      }
    };
  }
  function campagne(M, T, jusque) {
    // toutes les étapes à venir, chacune à sa date : ce que tu fais, et l'argent attendu
    const b = B(),
      F = jusque || b.addDays(M.today, 150),
      R = [];
    liste(M, T)
      .filter((p) => p.active || p.statut === 'attente')
      .forEach((p) =>
        p.E.L.forEach((s) => {
          if (s.fait) return;
          if (s.rythme === 'mois' && s.fois - s.n > 1) {
            for (let k = 0; k < s.fois - s.n; k++) {
              const d = b.addDays(s.prevu, 30 * k);
              if (d <= F) R.push({date: d, p, s, k: s.n + k + 1});
            }
            return;
          }
          if (s.prevu <= F) R.push({date: s.prevu, p, s, k: 0});
        })
      );
    return R.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0) || x.s.auto - y.s.auto || y.p.parHeure - x.p.parHeure);
  }
  // ce que la campagne rapporte, mois par mois, en tenant compte des chances ; depuis = le jour où tu t'y mets
  function courbe(M, depuis) {
    const b = B(),
      L = liste(M).filter((p) => p.active && !p.inconnu),
      R = [];
    let m = M.cur,
      cumul = 0;
    const d0 = depuis || M.today,
      fin = b.addDays(M.today, AN);
    for (let k = 0; k < 13; k++) {
      let v = 0;
      const D = [];
      L.forEach((p) => {
        const v0 = v;
        if (finOffre(p) && d0 > p.fin) return;
        const du = [p.gainDu, d0].filter(Boolean).sort().pop();
        if (p.mois) {
          const x = b.mdate(m, +du.slice(8, 10));
          if (x >= du && x < fin) v += p.mois * p.cert;
        }
        if (p.unique) {
          const u = datePrime(M, p, d0);
          if (u.slice(0, 7) === m || (k === 0 && u.slice(0, 7) < m)) v += p.unique * p.cert;
        }
        if (v !== v0) D.push({p, v: b.r2(v - v0)});
      });
      cumul += v;
      R.push({m, v: b.r2(v), cumul: b.r2(cumul), L: D.sort((x, y) => y.v - x.v)});
      m = b.nextM(m);
    }
    return R;
  }
  function datePrime(M, p, d0) {
    // le jour où une prime unique est attendue
    const b = B(),
      r = p.E.L.find((s) => s.auto && s.attendu),
      base = r ? r.prevu : p.gainDu || b.addDays(M.today, 30),
      dec = d0 && d0 > M.today ? b.diffDays(M.today, d0) : 0;
    return p.gainDu && !p.mois && !r ? p.gainDu : b.addDays(base, dec);
  }

  /* ---------- lettres ---------- */
  function lettre(M, id, p) {
    const c = (p && p.etat && p.etat.c) || {},
      L = (p ? p.lettres : [].concat(...liste(M).map((x) => x.lettres))).filter((x) => x.id === id);
    const bon = L.find((x) => !x.si || (x.si.choix ? c[x.si.etape] === x.si.choix : c[x.si.etape] !== x.si.sauf)) || L[0];
    if (bon) return bon;
    const A = window.BUDGET_PLUS_API;
    return A ? A.lettres(M).find((x) => x.id === id) || null : null;
  }
  function relance(l, quand) {
    return {
      objet: 'Relance : ' + l.objet,
      corps:
        'Bonjour,\n\nJe me permets de revenir vers vous au sujet de mon message' +
        (quand ? ' du ' + jma(quand) : '') +
        ", resté sans réponse. Je vous le remets ci-dessous.\n\nMerci d'avance.\n\n[Ton prénom et ton nom]\n\n---\n\n" +
        l.corps
    };
  }

  window.PISTES = {
    GROUPES,
    liste,
    trouver,
    filet,
    commencee,
    limite,
    gain,
    calcul,
    versements,
    total,
    compteur,
    attaque,
    agenda,
    campagne,
    courbe,
    datePrime,
    horaires,
    ferie,
    fenetre,
    lettre,
    relance,
    noter,
    etats,
    tour: () => memo.tour || [],
    cocher,
    decocher,
    chiffrer,
    meilleure,
    minutesDe,
    cle,
    estPiste,
    ecartees,
    dossier,
    papier,
    repondre,
    PAPIERS,
    COURTS,
    MARGE,
    SEJOUR,
    URGENT,
    norm,
    auMilieu
  };
})();
