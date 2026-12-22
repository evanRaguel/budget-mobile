"""Les chiffres du dehors, côté tâches automatiques : quoi relire aujourd'hui, et quoi retenir de ce qui a été lu.
Aucun accès au réseau ici : la tâche ouvre les pages, ce fichier décide. Même règle que la page (moteur/mesures.js) :
un chiffre n'est « sûr » que si deux organismes différents donnent le même ; une source muette est remplacée ; une nouvelle venue
n'est comptée qu'après trois lectures justes, trois jours différents.
Le robot du matin (GitHub Actions du dépôt privé) lit déjà la plupart de ces pages et écrit capteurs/mesures.json. Avec --robot,
ce fichier compte comme sur la page : on ne relit que ce qu'il n'a pas pu lire, ce dont il doute, et les jours de rendez-vous.
    python3 -I dehors.py dues  <data.json> [--robot capteurs/mesures.json] [--jour AAAA-MM-JJ] [--max 8]
        → JSON : les pages à relire, mesure par mesure, et celles pour lesquelles il faut chercher une nouvelle source
    python3 -I dehors.py noter <data.json> <lectures.json> <dossier> [--robot capteurs/mesures.json] [--jour AAAA-MM-JJ]
        lectures.json : [{"id":"gazole","u":"https://…","v":2.11,"publie":"2027-01-01"}, {"id":"gazole","u":"https://…","panne":"la page ne s'ouvre pas"},
                         {"id":"gazole","u":"https://nouvelle…","nom":"Nom du site","v":2.11}] ; [] si rien n'était à lire : ce que le robot
                         a vu changer est noté quand même
        → <dossier>/mesures/<id>.json et <dossier>/fil/<id>.json : les champs à fusionner dans la base ; un résumé s'affiche"""
import datetime, json, os, re, sys

JOUR = re.compile(r'^\d{4}-\d{2}-\d{2}')
ESSAIS, EVTS = 3, 14
VIE_ROBOT = 3  # une lecture du robot vaut trois jours : il relit tout chaque matin


def j10(s): return str(s)[:10] if JOUR.match(str(s or '')) else None
def date(s): return datetime.date.fromisoformat(str(s)[:10])
def ecart(a, b): return (date(b) - date(a)).days
def plus(a, n): return (date(a) + datetime.timedelta(days=n)).isoformat()
def nombre(v): return isinstance(v, (int, float)) and not isinstance(v, bool) and v == v and abs(v) != float('inf')
def objet(x, d):
    if isinstance(x, str) and x[:1] in '[{':
        try: return json.loads(x)
        except Exception: return d
    return d if x is None else x


# ---------- qui parle : le même annuaire que la page ----------
def annuaire():
    try: t = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'moteur', 'mesures.js'), encoding='utf-8').read()
    except Exception: return {}
    m = re.search(r'const ANNUAIRE = \{(.*?)\n\s*\};', t, re.S)
    # le nom est entre apostrophes, ou entre guillemets quand il contient une apostrophe
    paires = re.findall(r"'([a-z0-9.-]+)': \[(?:'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\")", m.group(1)) if m else []
    return {k: (x or y).replace("\\'", "'") for k, x, y in paires}


ANNUAIRE = annuaire()


def organisme(u):
    m = re.match(r'^https?://([^/?#]+)', str(u or ''), re.I)
    d = re.sub(r'^www\.', '', m.group(1).lower()) if m else str(u or '').lower()
    k = d
    while k and k not in ANNUAIRE: k = k[k.index('.') + 1:] if len(k.split('.')) > 2 else ''
    return (k, ANNUAIRE[k]) if k else (d, d)


