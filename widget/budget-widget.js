// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-green; icon-glyph: euro-sign;

// BUDGET-WIDGET : widget (écran d'accueil et écran verrouillé), Siri et notifications de ta page budget.
// Les chiffres viennent de resume.json, que ton agent publie dans ton dépôt privé à chaque mise à jour,
// calculé par le moteur même de ta page : ce sont les chiffres de l'onglet Aujourd'hui. Les dépenses que tu
// as saisies (page ou Siri) et que l'agent n'a pas encore intégrées sont comptées ici comme sur ta page.
// Aucun secret dans ce code : ton jeton GitHub est rangé dans le trousseau de l'iPhone (Keychain).
const VERSION = 2;
const DEPOT = 'https://api.github.com/repos/evanRaguel/budget-data';
const PAGE = 'https://evanraguel.github.io/budget-mobile/';
const CODE_URL = PAGE + 'widget/budget-widget.js';
const CLE = 'budget-tok';
const DECALAGE = 4 * 3600e3; // Guadeloupe = UTC−4 toute l'année (pas d'heure d'été)
const MOISL = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOISC = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const JOURSL = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

/* ---------- outils ---------- */
const num = (v) => { const x = typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.')); return isFinite(x) ? x : 0; };
const r2 = (x) => Math.round(x * 100) / 100;
const cts = (x) => Math.round(num(x) * 100);
let FMT = null, FMT0 = null;
try { FMT = new Intl.NumberFormat('fr-FR', {style: 'currency', currency: 'EUR'}); FMT0 = new Intl.NumberFormat('fr-FR', {style: 'currency', currency: 'EUR', maximumFractionDigits: 0}); } catch (e) {}
function eurMain(x, dec) {
  const c = Math.abs(cts(x)), e = Math.floor(c / 100), d = c % 100;
  const ent = String(dec ? e : Math.round(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
  return (cts(x) < 0 ? '-' : '') + ent + (dec ? ',' + String(d).padStart(2, '0') : '') + '\u00a0€';
}
// même format que la page (Intl fr-FR) : 1 172,51 €
const eur = (x) => (FMT ? FMT.format(r2(num(x))) : eurMain(x, true));
const eur0 = (x) => (FMT0 ? FMT0.format(num(x)) : eurMain(x, false));
const eurBas = (x) => eur0(Math.floor(num(x) + 1e-9));
const eurHaut = (x) => eur0(Math.ceil(num(x) - 1e-9));
const eurC = (x) => (cts(x) % 100 ? eur(x) : eur0(x));
// pour Siri : « 17 euros 19 »
function parle(x) {
  const c = cts(x), a = Math.abs(c), e = Math.floor(a / 100), d = a % 100;
  let s = e ? e + (e > 1 ? ' euros' : ' euro') + (d ? ' ' + d : '') : d ? d + (d > 1 ? ' centimes' : ' centime') : '0 euro';
  return (c < 0 ? 'moins ' : '') + s;
}
const locale = (d) => new Date((d instanceof Date ? d.getTime() : d) - DECALAGE);
const ymd = (d) => locale(d || Date.now()).toISOString().slice(0, 10);
const hm = (d) => { const t = locale(d); return t.getUTCHours() + ' h ' + String(t.getUTCMinutes()).padStart(2, '0'); };
const addDays = (iso, k) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) + k * 864e5).toISOString().slice(0, 10);
const diffJ = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const jourDe = (iso) => +String(iso).slice(8, 10);
const fj = (iso) => (jourDe(iso) === 1 ? '1er' : jourDe(iso)) + ' ' + MOISL[+iso.slice(5, 7) - 1];
const fjj = (iso) => JOURSL[new Date(iso + 'T12:00:00Z').getUTCDay()] + ' ' + fj(iso);
const fjc = (iso) => jourDe(iso) + ' ' + MOISC[+iso.slice(5, 7) - 1];
const fnum = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);
const plural = (k, mot) => k + ' ' + mot + (Math.abs(k) > 1 ? 's' : '');
const sansParentheses = (s) => String(s || '').replace(/\s*\([^)]*\)/g, '').trim();
const premierePhrase = (s) => { const t = String(s || '').trim(), i = t.search(/[.!?](\s|$)/); return i > 0 ? t.slice(0, i + 1) : t; };
const sansAccents = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const nouvelId = () => 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const dormir = (ms) => new Promise((res) => Timer.schedule(ms, false, res));
function quand(isoTs) {
  const d = new Date(isoTs); if (isNaN(d)) return 'date inconnue';
  const j = ymd(d), auj = ymd();
  return (j === auj ? "aujourd'hui" : j === addDays(auj, -1) ? 'hier' : 'le ' + fj(j)) + ' à ' + hm(d);
}
// « d’hier à 21 h 27 », « du 20 décembre à 21 h 27 » (phrases) ; « hier 21 h 27 », « 20/12 21 h 27 » (widgets)
function deQuand(isoTs) {
  const d = new Date(isoTs); if (isNaN(d)) return 'd’une date inconnue';
  const j = ymd(d), auj = ymd();
  return (j === auj ? 'd’aujourd’hui' : j === addDays(auj, -1) ? 'd’hier' : 'du ' + fj(j)) + ' à ' + hm(d);
}
function courtQuand(isoTs) {
  const d = new Date(isoTs); if (isNaN(d)) return '?';
  const j = ymd(d), auj = ymd();
  return (j === auj ? '' : j === addDays(auj, -1) ? 'hier ' : fnum(j) + ' ') + hm(d);
}
function relJour(iso, auj) {
  const k = diffJ(auj, iso);
  return k === 0 ? "aujourd'hui" : k === 1 ? 'demain' : k === 2 ? 'après-demain' : 'le ' + fj(iso);
}

/* ---------- fichiers de l'iPhone (cache, réglages) ---------- */
const FM = FileManager.local();
const DIR = FM.joinPath(FM.libraryDirectory(), 'budget-widget');
function lire(nom, def) { try { const p = FM.joinPath(DIR, nom); if (FM.fileExists(p)) return JSON.parse(FM.readString(p)); } catch (e) {} return def; }
function ecrire(nom, v) { try { if (!FM.fileExists(DIR)) FM.createDirectory(DIR, true); FM.writeString(FM.joinPath(DIR, nom), JSON.stringify(v)); } catch (e) {} }
const reglages = () => Object.assign({matin: true, briefing_vocal: false}, lire('reglages.json', {}));
const jeton = () => { try { return Keychain.contains(CLE) ? String(Keychain.get(CLE) || '').trim() : ''; } catch (e) { return ''; } };

/* ---------- GitHub (ton dépôt privé budget-data) ---------- */
async function gh(chemin, opt) {
  opt = opt || {};
  const t = opt.jeton || jeton();
  const req = new Request(DEPOT + chemin);
  req.method = opt.method || 'GET';
  req.timeoutInterval = opt.timeout || 12;
  const h = {Accept: opt.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'budget-widget'};
  if (t) h.Authorization = 'Bearer ' + t;
  if (opt.body != null) { h['Content-Type'] = 'application/json'; req.body = JSON.stringify(opt.body); }
  req.headers = h;
  try {
    const texte = await req.loadString();
    const st = (req.response && req.response.statusCode) || 0;
    return {ok: st >= 200 && st < 300, status: st, texte: texte || ''};
  } catch (e) { return {ok: false, status: 0, texte: '', err: String(e)}; }
}
const pourquoi = (st) => (st === 0 ? 'pas de réseau' : st === 401 ? 'jeton refusé ou expiré' : st === 403 || st === 404 ? "ton jeton n'a pas accès à budget-data" : st === 409 || st >= 500 ? 'GitHub occupé, réessaie' : 'erreur GitHub ' + st);
const b64 = (txt) => Data.fromString(txt).toBase64String();

