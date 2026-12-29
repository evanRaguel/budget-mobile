'use strict';
/* « Dans tes notes ». Une question qu'aucun calcul ne sait lire a peut-être sa réponse dans ce que ton agent a déjà écrit :
   tes choses à faire, tes alertes, tes pistes, les nouvelles qui te touchent, ce que tu lui as répondu, vos messages.
   Les mots rares de ta question décident, jamais un mot courant ; sans eux, rien n'est proposé.
   Ce n'est pas un calcul : la note est montrée telle qu'elle est écrite, avec sa date, et ta question part quand même chez Claude. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    A = NEO && NEO.autrement;
  if (!A || !C) return;
  const {cadre} = A.outils,
    B = () => window.BUDGET,
    M = () => NEO.M,
    T = (s) => NEO.texte(s),
    e = (s) => B().esc(s),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------- 1. les mots qui comptent ---------- */
  const VIDES = new Set(
      (
        'a ai aie aient ait alors ainsi apres as au aucun aucune aura aurai aurais aurait aussi autre autres aux avais avait avant avec avez avoir avons ' +
        'bien bon bonne car ca ce ceci cela celle celles celui ces cet cette ceux chaque chez ci combien comme comment c d dans de deja depuis des dernier derniere derniers dernieres ' +
        'dire dis dit dites dois doit doivent donc dont du elle elles en encore entre est et etais etait etant ete etes etre eu eux fais fait faire faites faut faudra faudrait fera ferai fini fois font ' +
        'gros grosse hein hier ici il ils j je jour jours jusqu jusque juste l la le les leur leurs lui m ma mais maintenant me meme memes mes mets met mettre mieux moi moins mois mon n ne ni nom non nos notre nous ' +
        'on ont ou ouu oui par parce parle parler pas passe pense penses peu peut peuvent peux plus plutot possible pour pourquoi pourrais pourrait premier premiere prend prendre prends pres presque prochain prochaine puis puisque ' +
        'qu quand que quel quelle quelles quelqu quelque quelques quels qui quoi quoique rappel rappelle redis rien s sa sais sait sans se selon sera serai serais serait seront ses seul seulement si soit sommes son sont sous souvent suis sur ' +
        't ta tant te tel telle tes toi ton toujours tous tout toute toutes tres trop trouve trouver truc trucs tu un une va vais vas vers veut veux viens vient voici voila voir vois vont vos votre vous vrai vraiment y ' +
        'janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre lundi mardi mercredi jeudi vendredi samedi dimanche ' +
        'euro euros annee annees an ans semaine semaines argent chose choses sinon exactement stp svp merci bonjour salut claude agent note notes noter ecrit penser savoir sert question ' +
        'manque manques manquent manquer suffit suffire suffisent compter comptes arrete arretes arreter arreterai rendu rendue quoique'
      ).split(' ')
    ),
    // une même chose, dite de plusieurs façons
    PAREIL = {};
  [
    'paye paie payes salaire salaires remuneration',
    'mail mails email message messages courrier courriers lettre lettres',
    'ecrire ecrive ecris ecrives ecrivent ecrirai ecrivais contacter contacte joindre',
    'box livebox',
    'essence gazole gasoil diesel carburant',
    'voiture auto bagnole caisse vehicule',
    'telephone tel mobile forfait portable operateur',
    'envoyer envoie envoies envoi envois envoye envoyez transmettre',
    'kilometrage kilometrages kilometre kilometres km compteur',
    'garder garde gardes conserver conserve',
    'numero numeros num',
    'appart appartement logement logements',
    'rh employeur patron boss entreprise boite',
    'cfa ecole centre',
    'banque banques bancaire bancaires',
    'impot impots fisc fiscal',
    'medecin docteur toubib',
    'mutuelle complementaire',
    'repondre repondu reponse repond reponses',
    'ouvrir ouvre ouvert ouverte ouverts',
    'droit droits eligible',
    'augmente augmenter augmentation augmentations augmentent hausse hausses',
    'prime primes bonus',
    'rembourse rembourser remboursement remboursements remboursee',
    'annuler resilier resilie resiliation',
    'rentree', // la rentrée n'est pas « rentrer »
    'vacances voyage croisiere',
    'enfant fils fille bebe',
    'date dates delai delais limite limites echeance'
  ].forEach((l) => {
    const W = l.split(' ');
    W.forEach((w) => (PAREIL[w] = W[0]));
  });
  const FIN =
    /(?:issements?|atrices?|ateurs?|ations?|ements?|ances?|ables?|eraient|erions|erais|erait|eront|erons|erai|eras|erez|aient|antes?|era|ions|ait|ais|ees?|ent|ant|ons|ez|er|ir|es|e|s|x)$/;
  const racine = (w) => {
    if (PAREIL[w]) return PAREIL[w];
    if (/\d/.test(w)) return w;
    const r = w.length > 4 ? w.replace(FIN, '') : w.replace(/[sx]$/, '');
    return r.length < 3 ? w : r;
  };
  const jetons = (t) =>
    NEO.plat(String(t || '').replace(/(\d)[\s\u00a0\u202f](?=\d{3}\b)/g, '$1'))
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 1 && !VIDES.has(w))
      .map(racine);

  /* ---------- 2. tout ce que ton agent a écrit ---------- */
  let K = null,
    KM = null,
    KN = -1;
  // une phrase longue se coupe entre deux phrases, jamais au milieu d'un mot
  const debut = (t, n) => {
    t = String(t || '').trim();
    if (t.length <= n) return t;
    const s = t.slice(0, n + 1).match(/^[\s\S]*[.!?…](?=\s)/);
    if (s && s[0].length > n * 0.35) return s[0];
    return t.slice(0, n).replace(/[\s,;:]+\S*$/, '') + '…';
  };
  function corpus() {
    const m = M(),
      D = m.D,
      Me = NEO.discussion ? NEO.discussion.messages() : [];
    if (K && KM === m && KN === Me.length) return K;
    const b = B(),
      L = [],
      auj = m.today,
      vif = (x) => !x.fin || String(x.fin).slice(0, 10) >= auj,
      plus = (k, id, titre, corps, o) => {
        const x = Object.assign({k, id: String(id), titre: String(titre || ''), corps: String(corps || ''), w: 1}, o || {});
        x.t = new Set(jetons(x.titre));
        x.c = new Set(jetons(x.corps + ' ' + (x.mots || '')));
        L.push(x);
      };
    (D.actions || [])
      .filter((a) => !a.fait && a.texte && vif(a))
      .forEach((a) => plus('action', a.id, NEO.choseCourte(a.texte)[0], a.texte, {quand: a.echeance, w: 1.04}));
    (D.alertes || [])
      .filter((a) => a.message && vif(a))
      .forEach((a) => plus('alerte', a.id, debut(a.message, 90), a.message, {date: a.date, w: 1.02}));
    (D.veille || [])
      .filter((v) => v.titre && v.statut !== 'archive' && vif(v))
      .forEach((v) =>
        plus('veille', v.id, v.titre, (v.pour_toi || '') + ' ' + (v.resume || '') + ' ' + (v.doute || ''), {
          mots: v.nom || '',
          date: v.verifie_le || v.date,
          v
        })
      );
    (D.fil || [])
      .filter((f) => f.titre)
      .forEach((f) => plus('fil', f.id, f.titre, (f.resume || '') + ' ' + ((f.effet || {}).t || ''), {date: f.date, f, w: 0.97}));
    (D.apprendre || []).filter((p) => p.retenu).forEach((p) => plus('dit', p.id, p.question, p.retenu, {date: p.repondu_le, w: 0.95}));
    (D.connaissances || [])
      .filter((x) => x.explication)
      .forEach((x, i) => plus('su', x.id || 'su' + i, x.nom || x.motif, x.explication, {w: 0.95}));
    // vos derniers messages, un paragraphe à la fois
    Me.filter((x) => x.de === 'claude' && x.t && b.diffDays(String(x.at).slice(0, 10), auj) <= 8).forEach((x) =>
      String(x.t)
        .split(/\n+/)
        .map((p) =>
          p
            .replace(/\*\*/g, '')
            .replace(/^\s*(?:[-*•]|\d+\.)\s+/, '')
            .trim()
        )
        .filter((p) => p.length > 40)
        .forEach((p, i) => plus('message', x.id + '/' + i, debut(p, 70), p, {date: String(x.at).slice(0, 10), w: 0.9}))
    );
    // « Assurance auto (Untel) » : le nom de l'enseigne vaut le nom de la chose, et l'inverse
    const duo = {};
    try {
      NEO.contrats.liste().forEach((x) => {
        const n = String(x.nom || '').match(/^(.+?) \((.+)\)$/);
        if (!n) return;
        const y = jetons(n[1])[0],
          z = jetons(n[2])[0];
        if (y && z) {
          (duo[z] = duo[z] || []).push(y);
          (duo[y] = duo[y] || []).push(z);
        }
      });
    } catch (x) {
      // sans contrats lus, les mots restent ce qu'ils sont
    }
    const df = {};
    L.forEach((x) => new Set([...x.t, ...x.c]).forEach((w) => (df[w] = (df[w] || 0) + 1)));
    K = {L, df, duo, n: L.length};
    KM = m;
    KN = Me.length;
    return K;
  }

  /* ---------- 3. chercher ---------- */
  // rend les notes qui parlent de ta question, la plus sûre d'abord. `part` : la part de tes mots qu'on y retrouve, les rares comptant double
  function chercher(q) {
    if (!M() || !q) return [];
    const {L, df, duo, n} = corpus(),
      W = Array.from(new Set(jetons(q)));
    if (!W.length || W.length > 9 || !n) return [];
    const poids = (w) => Math.log((n + 1) / ((df[w] || 0) + 0.5)),
      tot = W.reduce((s, w) => s + (df[w] ? poids(w) : poids(w) * 0.8), 0),
      rare = (w) => df[w] && df[w] <= Math.max(3, n * 0.09),
      // un verbe tout seul (« arrêter de travailler ») n'est pas un sujet
      verbe = /[a-z]{2}(?:er|ir|oir|dre|tre)$/.test(
        NEO.plat(q)
          .split(/[^a-z0-9]+/)
          .filter((w) => w.length > 1 && !VIDES.has(w))[0] || ''
      ),
      combien = /\bcombien\b/.test(NEO.plat(q)),
      quand = /\b(?:quand|jusqu|date|delai)\b/.test(NEO.plat(q));
    return L.map((x) => {
      let s = 0,
        r = 0,
        k = 0,
        titre = 0;
      W.forEach((w) => {
        const V = [w].concat(duo[w] || []),
          t = V.some((y) => x.t.has(y)),
          c = t || V.some((y) => x.c.has(y));
        if (!c) return;
        s += poids(w) * (t ? 1 : 0.86);
        k++;
        if (t) titre++;
        if (rare(w)) r++;
      });
      let part = tot ? s / tot : 0;
      if (combien && !/\d\s?€|\d €/.test(x.titre + ' ' + x.corps)) part -= 0.08;
      if (quand && !(x.quand || /\b(?:avant|jusqu|dès|le \d)/.test(x.corps))) part -= 0.05;
      return {x, part: part * x.w, r, k, titre};
    })
      .filter(
        (y) =>
          y.part >= 0.62 && y.r > 0 && ((y.k > 1 && (y.titre > 0 || y.k > 2)) || (W.length === 1 && !verbe && y.titre && df[W[0]] <= 4))
      )
      .sort((y, z) => z.part - y.part || String(y.x.quand || '9').localeCompare(String(z.x.quand || '9')));
  }

  /* ---------- 4. la réponse ---------- */
  const cle = (x) => x.k + ':' + x.id,
    trouver = (k) => corpus().L.find((x) => cle(x) === k),
    pisteDe = (x) => (x.k === 'veille' && window.PISTES ? window.PISTES.trouver(M(), window.PISTES.cle(x.id)) : null),
    court = (x) => {
      const p = pisteDe(x);
      return p ? p.nom : maj(debut(x.titre.replace(/ :.*$/, ''), 34));
    };
  function pour(q) {
    const L = chercher(q);
    if (!L.length) return null;
    const haut = L[0].part,
      autres = L.slice(1)
        .filter((y) => y.part >= haut - 0.2 && court(y.x) !== court(L[0].x))
        .slice(0, 3);
    return cadre({q, s0: C.norm(q), m: 'note', note: cle(L[0].x), autres: autres.map((y) => cle(y.x)), part: L[0].part});
  }
  C.REP.note = (c) => {
    const x = trouver(c.note);
    if (!x) return null;
    const b = B(),
      m = M(),
      le = (d) => 'le ' + b.fj(String(d).slice(0, 10)) + (String(d).slice(0, 4) !== m.today.slice(0, 4) ? ' ' + String(d).slice(0, 4) : ''),
      p = pisteDe(x),
      point = (t) => t.replace(/\s*\.?$/, '.'),
      corps =
        x.k === 'action'
          ? '<b>' +
            (x.quand
              ? x.quand < m.today
                ? 'Prévu ' + le(x.quand) + ', pas encore fait'
                : 'À faire, ' + le(x.quand) + ' au plus tard'
              : 'À faire') +
            '.</b> ' +
            T(debut(x.corps, 340))
          : x.k === 'veille'
            ? '<b>' + T(point(x.titre)) + '</b> ' + T(debut(x.v.pour_toi || x.v.resume, 300))
            : x.k === 'fil'
              ? '<b>' + T(point(x.titre)) + '</b> ' + T(debut(((x.f.effet || {}).t ? x.f.effet.t + ' ' : '') + (x.f.resume || ''), 260))
              : x.k === 'dit'
                ? 'Tu me l’as dit '.replace('’', "'") + (x.date ? le(x.date) : '') + '. ' + T(debut(x.corps, 300))
                : x.k === 'message'
                  ? 'Je te l’ai écrit '.replace('’', "'") + le(x.date) + ' : ' + T(debut(x.corps, 320))
                  : T(debut(x.corps, 320)),
      autres = (c.autres || []).map(trouver).filter(Boolean),
      lien = x.k === 'fil' ? (x.f.source || {}).u : x.k === 'veille' ? x.v.lien : '',
      etape = p && p.active && p.E.prochaine;
    return {
      gros: null,
      court: 'dans tes notes',
      phrase: corps,
      notes: [
        etape ? 'Prochaine étape : ' + T(b.min1(etape.t)) + '.' : '',
        x.k === 'veille' && x.v.doute ? 'Ce qui peut coincer : ' + T(debut(x.v.doute, 220)) : '',
        x.date && (x.k === 'veille' || x.k === 'fil' || x.k === 'alerte') ? 'Noté ' + le(x.date) + '.' : ''
      ].filter(Boolean),
      act: p
        ? ['Ouvrir la fiche', 'fp-fiche', ' data-id="' + e(p.id) + '"']
        : x.k === 'action'
          ? ['Ouvrir ma liste', 'dossier', ' data-v="accueil" data-ancre="actions"']
          : /^https:\/\//.test(lien || '')
            ? ['Voir la source', 'g-source', ' data-u="' + e(lien) + '"']
            : null,
      suites: autres.map((y) => [
        court(y),
        cadre({q: c.q, s0: c.s0, m: 'note', note: cle(y), autres: [c.note].concat(c.autres.filter((z) => z !== cle(y))), part: c.part})
      ]),
      ops: [],
      n: 0,
      source: {
        action: 'Ta liste de choses à faire.',
        alerte: 'Tes alertes.',
        veille: 'Tes fiches de veille.',
        fil: 'Les nouvelles qui te touchent.',
        dit: 'Tes réponses à mes questions.',
        su: "Ce que j'ai appris de tes paiements.",
        message: 'Notre discussion.'
      }[x.k]
    };
  };

  const {sait: sait0, compris: compris0, choix: choix0, nom: nom0} = A,
    est = (c) => c.m === 'note';
  A.sait = (c) => est(c) || sait0(c);
  A.nom = (c) => (est(c) ? 'Dans tes notes' : nom0(c));
  A.compris = (c) => (est(c) ? [{r: 'm', nom: 'Dans tes notes'}] : compris0(c));
  A.choix = (c, x) => (est(c) ? [] : choix0(c, x));
  NEO.notes = {pour, chercher, corpus, jetons};
})();