# ---------- le verdict : la copie exacte de MESURES.juger ----------
def juger(L, tol=0.005, auj=None, vie=None, bornes=None, avant=None):
    R = []
    for k, x in enumerate(L or []):
        y = dict(x); y['k'] = k; v = x.get('v')
        age = ecart(x['le'], auj) if auj and x.get('le') else 0
        n = x['vie'] if x.get('vie') is not None else vie
        y['etat'] = ('essai' if x.get('etat') == 'essai' and v is not None else 'panne' if x.get('etat') == 'panne' or not nombre(v) else 'impossible' if bornes and (v < bornes[0] or v > bornes[1])
                     else 'vieille' if n is not None and age > n else 'ok')
        R.append(y)
    U = {}
    for x in R:
        if x['etat'] != 'ok': continue
        a = U.get(x['org'])
        if a is None or str(x['le']) > str(a['le']): U[x['org']] = x
    G = []
    for x in sorted(sorted(U.values(), key=lambda x: x['k']), key=lambda x: str(x['le']), reverse=True):
        g = next((q for q in G if abs(q['v'] - x['v']) <= tol + 1e-9), None)
        if g: g['L'].append(x)
        else: G.append({'v': x['v'], 'L': [x]})
    # une lecture plus vieille que l'apparition du nouveau chiffre, vu chez deux organismes, ne compte pas contre lui
    jl = lambda x: str(x.get('le') or '')[:10]
    for g in G: g['n'] = len(g['L'])
    for h in (h for h in G if len(h['L']) >= 2):
        t = min(jl(x) for x in h['L'])
        for g in G:
            if g is not h: g['n'] = min(g['n'], sum(jl(x) >= t for x in g['L']))
    G.sort(key=lambda g: g['L'][0]['k']); G.sort(key=lambda g: str(g['L'][0]['le']), reverse=True); G.sort(key=lambda g: -g['n'])
    if not G:
        g = avant or next(iter(sorted((x for x in R if x.get('v') is not None and x['etat'] not in ('impossible', 'essai')), key=lambda x: str(x['le']), reverse=True)), None)
        return {'verdict': 'gardee', 'v': g['v'] if g else None, 'accord': [], 'contre': [], 'vivantes': 0, 'lectures': R}
    g = G[0]
    verdict = ('desaccord' if len(G) > 1 and G[1]['n'] == g['n'] else 'sur') if g['n'] >= 2 else 'desaccord' if len(G) > 1 else 'seule'
    if verdict == 'desaccord' and avant:
        g = next((q for q in G if q['n'] == G[0]['n'] and abs(q['v'] - avant['v']) <= tol + 1e-9), g)
    # quand un chiffre vient de changer, ceux qui l'ont lu avant ne sont pas contre lui : leur lecture date
    debut = min(jl(x) for x in g['L']) if len(g['L']) >= 2 else ''
    return {'verdict': verdict, 'v': g['v'], 'accord': [x['org'] for x in g['L']], 'contre': [x['org'] for q in G if q is not g for x in q['L'] if jl(x) >= debut], 'vivantes': len(U), 'lectures': R}


def verdict(d, auj):
    L = [dict(x, org=organisme(x.get('u'))[0]) for x in objet(d.get('lectures'), [])]
    H = objet(d.get('histoire'), []) or []
    H = sorted(({'du': j10(x.get('du')), 'v': x.get('v')} for x in H if j10(x.get('du')) and nombre(x.get('v'))), key=lambda x: x['du'])
    J = juger(L, d['tolerance'] if d.get('tolerance') is not None else 0.005, auj, 45 if d.get('vie') is None else d['vie'], objet(d.get('bornes'), None), {'v': H[-1]['v'], 'le': H[-1]['du']} if H else None)
    J['officiel'] = J['verdict'] == 'seule' and any(x.get('officiel') for x in L if x['org'] in J['accord'])
    J['H'] = H
    return J


# ---------- le robot du matin ----------
def robot(f):  # {id: {sources, a_verifier…}, '': le jour de son passage} ; un fichier absent ou abîmé ne bloque rien
    try: R = json.load(open(f, encoding='utf-8'))
    except Exception: return {}
    return {'': j10(R.get('jour')), **{x['id']: x for x in R.get('mesures') or [] if isinstance(x, dict) and x.get('id')}}