// écrit envois/<id>.json comme la page (3 essais si GitHub est occupé ; 422 = déjà écrit)
async function pousser(ev) {
  let last = {ok: false, why: 'pas de réseau'};
  for (let essai = 0; essai < 3; essai++) {
    if (essai) await dormir(700 * essai);
    const r = await gh('/contents/envois/' + ev.id + '.json', {method: 'PUT', body: {message: 'Envoi ' + ev.type + ' ' + ev.id, content: b64(JSON.stringify(ev)), branch: 'main'}});
    if (r.ok || r.status === 422) return {ok: true};
    last = {ok: false, code: r.status, why: pourquoi(r.status)};
    if (!(r.status === 0 || r.status === 409 || r.status >= 500)) return last;
  }
  return last;
}
// envois pas encore partis (pas de réseau) : renvoyés à chaque lancement
async function viderFile() {
  const Q = lire('a-envoyer.json', []);
  if (!Q.length || !jeton()) return;
  const reste = [];
  for (const ev of Q) { const r = await pousser(ev); if (!r.ok) reste.push(ev); }
  ecrire('a-envoyer.json', reste);
}

/* ---------- données : résumé publié + envois en attente ---------- */
async function charger() {
  const R0 = lire('resume.json', null), P0 = lire('attente.json', []), Q = lire('a-envoyer.json', []);
  const out = {R: R0, pend: P0.concat(Q), err: '', horsLigne: true};
  if (!jeton()) { out.err = 'jeton'; return out; }
  await viderFile();
  const [a, b] = await Promise.all([gh('/contents/resume.json?ref=main', {raw: true}), gh('/contents/envois?ref=main')]);
  if (a.ok) {
    try { const x = JSON.parse(a.texte); if (x && Array.isArray(x.jours) && x.jours.length) { out.R = x; out.horsLigne = false; ecrire('resume.json', x); } else out.err = 'resume-illisible'; } catch (e) { out.err = 'resume-illisible'; }
  } else if (a.status === 404 && b.ok) out.err = 'pas-de-resume';
  else out.err = a.status === 0 ? 'reseau' : 'gh-' + a.status;
  if (b.ok) {
    try {
      const files = JSON.parse(b.texte).filter((f) => f && /\.json$/.test(f.name) && !/^ping-/.test(f.name));
      const cache = lire('envois-cache.json', {}), garde = {}, pend = [];
      const manque = files.filter((f) => !cache[f.sha]).slice(0, 12);
      const lus = await Promise.all(manque.map((f) => gh('/contents/envois/' + encodeURIComponent(f.name) + '?ref=main', {raw: true})));
      manque.forEach((f, i) => { if (lus[i].ok) { try { cache[f.sha] = JSON.parse(lus[i].texte); } catch (e) {} } });
      files.forEach((f) => { if (cache[f.sha] && cache[f.sha].id) { garde[f.sha] = cache[f.sha]; pend.push(cache[f.sha]); } });
      ecrire('envois-cache.json', garde); ecrire('attente.json', pend);
      const enFile = lire('a-envoyer.json', []);
      out.pend = pend.concat(enFile.filter((e) => !pend.some((p) => p.id === e.id)));
    } catch (e) {}
  }
  return out;
}

// La page ajoute chaque envoi « depense » comme une opération provisoire (retirée si la banque a la même, entre la veille
// et 4 jours après), retire celles qu'un envoi « annule » vise, et recalcule. Même chose ici, au centime.
function ajuste(J, R, evs) {
  const traites = new Set(R.traites || []), quot = new Set(R.quotidien || []), clos = new Set(R.mois_clos || []);
  const banque = R.banque_recente || [], provs = R.provisoires || [], mois = J.date.slice(0, 7);
  const E = (evs || []).filter((e) => e && e.id && e.type && !traites.has(e.id)).slice().sort((a, b) => (String(a.at) < String(b.at) ? -1 : 1));
  let nouv = []; const retirees = []; let dBase = 0, soldeSaisi = 0, autres = 0;
  E.forEach((e) => {
    const d = e.data || {};
    if (e.type === 'depense') nouv.push({id: e.id, date: String(d.date || '').slice(0, 10), montant: -Math.abs(num(d.montant)), categorie: d.categorie || 'À identifier', libelle: d.libelle || ''});
    else if (e.type === 'annule') {
      const i = nouv.findIndex((p) => p.id === d.id);
      if (i >= 0) nouv.splice(i, 1);
      else { const p = provs.find((x) => x.id === d.id); if (p && !retirees.some((x) => x.id === p.id)) retirees.push(p); }
    } else if (e.type === 'categorie') {
      if (String(d.date || '').slice(0, 7) === mois && num(d.montant) < 0) { const m = -num(d.montant); dBase += (quot.has(d.categorie) ? m : 0) - (quot.has(d.ancienne) ? m : 0); }
    } else if (e.type === 'solde') soldeSaisi++;
    else if (e.type !== 'ping') autres++;
  });
  nouv = nouv.filter((p) => !banque.some((b) => Math.abs(num(b.montant) - p.montant) < 0.01 && b.date >= addDays(p.date, -1) && b.date <= addDays(p.date, 4)));
  const compte = (p) => (R.prov && R.prov.mode === 'solde' ? p.date >= (R.prov.depuis || '') : !clos.has(p.date.slice(0, 7)));
  const cN = nouv.filter(compte).reduce((s, p) => s - cts(p.montant), 0);
  const cR = retirees.filter(compte).reduce((s, p) => s - cts(p.montant), 0);
  const delta = cR - cN; // en centimes
  const A = JSON.parse(JSON.stringify(J));
  A.solde = (cts(J.solde) + delta) / 100;
  A.reste = (cts(J.reste) + delta) / 100;
  A.par_jour = r2(A.reste / J.jours);
  if (J.rythme) {
    const q = (L) => L.filter((p) => quot.has(p.categorie) && p.date.slice(0, 7) === mois).reduce((s, p) => s - p.montant, 0);
    if (J.rythme.base != null && J.jour) {
      const pj = r2((J.rythme.base + q(nouv) - q(retirees) + dBase) / Math.max(J.jour, 1));
      A.rythme.par_jour = pj; A.rythme.a_la_paye = r2(A.reste - r2(pj * J.jours));
    } else A.rythme.a_la_paye = r2(J.rythme.a_la_paye + delta / 100);
  }
  const s0 = A.rythme;
  // chances de passer sous zéro avant la paye : la page donne le point le plus bas de chaque suite possible, une dépense les décale toutes
  A.risque = null;
  if (J.risque && Array.isArray(J.risque.marges) && J.risque.marges.length) A.risque = J.risque.marges.filter((x) => x + delta < 0).length / J.risque.marges.length;
  A.etat = A.reste < 0 ? 'rouge' : A.risque != null ? (A.risque <= 0.15 ? 'vert' : A.risque <= 0.35 ? 'orange' : 'rouge') : s0 && s0.a_la_paye < 0 ? 'rouge' : s0 && s0.a_la_paye < 30 ? 'orange' : 'vert';
  A.attente = {n: nouv.filter(compte).length, montant: cN / 100, retirees: retirees.length, solde: soldeSaisi, autres};
  return A;
}
function etatDuJour(R, pend, jour) {
  if (!R || !Array.isArray(R.jours) || !R.jours.length) return null;
  let J = R.jours.find((j) => j.date === jour), decale = false;
  if (!J) { J = R.jours.filter((j) => j.date <= jour).pop() || R.jours[0]; decale = true; }
  const A = ajuste(J, R, pend);
  A.decale = decale;
  return A;
}
// même règle que le bandeau « chiffres périmés » de la page : refaits après chaque passage complet (8 h 27, 13 h 27, 21 h 27), à 45 min près
function enRetard(gen) {
  const loc = Date.now() - DECALAGE, now = new Date(loc), mins = now.getUTCHours() * 60 + now.getUTCMinutes();
  const T = [8 * 60 + 27, 13 * 60 + 27, 21 * 60 + 27].filter((x) => x + 45 <= mins);
  const dernier = T.length ? T[T.length - 1] : 21 * 60 + 27 - 1440;
  const jour0 = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + DECALAGE;
  return !gen || Date.parse(gen) < jour0 + (dernier - 5) * 60e3;
}

