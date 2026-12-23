"""Construit les données de la page à partir des exports JSONL du tableau de bord, après 2 000+ contrôles bloquants.
    python3 -I build.py <dossier_jsonl> - - <email> --plain <data.json>
    → écrit data.json en clair, pour le dépôt privé budget-data (lu par la page avec le jeton de l'appareil).
Les deux tirets tiennent la place de l'ancien mode chiffré, supprimé le 22/12/2026 : aucun outil ne chiffre ni ne manipule de clé.
Chaque fichier <collection>.jsonl contient une ligne JSON par document ({"id","data",...})."""
import datetime, json, os, sys

def load(path):
    out = []
    if not os.path.exists(path):
        return out
    for line in open(path, encoding='utf-8'):
        line = line.strip()
        if not line:
            continue
        try:
            d = json.loads(line)
        except Exception:
            i = line.find('{"id"')
            if i < 0:
                continue
            d = json.loads(line[i:])
        if 'data' in d and isinstance(d['data'], dict):
            row = dict(d['data']); row['id'] = d.get('id'); out.append(row)
    return out

src, tiret, _, email = sys.argv[1:5]
plain_out = sys.argv[sys.argv.index('--plain') + 1] if '--plain' in sys.argv[5:] else None
if tiret != '-' or not plain_out:
    print('ERREUR : build.py <dossier_jsonl> - - <email> --plain <data.json>'); sys.exit(2)
P = {k: load(os.path.join(src, k + '.jsonl')) for k in
     ['transactions', 'historique', 'enveloppes', 'echeances', 'soldes', 'alertes', 'bilans', 'actions', 'veille', 'connaissances',
      'profil', 'objectifs', 'apprendre', 'questions', 'etat']}
# collections facultatives (lot 4) : absentes = vides
for k in ('prix', 'journal', 'audits', 'tickets', 'agent', 'mesures', 'fil'):
    P[k] = load(os.path.join(src, k + '.jsonl'))
for h in P['historique']:
    if isinstance(h.get('operations'), str):
        try: h['operations'] = json.loads(h['operations'])
        except Exception: h['operations'] = []
    h['operations'] = [{k: o.get(k) for k in ('date', 'libelle', 'montant', 'categorie')} for o in h.get('operations') or []]
# toutes les alertes (lues comprises) pour l'historique cherchable de la page ; seules les non lues restent dans « alertes »
P['alertes_hist'] = [{'date': a.get('date'), 'niveau': a.get('niveau'), 'message': a.get('message')} for a in sorted(P['alertes'], key=lambda a: str(a.get('date', '')))][-200:]
P['alertes'] = [a for a in P['alertes'] if not a.get('lu')]
# champs tableau/objet parfois stockés en texte JSON
for k in ('profil', 'objectifs', 'apprendre', 'tickets', 'prix', 'audits', 'veille', 'actions', 'mesures', 'fil'):
    for d in P[k]:
        for f, v in list(d.items()):
            if isinstance(v, str) and v[:1] in '[{':
                try: d[f] = json.loads(v)
                except Exception: pass
# envois de la page déjà intégrés par l'agent (etat/mobile.inbox_traites)
etat = P.pop('etat')
mob = next((e for e in etat if e.get('id') == 'mobile'), {})
it = mob.get('inbox_traites') or []
if isinstance(it, str):
    try: it = json.loads(it)
    except Exception: it = []
P['inbox_traites'] = [str(x) for x in it][-500:]
P['questions'] = sorted(P['questions'], key=lambda q: str(q.get('date', '')))[-80:]
# règles communes de l'agent (data/budget/agent/regles) : seul ce document de « agent » est publié, jamais les consignes des tâches
ag = P.pop('agent')
rg = next((a for a in ag if a.get('id') == 'regles'), None)
P['regles'] = {k: rg.get(k) for k in ('texte', 'liste', 'version') if rg.get(k) is not None} if rg else None

# ---------- contrôles avant publication : une erreur bloque, un avertissement s'affiche sur la page ----------
import re
D8, M7 = re.compile(r'^\d{4}-\d{2}-\d{2}$'), re.compile(r'^\d{4}-\d{2}$')
def num(v):
    if isinstance(v, bool): return False
    try: float(str(v).replace(',', '.')); return True
    except Exception: return False
err, warn, nb = [], [], 0
def check(ok, msg, bloquant=True):
    global nb
    nb += 1
    if not ok: (err if bloquant else warn).append(msg)