def avec(d, r):  # le chiffre tel que la page le voit : les lectures de l'agent, puis celles du robot
    if not r: return d
    N = [{'u': s.get('u'), 'v': None if s.get('etat') == 'panne' else s.get('v'), 'le': s.get('le'), 'etat': s.get('etat'), 'publie': s.get('publie'),
          'officiel': s.get('officiel'), 'par': 'robot', 'vie': VIE_ROBOT} for s in r.get('sources') or [] if s.get('u') and s.get('le')]
    return dict(d, lectures=(objet(d.get('lectures'), []) or []) + N)


def couvert(d, r, auj):  # le robot suffit : depuis hier, deux organismes d'accord, ou celui qui fixe le chiffre
    if not r or r.get('a_verifier'): return False
    J = verdict(avec(d, r), auj)
    A = [s for s in r.get('sources') or [] if not s.get('etat') and nombre(s.get('v')) and ecart(s['le'], auj) <= 1 and organisme(s['u'])[0] in J['accord']]
    return J['verdict'] in ('sur', 'seule') and (len({organisme(s['u'])[0] for s in A}) >= 2 or any(s.get('officiel') for s in A))


# ---------- quand relire : la copie exacte de MESURES.relire ----------
def relire(d, auj):
    lus = sorted(str(x['le'])[:10] for x in objet(d.get('lectures'), []) if x.get('le') and x.get('v') is not None)
    if not lus: return auj
    l, p = lus[-1], objet(d.get('prochain'), {}) or {}
    a = plus(l, int(d.get('rythme') or 30))
    g = sorted(x for x in [j10(y) for y in objet(d.get('guet'), []) or []] + [j10(p.get('le'))] if x and x > l)
    return g[0] if g and g[0] < a else a


def chercher(d, J, auj):  # moins de deux organismes vivants, et personne d'officiel pour trancher : il faut une source de plus
    if J['vivantes'] >= 2 or J['officiel'] or any(x['etat'] == 'essai' for x in J['lectures']): return False
    E = [e for e in objet(d.get('evenements'), []) or [] if e.get('type') in ('cherche', 'essai')]
    return not E or ecart(max(str(e['le'])[:10] for e in E), auj) >= 7


def page(x):  # une page à ouvrir, avec ce qu'elle disait la dernière fois
    return {'u': x['u'], 'nom': organisme(x['u'])[1], 'derniere': x.get('v'), 'le': str(x.get('le', ''))[:10],
            **({'note': x['note']} if x.get('note') else {}), **({'muette_depuis': x['panne_depuis']} if x.get('panne_depuis') else {})}