/* ---------- phrases (Siri, notifications) ---------- */
function phraseAttente(A) {
  const a = A.attente || {};
  let s = '';
  if (a.n) s += a.n === 1 ? ' J’ai compté ta dépense de ' + parle(a.montant) + ' pas encore intégrée par ton agent.' : ' J’ai compté tes ' + a.n + ' dépenses pas encore intégrées (' + parle(a.montant) + ').';
  if (a.solde) s += ' Le solde que tu as saisi sera pris en compte à la prochaine mise à jour.';
  return s;
}
function phraseFraicheur(R, A) {
  if (A.decale) return ' Attention : ce sont les chiffres du ' + fj(A.date) + ', ton agent ne les a pas refaits depuis.';
  if (enRetard(R.genere)) return ' Attention : chiffres ' + deQuand(R.genere) + ', la dernière mise à jour prévue n’est pas passée.';
  return '';
}
// une chance, dite comme sur la page
function chances(p) {
  if (p < 0.005) return 'presque aucune chance';
  if (p > 0.955) return 'presque sûr';
  if (p < 0.37) return '1 chance sur ' + [100, 50, 30, 20, 15, 12, 10, 8, 7, 6, 5, 4, 3].reduce((a, b) => (Math.abs(1 / b - p) < Math.abs(1 / a - p) ? b : a));
  if (p >= 0.45 && p < 0.55) return '1 chance sur 2';
  return Math.min(9, Math.round(p * 10)) + ' chances sur 10';
}
const sousZero = (p) => (p < 0.005 ? 'tu n’as presque aucune chance de passer sous zéro' : p > 0.955 ? 'tu passes presque à coup sûr sous zéro' : 'tu as ' + chances(p) + ' de passer sous zéro');
function phraseRythme(A) {
  if (A.risque != null) return ' À ta façon habituelle, ' + sousZero(A.risque) + ' avant la paye.';
  const s0 = A.rythme; if (!s0) return '';
  const nom = s0.nom.charAt(0).toUpperCase() + s0.nom.slice(1);
  return ' ' + nom + ', ' + (s0.a_la_paye >= 0 ? 'il te restera ' + parle(s0.a_la_paye) : 'il te manquera ' + parle(-s0.a_la_paye)) + ' le jour de la paye.';
}
function texteReste(R, A) {
  if (A.reste < 0) return 'Une fois payé ce qui doit tomber, il te manque ' + parle(-A.reste) + ' d’ici la paye du ' + fj(A.paye) + '.' + phraseAttente(A) + phraseFraicheur(R, A);
  return 'Il te reste ' + parle(A.reste) + ' jusqu’à la paye du ' + fj(A.paye) + ', soit ' + parle(A.par_jour) + ' par jour pendant ' + plural(A.jours, 'jour') + '.' + phraseRythme(A) + phraseAttente(A) + phraseFraicheur(R, A);
}
function aVenir(A, auj, k) {
  return (A.prochains || []).filter((o) => o.date >= auj).slice(0, k || 2).map((o) => sansParentheses(o.quoi) + ', ' + parle(o.montant) + ', ' + relJour(o.date, auj));
}
function texteBriefing(R, A) {
  const auj = A.date;
  let s = 'Bonjour. Nous sommes ' + fjj(auj) + '. ' + texteReste(R, A);
  const v = aVenir(A, auj, 2);
  s += v.length ? ' À venir : ' + v.join(' ; ') + '.' : ' Rien d’autre ne doit tomber avant la paye.';
  const al = (R.alertes || []).find((x) => x.niveau === 'urgent');
  if (al) s += ' Alerte : ' + premierePhrase(al.message);
  return s;
}
function texteMatin(R, A) {
  const v = (A.prochains || []).filter((o) => o.date === A.date).map((o) => sansParentheses(o.quoi) + ' ' + eur(o.montant));
  let s = A.reste < 0 ? 'Il manque ' + eur(-A.reste) + ' d’ici la paye du ' + fj(A.paye) + '.' : eur(A.reste) + ' jusqu’à la paye du ' + fj(A.paye) + ' : ' + eur(A.par_jour) + ' par jour.';
  if (v.length) s += ' Aujourd’hui : ' + v.join(', ') + '.';
  if (A.risque != null) s += phraseRythme(A);
  else if (A.rythme) s += ' ' + A.rythme.nom.charAt(0).toUpperCase() + A.rythme.nom.slice(1) + ' : ' + eur(A.rythme.a_la_paye) + ' le jour de la paye.';
  return s + ' Chiffres de ' + hm(new Date(R.genere)) + '.';
}