for t in P['transactions']:
    check(bool(D8.match(str(t.get('date', '')))), 'transaction %s : date invalide %r' % (t.get('id'), t.get('date')))
    check(num(t.get('montant')), 'transaction %s : montant invalide %r' % (t.get('id'), t.get('montant')))
for x in P['soldes']:
    check(bool(D8.match(str(x.get('date', ''))[:10])), 'solde %s : date invalide' % x.get('id'))
    check(num(x.get('solde')), 'solde %s : montant invalide %r' % (x.get('id'), x.get('solde')))
for e in P['echeances']:
    check(bool(D8.match(str(e.get('date', ''))[:10])), 'échéance %s : date invalide' % e.get('id'))
    check(num(e.get('montant')), 'échéance %s : montant invalide' % e.get('id'))
    # « annulé » : la personne a dit qu'elle ne la devait plus
    check(e.get('statut') in ('à payer', 'payé', 'annulé'), 'échéance %s : statut inconnu %r' % (e.get('id'), e.get('statut')))
    v = e.get('evenement')  # le jour de ce qu'on paie (un départ, une séance), quand ce n'est pas celui du paiement
    check(v is None or (isinstance(v, dict) and D8.match(str(v.get('date', ''))[:10]) and bool(v.get('nom'))), 'échéance %s : événement invalide %r' % (e.get('id'), v))
for e in P['enveloppes']:
    check(bool(e.get('categorie')) and num(e.get('budget')) and e.get('type') in ('fixe', 'variable'), 'enveloppe %s incomplète' % e.get('id'))
for h in P['historique']:
    check(bool(M7.match(str(h.get('mois', '')))), 'historique %s : mois invalide' % h.get('id'))
    for o in h.get('operations') or []:
        check(bool(D8.match(str(o.get('date', '')))) and num(o.get('montant')), 'historique %s : opération invalide %r' % (h.get('id'), o.get('libelle')))
pf = next((x for x in P['profil'] if x.get('id') == 'evan'), None)
check(pf is not None, 'fiche profil/evan absente')
rv = (pf or {}).get('revenus') or []
check(isinstance(rv, list) and len(rv) > 0, 'profil : revenus absents')
prev = ''
for r in rv if isinstance(rv, list) else []:
    ok = M7.match(str(r.get('du', ''))) and M7.match(str(r.get('au', ''))) and num(r.get('net')) and str(r.get('du')) <= str(r.get('au'))
    check(bool(ok), 'profil : période de salaire invalide %r' % r)
    check(not prev or str(r.get('du')) > prev, 'profil : périodes de salaire qui se chevauchent (%s)' % r.get('du'))
    prev = str(r.get('au', ''))
# lot 4 : un document invalide d'une collection secondaire est écarté (avertissement), jamais publié de travers
def garder(k, ok, nom):
    bons = []
    for d in P[k]:
        try: v = ok(d)
        except Exception: v = False
        check(bool(v), '%s %s écarté : %s' % (k, d.get('id'), nom), False)
        if v: bons.append(d)
    P[k] = bons
garder('journal', lambda d: D8.match(str(d.get('date', ''))[:10]) and str(d.get('quoi', '')).strip(), 'date ou texte manquant')
garder('audits', lambda d: D8.match(str(d.get('date', ''))[:10]) and all(d.get(f) is None or num(d.get(f)) for f in ('solde_banque', 'solde_calcule', 'ecart')), 'date ou montant invalide')
garder('tickets', lambda d: D8.match(str(d.get('date', ''))[:10]) and num(d.get('total')) and isinstance(d.get('articles', []), list) and all(num(a.get('prix')) for a in d.get('articles', [])), 'date, total ou article invalide')
garder('prix', lambda d: str(d.get('envie', '')).strip() and num(d.get('prix')) and D8.match(str(d.get('date', ''))[:10]), 'envie, prix ou date invalide')
# les chiffres du dehors et les nouvelles : une adresse https, une date, une valeur plausible, une histoire dans l'ordre ; sinon le document attend
def https(u): return bool(re.match(r'^https://[^\s@]+$', str(u or '')))
def mesure_ok(d):
    L, b, H, p = d.get('lectures'), d.get('bornes'), d.get('histoire') or [], d.get('prochain') or {}
    if not (str(d.get('nom', '')).strip() and isinstance(L, list) and L and isinstance(H, list) and isinstance(p, dict)): return False
    if b is not None and not (isinstance(b, list) and len(b) == 2 and num(b[0]) and num(b[1]) and float(b[0]) < float(b[1])): return False
    dans = lambda v: num(v) and (not b or float(b[0]) <= float(v) <= float(b[1]))
    if not all(isinstance(x, dict) and https(x.get('u')) and D8.match(str(x.get('le', ''))[:10]) and (dans(x.get('v')) if x.get('v') is not None else x.get('panne_depuis') or x.get('etat') == 'panne') for x in L): return False
    if not any(x.get('v') is not None for x in L): return False
    du = [str(x.get('du', ''))[:10] for x in H]
    if not (all(isinstance(x, dict) and D8.match(str(x.get('du', ''))[:10]) and num(x.get('v')) for x in H) and du == sorted(set(du))): return False
    if p and not (D8.match(str(p.get('le', ''))[:10]) and (p.get('v') is None or num(p['v']))): return False
    return all(isinstance(x, dict) and D8.match(str(x.get('le', ''))[:10]) and x.get('type') for x in d.get('evenements') or [])