def dues(D, auj, maxi=8, rob=None):
    R, seuls = [], []
    rob = rob or {}
    for d in D.get('mesures') or []:
        r = rob.get(d['id'])
        J, L = verdict(avec(d, r), auj), objet(d.get('lectures'), [])
        q, but, quand = [], '', relire(d, auj)
        doute, suffit = str((r or {}).get('a_verifier') or ''), couvert(d, r, auj)
        rdv = quand <= auj and quand in (objet(d.get('guet'), []) or []) + [str((objet(d.get('prochain'), {}) or {}).get('le'))]
        pannes = [x for x in L if x.get('panne_depuis') and ecart(x['panne_depuis'], auj) in (1, 2, 4, 8, 15, 30)]
        essais = [x for x in L if x.get('etat') == 'essai' and str(x.get('le', ''))[:10] < auj]
        vifs = sorted((x for x in L if not x.get('panne_depuis') and x.get('etat') != 'essai'), key=lambda x: str(x.get('le')))
        if doute:  # le robot hésite : ses pages d'abord, puis celles de l'agent
            q, but = [x for x in r.get('sources') or [] if x.get('u') and x.get('etat') != 'essai'][:2] + vifs[:2], 'doute'
        elif quand <= auj and (rdv or not suffit):
            q, but = vifs[:2] if J['verdict'] != 'desaccord' else vifs, 'date' if rdv else 'rythme'
        if suffit and not rdv: seuls.append(d['id'])
        else: q = q + [x for x in pannes + essais if x not in q]
        c = chercher(d, J, auj)
        if not q and not c: continue
        but = but or ('panne' if pannes else 'essai' if essais else 'chercher')
        # un chiffre en doute passe devant tout le reste
        rang = -1 if doute or J['verdict'] in ('desaccord', 'gardee') else {'date': 0, 'panne': 1, 'essai': 2, 'rythme': 3, 'chercher': 4}[but]
        R.append({'id': d['id'], 'nom': d.get('nom'), 'detail': d.get('detail', ''), 'unite': d.get('unite', ''), 'pourquoi': but, **({'doute': doute} if doute else {}),
                  'verdict': J['verdict'], 'valeur': J['v'], 'bornes': objet(d.get('bornes'), None), 'chercher': c, 'pages': [page(x) for x in q], '_r': (rang, quand)})
    R.sort(key=lambda x: x['_r']); S, n = [], 0
    for x in R:
        k = len(x['pages']) + (1 if x['chercher'] else 0)
        if S and n + k > maxi: continue
        n += k; x.pop('_r'); S.append(x)
    return {'jour': auj, 'a_lire': S, 'pages': n, 'plus_tard': [x['id'] for x in R if '_r' in x],
            **({'robot': {'passe_le': rob[''], 'aujourd_hui': rob[''] == auj, 'lus_par_lui': seuls}} if rob else {})}


# ---------- noter ce qui a été lu ----------
def suivant(p, auj):  # le prochain rendez-vous d'un chiffre qui change à date fixe : tous les N mois (« tous »)
    n = p.get('tous')
    if not n: return None
    a, m, q = int(p['le'][:4]), int(p['le'][5:7]), p['le']
    while q <= auj: m += int(n); a, m = a + (m - 1) // 12, (m - 1) % 12 + 1; q = '%04d-%02d-%s' % (a, m, p['le'][8:10])
    return {'le': q, 'tous': n, **({'t': p['ensuite'], 'ensuite': p['ensuite']} if p.get('ensuite') else {})}


def fr(v, d, dec=None): return ('%.*f' % (int(d.get('dec', 2) if dec is None else dec), v)).replace('.', ',')
def ecrire(v, d):
    n = fr(v, d); e, _, c = n.partition(','); e = re.sub(r'(?<=\d)(?=(\d{3})+$)', '\u00a0', e)
    return e + (',' + c if c else '') + '\u00a0' + str(d.get('unite', ''))[:1]


