'use strict';
/* Tes contrats et ce qui doit tomber, demandés par leur nom : « combien coûte mon assurance », « quand passe mon forfait », « mon loyer », « le voyage ».
   Un contrat qui n'a pas encore commencé n'a aucune opération : sans ce module, la page répondait « aucune dépense ».
   Tout vient de tes enveloppes fixes, du calendrier (temps.js) et de tes opérations ; rien n'est supposé. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    B = () => window.BUDGET,
    P = (v, o) => NEO.prix(v, o),
    P0 = (v) => NEO.prix(v, {rond: 1});
  if (!NEO || !C) return;
  const e = (s) => B().esc(s),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------- les contrats, un par nom ---------- */
  // mots trop vagues pour désigner un contrat : ils comptent s'ils accompagnent un mot précis, jamais seuls
  const VAGUES = new Set('auto voiture music max premier premiere prelevement solde part cotisation formule mois paiement'.split(' '));
  const AUTRES = {loyer: ['appart', 'appartement', 'logement'], telephone: ['mobile', 'portable'], auto: ['voiture']};
  const nu = (t) =>
    String(t || '')
      .replace(/\s*\([^)]*\)/g, ' ')
      .replace(/\s{2,}/g, ' ');
  const motsDe = (t) =>
    C.norm(t)
      .trim()
      .split(' ')
      .filter((w) => w.length > 2 && !/^(ta|ton|tes|les|des|une|avec|pour|\d+)$/.test(w));
  let garde = null;
  function liste() {
    const M = NEO.M,
      T = NEO.T,
      b = B();
    if (garde && garde.M === M && garde.T === T) return garde.V;
    const V = [];
    (M.D.enveloppes || [])
      .filter((x) => x.type === 'fixe' && b.n(x.budget) > 0 && x.categorie !== 'Frais bancaires')
      .forEach((x) => {
        const mots = new Set(motsDe(x.categorie)),
          ops = M.ops.filter((o) => o.cat === x.categorie && b.n(o.montant) < 0),
          // le premier prélèvement est pour ce mois-ci, mais pas encore là : ce contrat n'a pas commencé
          premier = x.debut && x.jour && !ops.length ? x.debut + '-' + String(x.jour).padStart(2, '0') : '',
          // ce que prennent ses derniers prélèvements, comme dans tes prévisions ; l'enveloppe quand je n'en connais aucun
          pris = b.r2(
            b.sum(
              (M.rec || []).filter((r) => r.cat === x.categorie),
              (r) => r.montant
            )
          );
        Object.keys(AUTRES).forEach((k) => {
          if (mots.has(k)) AUTRES[k].forEach((w) => mots.add(w));
        });
        if (mots.has('telephone') && !mots.has('assurance')) mots.add('forfait');
        V.push({
          id: 'f:' + x.categorie,
          nom: x.categorie,
          cat: x.categorie,
          mots,
          montant: pris || b.n(x.budget),
          jour: x.jour,
          des: x.debut && (x.debut > M.cur || premier > M.today) ? x.debut : null,
          note: x.note || '',
          ops,
          dates: [],
          mensuel: true
        });
      });
    for (let i = T.auj + 1; i < Math.min(T.N, T.auj + 400); i++)
      (T.obl[i] || []).forEach((o) => {
        if (o.type === 'paye' || o.type === 'dette') return;
        const m = motsDe(nu(o.label)),
          titre = nu(o.label).trim(),
          f =
            V.find((x) => x.titre === titre) ||
            V.find(
              (x) =>
                x.mensuel &&
                (x.cat === o.cat ||
                  (m.length > 1 && m.every((w) => x.mots.has(w) || VAGUES.has(w)) && m.some((w) => x.mots.has(w) && !VAGUES.has(w))))
            );
        const d = Object.assign({}, o, {date: T.date(i)});
        if (f) {
          f.dates.push(d);
          return;
        }
        const mots = new Set(m),
          fort = m.filter((w) => !VAGUES.has(w));
        if (!fort.length) return;
        const ops = NEO.base(M).L.filter((x) => x.v < 0 && !/^epargne/.test(x.k) && fort.some((w) => x.txt.includes(' ' + w))),
          detail = String(o.label).match(/\(([^)]*€[^)]*)\)/);
        V.push({
          id: 'e:' + o.label + d.date,
          nom:
            maj(
              nu(o.label)
                .split(/\s+·\s+/)[0]
                .split(/\s+/)
                .filter((w) => fort.includes(C.norm(w).trim()))
                .join(' ')
            ) || maj(fort.join(' ')),
          titre,
          cat: o.cat,
          jour: +d.date.slice(8),
          mots,
          montant: Math.abs(b.n(o.montant)),
          note: detail ? detail[1] : '',
          ops: ops.map((x) => x.o),
          dates: [d],
          mensuel: false
        });
      });
    V.forEach((x) => {
      if (!x.mensuel && x.dates.length > 2) {
        x.mensuel = true;
        x.des = null;
        x.nom = x.titre;
      }
    }); // ce qui revient chaque mois est un contrat, même sans enveloppe à lui
    garde = {M, T, V};
    return V;
  }

  // ce que tu paies n'a pas toujours lieu le jour où tu le paies : un voyage, un spectacle. Sa date est écrite à côté de la somme (champ « evenement »)
  function evenements() {
    return (NEO.M.D.echeances || [])
      .filter((x) => x.evenement && /^\d{4}-\d\d-\d\d/.test(String(x.evenement.date)) && x.statut !== 'annulé')
      .map((x) => ({
        e: x,
        date: String(x.evenement.date).slice(0, 10),
        nom: String(x.evenement.nom || nu(x.objet)).trim(),
        note: String(x.evenement.note || '').trim(),
        mots: new Set(motsDe([nu(x.objet), x.beneficiaire, x.evenement.nom].join(' ')).filter((w) => !VAGUES.has(w)))
      }))
      .sort((p, q) => (p.date < q.date ? -1 : 1));
  }

  /* ---------- la question ---------- */
  const PETITS = new Set(
    (
      'mon ma mes ton ta le la les l de du des d un une et est ce que qu c ca cela me m te t je j tu il elle on nous vous a au aux pour en par mois an annee chaque tous toute moi toi exactement ' +
      'quel quelle quels quelles quoi y s si va vais vont dis donc alors suis es chez avec'
    ).split(' ')
  );
  const VERBES = new Set(
    (
      'combien coute coutent coutera couteront couter cout prix tarif paie paye payer paierai payerai paiera depense quand passe passera passent preleve prelevee preleves prelevement prelever ' +
      'tombe tombera commence commencera commencer demarre debute debut montant mensualite mensuel facture abonnement contrat engage engagee engagement fin finit fini termine arrete arreter jusqu date revient revienne reviendra doit dois sera jour ' +
      'reste restent restant rester regler encore'
    ).split(' ')
  );
  const un = (w) => (w.length > 4 ? w.replace(/[sx]$/, '') : w); // « mes assurances » parle de tes contrats d'assurance
  function trouver(s) {
    // les contrats dont le nom colle le mieux à la question
    const W = s.trim().split(' '),
      L = liste()
        .map((x) => {
          const m = W.filter((w) => x.mots.has(w) || x.mots.has(un(w)));
          return {x, n: m.length, fort: m.some((w) => !VAGUES.has(w) && !VAGUES.has(un(w))), m};
        })
        .filter((y) => y.fort),
      mx = Math.max(0, ...L.map((y) => y.n));
    return {W, L: L.filter((y) => y.n === mx)};
  }
  // les contrats que la phrase nomme, quand elle ne dit rien d'autre (« mon loyer en juin », sans sa date)
  function nommes(s) {
    if (!NEO.T) return [];
    const {W, L} = trouver(s),
      pris = new Set([].concat(...L.map((y) => y.m)));
    return L.length &&
      W.every(
        (w) =>
          w === '¤' ||
          pris.has(w) ||
          PETITS.has(w) ||
          VERBES.has(w) ||
          /^(?:prochaine?s?|paiements?|versements?|echeances?|reglements?)$/.test(w)
      )
      ? L.map((y) => y.x)
      : [];
  }
  const cadre = (o) =>
    Object.assign(
      {
        m: 'contrats',
        per: [],
        ents: [],
        mots: [],
        ignores: [],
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
  // « c'est quand le voyage ? », « je pars quand ? », « dans combien de temps ? » : le jour lui-même, pas celui du paiement
  const PARS = /^(?:pars|part|partons|partez|depart|partir|embarque\w*|decolle\w*|voyage|vacances)$/,
    DU_JOUR = /^(?:jours?|temps|semaines?|dodos?|sera|aura|lieu|partira|faut|attendre|encore|dans|avant|jusqu|ca|y|il|reste)$/;
  function leJourMeme(s0, q) {
    if (!/ (?:quand|date|dans combien|combien de (?:temps|jours|semaines|dodos)|quel jour) /.test(s0)) return null;
    if (/ (?:pay\w*|regl\w*|solde|prelev\w*|depens\w*|cout\w*|rembours\w*|rend\w*) /.test(s0)) return null;
    // (la rentrée n'a pas de date sûre : je ne l'invente pas)
    const fete =
      NEO.plusTard && / (?:quand|dans combien|combien de (?:temps|jours|semaines|dodos)) /.test(s0) ? NEO.plusTard.date(C.norm(q)) : null;
    if (
      fete &&
      fete.le.fete &&
      !/rentr/.test(fete.le.nom) &&
      fete.s
        .trim()
        .split(' ')
        .every((w) => PETITS.has(w) || VERBES.has(w) || DU_JOUR.test(w) || w === 'mon')
    ) {
      // on achète pour le réveillon, mais le jour de l'An, c'est le 1er janvier
      const y = NEO.M.today,
        an = / (?:nouvel an|jour de l an) /.test(s0) ? {b: y.slice(5) === '01-01' ? y : +y.slice(0, 4) + 1 + '-01-01'} : {};
      return cadre({q, s0, ids: [], jourj: 'fete', le: Object.assign({}, fete.le, an)});
    }
    const W = s0.trim().split(' '),
      E = evenements(),
      L = E.filter((x) => W.some((w) => x.mots.has(w) || x.mots.has(un(w)))),
      sien = (x, w) => x.mots.has(w) || x.mots.has(un(w));
    let R = L;
    if (!R.length && W.some((w) => /^(?:pars|part|partons|depart|partir|embarqu\w*|vacances|voyage)$/.test(w))) {
      // « on part quand ? » : le prochain départ, s'il y en a un d'écrit
      R = E.filter((x) => x.date >= NEO.M.today);
      if (!R.length && W.every((w) => PETITS.has(w) || VERBES.has(w) || PARS.test(w) || DU_JOUR.test(w)))
        return cadre({q, s0, ids: [], jourj: 'aucun'});
    }
    if (!R.length || !W.every((w) => PETITS.has(w) || VERBES.has(w) || PARS.test(w) || DU_JOUR.test(w) || sien(R[0], w))) return null;
    return cadre({q, s0, ids: [], jourj: R[0].e.id});
  }
  // « le voyage », « le voyage en janvier », « combien il me faut pour le voyage ? » : tout est payé et il n'a pas encore eu lieu,
  // ce qui compte maintenant, c'est son jour
  const RESTE_A = /^(?:combien|faut|faudra|faudrait|reste|restera|encore|payer|prevoir|besoin|budget|argent|sous|partir|manque)$/;
  function bientot(s0, q) {
    const Z = C.periodes(s0, NEO.M, true),
      p = Z.P.length === 1 && !Z.P[0].tout ? Z.P[0] : null,
      W = (p ? Z.s.replace(/¤/g, ' ') : s0).trim().split(/ +/),
      x = evenements().find(
        (y) =>
          y.e.statut === 'payé' &&
          y.date >= NEO.M.today &&
          (!p || (p.a <= y.date && y.date <= p.b)) &&
          W.some((w) => y.mots.has(w)) &&
          W.every((w) => y.mots.has(w) || PETITS.has(w) || RESTE_A.test(w))
      );
    return x ? cadre({q, s0, ids: [], jourj: x.e.id}) : null;
  }
  // « prix de Claude Max » : la question que dehors.js sait lire pour ce contrat, si je suis son prix public
  function prixDehors(x) {
    const q = ' prix de ' + C.norm(nu(x.nom)).trim() + ' ';
    return NEO.dehors && NEO.dehors.mesureDe && NEO.dehors.mesureDe(q) ? q : '';
  }
  // « … a augmenté ? », « … a changé de prix ? » : l'histoire du prix ; « … c'est trop cher ? » : ce que tu paies, et ce qui existe pour moins
  const BOUGE =
      / (?:change|changes|changee|changees|changent|augment(?!er)\w*|baisse|baisses|baissee|baissent|bouge|bouges|bougent|diminue|diminues|diminuent|hausse) | (?:plus|moins) chere?s? /,
    CHER =
      / (?:trop|si|tres|vraiment|assez|un peu) chere?s? | (?:c est|est|sont) (?:\w+ )?(?:chere?s?|normale?s?|raisonnables?|trop) | (?:coute|coutent|revient) (?:trop )?chere?s? | autant /,
    // « … va augmenter ? », « quand est-ce que … baisse ? » : l'avenir. Je dis ce qui est écrit, je ne devine pas
    VA =
      / (?:va|vont|vais|devrait|devraient|risque|risquent|peut|peuvent) (?:bientot |encore |de |pas )*(?:augmenter|baisser|changer|monter|bouger|diminuer|descendre|couter (?:plus|moins)(?: cher)?) /,
    QUAND_B = /^ (?:\S+ ){0,3}quand .*(?: (?:augmente|baisse|change|monte|diminue) | moins cher )/,
    BAS = / (?:baisse\w*|diminue\w*|descendre|moins(?: chere?)?) /,
    TOUS = / (?:abonnements|abos|prelevements|contrats|forfaits|charges|factures) /,
    EN_PLUS = new Set(
      'va vont vais devrait devraient risque risquent peut peuvent bientot encore de pas quand augmenter baisser changer monter monte bouger diminuer descendre couter paierai payerai paierais change changes changee changees changent augmente augmentes augmentee augmentees augmentent augmentation baisse baisses baissee baissent bouge bouges bougent diminue diminues diminuent hausse plus moins cher chere chers cheres avant tres trop vraiment normal normale normales raisonnable euros recemment dernierement depuis quand pourquoi beaucoup encore toujours autant assez peu tel telle recent recente dernier derniere derniers dernieres mois temps lequel lesquels laquelle lesquelles ont sont avait avaient etait etaient deja soit truc trucs eu'.split(
        ' '
      )
    );
  function lire(s0, q, prec) {
    if (!NEO.T || /d[ée]pens/i.test(q || '')) return null; // « combien je dépense chez … » parle de l'historique
    if (/ si (?:je|j|on) /.test(s0)) return null; // « si j'arrête… » est une supposition (etsi.js)
    const jj = leJourMeme(s0, q);
    if (jj) return jj;
    const bt = !(prec && / (?:et|ou) /.test(s0.slice(0, 4))) && bientot(s0, q);
    if (bt) return bt;
    // « si mon loyer augmente de tant » se simule (etsi.js) ; sans montant, je dis ce que pèse une hausse
    const hyp = / si (?:mon|ma|mes|le|la|l|les|ils?|elles?|ca|c|un|une) .*/.exec(s0) || /^ (?:et |mais |alors )?si .*/.exec(s0);
    if (hyp && BOUGE.test(hyp[0])) {
      const {W, L} = trouver(s0),
        pris = new Set([].concat(...L.map((y) => y.m)));
      return !/\d/.test(s0) &&
        L.some((y) => y.x.mensuel) &&
        W.every((w) => pris.has(w) || w === 'si' || PETITS.has(w) || VERBES.has(w) || EN_PLUS.has(w))
        ? cadre({
            q,
            s0,
            ids: L.filter((y) => y.x.mensuel).map((y) => y.x.id),
            ton: 'hausse',
            sens: / (?:baiss|diminu)\w* /.test(s0) ? 'moins' : 'plus'
          })
        : null;
    }
    const ton = VA.test(s0) || QUAND_B.test(s0) ? 'avenir' : BOUGE.test(s0) ? 'tarif' : CHER.test(s0) ? 'cher' : null;
    if (ton && !/ (?:qui|quoi|ouu|comment) /.test(s0)) {
      const {W, L} = trouver(s0),
        pris = new Set([].concat(...L.map((y) => y.m)));
      if (L.length && W.every((w) => pris.has(w) || PETITS.has(w) || VERBES.has(w) || EN_PLUS.has(w) || /^\d/.test(w))) {
        const px = s0.match(/ (\d+(?:\.\d+)?) euros /);
        return cadre({q, s0, ids: L.map((y) => y.x.id), ton, prix: px ? +px[1] : null});
      }
      // « quels abonnements ont augmenté ? », « quel prix a changé ? » : tous, un par un
      if (
        /^(?:tarif|avenir)$/.test(ton) &&
        !L.length &&
        (TOUS.test(s0) || / quels? prix (?:a|ont) /.test(s0)) &&
        W.every(
          (w) =>
            PETITS.has(w) ||
            VERBES.has(w) ||
            EN_PLUS.has(w) ||
            /^(?:abonnements|abos|prelevements|contrats|forfaits|charges|factures|prix|lesquels|recurrents|mensuels|reguliers|fixes)$/.test(
              w
            )
        )
      )
        return cadre({q, s0, ids: [], ton, tous: true});
      // « mes abonnements, c'est trop ? » : combien ils pèsent, et lesquels se discutent
      if (
        ton === 'cher' &&
        !L.length &&
        NEO.etat &&
        / (?:abonnements|abos) /.test(s0) &&
        W.every((w) => PETITS.has(w) || VERBES.has(w) || EN_PLUS.has(w) || /^(?:abonnements|abos)$/.test(w))
      )
        return NEO.etat.outils.vers({q, s0}, 'moins', {abos: true});
    }
    let s = s0;
    const suite = prec && prec.m === 'contrats' && /^ (?:et|ou) /.test(s0);
    if (suite) s = s0.replace(/^ (?:et|ou) /, ' ');
    const {W, L} = trouver(s);
    if (!L.length) return null;
    const pris = new Set([].concat(...L.map((y) => y.m))),
      reste = W.filter((w) => !pris.has(w)),
      verbe = reste.some((w) => VERBES.has(w)) || / par (?:mois|an) /.test(s + ' ');
    if (!reste.every((w) => PETITS.has(w) || VERBES.has(w))) return null; // un seul mot inconnu, et ce n'est pas cette question-là
    // « le prix de Claude Max » : le prix public, quand je le suis dehors (dehors.js) ; « combien coûte » : ce que tu paies
    if (/ (?:prix|tarif) /.test(s) && !/ (?:mon|ma|mes|combien) /.test(s) && L.some((y) => prixDehors(y.x))) return null;
    // un nom d'entreprise tout seul garde son historique ; un contrat pas commencé n'en a pas ; « mon loyer », « j'ai une assurance ? » parlent du contrat
    if (
      !verbe &&
      !suite &&
      !/ (?:mon|ma|mes|j ai (?:bien |encore |deja )?(?:une?|des)) /.test(s) &&
      !L.some((y) => y.x.des || !y.x.mensuel || !y.x.ops.length)
    )
      return null;
    return cadre({q, s0, ids: L.map((y) => y.x.id)});
  }
  // une question d'avis sur un contrat (« est-ce que je dois changer d'assurance ») : les faits d'abord, l'avis ensuite
  function secours(s0, q) {
    if (!NEO.T || C.periodes(s0, NEO.M, false).P.length) return null;
    const {L} = trouver(s0);
    return L.length ? cadre({q, s0, ids: L.map((y) => y.x.id), large: true}) : null;
  }

  // « est-ce que je dois changer d'assurance » : le nom du contrat ne se lit pas comme une enseigne. « Pourquoi » demande plutôt l'histoire des paiements
  const avis = (s0, q) =>
    C.AVIS.test(s0) && !/\b(pourquoi|explique\w*)\b/.test(s0) && !/d[ée]pens/i.test(q || '') ? secours(s0, q) : null;

  /* ---------- la réponse ---------- */
  const jourDe = (d) => {
    const b = B();
    return b.fj(d) + (d.slice(0, 4) !== NEO.M.today.slice(0, 4) ? ' ' + d.slice(0, 4) : '');
  };
  const REGLE_AN = "La règle : après un an, une assurance s'arrête à tout moment.";
  const des = (x) =>
    !x.des ? '' : x.jour ? 'à partir du ' + jourDe(x.des + '-' + String(x.jour).padStart(2, '0')) : 'à partir ' + B().deM(x.des);
  const paye = (x) => B().sum(x.ops, (o) => -B().n(o.montant));
  // la fin d'engagement écrite dans la note du contrat (« Engagé jusqu'au 1er mars 2030 »)
  const engageDe = (x) => {
      const p =
        /engag[ée]/i.test(x.note || '') &&
        C.periodes(C.norm(String(x.note)).replace(/ jusqu (?:au|a|aux) /, ' le '), NEO.M, true).P.find((y) => y.jour);
      return p ? p.a : null;
    },
    finDe = (x) => {
      const d = engageDe(x);
      return d && d >= NEO.M.today ? d : null;
    },
    // une assurance se quitte quand on veut, sans frais, dès sa première année passée ; le premier jour où c'est libre
    libreLe = (x) => {
      if (!/^assurance/i.test(x.nom)) return null;
      const v = NEO.M.profil.voiture || {},
        d = /auto|voiture/i.test(x.nom) && v.achetee_le ? String(v.achetee_le).slice(0, 10) : x.ops.length ? x.ops[0].date : null;
      return d ? B().addDays(d, 365) : null;
    },
    // une note écrite avant la fin de l'engagement se remet au présent
    noteDe = (x) => {
      const d = engageDe(x);
      return d && d < NEO.M.today
        ? "Plus d'engagement depuis le " + jourDe(d) + ' : tu peux partir quand tu veux.'
        : x.note
          ? e(x.note).replace(/\.?$/, '.')
          : '';
    };
  function moins(c, L) {
    // une piste vérifiée pour payer moins, s'il y en a une
    if (!NEO.gains) return null;
    const x = L.find((y) => y.mensuel);
    const g = x && NEO.gains.lire(C.norm('payer moins cher ' + nu(x.nom)), 'payer moins cher ' + x.nom, null);
    return g ? ['Payer moins', g] : null;
  }
  /* ---------- le prix d'un prélèvement : depuis quand, et combien avant ---------- */
  const totalDe = (cat, m) =>
    -B().sum(
      NEO.M.ops.filter((o) => o.cat === cat && o.mois === m),
      (o) => o.montant
    );
  function prixDe(r) {
    const M = NEO.M,
      b = B(),
      L = M.ops.filter((o) => o.cat === r.cat && o.montant < 0).sort((x, y) => (x.date < y.date ? 1 : -1)),
      pres = (v) => Math.abs(v - r.montant) <= Math.max(0.03, r.montant * (r.varie ? 0.1 : 0.012)),
      G = [];
    L.forEach((o) => {
      if (pres(-o.montant) && (!G.length || b.diffDays(o.date, G[G.length - 1].date) <= 75)) G.push(o);
    });
    if (!G.length) return null;
    const d0 = G[G.length - 1].date,
      seul = M.rec.filter((x) => x.cat === r.cat).length === 1 && r.cat !== 'Frais bancaires';
    let avant = null;
    if (seul) {
      // un poste à lui tout seul : ce que le poste coûtait les trois mois d'avant
      let m = d0.slice(0, 7);
      const S = [];
      for (let k = 0; k < 3; k++) {
        m = b.prevM(m);
        if (m >= M.months[0]) S.push(Math.max(0, totalDe(r.cat, m)));
      }
      avant = S.length ? b.r2(b.median(S)) : null;
    } else {
      const p = L.find((o) => o.date < d0 && b.diffDays(o.date, d0) <= 75 && Math.abs(-o.montant - r.montant) <= r.montant * 0.35);
      avant = p ? -p.montant : null;
    }
    return {
      r,
      nom: r.libelle,
      v: -G[0].montant,
      le: G[0].date,
      d0,
      n: G.length,
      avant: avant > 0.5 ? avant : null,
      seul,
      prev: G[1] ? {v: -G[1].montant, le: G[1].date} : null,
      debut: d0 <= b.addDays(M.ops[0].date, 45)
    };
  }
  // les prélèvements dont parle la question : ceux du contrat, resserrés au nom le plus précis
  function recsDe(c, V) {
    const M = NEO.M;
    if (c.tous) return M.rec;
    const L = M.rec.filter((r) => V.some((x) => x.cat === r.cat)),
      W = new Set(
        C.norm(c.s0 || '')
          .trim()
          .split(' ')
      ),
      // son nom, sans le prix écrit dedans : un montant dans la question ne nomme aucun prélèvement
      n = (r) => motsDe(r.libelle.replace(/, celui du .*/, '').replace(/\d[\d\s,.]*(?:€|\$)?/g, ' ')).filter((w) => W.has(w)).length,
      mx = Math.max(0, ...L.map(n));
    // le nom du poste en entier : tout ce qu'il contient
    if (V.some((x) => motsDe(x.cat).length > 1 && motsDe(x.cat).every((w) => W.has(w)))) return L;
    return mx > 1 || (mx === 1 && L.length > 1) ? L.filter((r) => n(r) === mx) : L;
  }
  // une piste qui fait baisser ce prix-là, si elle vaut encore
  const PISTE = [
    [/^t[ée]l[ée]phone/i, 'free-caraibe'],
    [/^apple/i, 'apple-etudiant'],
    [/^assurance auto/i, 'assureur-bonus'],
    [/^frais bancaires/i, 'carte-seule'],
    [/^loyer/i, 'mobili-jeune']
  ];
  function pisteDe(cat) {
    const x = PISTE.find((y) => y[0].test(cat)),
      p = x && window.PISTES && window.PISTES.trouver(NEO.M, x[1]);
    return p && (p.active || p.plusTard) && !p.inconnu && p.gain > 0 ? p : null;
  }
  const versPiste = (p) => (NEO.gains ? Object.assign(cadre({q: null, s0: ''}), {m: 'piste', piste: p.id}) : null);
  const nomCourt = (t) =>
    nu(t)
      .replace(/, celui du .*/, '')
      .trim();
  const ligneTarif = (x) =>
    NEO.ligne(e(x.nom), P(x.v), {
      sous:
        (x.debut ? 'même prix depuis au moins ' + B().fml(x.d0.slice(0, 7)) : 'depuis le ' + jourDe(x.d0)) +
        (x.avant ? ' · avant : ' + (x.seul ? P0(x.avant) + ' par mois' : P(x.avant)) : ''),
      act: 'poste',
      data: ' data-c="' + e(x.r.cat) + '"'
    });
  // celui qui n'a pas commencé n'a pas d'histoire : on dit son prix et sa date
  const pasNe = (V) =>
    V.filter((x) => x.mensuel && !x.ops.length).map(
      (x) => e(nu(x.nom).trim()) + ' : ' + P(x.montant) + ' par mois' + (x.des ? ' ' + des(x) : '') + ", pas encore d'historique."
    );
  // « si mon assurance augmente » : ce que pèse chaque euro de plus, sur un mois et sur un an
  function hausse(c, V) {
    const b = B(),
      x = V.slice().sort((y, z) => z.montant - y.montant)[0],
      // un seul des prélèvements de ce poste est nommé : c'est son prix à lui
      R = recsDe(Object.assign({}, c, {tous: false}), [x]),
      seul = R.length > 0 && R.length < NEO.M.rec.filter((r) => r.cat === x.cat).length,
      prix = seul ? b.r2(b.sum(R, (r) => b.n(r.montant))) : x.montant,
      v = b.r2(prix * 0.1),
      bas = c.sens === 'moins',
      nom = seul
        ? b.etListe(Array.from(new Set(R.map((r) => r.libelle.replace(/, celui du .*/, '').replace(/\s*\d+(?:,\d+)?\s*€/g, '')))))
        : nu(x.nom),
      deja = x.des ? 'à partir ' + b.deM(x.des) : '',
      p0 = pisteDe(x.cat),
      p = p0 && p0.active ? p0 : null;
    return {
      gros: b.r2(v * 12),
      court: P0(v * 12) + (bas ? ' de moins par an' : ' de plus par an'),
      phrase:
        '<b>Chaque 10 % de ' +
        (bas ? 'moins' : 'plus') +
        ", c'est " +
        P(v) +
        ' par mois</b>, soit ' +
        P0(v * 12) +
        " sur un an. Aujourd'hui : " +
        e(nom) +
        ', ' +
        P(prix) +
        ' par mois' +
        (deja ? ' ' + deja : '') +
        '.',
      notes: [
        p && !bas && p.gain < prix * 12 ? 'Il existe moins cher : ' + e(p.nom || p.titre) + ', ' + P0(p.gain) + ' de moins sur un an.' : '',
        'Donne-moi le nouveau prix, et je te montre ce que ça change, mois par mois.'
      ],
      ops: [],
      n: 1,
      suites: [5, 10, 20]
        .map((k) => [
          (bas ? '−' : '+') + k + ' € par mois ?',
          C.comprendre('et si je dépense ' + k + ' € de ' + (bas ? 'moins' : 'plus') + ' par mois', null, {})
        ])
        .concat(p && !bas ? [['Voir ' + (p.nom || p.titre), versPiste(p)]] : [])
    };
  }
  // « Possible. Une nouvelle du 3 mars : « … ». »
  const dite = (nv) => '<b>Possible.</b> Une nouvelle du ' + jourDe(nv.date) + ' : « ' + NEO.texte(nv.titre) + ' ». ';
  // « mon forfait va baisser ? » : ce qui est écrit, et ce que je surveille
  function avenir(c, V) {
    if (!V.length) return null;
    const b = B(),
      M = NEO.M,
      baisse = BAS.test(c.s0 || ''),
      x = V[0],
      seul = V.length === 1,
      R = recsDe(c, V).map(prixDe).filter(Boolean),
      y = seul && R.length === 1 ? R[0] : null,
      fin = seul ? finDe(x) : null,
      nom = (z) => e(y ? nomCourt(y.nom) : nu(z.nom).trim()), // un abonnement par son nom, pas tout ce qui partage son poste
      p0 = seul ? pisteDe(x.cat) : null,
      p = p0 && p0.active ? p0 : null,
      nv = NEO.dehors && !baisse ? V.map((z) => NEO.dehors.nouvelleSur([...z.mots])).find(Boolean) : null,
      // le prix public a déjà monté, le tien pas encore
      dq = y && !y.r.varie ? NEO.dehors && NEO.dehors.mesureDe(' prix de ' + C.norm(nomCourt(y.nom)).trim() + ' ') : null,
      dm = dq && window.MESURES ? window.MESURES.trouver(M, dq) : null,
      pub = dm && dm.unite === '€' && dm.v > y.v + 0.2 && dm.v < y.v * 1.6 ? dm : null,
      un = (z) => nom(z) + ' : <b>' + P(z.montant) + '</b> par mois' + (z.des ? ' ' + des(z) : '');
    return {
      gros: y ? y.v : b.r2(b.sum(V, (z) => z.montant)),
      phrase: !seul
        ? (nv ? dite(nv) : "<b>Rien ne l'annonce.</b> ") + V.map(un).join(' ; ') + '.'
        : y && y.r.varie && y.prev
          ? '<b>Il bouge un peu chaque mois,</b> parce que son prix est en dollars. ' +
            nom(x) +
            ' : <b>' +
            P(y.v) +
            '</b> le ' +
            jourDe(y.le) +
            ', ' +
            P(y.prev.v) +
            ' le ' +
            jourDe(y.prev.le) +
            '.'
          : (baisse && fin
              ? '<b>Pas avant le ' + jourDe(fin) + ',</b> la fin de ton engagement. '
              : pub && !baisse
                ? '<b>Sans doute.</b> Le prix public est de <b>' +
                  P(pub.v) +
                  '</b>' +
                  (pub.depuis ? ' depuis le ' + jourDe(pub.depuis) : '') +
                  ', et tu paies encore moins. '
                : nv
                  ? dite(nv)
                  : "<b>Rien ne l'annonce.</b> ") +
            (y
              ? nom(x) +
                ' : <b>' +
                P(y.v) +
                '</b> par mois, le même prix depuis ' +
                (y.debut ? 'au moins ' + b.fml(y.d0.slice(0, 7)) : 'le ' + jourDe(y.d0))
              : un(x)) +
            '.',
      act: nv ? ['Lire cette nouvelle', 'fi-ouvrir', ' data-id="' + e(nv.id) + '"'] : null,
      notes: [
        nv && nv.effet && nv.effet.t ? NEO.texte(nv.effet.t) : '',
        seul ? noteDe(x) : '',
        'Si le prix change, je le vois au prélèvement, et je te le dis.',
        p && baisse ? 'Il existe moins cher : ' + e(p.nom) + ', <b>' + P0(p.gain) + '</b> de moins sur un an.' : ''
      ].filter(Boolean),
      ops: [],
      n: R.length ? b.sum(R, (z) => z.n) : 0,
      source: 'Lu dans tes contrats et ton relevé.',
      suites: [
        ['Le prix a déjà bougé ?', cadre({q: null, s0: c.s0, ids: c.ids, ton: 'tarif'})],
        p ? ['Voir ' + p.nom, versPiste(p)] : null,
        ["Et s'il augmente ?", cadre({q: null, s0: c.s0, ids: c.ids, ton: 'hausse', sens: 'plus'})],
        ['Tout ce qui est prévu', C.avec(cadre({q: c.q, s0: c.s0}), {m: 'prochain'})]
      ].filter((z) => z && z[1])
    };
  }
  // « mes dépenses vont augmenter ? » : les charges qui commencent, avec leur date
  function avenirTout(c) {
    const b = B(),
      M = NEO.M,
      baisse = BAS.test(c.s0 || ''),
      abos = / (?:abonnements|abos|forfaits) /.test(c.s0 || ''),
      T = liste()
        .filter((x) => x.mensuel && x.des)
        .sort((x, y) => (x.des < y.des ? -1 : 1)),
      // « en janvier ? » : ce qui aura commencé à ce moment-là, le reste vient en note
      per = C.periodes(c.s0 || ' ', M, true).P.find((x) => !x.tout && x.b >= M.today),
      V = per ? T.filter((x) => x.des <= per.b) : T,
      apres = T.filter((x) => !V.includes(x)),
      total = b.sum(V, (x) => x.montant),
      L = liste().filter((x) => x.mensuel && !x.des),
      fin = L.find((x) => finDe(x)),
      vit = M.plan && M.plan.env > 0 && Math.abs(M.plan.reel / M.plan.env - 1) > 0.05,
      dit = (x) => e(nu(x.nom).trim()) + ' : <b>' + P0(x.montant) + '</b> de plus par mois ' + des(x);
    if (abos) {
      const A = window.BUDGET_PLUS4_API.abonnements(M),
        nb = b.sum(A.actifs, (x) => x.fois || 1), // deux prélèvements par mois au même nom en font deux, comme partout
        usd = A.actifs.filter((x) => x.usd);
      return {
        gros: A.totalMois,
        court: b.eur(A.totalMois) + ' par mois',
        phrase:
          "<b>Rien ne l'annonce.</b> " +
          (nb === 1 ? 'Ton abonnement coûte' : 'Tes ' + nb + ' abonnements et prélèvements réguliers coûtent') +
          ' <b>' +
          P(A.totalMois) +
          '</b> par mois.',
        notes: [
          usd.length ? b.etListe(usd.map((x) => e(nu(x.nom).trim()))) + ' : le prix est en dollars, il bouge un peu chaque mois.' : '',
          fin ? e(nu(fin.nom).trim()) + ' : ' + b.min1(noteDe(fin)) : '',
          T.length ? 'Tes charges, elles, vont monter. ' + T.map(dit).join(' ; ') + '.' : ''
        ].filter(Boolean),
        ops: [],
        n: nb,
        source: 'Lu dans tes contrats et ton relevé.',
        suites: [
          ['Mes prix ont bougé ?', cadre({q: null, s0: ' quel prix a change ', ids: [], ton: 'tarif', tous: true})],
          ['Mes abonnements', C.avec(cadre({q: c.q, s0: c.s0}), {m: 'abos'})]
        ]
      };
    }
    return {
      gros: V.length ? b.r2(total) : b.r2(b.sum(L, (x) => x.montant)),
      court: V.length ? '+' + b.eur0(total) + ' par mois' : null,
      phrase: V.length
        ? '<b>' +
          (baisse ? 'Pas tes charges.' : 'Oui, tes charges.') +
          '</b> ' +
          V.map(dit).join(' ; ') +
          '.' +
          (V.length > 1 ? ' En tout : <b>' + P0(total) + '</b> de plus par mois.' : '')
        : "<b>Rien ne l'annonce.</b> Tes charges font " +
          P0(b.sum(L, (x) => x.montant)) +
          ' par mois, et aucune nouvelle ne commence' +
          (per ? " d'ici là." : '.'),
      notes: [
        apres.length ? 'Ensuite : ' + apres.map(dit).join(' ; ') + '.' : '',
        T.length ? "C'est déjà compté dans tes prévisions." : '',
        fin ? e(nu(fin.nom).trim()) + ' : ' + b.min1(noteDe(fin)) : '',
        vit
          ? 'Le reste dépend de toi : en ce moment, ' + P0(M.plan.reel) + ' par mois pour vivre, pour ' + P0(M.plan.env) + " d'enveloppes."
          : ''
      ].filter(Boolean),
      ops: [],
      n: V.length || L.length,
      due: []
        .concat(...(V.length ? V : apres).map((x) => x.dates))
        .sort((p, q) => (p.date < q.date ? -1 : 1))
        .slice(0, 3),
      source: 'Lu dans tes contrats et ton calendrier.',
      suites: [
        ['Tout ce qui est prévu', C.avec(cadre({q: c.q, s0: c.s0}), {m: 'prochain'})],
        ['Mes dépenses ont augmenté ?', C.comprendre('mes dépenses ont augmenté ?', null, {})],
        ['Mes prix ont bougé ?', cadre({q: null, s0: ' quel prix a change ', ids: [], ton: 'tarif', tous: true})]
      ].filter((z) => z[1])
    };
  }
  function tarifs(c, V) {
    const b = B(),
      M = NEO.M,
      L = recsDe(c, V).map(prixDe).filter(Boolean),
      neuf = b.addDays(M.connuLe, -100),
      saut = (x) => (x.d0 > neuf && x.avant && !x.debut ? b.r2(x.v - x.avant) : 0), // un autre prix depuis peu
      ecart = (x) => (x.r.varie && x.prev && Math.abs(x.v - x.prev.v) >= 0.3 ? b.r2(x.v - x.prev.v) : saut(x)),
      tout = ['Tous mes prix', cadre({q: c.q, s0: ' quel prix a change ', ids: [], ton: 'tarif', tous: true})];
    if (!L.length) {
      if (c.tous || !V.some((x) => x.mensuel)) return null;
      const x = V.find((y) => y.mensuel),
        O = x.ops.slice().sort((p, q) => (p.date < q.date ? -1 : 1)),
        d = O[O.length - 1],
        d1 = O[O.length - 2],
        k = d && d1 ? b.r2(d1.montant - d.montant) : 0;
      if (d)
        return {
          gros: -d.montant,
          phrase:
            (d1 ? '<b>' + (k > 0.02 ? 'Oui' : k < -0.02 ? 'Non, il a baissé' : 'Non') + '.</b> ' : '<b>Trop tôt pour le dire.</b> ') +
            e(nu(x.nom).trim()) +
            ' : ' +
            (d1
              ? '<b>' +
                P(-d.montant) +
                '</b> le ' +
                jourDe(d.date) +
                (Math.abs(k) > 0.02 ? ', contre ' + P(-d1.montant) + ' le ' + jourDe(d1.date) : ', comme le ' + jourDe(d1.date))
              : "un seul paiement pour l'instant, <b>" + P(-d.montant) + '</b> le ' + jourDe(d.date)) +
            '.',
          notes: [noteDe(x)],
          ops: [],
          n: O.length,
          suites: [tout]
        };
      return {
        gros: x.montant,
        phrase: '<b>Il ne peut pas encore avoir bougé.</b> ' + pasNe([x])[0],
        notes: [noteDe(x)],
        ops: [],
        n: 0,
        suites: [tout]
      };
    }
    if (!c.tous && L.length === 1) {
      const x = L[0],
        d = ecart(x),
        f = V.find((y) => y.cat === x.r.cat),
        p0 = pisteDe(x.r.cat),
        p = p0 && p0.active ? p0 : null,
        n = e(x.nom.replace(/, celui du .*/, '')),
        duDollar = x.r.varie && x.prev && d;
      return {
        gros: x.v,
        phrase: d
          ? (d > 0 ? '<b>Oui' + (Math.abs(d) < x.v * 0.08 ? ', un peu' : '') + '.</b> ' : '<b>Non, il a baissé.</b> ') +
            n +
            ' : <b>' +
            P(x.v) +
            '</b> le ' +
            jourDe(x.le) +
            ', contre ' +
            (duDollar
              ? P(x.prev.v) + ' le ' + jourDe(x.prev.le)
              : (x.seul ? 'environ ' + P0(x.avant) + ' par mois' : P(x.avant)) + ' avant le ' + jourDe(x.d0)) +
            ', soit ' +
            P(Math.abs(d)) +
            ' de ' +
            (d > 0 ? 'plus' : 'moins') +
            '.'
          : '<b>Non.</b> ' +
            n +
            ' : <b>' +
            P(x.v) +
            '</b> ' +
            (x.debut ? 'depuis au moins ' + b.fml(x.d0.slice(0, 7)) : 'depuis le ' + jourDe(x.d0)) +
            ', sans bouger' +
            (x.n > 1 ? ' (' + b.plural(x.n, 'prélèvement') + ')' : '') +
            '.' +
            (x.avant && !x.debut ? " Avant, c'était " + (x.seul ? 'environ ' + P0(x.avant) + ' par mois' : P(x.avant)) + '.' : ''),
        notes: [
          duDollar && x.avant && !x.debut ? 'Avant le ' + jourDe(x.d0) + ' : environ ' + P0(x.avant) + ' par mois.' : '',
          f && f.mensuel ? noteDe(f) : '',
          p ? 'Il existe moins cher : ' + e(p.nom) + ', <b>' + P0(p.gain) + '</b> de moins sur un an.' : ''
        ].concat(pasNe(V.filter((y) => y !== f))),
        cles: [['Par an', P0(x.v * 12), "au prix d'aujourd'hui"]],
        ops: [],
        n: x.n,
        suites: [p ? ['Voir ' + p.nom, versPiste(p)] : null, tout].filter((y) => y && y[1])
      };
    }
    // plusieurs : ce qui a bougé d'abord, puis la liste, et le total face à il y a six mois
    const B1 = L.map((x) => ({x, d: saut(x) || ecart(x), neuf: !!saut(x)})).filter((y) => y.d),
      sm = (() => {
        let m = M.vuMois;
        for (let k = 0; k < 6; k++) m = b.prevM(m);
        return m;
      })(),
      ici = b.r2(b.sum(L, (x) => x.r.montant));
    let note6 = '';
    if (c.tous && sm > M.months[0]) {
      const A = window.BUDGET_PLUS4_API.abonnements(M),
        cats = Array.from(new Set(L.map((x) => x.r.cat))),
        fixe = (k) =>
          b.sum(
            L.filter((x) => x.r.cat === k),
            (x) => x.r.montant
          ),
        alors = (k) => {
          const P3 = L.filter((x) => x.r.cat === k);
          // la cotisation du compte partage son poste avec les frais : son prix à elle
          return k === 'Frais bancaires'
            ? b.sum(P3, (x) => (x.d0 <= sm + '-28' ? x.v : x.avant || 0))
            : b.median([b.prevM(sm), sm, b.nextM(sm)].map((m) => Math.max(0, totalDe(k, m))));
        },
        partis = A.arretes.filter((x) => x.freq === 'mensuel' && x.depuis <= sm + '-28' && x.dernier >= sm + '-01'),
        D = cats
          .map((k) => ({nom: nomCourt(L.find((x) => x.r.cat === k).r.cat), d: b.r2(fixe(k) - alors(k))}))
          .concat(partis.map((x) => ({nom: x.nom, d: -b.r2(x.parMois), parti: 1})))
          .filter((x) => Math.abs(x.d) >= 5)
          .sort((x, y) => Math.abs(y.d) - Math.abs(x.d)),
        avant = b.r2(b.sum(cats, alors) + b.sum(partis, (x) => x.parMois));
      if (avant > 1)
        note6 =
          'En tout : <b>' +
          P(ici) +
          '</b> par mois, contre environ ' +
          P0(avant) +
          ' en ' +
          b.fml(sm) +
          (D.length
            ? ' : ' +
              b.etListe(D.slice(0, 4).map((x) => e(x.nom) + ' ' + (x.d > 0 ? '+' : '−') + P0(Math.abs(x.d)) + (x.parti ? ' (arrêté)' : '')))
            : '') +
          '.';
    }
    return {
      gros: ici,
      court: B1.length ? b.plural(B1.length, 'prix qui a bougé', 'prix qui ont bougé') : 'aucun',
      phrase: B1.length
        ? '<b>' +
          (B1.length === 1 ? 'Un seul prix a bougé' : B1.length + ' prix ont bougé') +
          '</b> depuis trois mois : ' +
          b.etListe(
            B1.map(
              (y) =>
                e(nomCourt(y.x.nom)) +
                ', ' +
                P(y.x.v) +
                (y.neuf
                  ? ', contre ' + (y.x.seul ? 'environ ' + P0(y.x.avant) : P(y.x.avant)) + ' avant le ' + jourDe(y.x.d0)
                  : ', ' + (y.d > 0 ? '+' : '−') + P(Math.abs(y.d)) + ' en un mois') +
                (y.x.r.varie ? ' (il est en dollars : il bouge chaque mois)' : '')
            )
          ) +
          '.'
        : "<b>Aucun prix n'a bougé</b> depuis trois mois.",
      notes: [note6],
      html:
        '<div class="n-liste">' +
        L.slice()
          .sort((x, y) => y.v - x.v)
          .map(ligneTarif)
          .join('') +
        '</div>',
      ops: [],
      n: b.sum(L, (x) => x.n),
      suites: [
        ['Lesquels arrêter ?', C.comprendre('quels abonnements je peux arrêter', null, {})],
        ['Et les prix dehors ?', C.comprendre('mon inflation', null, {})]
      ].filter((y) => y && y[1])
    };
  }
  // « c'est trop cher ? » : ce que tu paies, ta paye, et ce qui existe pour moins
  function trop(c, V) {
    const b = B(),
      M = NEO.M,
      L = V.filter((x) => x.mensuel).sort((x, y) => y.montant - x.montant),
      x = L[0],
      // le plus cher des contrats nommés, avec son prix à lui
      R = recsDe(c, [x]),
      der = R.length === 1 ? prixDe(R[0]) : null,
      vrai = der ? der.v : x.montant,
      nom = e(der ? nomCourt(der.nom) : nu(x.nom).trim()),
      p1 = pisteDe(x.cat),
      p = p1 && p1.active ? p1 : null,
      du = /loyer|assurance (?:auto|voiture)/i.test(x.cat), // obligatoire : « si je l'arrête » n'a pas de sens
      paye = M.salaireMois(M.payMois),
      tenu = (M.profil.intouchables || []).some((t) => C.norm(t).trim().split(' ')[0] === C.norm(x.nom).trim().split(' ')[0]),
      dit = c.prix != null ? Math.abs(c.prix - vrai) <= Math.max(1.5, vrai * 0.03) : null;
    return {
      gros: vrai,
      phrase:
        (dit != null
          ? dit
            ? "<b>Oui, c'est son prix.</b> "
            : c.prix > vrai
              ? "<b>Non, c'est plus que d'habitude.</b> "
              : "<b>C'est moins que d'habitude.</b> "
          : p
            ? '<b>Oui, il y a moins cher.</b> '
            : '') +
        nom +
        ' : <b>' +
        P(vrai) +
        '</b> par mois' +
        (x.des ? ' ' + des(x) : '') +
        ', soit ' +
        P0(vrai * 12) +
        ' par an' +
        (paye > 0 ? ' et ' + Math.round((vrai / paye) * 100) + ' % de ta paye' : '') +
        '.',
      notes: [
        p
          ? e(p.nom) + ' : <b>' + P0(p.gain) + '</b> de moins sur un an.'
          : p1
            ? 'Une aide existe : ' + e(p1.nom) + (p1.mois ? ", jusqu'à " + P0(p1.mois) + ' par mois' : '') + ', ' + e(p1.plusTard) + '.'
            : tenu
              ? "Tu m'as dit d'y tenir : je ne te pousse pas à l'arrêter."
              : "Je n'ai pas de piste moins chère pour lui aujourd'hui.",
        noteDe(x),
        L.length > 1 ? 'Aussi : ' + b.etListe(L.slice(1, 3).map((y) => e(nu(y.nom).trim()) + ', ' + P(y.montant) + ' par mois')) + '.' : ''
      ],
      ops: [],
      n: x.ops.length,
      suites: [
        p1 ? ['Voir ' + p1.nom, versPiste(p1)] : null,
        x.ops.length ? ['Il a augmenté ?', cadre({q: null, s0: c.s0, ids: [x.id], ton: 'tarif'})] : null,
        tenu || du ? null : ["Si je l'arrête ?", C.comprendre("et si j'arrête " + nu(x.nom).trim(), null, {})]
      ].filter((y) => y && y[1])
    };
  }
  const M0 = (x) => NEO.M.rec.filter((r) => r.cat === x.cat).length; // combien de prélèvements partagent ce poste
  // la banque se tait : une somme prévue depuis est peut-être déjà partie
  const peutEtre = (o) => {
    const M = NEO.M;
    return M.vieux && o.prevu ? ". Ta banque n'a rien envoyé depuis le " + B().fj(M.vuLe) + " : je ne sais pas si c'est passé" : '';
  };
  /* « c'est quand mon rendez-vous chez le dentiste ? » : ceux que je connais, et jamais un autre à la place */
  const RDV_DIT = / (?:rendez vous|rdvs?|rendezvous) /,
    // un souvenir, un changement, une note à prendre : ce n'est pas une date qu'on demande
    RDV_AUTRE =
      / (?:j ai|m a|m ont|a ete|etait|avais|avait|derniere?s?|passee?s?|hier|rembours\w*|rate\w*|manqu\w*|annul\w*|deplac\w*|report\w*|decal\w*|prends|prendre|prenne|rappel\w*|notes?|noter|ajout\w*|mets|mettre|agenda|calendrier|si|\d+(?:\.\d+)? euros?) /,
    RDV_MOTS = new Set(
      (
        'c est ce sera quand quel quels quelle quelles jour date heure a ou ouu le la les l un une de du des d mon ma mes ton prochain prochains prochaine chez avec et en pour il elle sont tombe tombent ai je j combien coute coutera couter cout prix tarif ' +
        'payer paye paie depense va vais vont faut prevu prevus reste encore venir bientot quoi qui que qu on dois doit aller me dire donne dis tous toutes nombre y t m est ca au aux moi alors dis deja aucun autre autres prevue'
      ).split(' ')
    ),
    RDV_SANTE = /^(?:medecin|medecins|docteur|doc|dr|toubib|generaliste|sante|medical|medicaux|doctolib|consultation|consultations)$/;
  function rendezVous() {
    const M = NEO.M;
    return (M.D.echeances || [])
      .filter(
        (x) =>
          x.statut !== 'annulé' &&
          String(x.date).slice(0, 10) >= M.today &&
          /consultation|rendez|\brdv\b|doctolib|\b\d{1,2} ?h\b/i.test([x.objet, x.beneficiaire].join(' '))
      )
      .map((x) => {
        const t = [x.objet, x.beneficiaire].join(' '),
          h = t.match(/\b(\d{1,2}) ?h ?([0-5]\d)?\b/);
        return {
          e: x,
          date: String(x.date).slice(0, 10),
          heure: h ? h[1] + ' h' + (h[2] ? ' ' + h[2] : '') : '',
          nom: [nu(x.objet).trim(), String(x.beneficiaire || '').trim()].filter(Boolean).join(', '),
          sante: /consultation|doctolib|\bdr\b|docteur|m[ée]decin|sant[ée]/i.test(t),
          mots: new Set(motsDe(t))
        };
      })
      .sort((p, q) => (p.date < q.date ? -1 : 1));
  }
  // « ma dernière consultation, c'était quand ? » : la prochaine, si elle est notée
  function prochainRdv() {
    const x = rendezVous().find((y) => y.sante);
    return x ? B().fjj(x.date) + ' ' + x.date.slice(0, 4) + (x.heure ? ' à ' + x.heure : '') : null;
  }
  function rdv(n1, q) {
    // « mon entretien, c'est quand ? » : un rendez-vous, pas l'entretien de la voiture
    const n0 =
      / (?:mon|un|l) entretien /.test(n1) &&
      / (?:quand|date|heure|jour) /.test(n1) &&
      !/ (?:voiture|auto|garage|vidange|dernier|coute|cout|prix) /.test(n1)
        ? n1.replace(' entretien ', ' rendez vous entretien ')
        : n1;
    if (!RDV_DIT.test(n0)) return null;
    // « prendre rendez-vous chez… » : ça, je ne peux pas le faire à ta place
    if (/ (?:prendre|prends|prenne|prenez|reserver|caler) (?:moi |un |mon |le |nous |des )*(?:rendez vous|rdv) /.test(n0))
      return Object.assign(cadre({q, s0: n0}), {ids: [], jourj: 'rdv', per: [], rv: {L: [], prendre: 1, inconnus: []}});
    const n = n0.replace(
      / (?:est ce que )?(?:j ai|ai je|on a|a t on) (?:(?:un|des|mon|mes|quels?|encore|bien|deja|d autres|d|combien|de) )*(?=(?:rendez vous|rdvs?|rendezvous) )/,
      ' '
    );
    if (RDV_AUTRE.test(n)) return null;
    const Z = C.periodes(n, NEO.M, true);
    if (Z.P.length > 1) return null;
    const p = Z.P[0] || null,
      W = Z.s
        .replace(/¤/g, ' ')
        .replace(RDV_DIT, ' ')
        .trim()
        .split(/ +/)
        .filter((w) => w && !RDV_MOTS.has(w)),
      R = rendezVous(),
      bon = (x) => W.every((w) => x.mots.has(w) || (x.sante && RDV_SANTE.test(w))),
      V = R.filter(bon),
      D = V.filter((x) => !p || (x.date >= p.a && x.date <= p.b)),
      inconnus = V.length ? [] : W.filter((w) => !RDV_SANTE.test(w) && !R.some((x) => x.mots.has(w)));
    if (W.length > 4) return null;
    return Object.assign(cadre({q, s0: n0}), {
      ids: [],
      jourj: 'rdv',
      per: p ? [p] : [],
      rv: {
        L: D.map((x) => x.e.id),
        vus: V.length,
        inconnus,
        prix: / (?:combien|coute|coutera|couter|cout|prix|tarif) /.test(n) && !/ combien (?:de )?(?:rendez|rdv)/.test(n0)
      },
      agent: inconnus.length ? "Ce rendez-vous n'est pas dans tes comptes : donne sa date à ton agent, il le notera." : null
    });
  }
  function jourRdv(c) {
    const b = B(),
      M = NEO.M,
      R = rendezVous(),
      L = R.filter((x) => c.rv.L.includes(x.e.id)),
      jourDit = (x) => b.fjj(x.date) + ' ' + x.date.slice(0, 4) + (x.heure ? ' à ' + x.heure : ''),
      cout = (x) => (b.n(x.e.montant) > 0 && x.e.statut !== 'payé' ? 'À payer ce jour-là : ' + P(b.n(x.e.montant)) + '.' : ''),
      p = (c.per || [])[0],
      suites = [['Tout ce qui est prévu', C.avec(cadre({q: c.q, s0: c.s0}), {m: 'prochain'})]];
    if (c.rv.prendre)
      return {
        gros: null,
        court: 'à prendre par toi',
        phrase:
          "<b>Je ne peux pas le prendre pour toi.</b> Une fois qu'il est pris, écris-moi sa date et son prix : ton agent l'ajoute à ce que tu as à payer.",
        notes: [R[0] ? 'Déjà noté : ' + e(b.min1(R[0].nom)) + ', le ' + jourDit(R[0]) + '.' : ''],
        ops: [],
        jour: R[0] ? R[0].date : null,
        n: 1,
        suites
      };
    if (!L.length) {
      const s = R[0];
      return {
        gros: null,
        court: c.rv.inconnus.length ? 'pas noté' : 'aucun',
        phrase: c.rv.inconnus.length
          ? '<b>Je ne connais pas ce rendez-vous.</b> ' +
            (s ? 'Le seul que je vois : ' + e(b.min1(s.nom)) + ', le ' + jourDit(s) + '.' : "Aucun n'est écrit dans tes sommes à payer.")
          : '<b>Aucun rendez-vous noté' +
            (p ? ' ' + C.nomPer(p) : '') +
            '.</b>' +
            (s ? ' Le prochain : ' + e(b.min1(s.nom)) + ', le ' + jourDit(s) + '.' : ''),
        notes: ["Je ne connais que ceux dont la date est écrite à côté d'une somme à payer."],
        ops: [],
        jour: s ? s.date : null,
        n: 0,
        suites
      };
    }
    const x = L[0],
      n = b.diffDays(M.today, x.date);
    return {
      gros: c.rv.prix ? b.n(x.e.montant) : null,
      court: b.fjs(x.date) + (x.heure ? ', ' + x.heure : ''),
      phrase:
        (c.rv.prix && b.n(x.e.montant) > 0 ? '<b>' + P(b.n(x.e.montant)) + '</b> à payer. ' : '') +
        e(maj(x.nom)) +
        ' : <b>' +
        jourDit(x) +
        '</b>, ' +
        NEO.dansJ(n) +
        '.',
      notes: [
        c.rv.prix ? '' : cout(x),
        L.length > 1 ? 'Ensuite : ' + b.etListe(L.slice(1, 4).map((y) => e(b.min1(y.nom)) + ', le ' + jourDit(y))) + '.' : ''
      ],
      ops: [],
      jour: x.date,
      n: L.length,
      source: 'Lu dans tes sommes à payer.',
      suites
    };
  }
  function jourMeme(c) {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      x = evenements().find((y) => y.e.id === c.jourj);
    if (c.jourj === 'rdv') return jourRdv(c);
    if (c.jourj === 'fete') {
      const n = b.diffDays(M.today, c.le.b),
        F = M.fdm,
        // le budget du jour ne vaut que jusqu'à la paye
        pj = !M.aveugle && n > 0 && c.le.b < M.payDate && F && F.reste > 0 ? F.reste / F.jours : 0;
      return {
        gros: null,
        court: b.fjs(c.le.b),
        phrase:
          maj(c.le.nom.replace(/^d'ici (?:la |le )?/, '')) +
          ' : <b>' +
          b.fjj(c.le.b) +
          ' ' +
          c.le.b.slice(0, 4) +
          '</b>, ' +
          NEO.dansJ(n) +
          '.',
        notes: [pj ? "D'ici là, tu peux dépenser " + P(pj) + ' par jour.' : ''],
        ops: [],
        jour: c.le.b,
        n: 1,
        suites: [
          [
            'Ce qui part avant',
            C.avec(cadre({q: c.q, s0: c.s0}), {
              m: 'prochain',
              per: [{a: b.addDays(M.today, 1), b: c.le.b, nom: "d'ici le " + b.fj(c.le.b), futur: true}]
            })
          ]
        ]
      };
    }
    if (c.jourj === 'inconnu')
      return {
        gros: null,
        court: 'date inconnue',
        phrase: "<b>Je n'ai pas cette date.</b> Elle n'est ni dans tes paiements, ni dans ce que tu as à payer.",
        notes: [
          / combien /.test(c.s0 || '') ? 'Redemande avec un jour, et je calcule : « le 15 juillet », « du 4 au 20 juillet ».' : ''
        ].filter(Boolean),
        ops: [],
        n: 0,
        suites: [['Tout ce qui est prévu', C.avec(cadre({q: c.q, s0: c.s0}), {m: 'prochain'})]]
      };
    if (c.jourj === 'aucun')
      return {
        gros: null,
        court: 'aucun',
        phrase: '<b>Aucun départ noté.</b>',
        notes: ["Je ne connais que ceux dont la date est écrite à côté d'une somme à payer."],
        ops: [],
        n: 0,
        suites: [['Tout ce qui est prévu', C.avec(cadre({q: c.q, s0: c.s0}), {m: 'prochain'})]]
      };
    if (!x) return null;
    const n = b.diffDays(M.today, x.date),
      du = b.dues(M).find((y) => y.e.id === x.e.id),
      fort = [...x.mots],
      // déjà parti pour ça : l'acompte, puis le reste
      tot = -b.sum(
        NEO.base(M).L.filter((y) => y.v < 0 && y.k === 'projet' && fort.some((w) => y.txt.includes(' ' + w))),
        (y) => y.v
      );
    return {
      gros: null,
      court: b.fjs(x.date),
      phrase:
        e(maj(x.nom)) + (n < 0 ? " : c'était <b>le " : ' : <b>') + b.fjj(x.date) + ' ' + x.date.slice(0, 4) + '</b>, ' + NEO.dansJ(n) + '.',
      notes: [
        du
          ? (n >= 0 ? 'Avant ça, il reste à payer : ' : 'Il reste à payer : ') +
            P(du.v) +
            (du.retard
              ? ', ' +
                (M.vieux
                  ? 'prévu le ' + jourDe(String(du.e.date).slice(0, 10)) + peutEtre({prevu: String(du.e.date).slice(0, 10)})
                  : e(b.quandDu(M, du.e)))
              : ', le ' + jourDe(du.d)) +
            '.'
          : tot > 0.5
            ? 'Tout est payé : ' + P(tot) + '.'
            : '',
        n >= 0 ? e(x.note) : ''
      ],
      ops: [],
      jour: x.date,
      n: 1,
      source: 'Lu dans tes sommes à payer.',
      suites: [['Tout ce qui est prévu', C.avec(cadre({q: c.q, s0: c.s0}), {m: 'prochain'})]]
    };
  }
  C.REP.contrats = (c) => {
    // « contrat » au singulier, c'est ton contrat de travail (cerveau.js)
    const b = B(),
      T = NEO.T,
      V = liste().filter((x) => c.tous || c.ids.includes(x.id));
    if (c.jourj) return jourMeme(c);
    if (!V.length) return null;
    if (c.ton === 'avenir') {
      const r = c.tous
        ? avenirTout(c)
        : avenir(
            c,
            V.filter((x) => x.mensuel)
          );
      if (r) return r;
    }
    if (c.ton === 'hausse' && V.some((x) => x.mensuel))
      return hausse(
        c,
        V.filter((x) => x.mensuel)
      );
    if (c.ton === 'tarif') {
      const r = tarifs(c, V);
      if (r) return r;
    }
    if (c.ton === 'cher' && V.some((x) => x.mensuel)) return trop(c, V);
    const x = V[0],
      due = [].concat(...V.map((y) => y.dates)).sort((p, q) => (p.date < q.date ? -1 : 1)),
      pr = due[0],
      tout = ['Tout ce qui est prévu', C.avec(cadre({q: c.q, s0: c.s0}), {m: 'prochain'})];
    const officiel = prixDehors(x);
    const base = {
      ops: [],
      n: b.sum(V, (y) => y.ops.length),
      due: due.slice(0, 4),
      jour: pr ? pr.date : null,
      source: 'Lu dans tes contrats, ton calendrier et ton relevé.'
    };
    // sa prochaine date ; déjà passée et pas vue partir : sa vraie date, jamais « demain »
    const tard = (o) => !!(o.retard && o.prevu),
      tombe = (o) =>
        '<b>' +
        (tard(o) ? 'prévu le ' + jourDe(o.prevu) + '</b>' + (NEO.M.vieux ? '' : ', pas encore passé') : 'le ' + jourDe(o.date) + '</b>');
    if (V.length > 1) {
      const M1 = V.filter((y) => y.mensuel),
        t = b.sum(M1, (y) => y.montant),
        FIN = / (?:arrete\w*|engage\w*|jusqu) /.test(c.s0) && !/ commence\w* /.test(c.s0) && V.every((y) => finDe(y) || libreLe(y)),
        D1 = / (?:quand|date|quel jour|commence\w*|demarre|debut\w*|tombe\w*) /.test(c.s0)
          ? V.filter((y) => y.dates.length).sort((p, q) => (p.dates[0].date < q.dates[0].date ? -1 : 1))
          : [];
      if (FIN)
        return Object.assign(base, {
          gros: null,
          court: b.fjs(
            V.map((y) => finDe(y) || libreLe(y))
              .sort()
              .pop()
          ),
          phrase:
            V.map((y) => {
              const j = finDe(y) || libreLe(y);
              return (
                e(y.nom) +
                ' : <b>' +
                (j <= NEO.M.today ? 'quand tu veux' : finDe(y) ? 'après le ' + jourDe(j) : 'à partir du ' + jourDe(j)) +
                '</b>'
              );
            }).join(' ; ') + '.',
          notes: [V.some(libreLe) ? REGLE_AN : ''],
          suites: V.slice(0, 3)
            .map((y) => [nu(y.nom).trim(), cadre({q: c.q, s0: c.s0, ids: [y.id]})])
            .concat([tout])
        });
      if (D1.length > 1)
        return Object.assign(base, {
          gros: null,
          court: b.fjs(tard(D1[0].dates[0]) ? D1[0].dates[0].prevu : D1[0].dates[0].date),
          phrase:
            D1.slice(0, 4)
              .map((y) => e(nu(y.nom).trim()) + ' : ' + tombe(y.dates[0]) + ', ' + P(Math.abs(y.dates[0].montant)))
              .join(' ; ') + '.',
          notes: [
            D1.slice(0, 4)
              .map((y) => tard(y.dates[0]) && peutEtre(y.dates[0]).slice(2))
              .filter(Boolean)
              .map((x) => x + '.')[0],
            M1.length === V.length ? 'En tout, ' + P(t) + ' par mois.' : ''
          ],
          suites: V.slice(0, 3)
            .map((y) => [nu(y.nom).trim(), cadre({q: c.q, s0: c.s0, ids: [y.id]})])
            .concat([tout])
        });
      return Object.assign(base, {
        gros: t,
        phrase:
          '<b>' +
          P(t) +
          '</b> par mois en ' +
          b.plural(M1.length, 'contrat') +
          ' : ' +
          M1.map((y) => e(y.nom) + ' ' + P(y.montant) + (y.des ? ' (' + des(y) + ')' : '')).join(', ') +
          '.',
        cles: [['Par an', P0(t * 12), M1.some((y) => y.des) ? 'une fois tout commencé' : '']],
        suites: V.slice(0, 3)
          .map((y) => [nu(y.nom).trim(), cadre({q: c.q, s0: c.s0, ids: [y.id]})])
          .concat([tout])
      });
    }
    const tot = paye(x),
      // le prix vraiment prélevé la dernière fois ; un abonnement tout seul n'est pas tout ce que prend le même vendeur
      R = x.mensuel ? recsDe(c, V) : [],
      q1 = R.length === 1 ? prixDe(R[0]) : null,
      seul = !q1 || M0(x) === 1,
      vrai = q1 ? q1.v : x.montant,
      nom = q1 && !seul ? e(q1.nom.replace(/, celui du .*/, '')) : e(x.nom),
      // attendu ce mois-ci, et pas passé alors que tes comptes ont été lus depuis
      absents = R.filter((r) => r.statut === 'pas vu'),
      absent = !absents.length
        ? ''
        : R.length > absents.length
          ? 'Pas vu ce mois-ci : ' +
            b.etListe(absents.map((r) => 'celui du ' + r.jour + ' (' + P(r.montant) + ')')) +
            (absents.length > 1 ? '. Sans eux : ' : '. Sans lui : ') +
            P(x.montant - b.sum(absents, (r) => r.montant)) +
            ' par mois.'
          : "Pas vu ce mois-ci, alors que d'habitude il passe vers le " + absents[0].jour + '.',
      p1 = q1 && !seul ? x.dates.find((d) => nu(d.label).trim().startsWith(nu(R[0].libelle).trim())) || pr : pr;
    if (!x.mensuel) {
      const deja = tot > 0.005 && /solde|reste|acompte/i.test(x.titre),
        der = !deja && x.ops[x.ops.length - 1]; // un solde s'ajoute à ce qui est déjà payé ; une consultation, non
      return Object.assign(base, {
        gros: x.montant,
        // une date passée et pas vue partir : sa vraie date, jamais « demain »
        phrase:
          e(x.titre) +
          ' : <b>' +
          P(x.montant) +
          '</b>' +
          (pr.retard && pr.prevu
            ? ', prévu le ' + jourDe(pr.prevu) + (peutEtre(pr) || ', pas encore passé') + '.'
            : ' le ' + jourDe(pr.date) + ' (' + NEO.dansJ(T.idx(pr.date) - T.auj) + ').'),
        court: P0(x.montant) + ' le ' + b.fjs(pr.retard && pr.prevu ? pr.prevu : pr.date),
        notes: [
          deja
            ? 'Avec ' + P(tot) + ' déjà payés : ' + P(tot + x.montant) + ' en tout.'
            : der
              ? 'La dernière fois : ' + P(-b.n(der.montant)) + ', le ' + jourDe(der.date) + '.'
              : '',
          x.note ? 'Le détail : ' + e(x.note) + '.' : '',
          ((ev) =>
            ev
              ? e(maj(ev.nom)) + ' : le ' + jourDe(ev.date) + ', ' + NEO.dansJ(T.idx(ev.date) - T.auj) + '.'
              : deja && / quand /.test(c.s0)
                ? "C'est le jour du paiement. La date de ce que tu paies, je ne la connais pas."
                : '')(evenements().find((y) => pr.e && y.e.id === pr.e.id))
        ],
        cles: deja
          ? [
              ['Déjà payé', P(tot), 'en ' + b.plural(x.ops.length, 'fois', 'fois')],
              [
                'Reste à payer',
                P(x.montant),
                (pr.retard && pr.prevu ? 'prévu le ' : 'le ') + jourDe(pr.retard && pr.prevu ? pr.prevu : pr.date)
              ]
            ]
          : [],
        suites: [tout]
      });
    }
    // « ça s'arrête quand ? » : la date de fin, si tu l'as signée ; sinon, je le dis
    if (/ (?:arrete\w*|fin|finit|fini|termine|engage\w*|jusqu) /.test(c.s0) && !/ commence\w* /.test(c.s0)) {
      const j = finDe(x),
        lib = j ? null : libreLe(x),
        deja = lib && lib <= NEO.M.today;
      return Object.assign(base, {
        gros: x.montant,
        court: j ? b.fjs(j) : deja ? 'quand tu veux' : lib ? b.fjs(lib) : 'pas de date',
        phrase: lib
          ? e(x.nom) +
            ' : tu peux partir <b>' +
            (deja ? 'quand tu veux' : 'quand tu veux à partir du ' + jourDe(lib)) +
            '</b>, sans frais et sans raison à donner.'
          : j
            ? e(x.nom) +
              " : engagé <b>jusqu'au " +
              jourDe(j) +
              '</b>, ' +
              NEO.dansJ(T.idx(j) - T.auj) +
              '. Après, tu peux partir quand tu veux.'
            : e(x.nom) + " : je ne connais <b>aucune date de fin</b>. Il revient chaque mois, tant que tu ne l'arrêtes pas.",
        notes: [
          lib ? REGLE_AN + (deja ? " L'arrêt compte un mois après ta demande." : '') : '',
          lib && !deja ? "Avant : à l'échéance écrite sur ton contrat, ou si ta situation change, un déménagement par exemple." : '',
          lib && /auto|voiture/i.test(x.nom)
            ? "Ne l'arrête pas toi-même : ton nouvel assureur s'en charge, et tu restes couvert sans trou."
            : '',
          !pr
            ? ''
            : pr.retard && pr.prevu
              ? 'Le prochain prélèvement : ' +
                P(Math.abs(b.n(pr.montant))) +
                ', prévu le ' +
                jourDe(pr.prevu) +
                (peutEtre(pr) || ', pas encore passé') +
                '.'
              : 'Le prochain prélèvement : ' + P(Math.abs(b.n(pr.montant))) + ', le ' + jourDe(pr.date) + '.',
          j ? '' : noteDe(x)
        ],
        cles: [
          ['Par mois', P(x.montant), ''],
          j
            ? [
                "D'ici là",
                P0(
                  b.sum(
                    x.dates.filter((y) => y.date <= j),
                    (y) => Math.abs(y.montant)
                  )
                ),
                'à payer'
              ]
            : ['Par an', P0(x.montant * 12), '']
        ],
        suites: [moins(c, V), tout].filter((y) => y && y[1])
      });
    }
    if (pr && / (?:quand|date|commence\w*|demarre|debut\w*|passe\w*|tombe\w*) /.test(c.s0)) {
      // on demande une date : la date d'abord
      return Object.assign(base, {
        gros: vrai,
        court: b.fjs(tard(p1) ? p1.prevu : p1.date),
        phrase:
          nom +
          ' : ' +
          (/ (?:combien|prix|cout\w*|cher|tarif) /.test(c.s0) ? '<b>' + P(vrai) + ' par mois</b>. ' : '') +
          (tard(p1)
            ? 'prévu <b>le ' + jourDe(p1.prevu) + '</b>' + (peutEtre(p1) || ', pas encore passé') + '.'
            : (/ (?:combien|prix|cout\w*|cher|tarif) /.test(c.s0)
                ? x.des
                  ? 'Ça commence'
                  : 'Le prochain prélèvement passe'
                : x.des
                  ? 'ça commence'
                  : 'le prochain prélèvement passe') +
              ' <b>le ' +
              jourDe(p1.date) +
              '</b>, ' +
              NEO.dansJ(T.idx(p1.date) - T.auj) +
              '.'),
        notes: [noteDe(x)],
        cles: [
          ['Montant', P(vrai), 'chaque mois'],
          ['Par an', P0(vrai * 12), ''],
          tot > 0.005 && seul ? ['Déjà payé', P(tot), 'en ' + b.plural(x.ops.length, 'fois', 'fois')] : null
        ].filter(Boolean),
        suites: [tout]
      });
    }
    return Object.assign(base, {
      gros: vrai,
      court: P(vrai) + ' par mois',
      phrase: nom + ' : <b>' + P(vrai) + ' par mois</b>' + (x.des ? ' ' + des(x) : '') + ', soit ' + P0(vrai * 12) + ' par an.',
      notes: [
        absent,
        noteDe(x),
        q1 && Math.abs(vrai - x.montant) >= 0.05 && seul
          ? 'Le dernier prélèvement : ' + P(vrai) + ', le ' + jourDe(q1.le) + ". J'en prévois " + P(x.montant) + ' par mois.'
          : '',
        !seul
          ? 'Avec le reste du même poste (' +
            e(nu(x.nom).trim()) +
            ') : ' +
            P(
              b.sum(
                NEO.M.rec.filter((r) => r.cat === x.cat),
                (r) => r.montant
              )
            ) +
            ' par mois.'
          : ''
      ],
      cles: [
        p1 ? ['Prochain prélèvement', b.fj(p1.date), NEO.dansJ(T.idx(p1.date) - T.auj)] : null,
        !seul
          ? ['Même prix depuis', b.fml(q1.d0.slice(0, 7)), b.plural(q1.n, 'prélèvement')]
          : tot > 0.005
            ? ['Déjà payé', P(tot), 'en ' + b.plural(x.ops.length, 'fois', 'fois')]
            : [
                'Déjà payé',
                'rien',
                x.des ? 'ça commence ' + des(x).replace(/^à partir (?:du|de) /, (m) => (m.endsWith('du ') ? 'le ' : 'en ')) : ''
              ]
      ].filter(Boolean),
      suites: [
        moins(c, V),
        officiel ? ['Le prix public', NEO.dehors.lire(officiel, officiel.trim(), null)] : null,
        tot > 0.005 ? ['Mois par mois', C.avec(cadre({q: c.q, s0: c.s0}), {m: 'evolution', ents: [{t: 'cat', v: [x.cat]}]})] : null,
        tout
      ].filter((y) => y && y[1])
    });
  };

  /* ---------- ce que j'ai compris, et ce qu'on peut changer ---------- */
  function compris(c) {
    if (c.jourj)
      return [{r: 'm', nom: c.jourj === 'aucun' ? 'On part quand ?' : c.jourj === 'rdv' ? 'Tes rendez-vous' : "C'est quand ?"}]
        .concat(c.le ? [{r: 'ct', nom: maj(c.le.nom.replace(/^d'ici (?:la |le )?/, ''))}] : [])
        .concat(
          evenements()
            .filter((x) => x.e.id === c.jourj)
            .map((x) => ({r: 'ct', nom: maj(x.nom)}))
        );
    return [
      {
        r: 'm',
        nom:
          c.ton === 'avenir'
            ? 'Le prix va bouger ?'
            : c.ton === 'tarif'
              ? 'Le prix a bougé ?'
              : c.ton === 'cher'
                ? 'Trop cher ?'
                : c.ton === 'hausse'
                  ? c.sens === 'moins'
                    ? 'Et si le prix baisse'
                    : 'Et si le prix monte'
                  : 'Contrat'
      }
    ].concat(
      c.tous ? [{r: 'ct', nom: 'Tous mes prélèvements'}] : [],
      liste()
        .filter((x) => !c.tous && c.ids.includes(x.id))
        .slice(0, 3)
        .map((x) => ({r: 'ct', nom: nu(x.nom).trim()}))
    );
  }
  const choix = (c, x) =>
    x.r === 'ct'
      ? (c.ton === 'tarif' ? [['Tous mes prélèvements', cadre({q: c.q, s0: '', ids: [], ton: 'tarif', tous: true}), !!c.tous]] : []).concat(
          liste()
            .filter((y) => !c.ton || y.mensuel)
            .map((y) => [nu(y.nom).trim(), cadre({q: c.q, s0: c.ton ? '' : c.s0, ids: [y.id], ton: c.ton}), c.ids.includes(y.id)])
        )
      : [];
  NEO.contrats = {
    liste,
    // les prélèvements de ces postes que la phrase nomme : un abonnement n'est pas tout le poste où il est rangé
    prelevements: (cats, s0) =>
      recsDe(
        {s0},
        cats.map((cat) => ({cat}))
      ),
    evenements,
    rdv,
    prochainRdv,
    nommes,
    // un contrat qui n'a pas commencé : son nom, son prix et sa date
    depart: (ids) => {
      const x = liste().find((y) => ids.includes(y.id) && y.des);
      return x ? {nom: nu(x.nom).trim(), montant: x.montant, quand: des(x), des: x.des} : null;
    },
    avenirTout,
    // les contrats de ces postes que tu ne peux pas encore quitter librement
    engages: (E) => {
      const z = B().addDays(NEO.M.connuLe || NEO.M.today, -75),
        L = C.filtrer({m: 'depense', ents: E || [], mots: [], per: []}, null).filter((o) => o.date >= z),
        K = new Set(L.map((o) => o.cat));
      return liste()
        .filter((x) => x.mensuel && K.has(x.cat) && finDe(x))
        .map((x) => ({nom: x.nom, le: jourDe(finDe(x))}));
    },
    lire,
    avis,
    secours,
    compris,
    choix,
    sait: (c) => c.m === 'contrats',
    nom: (c) =>
      compris(c)
        .map((x) => x.nom)
        .join(' · ')
  };
})();
