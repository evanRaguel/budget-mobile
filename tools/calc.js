/* Calcule les chiffres de la page avec SON moteur (app.js), sans navigateur : l'agent répond avec exactement
   les mêmes chiffres que ceux qu'Evan voit.
   Usage : node tools/calc.js <dossier du site> <data.json> [--achat 149] [--analyse] [--releve <fichier.csv>]
   --analyse : abonnements, frais bancaires sur 12 mois, dates des 60 prochains jours et fraîcheur (plus4.js de la page).
   --releve  : relevé CSV de la banque comparé ligne par ligne aux opérations (même règle que la carte « Ton relevé »).
   --annee 2026 : l'année en chiffres (même calcul que la carte « Ton année en chiffres »). compte_juste = le solde du 1er janvier, plus tout ce
              qui est entré, moins tout ce qui est sorti, donne le solde de fin au centime ; sinon ecart dit de combien, à expliquer avant d'écrire.
   --mois 2026-12 : le mois en chiffres, poste par poste (prévu, réel, moyenne 12 mois, même mois l'an dernier) et l'audit de sa fin de mois.
              salaire = arrivé ce mois-là ; salaire_compte_a_son_mois = la paye faite pour ce mois, même arrivée avant lui.
   --trier [reperes.json] : les opérations « À identifier » que le trieur de la page sait ranger presque à coup sûr (il s'est noté sur tout le passé),
              avec la catégorie, sa certitude et ce qui le fait pencher. Les autres restent pour Evan (Explorer → Trier tes tickets).
              selon_ses_regles = les anciennes opérations qui contredisent une règle qu'il a donnée (jamais celles qu'il a corrigées lui-même).
   Toujours : deux_moteurs = le verdict du deuxième moteur (moteur/juge.js) sur les chiffres de la page {compares, desaccords, exemples, suspects}.
   --dehors : les chiffres du dehors (valeur, qui la donne, ce qu'elle change pour lui), les nouvelles triées avec leur effet en euros, les dates guettées
              et ce que le robot du matin a lu : les mêmes que dans l'espace Agent de la page.
   --titres : la presse du matin, rangée comme « La une de ce matin » : les sujets, ce que chacun touche chez lui, et a_verifier = les plus utiles que
              personne n'a encore vérifiés (jamais ceux qu'il a écartés, ni ceux dont l'article est déjà cité dans le journal de l'agent).
              Un titre n'est pas un fait : rien de tout ça ne se répète à Evan sans avoir ouvert l'article.
   --envois <dossier> : compte aussi les envois pas encore intégrés (fichiers envois/*.json du dépôt privé), exactement comme la page
              (dépenses en attente, annulations, catégories, soldes saisis…). Sert à la réponse rapide. Jamais avec --resume : le widget
              rejoue lui-même ces envois.
   --resume : SEULEMENT le résumé lu par le widget iPhone (resume.json du dépôt privé), fabriqué par moteur/resume.js : les chiffres et les
              notifications d'aujourd'hui et des sept jours suivants, les alertes non lues, et de quoi refaire au centime ce que fait la page
              avec une dépense pas encore intégrée : traites, quotidien, mois_clos, prov, banque_recente, provisoires, lues
              (widget/budget-widget.js, fonction ajuste). La page pose à côté son propre résumé (widget.json) dès qu'Evan y change quelque
              chose : ne pas y toucher, le widget l'ignore dès que data.json est refait.
   À côté de data.json (dépôt privé), capteurs/ (ce que le robot du matin a lu) et reglages.json (ce qu'Evan a coché ou écarté) sont pris
   en compte tout seuls, comme sur la page, avec reperes.json (les noms des commerçants). Données exportées ailleurs (/tmp/data.json) :
   ces fichiers sont pris dans le clone du dépôt privé, ~/bd. --capteurs <dossier> : prendre les lectures du robot ailleurs.
   Le dossier du site contient index.html et app.js ; data.json est écrit par tools/build.py … - - <email> --plain data.json
   (le fichier du dépôt privé budget-data). Aucune clé, aucun chiffrement : data.json est donné à app.js comme s'il
   venait du dépôt privé (API GitHub simulée en mémoire, aucun appel réseau).
   Il faut jsdom : npm i --prefix /tmp/calc jsdom@24, puis NODE_PATH=/tmp/calc/node_modules node tools/calc.js …
   Sortie : un JSON (montants en euros). */
'use strict';
const fs = require('fs'), path = require('path');
const {JSDOM} = require('jsdom');