# un chiffre a vraiment changé : la nouvelle s'écrit toute seule. « cle » dit à la page quel calcul faire en euros ; sans elle, l'effet reste en mots.
def annonce(d, av, v):  # (titre, effet, thèmes), ou None quand le changement ne vaut pas une nouvelle
    i, h, dit = d['id'], v > av, ecrire(v, d)
    cts = abs(round((v - av) * 100))
    if i == 'gazole':
        return ('Le gazole %s %d centime%s en Guadeloupe' % ('prend' if h else 'perd', cts, 's' if cts > 1 else ''),
                {'type': 'cout' if h else 'gain', 'cle': 'gazole', 't': 'Sur tes pleins habituels.'}, ['voiture', 'prix'])
    if i == 'smic':
        return ('Le SMIC passe à %s' % dit, {'type': 'gain' if h else 'cout', 'cle': 'smic', 't': 'Ta paye est un pourcentage du SMIC : elle suit toute seule.'}, ['paye', 'apprenti'])
    if i in ('livret-a', 'lep'):
        return ('%s : le taux passe à %s' % ('Livret A' if i == 'livret-a' else 'LEP', dit), {'type': 'gain' if h else 'cout', 'cle': i, 't': 'Sur ce que tu pourrais laisser dormir.'}, ['comptes', 'epargne'])
    if i == 'claude-max':
        return ('Claude Max passe à %s par mois' % dit, {'type': 'cout' if h else 'gain', 'cle': i, 't': 'Sur ton abonnement, au cours du jour.'}, ['abonnement', 'factures'])
    if i == 'apple-music':
        return ('Apple Music passe à %s par mois' % dit, {'type': 'surveille', 't': 'Compare avec ton prochain prélèvement.'}, ['abonnement', 'factures'])
    if i == 'free-150':
        return ('Free Caraïbe : le forfait 150 Go passe à %s' % dit, {'type': 'risque' if h else 'levier', 't': 'Ta piste sur ton forfait est recalculée.'}, ['telephone', 'factures'])
    if i == 'syntec-23':
        return ('Le minimum Syntec 2.3 passe à %s' % dit, {'type': 'levier' if h else 'risque', 't': 'Si ta fiche de paie dit « ETAM 2.3 », ta paye se calcule dessus.'}, ['paye', 'apprenti'])
    if i == 'bce':
        return ('La Banque centrale européenne passe son taux à %s' % dit, {'type': 'neutre', 't': 'Aucun effet direct sur ton compte.'}, ['comptes', 'epargne'])
    if i == 'prix-guadeloupe':
        return ('Les prix en Guadeloupe : %s%s en un an' % ('+' if v > 0 else '', dit), {'type': 'surveille', 'cle': 'inflation', 't': 'Sur tes dépenses habituelles.'}, ['prix', 'courses'])
    if i == 'repas':
        return ('Le repas au restaurant universitaire passe à %s' % dit, {'type': 'cout' if h else 'gain', 't': 'Avec ta carte d\'étudiant des métiers.'}, ['aides', 'courses'])
    if d.get('offre'):
        return ('%s : %s au lieu de %s' % (d.get('nom'), dit, ecrire(av, d)), {'type': 'levier' if h else 'risque', 't': 'L\'offre a changé, ta fiche aussi.'}, ['comptes'])
    return None


def nouvelle(d, av, v, auj, src):
    A = annonce(d, av, v)
    if not A or not src: return None
    dite = lambda u: {'n': organisme(u)[1], 'u': u, 'd': auj}
    piste = objet(d.get('param'), {}).get('piste') if d.get('offre') or d['id'] in ('free-150', 'apple-music') else None
    return {'id': auj + '-' + d['id'], 'date': auj, 'titre': A[0], 'resume': 'De %s à %s, lu chez %s.' % (ecrire(av, d), ecrire(v, d), ' et '.join(organisme(u)[1] for u in src[:2])),
            'source': dite(src[0]), 'autres': [dite(u) for u in src[1:3]], 'themes': A[2], 'effet': A[1], 'mesure': d['id'], 'verifie_le': auj, 'par': 'agent', **({'piste': piste} if piste else {})}