def fil_ok(d):
    s, e, u = d.get('source') or {}, d.get('effet') or {}, d.get('suite') or {}
    return bool(D8.match(str(d.get('date', ''))[:10]) and str(d['date'])[:10] <= today.isoformat() and str(d.get('titre', '')).strip() and isinstance(s, dict) and https(s.get('u')) and isinstance(d.get('themes') or [], list) and isinstance(e, dict) and isinstance(u, dict)
                and (not u or D8.match(str(u.get('le', ''))[:10])) and all(isinstance(a, dict) and https(a.get('u')) for a in d.get('autres') or []))
today = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-4))).date()
garder('mesures', mesure_ok, 'nom, lecture, valeur hors bornes ou histoire invalide')
garder('fil', fil_ok, 'date, titre ou source invalide')
suivi = lambda d: str((d.get('suite') or {}).get('le', '')) >= today.isoformat()
P['fil'] = sorted(P['fil'], key=lambda d: (suivi(d), str(d.get('date', ''))))[-80:]
P['journal'] = sorted(P['journal'], key=lambda j: str(j.get('date', '')))[-300:]
P['audits'] = sorted(P['audits'], key=lambda a: str(a.get('date', '')))[-60:]
P['tickets'] = sorted(P['tickets'], key=lambda t: str(t.get('date', '')))[-80:]
for k, mini in (('transactions', 1), ('historique', 12), ('soldes', 1), ('enveloppes', 5)):
    check(len(P[k]) >= mini, '%s : seulement %d document(s)' % (k, len(P[k])))
so = sorted(P['soldes'], key=lambda x: str(x.get('date', '')))
if so:
    try:
        age = (today - datetime.date.fromisoformat(str(so[-1]['date'])[:10])).days
        check(age <= 3, 'dernier solde connu du %s (%d jours)' % (str(so[-1]['date'])[:10], age), False)
    except Exception: pass
fut = [t for t in P['transactions'] if D8.match(str(t.get('date', ''))) and str(t['date']) > (today + datetime.timedelta(days=1)).isoformat()]
check(not fut, '%d opération(s) datée(s) dans le futur' % len(fut), False)
vu, dbl = {}, 0
for t in P['transactions']:
    k = (t.get('date'), str(t.get('montant')), str(t.get('libelle', '')).strip().lower())
    dbl += 1 if k in vu else 0; vu[k] = 1
check(dbl == 0, '%d opération(s) en double possible(s)' % dbl, False)
if err:
    print('ERREUR : %d contrôle(s) bloquant(s), rien n\'est publié' % len(err))
    for e in err[:40]: print(' -', e)
    sys.exit(2)
P['controles'] = {'nb': nb, 'avertissements': warn}
P['generated_at'] = datetime.datetime.now(datetime.timezone.utc).isoformat()
P['email'] = email
cur = today.isoformat()[:7]
# le net de ce mois, sinon le dernier net connu : il vient toujours du profil
nets = [float(r['net']) for r in rv if r.get('net')] if isinstance(rv, list) else []
P['salaire'] = next((float(r['net']) for r in rv if str(r.get('du')) <= cur <= str(r.get('au'))), nets[-1] if nets else 0) if nets else 0
blob = json.dumps(P, ensure_ascii=False, separators=(',', ':')).encode()
fd = os.open(plain_out, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
with os.fdopen(fd, 'wb') as f: f.write(blob)
print('ok', {k: len(v) for k, v in P.items() if isinstance(v, list)}, 'contrôles', nb, 'avertissements', len(warn))