const [site, plainf, ...rest] = process.argv.slice(2);
if (!site || !plainf) { console.error('Usage : node calc.js <dossier du site> <data.json> [--achat 149]'); process.exit(1); }
const ia = rest.indexOf('--achat');
const achat = ia >= 0 ? parseFloat(String(rest[ia + 1] || '').replace(',', '.')) : null;
const ir = rest.indexOf('--releve'), releveF = ir >= 0 ? rest[ir + 1] : null;
const analyse = rest.includes('--analyse'), dehors = rest.includes('--dehors'), titres = rest.includes('--titres');
const iy = rest.indexOf('--annee'), annee = iy >= 0 ? parseInt(rest[iy + 1], 10) : null;
const im = rest.indexOf('--mois'), moisB = im >= 0 ? String(rest[im + 1] || '') : null;
const resumeMode = rest.includes('--resume');
const it = rest.indexOf('--trier'), trier = it >= 0, reperesF = trier && rest[it + 1] && !/^--/.test(rest[it + 1]) ? rest[it + 1] : null;
const ie = rest.indexOf('--envois'), envoisDir = ie >= 0 ? rest[ie + 1] : null;
if (envoisDir && resumeMode) { console.log(JSON.stringify({erreur: '--envois ne va pas avec --resume : le widget rejoue lui-même les envois'})); process.exit(1); }
if (ie >= 0 && !(envoisDir && fs.existsSync(envoisDir) && fs.statSync(envoisDir).isDirectory())) { console.log(JSON.stringify({erreur: '--envois : dossier introuvable : ' + envoisDir})); process.exit(1); }

// ce que la page lit en plus de data.json dans le dépôt privé ; un fichier absent ou abîmé ne bloque rien
const voisin = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
// d'abord à côté de data.json, sinon dans ~/bd : sans eux, un bilan écrit depuis /tmp/data.json nommait les commerçants autrement que la page
const COTE = [path.dirname(path.resolve(plainf)), path.join(require('os').homedir(), 'bd')], aCote = (nom) => COTE.map((d) => voisin(path.join(d, nom))).find((x) => x) || null;
const ic = rest.indexOf('--capteurs'), capteursDir = ic >= 0 ? String(rest[ic + 1] || '') : COTE.map((d) => path.join(d, 'capteurs')).find((d) => fs.existsSync(d)) || path.join(COTE[0], 'capteurs');
const capteur = (nom) => voisin(path.join(capteursDir, nom + '.json')), reglages = aCote('reglages.json');
// les noms d'enseignes et de villes rangés à côté de data.json : les mêmes que sur la page, dans tous les modes
const reperes = aCote('reperes.json');

const html = fs.readFileSync(path.join(site, 'index.html'), 'utf8').replace(/<script src="[^"]+"( defer)?><\/script>/g, '');
const donnees = fs.readFileSync(plainf, 'utf8');
JSON.parse(donnees); // data.json illisible → arrêt tout de suite
let app = fs.readFileSync(path.join(site, 'app.js'), 'utf8');
// les noms de commerçants et la prévision des dépenses (chargés avant app.js, comme dans la page)
const avant = ['marchands.js', 'prevoir.js'].map((f) => path.join(site, 'moteur', f)).filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f, 'utf8'));
const erreurs = [];
// envois pas encore intégrés : mis dans la mémoire de la page comme s'ils venaient de partir de cet appareil (la page les applique au premier rendu)
const envoisLus = !envoisDir ? [] : fs.readdirSync(envoisDir).filter((f) => /\.json$/.test(f) && !/^ping-/.test(f)).sort().map((f) => {
  try { return JSON.parse(fs.readFileSync(path.join(envoisDir, f), 'utf8')); } catch (e) { erreurs.push('envoi illisible : ' + f); return null; }
}).filter((e) => e && e.id && e.type && e.at);
// faux jeton : il ne sort jamais d'ici, la lecture du dépôt est simulée
function ouvrir(texte) {
  const dom = new JSDOM(html, {url: 'https://evanraguel.github.io/budget-mobile/#t=github_pat_calcul_local_sans_reseau_0000', runScripts: 'outside-only', pretendToBeVisual: true});
  const w = dom.window;
  w.fetch = async (url) => {
    if (/\/contents\/data\.json(\?|$)/.test(String(url))) return {ok: true, status: 200, text: async () => texte, json: async () => JSON.parse(texte)};
    return {ok: false, status: 404, text: async () => '{}', json: async () => ({})};
  };
  w.TextDecoder = TextDecoder; w.TextEncoder = TextEncoder;
  w.matchMedia = () => ({matches: false}); w.scrollTo = () => {};
  w.addEventListener('error', (e) => erreurs.push(String(e.message)));
  w.NEO = {capteur};
  if (reglages) w.localStorage.setItem('budget-reg', JSON.stringify(reglages));
  if (envoisLus.length) w.localStorage.setItem('budget-ev', JSON.stringify(envoisLus.map((e) => Object.assign({}, e, {sent: true}))));
  avant.forEach((c) => w.eval(c));
  if (reperes && w.MARCHANDS && w.MARCHANDS.configurer) w.MARCHANDS.configurer(reperes);
  w.eval(app);
  return w;
}
const w = ouvrir(donnees);
// moteur/*.js, plus.js et plus4.js : les mêmes analyses que la page (chiffres du dehors, nouvelles, pistes d'argent, abonnements, frais, dates, relevé)
[path.join('moteur', 'pistes.js'), path.join('moteur', 'appels.js'), path.join('moteur', 'mesures.js'), path.join('moteur', 'fil.js'), path.join('moteur', 'matin.js'), path.join('moteur', 'resume.js'), 'plus.js', 'plus4.js'].forEach((f) => { const p = path.join(site, f); if (fs.existsSync(p)) { try { w.eval(fs.readFileSync(p, 'utf8')); } catch (e) { erreurs.push(f + ' : ' + e.message); } } });