def lire_page(d, L, E, x, auj):  # une page ouverte par l'agent : sa lecture est rangée, sa panne est dite une seule fois
    neuf = lambda t, m: E.append({'le': auj, 'type': t, 'u': x['u'], 't': m})
    bornes, v, (o, nom) = objet(d.get('bornes'), None), x.get('v'), organisme(x['u'])
    nom, publie = x.get('nom') or nom, {'publie': x['publie']} if j10(x.get('publie')) else {}
    l = next((y for y in L if y['u'] == x['u']), None) or next((y for y in L if organisme(y['u'])[0] == o), None)
    if not nombre(v) or bornes and (v < bornes[0] or v > bornes[1]):  # muette, ou une valeur impossible : on garde sa dernière bonne lecture
        if not l or l.get('panne_depuis'): return
        if l.get('etat') == 'essai':
            L.remove(l); neuf('ecartee', '%s n\'a plus répondu pendant son essai.' % nom)
        else:
            l['panne_depuis'] = auj
            neuf('panne', 'La page donne %s, une valeur impossible.' % ecrire(v, d) if nombre(v) else 'La page ne répond plus : %s.' % str(x.get('panne') or 'rien trouvé').rstrip('.')[:120])
    elif l is None:
        L.append({'u': x['u'], 'v': v, 'le': auj, 'par': 'agent', 'etat': 'essai', 'essais': [auj], **publie, **({'nom': x['nom']} if x.get('nom') else {})})
        neuf('essai', 'J\'ai trouvé cette source. Je la compte après %d lectures justes, %d jours différents.' % (ESSAIS, ESSAIS))
    else:
        if l.pop('panne_depuis', None): neuf('retour', '%s répond de nouveau.' % nom)
        l.update({'u': x['u'], 'v': v, 'le': auj, 'par': 'agent', **publie})


def juger_essais(d, L, E, J, auj, tol):  # un essai se juge sur la valeur des autres ; un mois de silence, et la source quitte la liste
    neuf = lambda t, u, m: E.append({'le': auj, 'type': t, 'u': u, 't': m})
    for l in list(L):
        nom = organisme(l['u'])[1]
        if l.get('panne_depuis') and ecart(l['panne_depuis'], auj) >= 30 and J['vivantes'] >= 2:
            L.remove(l); neuf('ecartee', l['u'], '%s ne répond plus depuis un mois. D\'autres donnent ce chiffre.' % nom); continue
        if l.get('etat') != 'essai' or str(l.get('le', ''))[:10] != auj or J['v'] is None: continue
        if J['verdict'] != 'gardee' and abs(l['v'] - J['v']) > tol + 1e-9:
            L.remove(l); neuf('ecartee', l['u'], '%s donne %s, les autres %s : je ne la garde pas.' % (nom, ecrire(l['v'], d), ecrire(J['v'], d))); continue
        l['essais'] = sorted(set((l.get('essais') or []) + [auj]))
        if len(l['essais']) >= ESSAIS:
            l.pop('etat'); l.pop('essais'); neuf('adoptee', l['u'], '%s a donné la bonne valeur %d fois, %d jours différents : je la compte.' % (nom, ESSAIS, ESSAIS))