/* ---------- dépense dictée (« 12 euros de tabac hier ») ---------- */
const NOMBRES = {zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, cent: 100, cents: 100};
function motsEnChiffres(t) {
  // « vingt-cinq euros » → « 25 euros » (jusqu'à 999) ; la dictée écrit d'habitude déjà les chiffres
  return t.replace(/\b((?:(?:z[eé]ro|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingts?|trente|quarante|cinquante|soixante|cents?|et)[\s-]*)+)\b/gi, (m) => {
    const w = sansAccents(m).trim().split(/[\s-]+/).filter((x) => x && x !== 'et');
    if (!w.length || !w.every((x) => NOMBRES[x.replace(/s$/, '')] != null || NOMBRES[x] != null)) return m;
    let cur = 0;
    w.forEach((x) => { const v = NOMBRES[x] != null ? NOMBRES[x] : NOMBRES[x.replace(/s$/, '')]; if (v === 100) cur = (cur || 1) * 100; else if (v === 20 && cur % 100 === 4) cur = cur - 4 + 80; else cur += v; });
    return ' ' + cur + ' ';
  });
}
function lireMontant(texte) {
  let t = ' ' + sansAccents(texte).replace(/[\u00a0\u202f]/g, ' ').replace(/€/g, ' euros ') + ' ';
  t = motsEnChiffres(t);
  t = t.replace(/(\d)\s+(\d{3})(?!\d)/g, '$1$2'); // 1 200 → 1200
  let m = t.match(/(\d+(?:[.,]\d{1,2})?)\s*euros?\b(?:\s*(?:et\s*)?(\d{1,2})\b(?!\s*(?:euros?|jours?|h)))?/);
  if (m) {
    let v = num(m[1]);
    if (m[2] != null && !/[.,]/.test(m[1])) v += num(m[2]) / (m[2].length === 1 ? 10 : 100);
    return r2(v);
  }
  m = t.match(/(\d+(?:[.,]\d{1,2})?)/);
  return m ? r2(num(m[1])) : 0;
}
const MOTS = [
  ['Tabac', ['tabac', 'clope', 'cigarette', 'paquet de', 'briquet', 'feuilles', 'puff', 'vape']],
  ['Essence', ['essence', 'plein', 'carburant', 'gazole', 'diesel', 'station']],
  ['Courses', ['courses', 'supermarche', 'super u', 'carrefour', 'leader price', 'ecomax', 'hyper', 'epicerie', 'boulangerie', 'marche', 'pain', 'baguette', 'croissant', 'viennoiserie']],
  ['Restauration rapide', ['macdo', 'mcdo', 'mcdonald', 'kfc', 'burger', 'pizza', 'snack', 'bokit', 'sandwich', 'kebab', 'tacos', 'resto', 'restaurant', 'subway', 'quick', 'dejeuner', 'diner', 'a manger']],
  ['Sorties et loisirs', ['sortie', 'soiree', 'bar', 'boite', 'cinema', 'cine', 'concert', 'verre']],
  ['Jeux vidéo', ['jeu video', 'jeux video', 'jeu', 'playstation', 'psn', 'xbox', 'steam', 'nintendo', 'fortnite', 'robux']],
  ['Coiffeur et vêtements', ['coiffeur', 'barbier', 'vetement', 'habits', 'chaussures', 'baskets', 't-shirt', 'pantalon']],
  ['Santé', ['pharmacie', 'medecin', 'docteur', 'medicament', 'dentiste', 'ordonnance']],
  ['Transports', ['bus', 'taxi', 'peage', 'parking', 'avion', 'bateau', 'ferry', 'uber']],
  ['Cadeaux', ['cadeau', 'anniversaire']],
  ['Entretien voiture', ['garage', 'pneu', 'vidange', 'mecanicien', 'reparation', 'lavage', 'controle technique']],
  ['Shopping et équipement', ['amazon', 'shein', 'temu', 'chargeur', 'ecouteurs', 'cable']],
];
function lireCategorie(texte, cats) {
  const t = ' ' + sansAccents(texte).replace(/[^a-z0-9' -]/g, ' ') + ' ';
  const dispo = (cats || []).filter((c) => !/^(revenus|aide de|remboursement|virement|a identifier)/.test(sansAccents(c)));
  // 1. le nom d'une de tes catégories, tel quel (« courses », « essence », le prénom de ton enfant…)
  const parNom = dispo.slice().sort((a, b) => b.length - a.length).find((c) => t.indexOf(' ' + sansAccents(c) + ' ') >= 0 || t.indexOf(' ' + sansAccents(c).replace(/s$/, '') + ' ') >= 0);
  if (parNom) return parNom;
  // 2. un mot courant qui y mène
  for (const [cat, mots] of MOTS) if (dispo.indexOf(cat) >= 0 && mots.some((m) => new RegExp('[ \']' + m.replace(/[-]/g, '[- ]') + 's?[ \']').test(t))) return cat;
  return 'À identifier';
}
function lireDate(texte, auj) {
  const t = sansAccents(texte);
  if (/avant[- ]hier/.test(t)) return addDays(auj, -2);
  if (/\bhier\b/.test(t)) return addDays(auj, -1);
  return auj;
}
function lireLibelle(texte, cat) {
  let t = motsEnChiffres(' ' + String(texte || '').replace(/[\u00a0\u202f]/g, ' ') + ' ');
  t = t.replace(/\b(j'?ai|j’ai)\s+(depense|dépensé|paye|payé|achete|acheté)\b/gi, ' ').replace(/\b(avant[- ]hier|hier|aujourd'hui|aujourd’hui|ce matin|ce soir)\b/gi, ' ');
  t = t.replace(/\d+(?:[.,]\d{1,2})?\s*(€|euros?)(\s*(et\s*)?\d{1,2}\b(\s*centimes?)?)?/gi, ' ').replace(/\b\d+(?:[.,]\d{1,2})?\b/g, ' ');
  t = t.replace(/^\s*(de|d'|d’|en|pour|du|des|au|a|à)\s+/i, ' ').replace(/\s+/g, ' ').trim().replace(/^(de|d'|d’|en|pour|du|des|au)\s+/i, '');
  if (!t || t.length < 2) return cat === 'À identifier' ? 'Dépense dictée à Siri' : cat;
  return (t.charAt(0).toUpperCase() + t.slice(1)).slice(0, 60);
}
function lireDepense(texte, R) {
  const auj = ymd();
  const montant = lireMontant(texte);
  const categorie = lireCategorie(texte, R && R.categories);
  return {montant, date: lireDate(texte, auj), libelle: lireLibelle(texte, categorie), categorie};
}
async function noterDepense(d, appareil) {
  const ev = {id: nouvelId(), type: 'depense', at: new Date().toISOString(), data: {montant: r2(d.montant), date: d.date, libelle: d.libelle, categorie: d.categorie}, appareil: appareil || 'iPhone (Siri)'};
  const r = jeton() ? await pousser(ev) : {ok: false, why: 'pas de jeton'};
  if (!r.ok) { const Q = lire('a-envoyer.json', []); Q.push(ev); ecrire('a-envoyer.json', Q); }
  const L = lire('mes-envois.json', []); L.push({id: ev.id, at: ev.at, data: ev.data, parti: r.ok}); ecrire('mes-envois.json', L.slice(-30));
  return {ev, r};
}
async function commandeDepense(texte) {
  const {R, pend} = await charger();
  const d = lireDepense(texte, R);
  if (!(d.montant > 0)) return 'Je n’ai pas compris le montant. Dis par exemple : 12 euros de tabac.';
  if (d.montant > 5000) return 'Je n’ai rien noté : ' + parle(d.montant) + ', c’est sûrement une erreur de dictée. Redis le montant.';
  const {ev, r} = await noterDepense(d);
  let s = (r.ok ? 'C’est noté : ' : 'Pas de réseau, je la garde et je l’envoie dès que possible : ') + parle(d.montant) + ' en ' + d.categorie + ', ' + relJour(d.date, ymd()) + '.';
  const A = etatDuJour(R, pend.concat([ev]), ymd());
  if (A) s += A.reste < 0 ? ' Il te manque maintenant ' + parle(-A.reste) + ' d’ici la paye.' : ' Il te reste maintenant ' + parle(A.reste) + ' jusqu’à la paye, soit ' + parle(A.par_jour) + ' par jour.';
  return s + ' Si je me suis trompé, dis « annule ».';
}
async function annuler() {
  const L = lire('mes-envois.json', []);
  const dern = L.filter((e) => !e.annule).pop();
  if (!dern) return 'Je n’ai aucune dépense dictée à annuler.';
  const quoi = parle(dern.data.montant) + ' en ' + dern.data.categorie;
  const marquer = () => { dern.annule = true; ecrire('mes-envois.json', L); };
  const Q = lire('a-envoyer.json', []), qi = Q.findIndex((e) => e.id === dern.id);
  if (qi >= 0) { Q.splice(qi, 1); ecrire('a-envoyer.json', Q); marquer(); return 'Annulé : ' + quoi + ', elle n’était pas encore partie.'; }
  const g = await gh('/contents/envois/' + dern.id + '.json?ref=main');
  if (g.ok) {
    let sha = ''; try { sha = JSON.parse(g.texte).sha; } catch (e) {}
    const d = await gh('/contents/envois/' + dern.id + '.json', {method: 'DELETE', body: {message: 'Annule ' + dern.id, sha, branch: 'main'}});
    if (d.ok) { marquer(); return 'Annulé : ' + quoi + '. Ton agent ne la verra pas.'; }
    return 'Pas annulé : ' + pourquoi(d.status) + '.';
  }
  if (g.status !== 404) return 'Pas annulé : ' + pourquoi(g.status) + '.';
  // déjà intégrée par l'agent : elle est soit provisoire (on la retire), soit rapprochée d'une opération de ta banque (vraie dépense)
  const R = lire('resume.json', null);
  if (R && Array.isArray(R.provisoires) && !R.provisoires.some((p) => p.id === dern.id) && Date.parse(R.genere) > Date.parse(dern.at)) {
    marquer();
    return 'Ta banque a déjà enregistré ' + quoi + ' : c’est une vraie dépense, je ne peux pas l’enlever. Si la catégorie est fausse, corrige-la sur ta page.';
  }
  const ev = {id: nouvelId(), type: 'annule', at: new Date().toISOString(), data: {id: dern.id, montant: dern.data.montant, date: dern.data.date, libelle: dern.data.libelle, categorie: dern.data.categorie}, appareil: 'iPhone (Siri)'};
  const r = await pousser(ev);
  if (!r.ok) return 'Pas annulé : ' + r.why + '.';
  marquer();
  return 'Ton agent l’avait déjà comptée : je lui ai demandé de retirer ' + quoi + '. C’est déjà déduit de tes chiffres ici et sur ta page.';
}

/* ---------- commandes Siri / Raccourcis ---------- */
async function commande(p) {
  const t = sansAccents(typeof p === 'string' ? p : p && p.texte ? p.texte : p == null ? '' : JSON.stringify(p)).trim();
  if (!jeton()) return 'Ouvre d’abord Scriptable, touche le script Budget et colle ton jeton.';
  if (!t || /^(reste|combien|il me reste|solde)/.test(t)) {
    const {R, pend, err} = await charger();
    const A = etatDuJour(R, pend, ymd());
    return A ? texteReste(R, A) : messageErreur(err);
  }
  if (/^(briefing|matin|bonjour)/.test(t)) {
    const reg = reglages(); if (!reg.briefing_vocal) { reg.briefing_vocal = true; ecrire('reglages.json', reg); try { await Notification.removePending(['budget-matin']); } catch (e) {} }
    const {R, pend, err} = await charger();
    const A = etatDuJour(R, pend, ymd());
    return A ? texteBriefing(R, A) : messageErreur(err);
  }
  if (/^annul/.test(t)) return annuler();
  if (/\d|euro|€/.test(t) || /\b(un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingt|trente|quarante|cinquante|soixante|cent)\b/.test(t)) return commandeDepense(typeof p === 'string' ? p : t);
  return 'Je n’ai pas compris. Dis par exemple : combien il me reste, ou 12 euros de tabac.';
}
function messageErreur(err) {
  if (err === 'jeton') return 'Ouvre Scriptable, touche le script Budget et colle ton jeton.';
  if (err === 'pas-de-resume') return 'Ton agent n’a pas encore publié le résumé du widget. Il arrive à la prochaine mise à jour, à h 27.';
  if (err === 'gh-401') return 'Ton jeton GitHub est refusé ou expiré. Refais-en un depuis ta page, puis colle-le dans Scriptable.';
  if (err === 'gh-404' || err === 'gh-403') return 'Ton jeton ne voit pas le dépôt budget-data. Vérifie qu’il a bien « Only select repositories : budget-data ».';
  return 'Pas de réseau et aucun chiffre gardé sur l’iPhone pour l’instant.';
}

/* ---------- notifications ---------- */
async function notifier(R, pend) {
  if (!R) return;
  const vues = lire('notifs-vues.json', []), set = new Set(vues);
  const L = (R.notifs || []).slice();
  if (enRetard(R.genere)) L.push({id: 'retard-' + R.genere, titre: 'Budget : chiffres pas remis à jour', texte: 'Dernière mise à jour ' + quand(R.genere) + '. Le passage prévu de ton agent n’a rien publié : regarde ta page (onglet Agent).'});
  for (const n of L) {
    if (!n || !n.id || set.has(n.id)) continue;
    try {
      const x = new Notification();
      x.identifier = 'budget-' + n.id; x.title = n.titre; x.body = n.texte; x.threadIdentifier = 'budget'; x.openURL = PAGE;
      await x.schedule(); set.add(n.id); vues.push(n.id);
    } catch (e) {}
  }
  ecrire('notifs-vues.json', vues.slice(-300));
  await planifierMatin(R, pend);
}
function prochain7h() {
  const loc = new Date(Date.now() - DECALAGE);
  let t = Date.UTC(loc.getUTCFullYear(), loc.getUTCMonth(), loc.getUTCDate(), 7) + DECALAGE;
  if (t <= Date.now()) t += 864e5;
  return new Date(t);
}
async function planifierMatin(R, pend) {
  const reg = reglages();
  try {
    const q = prochain7h(), A = etatDuJour(R, pend, ymd(q));
    if (reg.matin === false || reg.briefing_vocal || !A || A.decale) { await Notification.removePending(['budget-matin']); return; }
    const x = new Notification();
    x.identifier = 'budget-matin'; x.title = 'Ton budget du ' + fjj(A.date); x.body = texteMatin(R, A); x.threadIdentifier = 'budget'; x.openURL = PAGE;
    x.setTriggerDate(q);
    await x.schedule();
  } catch (e) {}
}
async function verifierVersion() {
  const reg = reglages(), auj = ymd();
  if (reg.version_vue === auj) return;
  reg.version_vue = auj; ecrire('reglages.json', reg);
  const v = await codeEnLigne();
  if (v.version > VERSION && reg.version_signalee !== v.version) {
    const x = new Notification(); x.identifier = 'budget-maj'; x.title = 'Widget budget : nouvelle version'; x.body = 'Ouvre Scriptable, touche Budget, puis « Mettre à jour le script ».'; x.threadIdentifier = 'budget';
    try { await x.schedule(); reg.version_signalee = v.version; ecrire('reglages.json', reg); } catch (e) {}
  }
}
async function codeEnLigne() {
  const req = new Request(CODE_URL + '?v=' + Date.now()); req.timeoutInterval = 15;
  let code = ''; try { code = await req.loadString(); } catch (e) {}
  const st = req.response && req.response.statusCode;
  if (st !== 200 || code.indexOf('// BUDGET-WIDGET') < 0) return {version: 0, code: ''};
  const m = code.match(/const VERSION = (\d+);/);
  return {version: m ? +m[1] : 0, code};
}

/* ---------- widgets ---------- */
const dyn = (a, b) => Color.dynamic(new Color(a), new Color(b));
let C = null;
function couleurs() {
  if (C) return C;
  C = {fond: dyn('#FFFFFF', '#16191E'), encre: dyn('#121417', '#F3F5F7'), gris: dyn('#5E6672', '#A7B0BC'), trait: dyn('#E4E7EC', '#2C313A'),
    vert: dyn('#1E7B34', '#4ADE80'), orange: dyn('#A34A06', '#FBBF24'), rouge: dyn('#B91C1C', '#F87171'), bleu: dyn('#1D4ED8', '#93C5FD'), pastille: dyn('#F1F3F6', '#252A32')};
  return C;
}
const couleurEtat = (e) => couleurs()[e === 'rouge' ? 'rouge' : e === 'orange' ? 'orange' : 'vert'];
function txt(parent, s, font, color, opt) {
  const t = parent.addText(String(s)); t.font = font; t.textColor = color || couleurs().encre;
  t.lineLimit = (opt && opt.lignes) || 1; if (opt && opt.min) t.minimumScaleFactor = opt.min;
  if (opt && opt.droite) t.rightAlignText();
  return t;
}
function ligne(parent) { const s = parent.addStack(); s.layoutHorizontally(); s.centerAlignContent(); return s; }
// texte aligné à gauche sur toute la largeur (une pile verticale centre ses éléments sinon)
function gauche(parent, s, font, color, opt) { const l = ligne(parent); const t = txt(l, s, font, color, opt); l.addSpacer(); return t; }
function barre(parts, largeur, hauteur) {
  const dc = new DrawContext(); dc.size = new Size(largeur, hauteur); dc.opaque = false; dc.respectScreenScale = true;
  const tot = parts.reduce((s, p) => s + Math.max(p.v, 0), 0) || 1;
  const fond = new Path(); fond.addRoundedRect(new Rect(0, 0, largeur, hauteur), hauteur / 2, hauteur / 2);
  dc.addPath(fond); dc.setFillColor(parts[0].fond); dc.fillPath();
  let x = 0;
  parts.forEach((p) => { const w = (largeur * Math.max(p.v, 0)) / tot; if (w > 0.5) { dc.setFillColor(p.c); dc.fillRect(new Rect(x, 0, w, hauteur)); } x += w; });
  return dc.getImage();
}
const urlDepense = () => 'scriptable:///run/' + encodeURIComponent(Script.name()) + '?faire=depense';
function pied(parent, R, A, info, court) {
  const s = ligne(parent);
  const vieux = A.decale || enRetard(R.genere);
  const t = vieux ? '⚠︎ ' + (court ? courtQuand(R.genere) : 'chiffres ' + deQuand(R.genere)) : (info.horsLigne ? 'hors ligne · ' : court ? '' : 'mis à jour ') + courtQuand(R.genere);
  txt(s, t, Font.systemFont(10), vieux ? couleurs().orange : couleurs().gris, {min: 0.7});
  return s;
}
function enTete(parent, A, petit) {
  const s = ligne(parent);
  txt(s, petit ? 'JUSQU’À LA PAYE' : 'Jusqu’à la paye du ' + fj(A.paye), petit ? Font.semiboldSystemFont(10) : Font.semiboldSystemFont(13), couleurs().gris, {min: 0.8});
  s.addSpacer();
  const p = s.addStack(); p.size = new Size(8, 8); p.cornerRadius = 4; p.backgroundColor = couleurEtat(A.etat);
  return s;
}
function blocHero(parent, A, taille) {
  const col = parent.addStack(); col.layoutVertically();
  if (A.reste < 0) {
    gauche(col, eur(A.reste), Font.boldRoundedSystemFont(taille), couleurs().rouge, {min: 0.5});
    gauche(col, 'il manque d’ici la paye', Font.mediumSystemFont(12), couleurs().gris, {min: 0.8});
  } else {
    gauche(col, eur(A.par_jour), Font.boldRoundedSystemFont(taille), couleurEtat(A.etat), {min: 0.5});
    gauche(col, 'par jour · ' + plural(A.jours, 'jour'), Font.mediumSystemFont(12), couleurs().gris, {min: 0.8});
    col.addSpacer(3);
    gauche(col, eur(A.reste) + ' en tout', Font.semiboldSystemFont(14), couleurs().encre, {min: 0.7});
  }
  return col;
}
function lignesAVenir(parent, A, k, largeur) {
  const auj = A.date, L = (A.prochains || []).filter((o) => o.date >= auj).slice(0, k);
  if (!L.length) { gauche(parent, 'Rien d’autre ne tombe avant la paye', Font.systemFont(12), couleurs().gris, {min: 0.8}); return; }
  L.forEach((o, i) => {
    if (i) parent.addSpacer(3);
    const s = ligne(parent);
    const d = s.addStack(); d.size = new Size(36, 0); txt(d, fnum(o.date), Font.mediumSystemFont(11), couleurs().gris);
    txt(s, sansParentheses(o.quoi), Font.systemFont(12), couleurs().encre, {min: 0.85});
    s.addSpacer();
    // le montant garde sa place : c'est le libellé qui se coupe
    const m = s.addStack(); m.size = new Size(largeur || 56, 0); m.addSpacer();
    txt(m, eurC(o.montant), Font.semiboldSystemFont(12), couleurs().encre);
  });
}
function phraseRythmeCourte(A) {
  if (A.risque != null) return 'Sous zéro : ' + chances(A.risque);
  const s0 = A.rythme; if (!s0) return '';
  const m = s0.nom.replace(/^au rythme d(e |es |u |’|')/, '').replace(/^60 derniers jours$/, '60 j');
  return 'Rythme ' + m + ' : ' + (s0.a_la_paye >= 0 ? eurBas(s0.a_la_paye) + ' le ' + fnum(A.paye) : 'il manque ' + eurHaut(-s0.a_la_paye));
}
function widgetErreur(w, msg) {
  gauche(w, 'Budget', Font.boldRoundedSystemFont(16), couleurs().encre);
  w.addSpacer(6);
  gauche(w, msg, Font.systemFont(12), couleurs().gris, {lignes: 5, min: 0.8});
  w.url = 'scriptable:///run/' + encodeURIComponent(Script.name());
}
function construire(fam, R, A, info) {
  const w = new ListWidget();
  const acc = /^accessory/.test(fam);
  if (!acc) { w.backgroundColor = couleurs().fond; w.setPadding(14, 15, 12, 15); }
  w.refreshAfterDate = new Date(Date.now() + 15 * 60e3);
  w.url = PAGE;
  if (!A) {
    const msg = messageErreur(info.err);
    if (acc) { w.addAccessoryWidgetBackground = fam === 'accessoryCircular'; txt(w, fam === 'accessoryInline' ? 'Budget : ouvre Scriptable' : 'Budget\nouvre Scriptable', Font.systemFont(12), null, {lignes: 2, min: 0.6}); w.url = 'scriptable:///run/' + encodeURIComponent(Script.name()); return w; }
    widgetErreur(w, msg); return w;
  }
  const vieux = A.decale || enRetard(R.genere);
  if (fam === 'accessoryInline') {
    txt(w, (vieux ? '⚠︎ ' : '') + (A.reste < 0 ? 'Il manque ' + eurHaut(-A.reste) + ' d’ici le ' + fnum(A.paye) : eur(A.par_jour) + '/j · ' + eurBas(A.reste) + ' → ' + fnum(A.paye)), Font.systemFont(12));
    return w;
  }
  if (fam === 'accessoryCircular') {
    w.addAccessoryWidgetBackground = true;
    const s = w.addStack(); s.layoutVertically(); s.centerAlignContent();
    const l1 = ligne(s); l1.addSpacer(); txt(l1, A.reste < 0 ? '−' + Math.ceil(-A.reste - 1e-9) : String(eur(A.par_jour)).replace(/\s?€$/, ''), Font.boldRoundedSystemFont(17), null, {min: 0.5}); l1.addSpacer();
    const l2 = ligne(s); l2.addSpacer(); txt(l2, A.reste < 0 ? 'manque' : (vieux ? '⚠︎ ' : '') + '€/jour', Font.mediumSystemFont(9), null, {min: 0.7}); l2.addSpacer();
    return w;
  }
  if (fam === 'accessoryRectangular') {
    gauche(w, A.reste < 0 ? 'Il manque ' + eur(-A.reste) : eur(A.par_jour) + ' par jour', Font.boldSystemFont(15), null, {min: 0.7});
    gauche(w, A.reste < 0 ? 'd’ici la paye du ' + fjc(A.paye) : eur(A.reste) + ' → ' + fjc(A.paye), Font.systemFont(12), null, {min: 0.7});
    const p = (A.prochains || []).find((o) => o.date >= A.date), rj = p ? relJour(p.date, A.date).replace(/^le /, '') : '';
    gauche(w, vieux ? '⚠︎ chiffres ' + courtQuand(R.genere) : p ? rj.charAt(0).toUpperCase() + rj.slice(1) + ' : ' + sansParentheses(p.quoi) + ' ' + eurC(p.montant) : phraseRythmeCourte(A), Font.systemFont(11), null, {min: 0.7});
    return w;
  }
  if (fam === 'small') {
    enTete(w, A, true); w.addSpacer(6);
    blocHero(w, A, 30);
    w.addSpacer();
    const s = ligne(w); if (!vieux) { txt(s, 'paye ' + fjc(A.paye), Font.mediumSystemFont(10), couleurs().gris); s.addSpacer(); } pied(s, R, A, info, true); if (vieux) s.addSpacer();
    return w;
  }
  if (fam === 'medium') {
    const h = ligne(w); h.topAlignContent();
    const g = h.addStack(); g.layoutVertically(); g.size = new Size(118, 0);
    enTete(g, A, true); g.addSpacer(6); blocHero(g, A, 28); g.addSpacer(); gauche(g, 'paye le ' + fjc(A.paye), Font.mediumSystemFont(10), couleurs().gris);
    h.addSpacer(12);
    const d = h.addStack(); d.layoutVertically();
    gauche(d, 'À VENIR', Font.semiboldSystemFont(10), couleurs().gris); d.addSpacer(5);
    lignesAVenir(d, A, 3);
    d.addSpacer();
    if (A.rythme) gauche(d, phraseRythmeCourte(A), Font.mediumSystemFont(11), couleurEtat(A.etat), {min: 0.7});
    d.addSpacer(4);
    const b = ligne(d);
    const btn = b.addStack(); btn.setPadding(3, 8, 3, 8); btn.cornerRadius = 9; btn.backgroundColor = couleurs().pastille; btn.url = urlDepense();
    txt(btn, '+ Dépense', Font.semiboldSystemFont(11), couleurs().bleu);
    b.addSpacer(); pied(b, R, A, info, true);
    return w;
  }
  // grand (et très grand sur iPad)
  enTete(w, A, false); w.addSpacer(8);
  const hero = ligne(w); hero.bottomAlignContent();
  if (A.reste < 0) txt(hero, eur(A.reste), Font.boldRoundedSystemFont(38), couleurs().rouge, {min: 0.5});
  else { txt(hero, eur(A.par_jour), Font.boldRoundedSystemFont(38), couleurEtat(A.etat), {min: 0.5}); hero.addSpacer(6); txt(hero, 'par jour\npendant ' + plural(A.jours, 'jour'), Font.mediumSystemFont(12), couleurs().gris, {lignes: 2}); }
  hero.addSpacer();
  w.addSpacer(2);
  gauche(w, A.reste < 0 ? 'il manque cette somme d’ici la paye' : eur(A.reste) + ' pour vivre d’ici là', Font.semiboldSystemFont(15), couleurs().encre, {min: 0.7});
  w.addSpacer(8);
  const lb = ligne(w);
  const im = lb.addImage(barre([{v: Math.max(A.a_payer, 0), c: couleurs().gris, fond: couleurs().trait}, {v: Math.max(A.reste, 0), c: couleurEtat(A.etat)}], 300, 8));
  im.imageSize = new Size(300, 8); lb.addSpacer();
  w.addSpacer(4);
  gauche(w, 'Compte ' + eur(A.solde) + ' = ' + eur(A.a_payer) + ' déjà promis + ' + eur(Math.max(A.reste, 0)) + ' pour vivre', Font.systemFont(11), couleurs().gris, {min: 0.6});
  if (A.rythme) { w.addSpacer(6); const s0 = A.rythme; gauche(w, s0.nom.charAt(0).toUpperCase() + s0.nom.slice(1) + ' (' + eur(s0.par_jour) + '/jour) : ' + (s0.a_la_paye >= 0 ? eur(s0.a_la_paye) + ' le ' + fjc(A.paye) : 'il manque ' + eur(-s0.a_la_paye)), Font.mediumSystemFont(12), couleurEtat(A.etat), {min: 0.6}); }
  if (A.risque != null) { w.addSpacer(3); gauche(w, 'Passer sous zéro d’ici là : ' + chances(A.risque), Font.mediumSystemFont(12), couleurEtat(A.etat), {min: 0.6}); }
  w.addSpacer(10);
  gauche(w, 'À VENIR', Font.semiboldSystemFont(10), couleurs().gris); w.addSpacer(4);
  lignesAVenir(w, A, fam === 'extraLarge' ? 8 : 4, 72);
  const al = (R.alertes || [])[0];
  if (al) {
    w.addSpacer(8);
    const b = w.addStack(); b.layoutVertically(); b.setPadding(6, 8, 6, 8); b.cornerRadius = 8; b.backgroundColor = couleurs().pastille;
    gauche(b, (al.niveau === 'urgent' ? 'Urgent : ' : al.niveau === 'attention' ? 'Attention : ' : '') + premierePhrase(al.message), Font.systemFont(11), al.niveau === 'urgent' ? couleurs().rouge : couleurs().encre, {lignes: 2, min: 0.8});
  }
  w.addSpacer();
  const f = ligne(w);
  const btn = f.addStack(); btn.setPadding(4, 10, 4, 10); btn.cornerRadius = 10; btn.backgroundColor = couleurs().pastille; btn.url = urlDepense();
  txt(btn, '+ Dépense', Font.semiboldSystemFont(12), couleurs().bleu);
  if (A.attente && A.attente.n) { f.addSpacer(8); txt(f, 'dont ' + eur(A.attente.montant) + ' en attente', Font.systemFont(10), couleurs().gris, {min: 0.7}); }
  f.addSpacer(); pied(f, R, A, info, false);
  return w;
}

/* ---------- dans l'appli Scriptable ---------- */
async function alerte(titre, message, actions) {
  const a = new Alert(); a.title = titre; a.message = message || '';
  (actions || ['OK']).forEach((x) => a.addAction(x));
  return a.present();
}
async function installer(force) {
  if (jeton() && !force) return true;
  let pb = ''; try { pb = String(Pasteboard.pasteString() || '').trim(); } catch (e) {}
  const a = new Alert();
  a.title = 'Ton jeton GitHub';
  a.message = 'Sur ta page budget (iPhone), onglet Agent, carte « Ton iPhone » : touche « Copier mon jeton », puis colle-le ici. Il reste dans le trousseau de cet iPhone.';
  a.addSecureTextField('github_pat_…', /^(github_pat_|ghp_)/.test(pb) ? pb : '');
  a.addAction('Enregistrer'); a.addCancelAction('Annuler');
  if ((await a.present()) < 0) return false;
  const t = a.textFieldValue(0).trim();
  if (!t) return false;
  const r = await gh('', {jeton: t});
  if (!r.ok) { await alerte('Jeton pas enregistré', r.status === 401 ? 'GitHub refuse ce jeton (faux ou expiré).' : r.status === 0 ? 'Pas de réseau : réessaie.' : 'Ce jeton ne voit pas le dépôt budget-data.'); return false; }
  Keychain.set(CLE, t);
  try { const n = new Notification(); n.identifier = 'budget-test'; n.title = 'Budget : notifications prêtes'; n.body = 'Ici : paye arrivée, solde sous 100 €, prélèvements du lendemain, alertes de ton agent et ton budget de 7 h.'; n.threadIdentifier = 'budget'; await n.schedule(); } catch (e) {}
  return true;
}
async function formDepense() {
  if (!(await installer(false))) return;
  const {R, pend} = await charger();
  const a = new Alert(); a.title = 'J’ai dépensé';
  const f1 = a.addTextField('Montant, ex. 12,50'); try { f1.setDecimalPadKeyboard(); } catch (e) {}
  a.addTextField('Quoi ? ex. tabac, courses');
  a.addAction('Suivant'); a.addCancelAction('Annuler');
  if ((await a.present()) < 0) return;
  const montant = r2(num(a.textFieldValue(0))), quoi = a.textFieldValue(1).trim();
  if (!(montant > 0)) { await alerte('Montant manquant', 'Tape un montant, par exemple 12,50.'); return; }
  const sug = lireCategorie(quoi, R && R.categories);
  const cats = [sug].concat((R && R.quotidien) || []).concat(((R && R.categories) || []).filter((c) => !/^(Revenus|Aide de|Remboursement|Virement)/.test(c)));
  const uniq = cats.filter((c, i) => c && cats.indexOf(c) === i);
  const s = new Alert(); s.title = 'Catégorie'; s.message = eur(montant) + (quoi ? ' · ' + quoi : '');
  uniq.forEach((c) => s.addAction(c)); s.addCancelAction('Annuler');
  const ic = await s.presentSheet(); if (ic < 0) return;
  const j = new Alert(); j.title = 'Quand ?'; ['Aujourd’hui', 'Hier', 'Avant-hier'].forEach((x) => j.addAction(x)); j.addCancelAction('Annuler');
  const ij = await j.presentSheet(); if (ij < 0) return;
  const d = {montant, date: addDays(ymd(), -ij), libelle: quoi ? quoi.charAt(0).toUpperCase() + quoi.slice(1) : uniq[ic], categorie: uniq[ic]};
  const {ev, r} = await noterDepense(d, 'iPhone (Scriptable)');
  const A = etatDuJour(R, pend.concat([ev]), ymd());
  await alerte(r.ok ? 'C’est noté' : 'Gardée sur l’iPhone', eur(montant) + ' en ' + d.categorie + (r.ok ? '.' : ' : ' + r.why + ', elle partira au prochain lancement.') + (A ? '\nIl te reste ' + eur(A.reste) + ' jusqu’à la paye, ' + eur(A.par_jour) + ' par jour.' : ''));
}
async function menu() {
  if (!(await installer(false))) return;
  const info = await charger();
  const A = etatDuJour(info.R, info.pend, ymd());
  if (info.R) await notifier(info.R, info.pend);
  const reg = reglages();
  const m = new Alert();
  m.title = 'Budget';
  m.message = A ? (A.reste < 0 ? 'Il manque ' + eur(-A.reste) + ' d’ici la paye.' : eur(A.reste) + ' jusqu’à la paye du ' + fj(A.paye) + ', ' + eur(A.par_jour) + ' par jour.') + (A.decale || enRetard(info.R.genere) ? '\n⚠︎ chiffres ' + deQuand(info.R.genere) : '') : messageErreur(info.err);
  const choix = ['Combien il me reste ?', 'J’ai dépensé…', 'Annuler ma dernière dépense', 'Voir le widget', 'Notification de 7 h : ' + (reg.matin === false ? 'non' : reg.briefing_vocal ? 'remplacée par le briefing vocal' : 'oui'), 'Mettre à jour le script', 'Changer de jeton', 'Ouvrir ma page'];
  choix.forEach((c) => m.addAction(c)); m.addCancelAction('Fermer');
  const i = await m.presentSheet();
  if (i === 0) { const t = A ? texteReste(info.R, A) : messageErreur(info.err); await alerte('Combien il me reste', t, ['Écouter', 'OK']) === 0 && Speech.speak(t); }
  else if (i === 1) await formDepense();
  else if (i === 2) await alerte('Annuler', await annuler());
  else if (i === 3) {
    const s = new Alert(); s.title = 'Voir le widget'; ['Petit', 'Moyen', 'Grand', 'Écran verrouillé : rectangle', 'Écran verrouillé : rond', 'Écran verrouillé : ligne'].forEach((x) => s.addAction(x)); s.addCancelAction('Fermer');
    const k = await s.presentSheet(); if (k < 0) return;
    const fam = ['small', 'medium', 'large', 'accessoryRectangular', 'accessoryCircular', 'accessoryInline'][k];
    const w = construire(fam, info.R, A, info);
    await [() => w.presentSmall(), () => w.presentMedium(), () => w.presentLarge(), () => w.presentAccessoryRectangular(), () => w.presentAccessoryCircular(), () => w.presentAccessoryInline()][k]();
  } else if (i === 4) {
    const s = new Alert(); s.title = 'Notification de 7 h'; s.message = 'Chaque matin à 7 h : ce qu’il te reste, par jour, et ce qui doit tomber dans la journée.';
    s.addAction('Oui, chaque matin'); s.addAction('Non'); s.addCancelAction('Annuler');
    const k = await s.presentSheet(); if (k < 0) return;
    reg.matin = k === 0; reg.briefing_vocal = false; ecrire('reglages.json', reg);
    await planifierMatin(info.R, info.pend);
  } else if (i === 5) {
    const v = await codeEnLigne();
    if (!v.code) await alerte('Mise à jour', 'Impossible de lire le script en ligne (réseau ?).');
    else if (v.version <= VERSION) await alerte('Mise à jour', 'Tu as déjà la dernière version (' + VERSION + ').');
    else {
      const fmx = module.filename.indexOf('Mobile Documents') >= 0 ? FileManager.iCloud() : FileManager.local();
      fmx.writeString(module.filename, v.code);
      await alerte('Mis à jour', 'Version ' + v.version + ' installée. Relance le script.');
    }
  } else if (i === 6) await installer(true);
  else if (i === 7) Safari.open(PAGE);
}

/* ---------- lancement ---------- */
async function principal() {
  const p = args.shortcutParameter;
  if (config.runsInWidget || config.runsInAccessoryWidget) {
    const info = await charger();
    const A = etatDuJour(info.R, info.pend, ymd());
    const fam = config.widgetFamily || 'small';
    Script.setWidget(construire(fam, info.R, A, info));
    try { if (info.R) await notifier(info.R, info.pend); await verifierVersion(); } catch (e) {}
    return;
  }
  if (p != null || config.runsWithSiri) {
    let out;
    try { out = await commande(p == null ? 'reste' : p); } catch (e) { out = 'Erreur du script budget : ' + e; }
    Script.setShortcutOutput(out);
    return;
  }
  const q = args.queryParameters || {};
  if (q.faire === 'depense') await formDepense();
  else await menu();
}
await principal();
Script.complete();