/* ---------- deux moteurs, un verdict ----------
   Le deuxième moteur de la page (moteur/juge.js) refait les chiffres du premier d'une autre façon : comptabilité en partie double, en centimes,
   calendrier tourné page par page. 0 désaccord : les deux tombent sur le même centime partout. Sinon : combien, lesquels, et l'opération
   qu'il soupçonne (perdue, comptée deux fois, montant abîmé, rangée ailleurs). */
function deuxMoteurs(M) {
  const lire = (f) => { const p = path.join(site, f); if (!fs.existsSync(p)) return false; w.eval(fs.readFileSync(p, 'utf8')); return true; };
  try {
    if (!w.MARCHANDS) lire(path.join('moteur', 'marchands.js'));
    if (!lire(path.join('moteur', 'juge.js')) || !lire(path.join('neo', 'temps.js'))) return null; // une page d'avant la vague 10
    const B = w.BUDGET, jourDe = (s) => new Intl.DateTimeFormat('en-CA', {timeZone: B.TZ, year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(s));
    const J = w.JUGE.juger({
      brut: B.brut(), envois: M.D.events || [], banque: B.BANQ, jour: M.today, dateDe: jourDe, lireLibelle: null, M, T: w.TEMPS.construire(M), X: null,
      regles: {groupes: B.GROUPES, projets: B.PROJETS, quotidien: B.QUOTIDIEN, gains: B.REVENUS, enfant: B.PERSO.enfant},
    });
    const mots = {eur: B.eur, date: (d) => B.fj(d) + ' ' + d.slice(0, 4), mois: B.fml, nb: (n, m) => B.plural(n, m)}, net = (t) => String(t).replace(/[\u00a0\u202f]/g, ' ');
    const exemples = [], suspects = [];
    J.familles.forEach((f) => f.faux.slice(0, 2).forEach((k) => { if (exemples.length < 8) exemples.push({quoi: net(w.JUGE.dire(J, f, k, mots).nom), moteur_1: f.v1[k], moteur_2: f.v2[k]}); }));
    if (J.ko) w.JUGE.enqueter(J).slice(0, 3).forEach((p) => suspects.push({genre: p.genre, montant: p.c / 100, operation: p.ligne ? {date: p.ligne.o.date, libelle: p.ligne.o.lib, categorie: p.ligne.cat} : null}));
    return {compares: J.n, desaccords: J.ko, exemples, suspects: J.ko ? suspects : undefined};
  } catch (e) { return {erreur: 'le deuxième moteur est tombé en panne : ' + e.message}; }
}

/* ---------- ce que la page a compris sans que la banque le détaille ----------
   Quand la banque n'envoie que son solde, la page reconnaît chaque matin ce qui est parti (prélèvement habituel, somme à payer, paye).
   Ces lignes se refont à chaque calcul : l'agent les lit pour répondre et pour ne pas crier à l'écart, il ne les écrit jamais dans la base. */
function luDansLeSolde(M) {
  const L = M.lues || {}, lignes = ((M.D.lues || {}).lignes || []).map((x) => ({date: x.date, vu_le: x.vuLe, quoi: x.libelle, montant: x.montant, categorie: x.categorie, reconnue: x.reconnue === 'reste' ? null : x.reconnue}));
  return lignes.length ? {depuis: L.depuis, jusqu_au: L.au, lignes, depense_sans_detail: L.sans, recu_sans_detail: L.recu} : undefined;
}
// les sommes à payer que la page a barrées seule. operation : celle de la base, à noter sur l'échéance ; null : lue dans le solde, rien à écrire
function echeancesVues(M) {
  const L = Array.from(M._reglees || []).filter(([e]) => e.vueParMoi).map(([e, o]) => ({id: e.id, quoi: w.BUDGET.nomDu(e), montant: e.montant, payee_le: o.date, operation: o.reconnue ? null : o.id}));
  return L.length ? L : undefined;
}

/* ---------- le tri que l'agent peut faire seul ----------
   Le trieur devine chaque opération du passé avec celles d'avant seulement : c'est sa note. Il ne range une opération seule que s'il
   dépasse 97 % ET si l'enseigne, une règle d'Evan ou un nom connu de tous le dit (jamais sur le seul montant). L'enseigne compte si le
   prix y est déjà connu, ou si elle est allée au moins 3 fois sur 3 dans le même poste et que c'est moins de 20 €. Un virement, une
   opération d'au moins 100 € ou une règle d'Evan qui la laisse exprès sans catégorie : toujours pour lui. */
const SEUIL = 0.97, PLAFOND = 100, SANS_NOM = 'À identifier';
function ranger(M) {
  ['marchands.js', 'trieur.js'].forEach((f) => { if (!w[f === 'marchands.js' ? 'MARCHANDS' : 'TRIEUR']) w.eval(fs.readFileSync(path.join(site, 'moteur', f), 'utf8')); });
  if (reperesF) w.MARCHANDS.configurer(JSON.parse(fs.readFileSync(reperesF, 'utf8')));
  w.TRIEUR.brancher(w.MARCHANDS);
  const regles = (M.D || {}).connaissances || [], N = w.TRIEUR.rejouer(M.ops, regles), sures = []; let lui = 0;
  const laissee = (o) => { const W = w.TRIEUR.mots(o.libelle); return regles.some((r) => r.categorie === SANS_NOM && w.TRIEUR.mots(r.motif).length && w.TRIEUR.mots(r.motif).every((m) => W.includes(m))); };
  M.ops.filter((o) => o.cat === SANS_NOM && o.montant).forEach((o) => {
    if (laissee(o)) return;
    const r = N.modele.lire(o), i = r.indices[0] || {}, type = w.MARCHANDS.lire(o.libelle).type;
    const preuve = i.sorte === 'regle' || i.sorte === 'frais' || i.sorte === 'dico' || (i.sorte === 'ici' && i.cat === r.cat && (r.prixConnu || (i.n >= 3 && i.n === i.sur && Math.abs(o.montant) < 20)));
    if (r.p < SEUIL || r.cat === SANS_NOM || !preuve || type === 'virement' || Math.abs(o.montant) >= PLAFOND) { lui++; return; }
    const pourquoi = i.sorte === 'regle' ? 'règle d\'Evan : ' + i.mots.join(' ') : i.sorte === 'frais' ? 'frais de la banque' : i.sorte === 'dico' ? '« ' + i.mot + ' », nom connu de tous'
      : 'même enseigne (' + r.marchand + ') : ' + i.n + ' fois sur ' + i.sur + ' dans ce poste' + (r.prixConnu ? ', à un prix proche' : '');
    sures.push({id: o.id || null, mois: o.mois, date: o.date, libelle: o.libelle, montant: o.montant, ancienne: SANS_NOM, categorie: r.cat, certitude: Math.round(r.p * 1000) / 1000, pourquoi});
  });
  // une règle d'Evan vaut aussi pour le passé : les anciennes opérations rangées autrement, sauf celles qu'il a corrigées lui-même
  const T = new Map(((M.D || {}).transactions || []).map((t) => [t.id, t])), selon = (o, cat) => w.TRIEUR.modele([], regles.filter((x) => x.categorie === cat)).lire(o);
  const regle = M.ops.filter((o) => o.montant && o.cat !== SANS_NOM).map((o) => ({o, r: N.modele.relire(o)})).filter(({o, r}) => {
    const t = T.get(o.id) || {}; if ((r.indices[0] || {}).sorte !== 'regle' || r.cat === o.cat || o.precision || t.modifie_par === 'Evan') return false;
    return (selon(o, o.cat).indices[0] || {}).sorte !== 'regle'; // deux règles qui se contredisent : rien ne change
  }).map(({o, r}) => ({id: o.id || null, mois: o.mois, date: o.date, libelle: o.libelle, montant: o.montant, ancienne: o.cat, categorie: r.cat, pourquoi: 'règle d\'Evan : ' + r.indices[0].mots.join(' ')}));
  return {note: {relues: N.n, justes: N.juste, quand_il_est_sur: N.sur}, sures, selon_ses_regles: regle, pour_evan: lui};
}

/* ---------- la presse du matin ----------
   Les sujets de « La une de ce matin », dans le même ordre. a_verifier : au plus 3 sujets récents qui touchent son argent et que l'agent
   n'a pas encore ouverts. Ceux qu'Evan a demandés passent devant. */
function presse(M) {
  const S = w.MATIN ? w.MATIN.sujets(M) : null, B = w.BUDGET;
  if (!S) return {erreur: 'aucun titre lu par le robot (capteurs/titres.json)'};
  const net = (t) => String(t == null ? '' : t).replace(/<[^>]+>/g, '').replace(/[\u00a0\u202f]/g, ' ');
  const ouverts = ((M.D || {}).journal || []).map((j) => String(j.ref || '')).join(' ');
  const page = (t) => ({titre: net(t.t), source: t.n, date: t.d, lien: t.u});
  const dire = (g) => ({sujet: g.nom || null, ...page(g.une), autres: g.L.slice(1, 4).map(page), touche: g.touche ? net(g.touche.t) : null,
    deja_verifie: g.verifie ? {id: g.verifie.id, titre: net(g.verifie.titre)} : null, demande_par_evan: g.demande || undefined});
  const L = S.filter((g) => !g.ecarte), vieux = (g) => B.diffDays(g.une.d, M.today);
  const libre = (g) => !g.verifie && !g.L.some((t) => ouverts.includes(t.u));
  const V = L.filter((g) => libre(g) && (g.demande || (g.touche && g.touche.n >= 2 && vieux(g) <= 7)));
  V.sort((a, c) => !!c.demande - !!a.demande || c.poids - a.poids);
  return {lus_le: (capteur('titres') || {}).lu_le || null, sujets: L.length, a_verifier: V.slice(0, 3).map(dire), la_une: L.slice(0, 12).map(dire)};
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- résumé pour le widget iPhone (resume.json) ----------
   La fabrique est celle de la page (moteur/resume.js) : les chiffres de « Maintenant » calculés par app.js, aujourd'hui et chacun des
   sept jours suivants (comme si Evan ouvrait la page ces jours-là avec les mêmes données). Le widget et le briefing de 7 h montrent donc
   le bon jour avant la mise à jour de 8 h 27, et même si cet agent ne passe plus pendant une semaine. */
const JOURS_D_AVANCE = 7;
async function resume(M) {
  const B = w.BUDGET, R = w.RESUME;
  const jours = [R.jour(M)];
  for (let k = 1; k <= JOURS_D_AVANCE; k++) jours.push(R.jour(B.modeleLe(B.addDays(M.today, k))));
  // celles qui servent encore : ni lues, ni dépassées, ni réglées (app.js, alertesUtiles)
  const alertes = M.alertes.slice(0, 3).map((a) => ({id: a.id || '', niveau: a.niveau || 'info', date: a.date || '', message: String(a.message)}));
  // ce qui doit sonner aujourd'hui, une seule fois chaque (la version 2 du widget lit celles-ci, la version 3 celles de jours[].notifs)
  const notifs = jours[0].notifs;
  // ce que je prévois aujourd'hui, écrit avant de connaître la suite : le robot du matin le range dans capteurs/previsions.json
  const prevision = M.prev ? {date: M.today, h: [7, 14, 30].map((h) => { const b = M.prev.bande(h); return {h, lo: r2(b.lo), me: r2(b.me), hi: r2(b.hi)}; })} : null;
  return Object.assign({v: 3, genere: M.D.generated_at || '', calcule: new Date().toISOString(), page: 'https://evanraguel.github.io/budget-mobile/',
    prevision, jours, alertes, notifs, categories: B.categories(M.D).filter((c) => (B.PROJETS || []).indexOf(c) < 0)}, R.rejeu(M));
}
const txt = (id) => { const el = w.document.getElementById(id); return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; };
const r2 = (x) => Math.round(x * 100) / 100;

(async () => {
  for (let i = 0; i < 100 && !w.__M; i++) await sleep(100);
  const M = w.__M;
  if (!M) { console.log(JSON.stringify({erreur: 'la page ne s\'est pas ouverte (payload illisible ?)', details: erreurs})); process.exit(2); }
  if (resumeMode) {
    const R = await resume(M);
    if (erreurs.length) R.erreurs_page = erreurs;
    console.log(JSON.stringify(R, null, 1));
    process.exit(R.jours.length ? 0 : 2);
  }
  const T = M.traj || {}, A = T.A || [], mo = T.months || [];
  let bas = 0; A.forEach((v, i) => { if (v < A[bas]) bas = i; });
  const dixMille = A.findIndex((v) => v >= 10000);
  const out = {
    genere: M.D && M.D.generated_at,
    aujourd_hui: M.today,
    envois_comptes: envoisDir ? (M.D.events || []).map((e) => ({id: e.id, type: e.type, at: e.at, data: e.data, appareil: e.appareil || ''})) : undefined,
    solde: M.solde, solde_date: M.soldeDate, solde_banque: M.soldeBanque, saisi_sur_la_page_pas_encore_a_la_banque: M.provisoire,
    audit_au_centime: M.audit ? {base: M.audit.baseMois + ' : ' + M.audit.base, operations_depuis: M.audit.nb, solde_calcule: M.audit.calcule, solde_banque: M.audit.banque, date_banque: M.audit.date, ecart: M.audit.ecart, explique: M.audit.explique, pas_encore_debitees: (M.audit.attente || []).map((t) => ({date: t.date, libelle: t.libelle, montant: t.montant}))} : null,
    paye: {date: M.payDate, au_plus_tot: M.payDateMin, jours: M.joursAvantPaye, salaire_prevu: M.salaireMois(M.payMois), attendue_depuis_le: M.payAttendue ? M.payPrevue : undefined},
    banque_muette: M.vieux ? {dernier_jour_montre: M.vuLe, jours: M.sansNouvelles, une_paye_a_pu_arriver: !!M.aveugle} : undefined,
    a_payer_avant_la_paye: (M.fdm.list || []).map((o) => ({date: o.retard ? o.prevu : o.date, quoi: o.label, montant: o.montant, sur: !!o.sure, pas_encore_passe: o.retard || undefined})),
    total_a_payer_avant_la_paye: M.fdm.tot,
    reste_pour_vivre_jusqu_a_la_paye: M.fdm.reste,
    par_jour_jusqu_a_la_paye: M.fdm.parJour,
    lu_dans_le_solde: luDansLeSolde(M),
    echeances_vues_payees: echeancesVues(M),
    arrivee_a_la_paye_selon_rythme: (M.fdm.scen || []).map((s) => ({rythme: s.nom, par_jour: s.parJour, solde_le_jour_de_la_paye: s.soldePaye})),
    plan_5_mois: {
      vie_courante_tenable_par_mois: M.plan.base.v, mois_qui_decide: M.plan.base.worst,
      enveloppes_variables_actuelles: M.plan.env, rythme_reel_par_mois: M.plan.reel,
      mois: (M.plan.rows || []).map((r) => ({mois: r.m, debut: r2(r.debutA), salaire: r.salaire, fixes: r.fixe, echeances: r.ech, dettes: r.det, fin_si_enveloppes_tenues: r.finA, fin_au_rythme_reel: r.finB})),
    },
    trajectoire: {
      embauche_prevue: T.hireM,
      point_le_plus_bas: A.length ? {mois: mo[bas], solde: r2(A[bas])} : null,
      mois_sous_zero: A.filter((v) => v < 0).length,
      dix_mille_euros: dixMille >= 0 ? mo[dixMille] : null,
      fin: A.length ? {mois: mo[A.length - 1], solde: r2(A[A.length - 1])} : null,
    },
  };
  if (achat != null && isFinite(achat)) {
    const si = w.document.getElementById('sim');
    if (si) { si.value = String(achat); si.dispatchEvent(new w.Event('input', {bubbles: true})); await sleep(900); }
    out.achat = {montant: achat, reponse_de_la_page: txt('simout')};
  }
  const P4 = w.BUDGET_PLUS4_API, fin60 = w.BUDGET.addDays(M.today, 60);
  if ((analyse || releveF || annee) && !P4) out.erreur_analyse = 'plus4.js absent ou en erreur';
  if (analyse && P4) {
    const ab = P4.abonnements(M), fr = P4.fraisBancaires(M), fz = P4.fraicheur(M);
    out.fraicheur = {heures_depuis_data_json: Math.round(fz.hGen * 10) / 10, jours_depuis_le_dernier_solde: fz.dSolde, perime: fz.perime, ecart_non_explique: fz.ecartNon};
    out.abonnements = {
      total_par_mois: ab.totalMois,
      actifs: ab.actifs.map((x) => ({nom: x.nom, categorie: x.cat, montant: r2(x.montant), par_mois: r2(x.parMois), depuis: x.depuis, dernier: x.dernier, en_dollars: !!x.usd})),
      annuels: ab.annuels.map((x) => ({nom: x.nom, montant: r2(x.montant), dernier: x.dernier, prochain_vers: x.prochain})),
      arretes: ab.arretes.map((x) => ({nom: x.nom, montant: r2(x.montant), dernier: x.dernier})),
      alertes: ab.alertes.map((a) => ({type: a.type, date: a.date, texte: a.texte})),
    };
    out.frais_bancaires_12_mois = {incidents_reclamables: fr.totEvit, commissions_intervention: fr.totInterv, rejets: fr.totRejet, cotisation: fr.totCotis, frais_de_saisie: fr.totSaisie, autres_frais: fr.totAutres, plafonds_legaux_depasses: fr.depasse,
      detail: fr.evit.map((x) => ({date: x.date, libelle: x.libelle, montant: r2(x.montant), type: x.type, operations: x.nb || undefined}))};
    out.dates_60_jours = P4.toutesDates(M).filter((x) => x.date <= fin60).map((x) => ({date: x.date, type: x.type, quoi: x.texte, montant: x.montant}));
  }
  if (releveF && P4) {
    const buf = fs.readFileSync(releveF);
    let t; try { t = new TextDecoder('utf-8', {fatal: true}).decode(buf); } catch (e) { t = new TextDecoder('windows-1252').decode(buf); }
    const L = P4.lireCSV(t), R = L.lignes.length ? P4.comparerReleve(M, L.lignes) : null;
    out.releve = R ? {du: R.du, au: R.au, lignes: R.nb, lignes_ignorees: L.ignorees, retrouvees: R.trouvees,
      solde_fin_du_releve: R.fin ? {date: R.fin.date, solde: R.fin.solde} : null, solde_calcule_a_cette_date: R.calc, ecart: R.ecart,
      manquantes: R.manquantes.map((l) => ({date: l.date, valeur: l.valeur, libelle: l.libelle, montant: l.montant, solde: l.solde})),
      en_trop: R.enTrop.map((o) => ({id: o.id || null, date: o.date, libelle: o.libelle, montant: o.montant, categorie: o.cat, de: o.src === 'h' ? 'historique' : 'transactions'}))}
      : {erreur: 'aucune ligne lue dans ce fichier', separateur: L.sep, colonnes: L.colonnes, lignes_ignorees: L.ignorees};
  }
  const PERIMETRE = "Ces chiffres sont ceux du seul compte que la page suit. Un autre compte existe dans une autre banque : ce qui y est payé ou reçu n'est pas compté ici. Le dire une fois dans le bilan.";
  // l'argent venu de ses autres comptes n'est pas toujours de l'épargne : ce qui revient d'un livret est dit à part, le reste est dit tel quel
  const autres = (a, venu, parti) => ({venu_de_ses_autres_comptes: venu, dont_repris_sur_son_livret: a ? a.deLivret : undefined, parti_vers_ses_autres_comptes: parti, dont_mis_sur_son_livret: a ? a.versLivret : undefined,
    note_autres_comptes: venu || parti ? "Ni un revenu ni une dépense : cet argent passe de l'un de ses comptes à un autre. Seul ce qui revient du livret est de l'épargne reprise. Le reste vient d'un compte que la page ne voit pas : elle ne sait pas d'où venait cet argent, et il faut le dire ainsi." : undefined});
  if (annee && P4) {
    const Y = P4.anneeChiffres(M, annee), pr = (x) => x ? {mois: x.m, depense: r2(x.dep)} : null;
    const C = P4.compteAnnee ? P4.compteAnnee(Y) : null; // solde du 1er janvier + entrées - sorties = solde de fin : l'écart doit être nul
    out.annee = {annee: Y.y, mois_comptes: Y.nbMois, salaire: Y.salaire, salaire_compte_a_son_mois: Y.salaireDu, note_salaire: Y.noteSalaire || undefined, aides_recues: Y.aides, revenus_en_plus: Y.extra, prets_recus: Y.prets, depense_du_quotidien: Y.dep,
      depense_annee_d_avant: Y.depP, mois_annee_d_avant: Y.nbMoisP, projets: Y.projets, dettes_remboursees: Y.dettes, ...autres(Y.comptes, Y.epIn, Y.epOut), note_perimetre: Y.ailleurs ? PERIMETRE : undefined,
      frais_bancaires: Y.frais, solde_debut: Y.debutSolde, solde_fin: Y.finSolde, compte_juste: C ? Math.abs(C.ecart) < 0.005 : null, ecart: C ? C.ecart : null,
      operations_de_depense: Y.nbOps, jours_sans_depense: Y.joursSans, jours: Y.nbJours,
      pire_mois: pr(Y.pire), meilleur_mois: pr(Y.mieux), plus_grosse_depense: Y.grosse ? {date: Y.grosse.date, libelle: Y.grosse.libelle, montant: Y.grosse.montant} : null,
      par_categorie: Y.cat.map((x) => ({categorie: x.c, montant: x.v, annee_d_avant: x.p})), commercants: Y.top.map((x) => ({nom: x.nom, fois: x.n, montant: x.v, deja_rendu: x.r || undefined})),
      note_commercants: 'Liste « Où va le plus d\'argent » de sa page : des commerçants et des personnes. Le montant est ce qui a été payé, moins ce que l\'enseigne a rendu (deja_rendu). Un virement à un proche n\'est pas un achat.'};
  }
  if (moisB) {
    const B = w.BUDGET, S = M.stat[moisB];
    if (!/^\d{4}-\d{2}$/.test(moisB) || !S) out.mois = {erreur: 'mois inconnu : ' + moisB, mois_connus: M.months.slice(-6)};
    else {
      const an = (parseInt(moisB.slice(0, 4), 10) - 1) + moisB.slice(4), SP = M.stat[an];
      const avant = M.months.filter((m) => m < moisB).slice(-12).map((m) => M.stat[m]).filter(Boolean);
      const env = (M.D.enveloppes || []).filter((e) => !e.debut || String(e.debut).slice(0, 7) <= moisB);
      const cats = Array.from(new Set(Object.keys(S.cat).concat(env.map((e) => e.categorie))));
      const postes = cats.map((c) => {
        const e = env.find((x) => x.categorie === c), reel = r2(S.cat[c] || 0);
        return {categorie: c, prevu: e ? B.n(e.budget) : null, reel, ecart: e ? r2(B.n(e.budget) - reel) : null, type: e ? e.type : null,
          moyenne_12_mois: avant.length ? r2(B.sum(avant, (x) => x.cat[c] || 0) / avant.length) : null, meme_mois_an_dernier: SP ? r2(SP.cat[c] || 0) : null};
      }).filter((x) => x.reel || x.prevu).sort((a, b) => (a.ecart == null ? 0 : a.ecart) - (b.ecart == null ? 0 : b.ecart) || b.reel - a.reel);
      const d = new Date(Date.UTC(+moisB.slice(0, 4), +moisB.slice(5, 7), 0)), fin = d.toISOString().slice(0, 10);
      const hm = new Set((M.D.historique || []).map((h) => h.mois));
      let audit = null;
      if (hm.has(moisB)) audit = {source: 'historique (relevé de la banque)', solde_fin: M.finMois[moisB]};
      else {
        // le mois comme la page le voyait au matin du 1er : le mail de cette nuit-là donne le solde du dernier soir, c'est lui la vraie fin du mois
        const demain = new Date(d.getTime() + 864e5).toISOString().slice(0, 10), soir = B.banqueLe ? B.banqueLe(M, fin) : null, nuit = soir && !soir.releve ? soir.le : '';
        const X = JSON.parse(JSON.stringify(M.D)), jour = (x) => String(x).slice(0, 10);
        delete X.lues; // les lignes que la page a lues dans son solde restent telles quelles : la fin du mois doit être celle qu'elle affiche. Seuls les paiements en route se recherchent, à cette date
        X.today_override = M.today < demain ? M.today : demain;
        X.transactions = (X.transactions || []).filter((t) => jour(t.date_banque || t.date) <= fin);
        X.soldes = (X.soldes || []).filter((x) => jour(x.date) <= fin || jour(x.date) === nuit);
        const N = X.soldes.some((x) => jour(x.date) >= moisB) ? B.rejouer(X, 1) : null, A = N && N.audit;
        audit = A ? {solde_calcule_fin_de_mois: A.calcule, solde_banque: A.banque, date_banque: A.date, solde_du_soir_du: nuit && A.date === nuit ? fin : undefined, source: A.source, ecart: A.ecart, explique: A.explique, sans_detail: r2(B.sum(N.lues.reste.filter((o) => o.mois === moisB && o.montant < 0), (o) => -o.montant)) || undefined,
          pas_encore_debitees_a_cette_date: (A.attente || []).map((t) => ({date: t.date_banque || t.date, libelle: t.libelle, montant: t.montant}))} : {erreur: 'aucun solde de la banque connu pour ce mois'};
      }
      const P = B.payesPour ? B.payesPour(M, [moisB]) : {hors: [], avance: []}, paye = (x) => ({date: x.o.date, montant: x.o.montant, paye_du_mois: x.mois});
      out.mois = {mois: moisB, salaire: r2(S.salaire), salaire_compte_a_son_mois: P.tot, payes_d_un_autre_mois_arrivees_ce_mois: P.hors.length ? P.hors.map(paye) : undefined, paye_de_ce_mois_arrivee_avant: P.avance.length ? P.avance.map(paye) : undefined, aides: r2(S.aides), revenus_en_plus: r2(S.extra), prets_recus: r2(S.prets || 0), depense_du_quotidien: r2(S.dep), projets: r2(S.projets), dettes_remboursees: r2(S.dettes),
        ...autres(B.autresComptes ? B.autresComptes(S.ops) : null, r2(S.epargneIn), r2(S.epargneOut)), note_perimetre: B.autreBanque && B.autreBanque(M) ? PERIMETRE : undefined, operations: S.nb, solde_fin_de_mois: M.finMois[moisB] == null ? null : M.finMois[moisB],
        depense_meme_mois_an_dernier: SP ? r2(SP.dep) : null, depense_moyenne_12_mois: avant.length ? r2(B.sum(avant, (x) => x.dep) / avant.length) : null, postes, audit_fin_de_mois: audit};
    }
  }
  if (dehors) { // ce qui se décide ailleurs : même verdict et mêmes effets que la page
    const X = w.MESURES, F = w.FIL, net = (t) => String(t == null ? '' : t).replace(/<[^>]+>/g, '').replace(/[\u00a0\u202f]/g, ' ');
    if (!X || !F || !((M.D || {}).mesures || []).length) out.dehors = {erreur: 'aucun chiffre du dehors dans data.json'};
    else out.dehors = {
      chiffres: X.liste(M).map((m) => { const i = X.impact(M, m) || {}; return {id: m.id, nom: m.nom, valeur: net(X.ecrire(m)), detail: m.detail, depuis: m.depuis, verdict: X.VERDICTS[m.badge][0], donne_par: m.accord.map((x) => x.nom), pour_lui: net(i.t), prochain: m.prochain ? {le: m.prochain.le || null, valeur: m.prochain.v == null ? null : net(X.ecrire(m, m.prochain.v)), quoi: m.prochain.t || ''} : null}; }),
      nouvelles: F.liste(M).filter((x) => x.avis !== 'non').map((x) => ({date: x.date, titre: x.titre, effet: x.effet.v == null ? x.effet.nom : {type: x.effet.nom, euros: r2(Math.abs(x.effet.v)), sens: x.effet.type === 'evite' ? 'gardé' : x.effet.v > 0 ? 'en plus' : 'en moins', par: x.effet.per, jusqu_a: x.effet.v2 == null ? undefined : r2(Math.abs(x.effet.v2))}, pourquoi: net(x.raison), source: x.source.n || '', lien: x.source.u || ''})),
      dates: F.agenda(M).map((x) => ({le: x.le, quoi: net(x.t)}))};
    const P = out.dehors.erreur || !w.MATIN ? null : w.MATIN.passage(M);
    if (P) out.dehors.robot_du_matin = {passe: net(w.MATIN.moment(M, P.lu_le)), pages: P.n, sites: P.sites, secondes: Math.round(P.duree), bilan: net(w.MATIN.bilan(P)),
      muettes: P.muets.map((q) => q.nom), a_changé: P.neufs.map((q) => (q.m ? q.m.nom : q.nom))};
  }
  if (titres) out.titres = presse(M);
  if (trier) out.trier = ranger(M);
  const juge = deuxMoteurs(M); if (juge) out.deux_moteurs = juge;
  if (!reperes) out.a_savoir = "reperes.json introuvable : les noms des commerçants peuvent différer de ceux de sa page. Clone le dépôt privé dans ~/bd, puis relance.";
  if (erreurs.length) out.erreurs_page = erreurs;
  console.log(JSON.stringify(out, null, 1));
  process.exit(0);
})();