def noter(D, lus, auj, rob=None):
    M, rob, par, sortie, fil, dit = {d['id']: d for d in D.get('mesures') or []}, rob or {}, {}, {}, {}, []
    for x in lus:
        if x.get('id') not in M or not re.match(r'^https://[^\s@]+$', str(x.get('u') or '')): dit.append('ignoré : %s %s' % (x.get('id'), str(x.get('u'))[:80])); continue
        par.setdefault(x['id'], []).append(x)
    for i in rob: i in M and par.setdefault(i, [])  # rien lu par l'agent : le robot a peut-être vu changer ce chiffre
    for i, X in par.items():
        d, r = json.loads(json.dumps(M[i])), rob.get(i)
        L, E = [dict(x) for x in objet(d.get('lectures'), [])], [dict(e) for e in objet(d.get('evenements'), []) or []]
        av, tol, nl, ne = verdict(d, auj), d['tolerance'] if d.get('tolerance') is not None else 0.005, json.dumps(L), len(E)
        for x in X: lire_page(d, L, E, x, auj)
        d['lectures'] = L
        if X: juger_essais(d, L, E, verdict(avec(d, r), auj), auj, tol)
        V = avec(d, r); J = verdict(V, auj); H = J['H']; anc = H[-1]['v'] if H else av['v']; sur = J['verdict'] == 'sur' or J['officiel']; neuve = False
        if sur and anc is not None and abs(J['v'] - anc) > tol + 1e-9:
            A = [x for x in V['lectures'] if organisme(x['u'])[0] in J['accord'] and x.get('etat') != 'essai' and x.get('v') is not None and abs(x['v'] - J['v']) <= tol + 1e-9]
            du = min([j10(x['publie']) for x in A if j10(x.get('publie')) and j10(x['publie']) <= auj and (not H or j10(x['publie']) > H[-1]['du'])] or [auj])
            src = list({organisme(x['u'])[0]: x['u'] for x in sorted(A, key=lambda x: not x.get('officiel'))[::-1]}.values())[::-1]  # une page par organisme, l'officielle d'abord
            # jamais d'histoire jusqu'ici : elle commence le jour où l'ancienne valeur a été lue
            vus = sorted(j10(x['le']) for x in objet(M[i].get('lectures'), []) if j10(x.get('le')) and nombre(x.get('v')) and abs(x['v'] - anc) <= tol + 1e-9 and j10(x['le']) < du)
            H = H or [{'du': y, 'v': anc} for y in vus[:1]]
            d['histoire'], neuve = [y for y in H if y['du'] != du] + [{'du': du, 'v': J['v']}], True
            n = nouvelle(d, anc, J['v'], auj, src)
            if n: fil[n.pop('id')] = n
            dit.append('%s : %s → %s%s' % (d.get('nom'), ecrire(anc, d), ecrire(J['v'], d), '' if X else ' (vu par le robot)'))
        if chercher(d, J, auj) and not any(e['le'][:10] == auj and e['type'] == 'cherche' for e in E):
            E.append({'le': auj, 'type': 'cherche', 'u': (L or [{'u': ''}])[0]['u'], 't': 'Il me reste %d organisme pour ce chiffre. Je cherche une autre source.' % J['vivantes']})
        champs = {'maj': auj}
        if X or json.dumps(L) != nl or len(E) != ne: champs.update({'lectures': L, 'evenements': E[-EVTS:]})
        if neuve: champs['histoire'] = d['histoire']
        # le rendez-vous est passé : on affiche le suivant, dès que la page a été relue ou que le robot a tranché
        p = objet(d.get('prochain'), None)
        if p and j10(p.get('le')) and p['le'] <= auj and (neuve or any(str(x.get('le', ''))[:10] == auj for x in L) or ecart(p['le'], auj) >= 3 and couvert(d, r, auj)): champs['prochain'] = suivant(p, auj)
        if len(champs) == 1: continue  # rien de neuf : la base ne bouge pas
        sortie[i] = champs
        if X: dit.append('%s : %s, %d organisme(s) d\'accord' % (d.get('nom'), {'sur': 'confirmé', 'seule': 'source officielle' if J['officiel'] else 'une seule source', 'desaccord': 'EN DÉSACCORD', 'gardee': 'PLUS PERSONNE, valeur gardée'}[J['verdict']], len(J['accord'])))
    return sortie, fil, dit


def main(a):
    jour = a[a.index('--jour') + 1] if '--jour' in a else datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-4))).date().isoformat()
    D, rob = json.load(open(a[1], encoding='utf-8')), robot(a[a.index('--robot') + 1]) if '--robot' in a else {}
    if a[0] == 'dues': print(json.dumps(dues(D, jour, int(a[a.index('--max') + 1]) if '--max' in a else 8, rob), ensure_ascii=False, indent=1)); return
    S, F, dit = noter(D, json.load(open(a[2], encoding='utf-8')), jour, rob)
    for k, X in (('mesures', S), ('fil', F)):
        os.makedirs(os.path.join(a[3], k), exist_ok=True)
        for i, x in X.items():
            if not re.match(r'^[a-z0-9-]+$', i): continue
            json.dump(x, open(os.path.join(a[3], k, i + '.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    print('\n'.join(dit)); print('à écrire : %d mesure(s), %d nouvelle(s)' % (len(S), len(F)))


if __name__ == '__main__': main(sys.argv[1:])
