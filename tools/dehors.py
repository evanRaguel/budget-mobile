"""Les chiffres du dehors, côté tâches automatiques : quoi relire aujourd'hui, et quoi retenir de ce qui a été lu.
Aucun accès au réseau ici : la tâche ouvre les pages, ce fichier décide. Même règle que la page (moteur/mesures.js) :
un chiffre n'est « sûr » que si deux organismes différents donnent le même ; une source muette est remplacée ; une nouvelle venue
n'est comptée qu'après trois lectures justes, trois jours différents.
Le robot du matin (GitHub Actions du dépôt privé) lit déjà la plupart de ces pages et écrit capteurs/mesures.json. Avec --robot,
ce fichier compte comme sur la page : on ne relit que ce qu'il n'a pas pu lire, ce dont il doute, et les jours de rendez-vous.
L'indice des prix de l'Insee, que le robot range à côté (capteurs/prix.json), donne aussi la hausse des prix, mois par mois.
    python3 -I dehors.py dues  <data.json> [--robot capteurs/mesures.json] [--jour AAAA-MM-JJ] [--max 8]
        → JSON : les pages à relire, mesure par mesure, et celles pour lesquelles il faut chercher une nouvelle source
    python3 -I dehors.py noter <data.json> <lectures.json> <dossier> [--robot capteurs/mesures.json] [--jour AAAA-MM-JJ]
        lectures.json : [{"id":"gazole","u":"https://…","v":2.11,"publie":"2027-01-01"}, {"id":"gazole","u":"https://…","panne":"la page ne s'ouvre pas"},
                         {"id":"gazole","u":"https://nouvelle…","nom":"Nom du site","v":2.11}] ; [] si rien n'était à lire : ce que le robot
                         a vu changer est noté quand même
        → <dossier>/mesures/<id>.json et <dossier>/fil/<id>.json : les champs à fusionner dans la base ; un résumé s'affiche"""
import calendar, datetime, json, math, os, re, sys

JOUR = re.compile(r'^\d{4}-\d{2}-\d{2}')
ESSAIS, EVTS = 3, 14
VIE_ROBOT = 3  # une lecture du robot vaut trois jours : il relit tout chaque matin
MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']


def j10(s): return str(s)[:10] if JOUR.match(str(s or '')) else None
def date(s): return datetime.date.fromisoformat(str(s)[:10])
def ecart(a, b): return (date(b) - date(a)).days
def plus(a, n): return (date(a) + datetime.timedelta(days=n)).isoformat()
def local(s):  # le jour en Guadeloupe d'une lecture datée à l'heure de Londres (« …Z ») ; sans heure, c'est déjà un jour. La copie de jourLu()
    if not re.match(r'^\d{4}-\d\d-\d\dT\d\d:\d\d[\d:.]*Z$', str(s or '')): return j10(s)
    return (datetime.datetime.fromisoformat(s[:16]) - datetime.timedelta(hours=4)).date().isoformat()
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


def articles():  # « l'Insee », « la Banque de France » : la même liste que la page
    try: t = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'moteur', 'mesures.js'), encoding='utf-8').read()
    except Exception: return {}
    m = re.search(r'const ARTICLE = \{(.*?)\n\s*\};', t, re.S)
    return {a or b or c: x or y for a, b, c, x, y in re.findall(r"""(?:'([^'\n]+)'|"([^"\n]+)"|([A-Za-zÀ-ÿ]+)): (?:'([^'\n]*)'|"([^"\n]*)")""", m.group(1) if m else '')}


ARTICLE = articles()


def le_nom(n):  # MESURES.leNom, mot pour mot
    a = ARTICLE.get(n) or ('le ' if n.startswith('Crédit ') else 'la ' if re.match(r'M[A-Z]{3,5}$', n) else '')
    return a + (n[0].lower() + n[1:] if re.match(r'Gouvernement|Ministère|Préfecture|Fédération|Les ', n) else n)


def organisme(u):
    m = re.match(r'^https?://([^/?#]+)', str(u or ''), re.I)
    d = re.sub(r'^www\.', '', m.group(1).lower()) if m else str(u or '').lower()
    k = d
    while k and k not in ANNUAIRE: k = k[k.index('.') + 1:] if len(k.split('.')) > 2 else ''
    return (k, ANNUAIRE[k]) if k else (d, d)


# ---------- le verdict : la copie exacte de MESURES.juger ----------
def juger(L, tol=0.005, auj=None, vie=None, bornes=None, avant=None, rdv=None):  # rdv : le dernier rendez-vous passé, voir rendez_vous
    R = []
    for k, x in enumerate(L or []):
        y = dict(x); y['k'] = k; v = x.get('v')
        age = ecart(x['le'], auj) if auj and x.get('le') else 0
        n = x['vie'] if x.get('vie') is not None else vie
        y['etat'] = ('essai' if x.get('etat') == 'essai' and v is not None else 'retard' if x.get('etat') == 'retard' else 'panne' if x.get('etat') == 'panne' or not nombre(v) else 'impossible' if bornes and (v < bornes[0] or v > bornes[1])
                     else 'vieille' if n is not None and age > n else 'ok')
        R.append(y)
    # un chiffre fixé à date. Dès que quelqu'un l'a relu, ou que le changement est noté, ce qui a été lu avant ce jour-là ne dit plus rien,
    # ni pour ni contre, sauf si c'était déjà le nouveau chiffre. L'ancien chiffre relu sur une page écrite bien avant date d'avant, lui aussi
    D = rdv or {}
    pres = lambda v, w: w is not None and abs(v - w) <= tol + 1e-9
    tot = plus(D['le'], -D['tot']) if D else ''
    lu = lambda x: (local(x.get('le')) or '') >= D['le']
    depuis = lambda x: lu(x) and not (j10(x.get('publie')) and j10(x['publie']) < tot and (D['ancien'] is None or pres(x['v'], D['ancien'])))
    relu = bool(D) and any(x['etat'] == 'ok' and depuis(x) for x in R)
    passe = bool(D) and (relu or D['note'] is not None)
    ote = lambda x: passe and not depuis(x) and not pres(x['v'], D['note'])
    U, ecartes = {}, set()
    for x in R:
        if x['etat'] != 'ok': continue
        if ote(x): ecartes.add(x['org']); continue
        a = U.get(x['org'])
        if a is None or str(x['le']) > str(a['le']): U[x['org']] = x
    G = []
    for x in sorted(sorted(U.values(), key=lambda x: x['k']), key=lambda x: str(x['le']), reverse=True):
        g = next((q for q in G if abs(q['v'] - x['v']) <= tol + 1e-9), None)
        if g: g['L'].append(x)
        else: G.append({'v': x['v'], 'L': [x]})
    # ces jours-là, une page pas encore à jour montre le chiffre d'avant. Elle cède devant le nouveau dès qu'il est noté, donné par deux organismes,
    # daté, ou à égalité. Plus nombreuses que lui, ces pages ne le font pas taire pour autant : je doute
    z = next((g for g in G if pres(g['v'], D['ancien'])), None) if passe and D['frais'] else None
    datee = lambda g: any(j10(x.get('publie')) and j10(x['publie']) >= tot for x in g['L'])
    cede = bool(z) and any(g is not z and (pres(g['v'], D['note']) or len(g['L']) >= min(2, len(z['L'])) or datee(g) and not datee(z)) for g in G)
    doute = bool(z) and not cede and len(G) > 1
    if cede: G.remove(z); ecartes |= {x['org'] for x in z['L']}
    # une lecture plus vieille que l'apparition du nouveau chiffre, vu chez deux organismes, ne compte pas contre lui
    jl = lambda x: str(x.get('le') or '')[:10]
    for g in G: g['n'] = len(g['L'])
    for h in (h for h in G if len(h['L']) >= 2):
        t = min(jl(x) for x in h['L'])
        for g in G:
            if g is not h: g['n'] = min(g['n'], sum(jl(x) >= t for x in g['L']))
    G.sort(key=lambda g: g['L'][0]['k']); G.sort(key=lambda g: str(g['L'][0]['le']), reverse=True); G.sort(key=lambda g: -g['n'])
    # attend : le rendez-vous est passé et personne n'a relu ce chiffre. Dix jours après, des pages relues qui n'ont pas bougé suffisent
    attend = bool(D) and not passe and bool(G) and not (D['age'] > 10 and any(x['etat'] == 'ok' and lu(x) for x in R))
    vivantes = {x['org'] for g in G for x in g['L']}
    dit = {'vivantes': len(vivantes), 'lectures': R, 'attend': attend, 'pas_encore': len(ecartes - vivantes), 'rdv': rdv}  # pas_encore : ceux qui ne l'ont pas encore relu
    if not G:
        g = avant or next(iter(sorted((x for x in R if x.get('v') is not None and x['etat'] not in ('impossible', 'essai')), key=lambda x: str(x['le']), reverse=True)), None)
        return {'verdict': 'gardee', 'v': g['v'] if g else None, 'accord': [], 'contre': [], **dit}
    g = G[0]
    verdict = 'desaccord' if doute else ('desaccord' if len(G) > 1 and G[1]['n'] == g['n'] else 'sur') if g['n'] >= 2 else 'desaccord' if len(G) > 1 else 'seule'
    if verdict == 'desaccord' and avant:
        g = next((q for q in G if (doute or q['n'] == G[0]['n']) and pres(q['v'], avant['v'])), g)
    # quand un chiffre vient de changer, ceux qui l'ont lu avant ne sont pas contre lui : leur lecture date
    debut = min(jl(x) for x in g['L']) if len(g['L']) >= 2 else ''
    return {'verdict': verdict, 'v': g['v'], 'accord': [x['org'] for x in g['L']], 'contre': [x['org'] for q in G if q is not g for x in q['L'] if jl(x) >= debut], **dit}


def histoire(d): return sorted(({'du': j10(x.get('du')), 'v': x.get('v')} for x in objet(d.get('histoire'), []) or [] if j10(x.get('du')) and nombre(x.get('v'))), key=lambda x: x['du'])


def verdict(d, auj):
    L = [dict(x, org=organisme(x.get('u'))[0]) for x in objet(d.get('lectures'), [])]
    H = histoire(d)
    J = juger(L, d['tolerance'] if d.get('tolerance') is not None else 0.005, auj, 45 if d.get('vie') is None else d['vie'], objet(d.get('bornes'), None), {'v': H[-1]['v'], 'le': H[-1]['du']} if H else None, rendez_vous(objet(d.get('prochain'), None), H, auj))
    J['officiel'] = J['verdict'] == 'seule' and any(x.get('officiel') for x in L if x['org'] in J['accord'])
    J['H'] = H
    return J


# ---------- le robot du matin ----------
def robot(f):  # {id: {sources, a_verifier…}, '': le jour de son passage} ; un fichier absent ou abîmé ne bloque rien
    try: R = json.load(open(f, encoding='utf-8'))
    except Exception: return {}
    try: prix = json.load(open(os.path.join(os.path.dirname(os.path.abspath(f)), 'prix.json'), encoding='utf-8'))
    except Exception: prix = None
    return {'': j10(R.get('jour')), '#prix': prix, **{x['id']: x for x in R.get('mesures') or [] if isinstance(x, dict) and x.get('id')}}


# l'indice des prix : la copie exacte de indice() (moteur/mesures.js). Un chiffre par mois, et toute son histoire
SOUS = {'énergie': '4007', 'alimentation': '4000', 'services': '4009', 'tabac': '4034'}


def indice(prix, serie):
    Z = ((prix or {}).get('zones') or {}).get(serie) if serie else None
    S = (Z or {}).get('series') or {}
    T = (S.get('00') or {}).get('v')
    if not T: return None
    def un(V, k): return math.floor((V[k] / V[k - 12] - 1) * 1000 + .5) / 10 if V and 12 <= k < len(V) and V[k] and V[k - 12] else None
    H = [{'du': Z['mois'][k] + '-01', 'v': un(T, k)} for k in range(len(T)) if un(T, k) is not None]
    if not H: return None
    k = Z['mois'].index(H[-1]['du'][:7])
    def mots(t):  # « énergie +19,0 % » suit l'indice
        def un_mot(m):
            v = un((S.get(SOUS[m.group(1).lower()]) or {}).get('v'), k)
            return m.group(0) if v is None else m.group(1) + m.group(2) + ('−' if v < 0 else '+') + ('%.1f' % abs(v)).replace('.', ',') + m.group(3)
        return re.sub(r'(énergie|alimentation|services|tabac)(\s)[+−-]\d+(?:,\d+)?(\s?%)', un_mot, str(t or ''), flags=re.I)
    return {'H': H, 'v': H[-1]['v'], 'du': H[-1]['du'], 'maj': j10(Z.get('maj')), 'lu': prix.get('lu_le'), 'u': prix.get('adresse') or 'https://www.insee.fr/', 'mots': mots}


def du_robot(rob, d):  # ce que le robot sait de ce chiffre ; l'indice, lu chez l'Insee, en est la lecture officielle
    r, I = (rob or {}).get(d['id']), indice((rob or {}).get('#prix'), (objet(d.get('param'), {}) or {}).get('serie'))
    return dict(r or {}, indice=I) if I else r


def avec(d, r):  # le chiffre tel que la page le voit : l'indice, les lectures de l'agent, puis celles du robot
    if not r: return d
    I, H = r.get('indice'), histoire(d)
    N = [{'u': s.get('u'), 'v': None if s.get('etat') == 'panne' else s.get('v'), 'le': s.get('le'), 'etat': s.get('etat'), 'publie': s.get('publie'),
          'officiel': s.get('officiel'), 'par': 'robot', 'vie': VIE_ROBOT} for s in r.get('sources') or [] if s.get('u') and s.get('le')]
    L = [dict(x) for x in objet(d.get('lectures'), []) or []] + N
    if not I: return dict(d, lectures=L)
    # une page écrite avant l'indice parle d'un mois plus ancien : elle ne le confirme pas, et ne le contredit pas
    for x in L:
        if ancienne(x, I): x['etat'] = 'retard'
    return dict(d, lectures=[{'u': I['u'], 'v': I['v'], 'le': local(I['lu']), 'publie': I['maj'], 'officiel': True, 'par': 'robot'}] + L, histoire=[x for x in H if x['du'] < I['H'][0]['du']] + I['H'])


def ancienne(x, I): return bool(I and I['maj'] and x.get('v') is not None and not x.get('etat') and (j10(x.get('publie')) or local(x.get('le')) or I['maj']) < I['maj'])


def couvert(d, r, auj):  # le robot suffit : depuis hier, deux organismes d'accord, ou celui qui fixe le chiffre
    if not r or r.get('a_verifier'): return False
    J = verdict(avec(d, r), auj)
    if r.get('indice') and J['verdict'] in ('sur', 'seule') and ecart(local(r['indice']['lu']), auj) <= 1: return True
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
    if J['pas_encore'] and J['rdv']['age'] <= 3: return False  # les autres n'ont pas encore relu le chiffre du mois : je leur laisse trois jours
    E = [e for e in objet(d.get('evenements'), []) or [] if e.get('type') in ('cherche', 'essai')]
    return not E or ecart(max(str(e['le'])[:10] for e in E), auj) >= 7


def page(x):  # une page à ouvrir, avec ce qu'elle disait la dernière fois
    return {'u': x['u'], 'nom': organisme(x['u'])[1], 'derniere': x.get('v'), 'le': str(x.get('le', ''))[:10],
            **({'note': x['note']} if x.get('note') else {}), **({'muette_depuis': x['panne_depuis']} if x.get('panne_depuis') else {})}


def dues(D, auj, maxi=8, rob=None):
    R, seuls = [], []
    rob = rob or {}
    for d in D.get('mesures') or []:
        r = du_robot(rob, d)
        J, L = verdict(avec(d, r), auj), objet(d.get('lectures'), [])
        q, but, quand = [], '', relire(d, auj)
        doute, suffit = str((r or {}).get('a_verifier') or ''), couvert(d, r, auj)
        rdv = quand <= auj and quand in (objet(d.get('guet'), []) or []) + [str((objet(d.get('prochain'), {}) or {}).get('le'))]
        if J['attend']: quand, rdv = min(quand, auj), True  # il a pu changer, et personne ne l'a relu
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
        r0 = rendez_vous(objet(d.get('prochain'), None), J['H'], auj) if rdv else None
        # un chiffre en doute passe devant tout le reste, puis celui qui vient de pouvoir changer (en attendant, la page dit « À relire »), puis celui que plus personne ne donne
        frais = J['attend'] or (r0 and r0['note'] is None and r0['age'] <= 10)
        rang = -3 if doute or J['verdict'] == 'desaccord' else -2 if frais else -1 if J['verdict'] == 'gardee' else {'date': 0, 'panne': 1, 'essai': 2, 'rythme': 3, 'chercher': 4}[but]
        # une page écrite bien avant le jour du changement ne peut pas donner le nouveau chiffre
        agees = [x for x in q if r0 and r0['note'] is None and j10(x.get('publie')) and j10(x['publie']) < plus(r0['le'], -r0['tot'])]
        R.append({'id': d['id'], 'nom': d.get('nom'), 'detail': d.get('detail', ''), 'unite': d.get('unite', ''), 'pourquoi': but, **({'doute': doute} if doute else {}),
                  'verdict': J['verdict'], 'valeur': J['v'], 'bornes': objet(d.get('bornes'), None), 'chercher': c, 'pages': [dict(page(x), **({'ecrite_le': j10(x['publie'])} if x in agees else {})) for x in q],
                  **({'conseil': 'Ce chiffre a pu changer le %s. Une page écrite avant ne le dira pas : lis la plus récente du même site, ou une autre source.' % r0['le']} if agees else {}), '_r': (rang, quand)})
    R.sort(key=lambda x: x['_r']); S, n = [], 0
    for x in R:
        k = len(x['pages']) + (1 if x['chercher'] else 0)
        if S and n + k > maxi: continue
        n += k; x.pop('_r'); S.append(x)
    return {'jour': auj, 'a_lire': S, 'pages': n, 'plus_tard': [x['id'] for x in R if '_r' in x],
            **({'robot': {'passe_le': rob[''], 'aujourd_hui': rob[''] == auj, 'lus_par_lui': seuls}} if rob else {})}


# ---------- le bon jour : les copies exactes de leJour(), suivant() et rendezVous() (moteur/mesures.js) ----------
def plus_mois(d, n):  # un 31 tombe le dernier jour des mois courts
    k = int(d[:4]) * 12 + int(d[5:7]) - 1 + n; a, m = k // 12, k % 12 + 1
    return '%d-%02d-%02d' % (a, m, min(int(d[8:10]), calendar.monthrange(a, m)[1]))


def le_jour(p, vu, dernier):  # un prix qui devait changer le 1er et qu'on lit le 2 vaut depuis le 1er : le rendez-vous donne la date
    r, n = j10((p or {}).get('le')), int((p or {}).get('tous') or 0)
    if not r or not vu: return vu
    return next((d for d in [r] + ([plus_mois(r, -n)] if n else []) if d > dernier and (-5 if n == 1 else -25) <= ecart(d, vu) <= 10), vu)


def suivant(p, auj, lu, depuis):  # le rendez-vous est passé et le chiffre relu : le suivant (tous les N mois, « tous »), ou plus aucun
    r = j10((p or {}).get('le'))
    if not (r and ((depuis and r <= depuis) or (r < auj and lu and r <= lu))): return p
    n, q, k = int(p.get('tous') or 0), r, 0
    if n <= 0: return None
    while q <= auj or (depuis and q <= depuis): k += 1; q = plus_mois(r, k * n)
    return {'le': q, 'tous': p['tous'], **({'t': p['ensuite'], 'ensuite': p['ensuite']} if p.get('ensuite') else {})}


def rendez_vous(p, H, auj):  # le dernier rendez-vous passé, ce jour où le chiffre a pu changer : l'ancien chiffre, et le nouveau s'il est déjà noté
    p = p or {}; r, n, k = None if p.get('stable') else j10(p.get('le')), int(p.get('tous') or 0), 0
    if not r: return None
    if n > 0:
        while plus_mois(r, k * n) > auj: k -= 1
        while plus_mois(r, (k + 1) * n) <= auj: k += 1
    le = plus_mois(r, k * n); age = ecart(le, auj)
    if age < 0: return None
    a, note = next((x['v'] for x in reversed(H) if x['du'] < le), None), H[-1]['v'] if H and H[-1]['du'] >= le else None
    return {'le': le, 'age': age, 'tot': 5 if n == 1 else 25, 'note': note, 'ancien': a, 'frais': a is not None and a != note and age <= (10 if note is None else 60)}


# ---------- noter ce qui a été lu ----------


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


def nouvelle(d, av, v, auj, src, mois=None):  # mois : les deux mois comparés, pour un chiffre qui sort une fois par mois
    A = annonce(d, av, v)
    if not A or not src: return None
    dite = lambda u: {'n': organisme(u)[1], 'u': u, 'd': auj}
    piste = objet(d.get('param'), {}).get('piste') if d.get('offre') or d['id'] in ('free-150', 'apple-music') else None
    lieu = 'chez ' + ' et '.join(le_nom(organisme(u)[1]) for u in src[:2])
    de, a = (' en ' + MOIS[int(x[5:7]) - 1] for x in mois) if mois else ('', '')
    return {'id': auj + '-' + d['id'], 'date': auj, 'titre': A[0], 'resume': 'De %s%s à %s%s, lu %s.' % (ecrire(av, d), de, ecrire(v, d), a, lieu),
            'source': dite(src[0]), 'autres': [dite(u) for u in src[1:3]], 'themes': A[2], 'effet': A[1], 'mesure': d['id'], 'verifie_le': auj, 'par': 'agent', **({'piste': piste} if piste else {})}


def deja_dite(D, d, v, auj):  # l'agent a déjà écrit cette nouvelle lui-même, avec le nouveau chiffre, il y a moins d'un mois
    n = fr(v, d); n = re.escape(n) + ('' if ',' not in n else '|' + re.escape(n.rstrip('0').rstrip(',')))
    return any(f.get('mesure') == d['id'] and 0 <= ecart(j10(f.get('date')) or '2000-01-01', auj) <= 25
               and re.search(r'(?<![\d,])(?:%s)(?!\d|,\d)' % n, re.sub(r'(?<=\d)\s(?=\d{3})', '', '%s %s' % (f.get('titre'), f.get('resume'))))
               for f in D.get('fil') or [] if isinstance(f, dict))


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
        if nombre(l.get('v')) and l['v'] != v: l.pop('publie', None)  # cette date était celle de l'ancien chiffre
        l.update({'u': x['u'], 'v': v, 'le': auj, 'par': 'agent', **publie})


def trop_tot(v, J, tol):  # le chiffre vient peut-être de changer : une page à l'essai ne se juge ni sur un chiffre pas relu, ni sur un doute, ni parce qu'elle est en retard
    if J['verdict'] == 'gardee' or J['v'] is None or abs(v - J['v']) <= tol + 1e-9: return J['attend']
    R = J['rdv'] or {}
    return J['attend'] or J['verdict'] == 'desaccord' or bool(R.get('frais')) and R['age'] <= 10 and abs(v - R['ancien']) <= tol + 1e-9


def juger_essais(d, L, E, J, auj, tol, I=None):  # un essai se juge sur la valeur des autres ; un mois de silence, et la source quitte la liste
    neuf = lambda t, u, m: E.append({'le': auj, 'type': t, 'u': u, 't': m})
    for l in list(L):
        nom = organisme(l['u'])[1]
        if l.get('panne_depuis') and ecart(l['panne_depuis'], auj) >= 30 and J['vivantes'] >= 2:
            L.remove(l); neuf('ecartee', l['u'], '%s ne répond plus depuis un mois. D\'autres donnent ce chiffre.' % nom); continue
        if l.get('etat') != 'essai' or str(l.get('le', ''))[:10] != auj or J['v'] is None: continue
        if ancienne(dict(l, etat=None), I): continue  # elle parle encore du mois d'avant : ni juste ni fausse
        if trop_tot(l['v'], J, tol): continue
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
    for i, d in M.items(): du_robot(rob, d) and par.setdefault(i, [])  # rien lu par l'agent : le robot a peut-être vu changer ce chiffre
    def un(i, X):
        d = json.loads(json.dumps(M[i])); r = du_robot(rob, d); I = (r or {}).get('indice')
        L, E = [dict(x) for x in objet(d.get('lectures'), [])], [dict(e) for e in objet(d.get('evenements'), []) or []]
        av, tol, nl, ne = verdict(d, auj), d['tolerance'] if d.get('tolerance') is not None else 0.005, json.dumps(L), len(E)
        for x in X: lire_page(d, L, E, x, auj)
        d['lectures'] = L
        if X: juger_essais(d, L, E, verdict(avec(d, r), auj), auj, tol, I)
        V = avec(d, r); J = verdict(V, auj); H = J['H']; anc = H[-1]['v'] if H else av['v']; sur = J['verdict'] == 'sur' or J['officiel']; neuve = False; champs = {'maj': auj}
        A = [x for x in V['lectures'] if organisme(x['u'])[0] in J['accord'] and x.get('etat') not in ('essai', 'retard') and x.get('v') is not None and abs(x['v'] - J['v']) <= tol + 1e-9]
        src = list({organisme(x['u'])[0]: x['u'] for x in sorted(A, key=lambda x: not x.get('officiel'))[::-1]}.values())[::-1]  # une page par organisme, l'officielle d'abord
        if I:  # un chiffre par mois : l'indice donne le mois et toute l'histoire ; deux organismes plus rapides que lui donnent déjà le mois d'après
            tot = sur and J['v'] is not None and abs(J['v'] - I['v']) > tol + 1e-9
            du, v0, h0 = plus_mois(I['du'], 1) if tot else I['du'], J['v'] if tot else I['v'], histoire(M[i])
            d['histoire'] = h0 if h0 and h0[-1]['du'] > du and not sur else (H + ([{'du': du, 'v': v0}] if tot else []))[-24:]  # un doute n'efface pas le mois déjà noté
            neuve = d['histoire'] != h0
            mot = {'detail': re.sub(r',[^,]*$', '', str(d.get('detail') or '')) + ', %s %s' % (MOIS[int(du[5:7]) - 1], du[:4]), 'explique': I['mots'](d.get('explique')),
                   'histoire_source': {'n': 'Insee, indice des prix à la consommation', 'u': I['u']}}
            champs.update({k: x for k, x in mot.items() if x and x != objet(d.get(k), None)})
            if h0 and du > h0[-1]['du']:
                n = nouvelle(d, h0[-1]['v'], v0, auj, src, (h0[-1]['du'], du)) if abs(v0 - h0[-1]['v']) > tol + 1e-9 and not deja_dite(D, d, v0, auj) else None
                if n: fil[n.pop('id')] = n
                dit.append('%s : %s en %s, %s en %s%s' % (d.get('nom'), ecrire(h0[-1]['v'], d), MOIS[int(h0[-1]['du'][5:7]) - 1], ecrire(v0, d), MOIS[int(du[5:7]) - 1], '' if X else ' (vu par le robot)'))
        elif sur and anc is not None and abs(J['v'] - anc) > tol + 1e-9:
            # le jour écrit sur la page, celui où le robot l'a vu changer, sinon celui de la lecture ; un rendez-vous tout proche donne la vraie date
            z, vu = H[-1]['du'] if H else '', []
            for x in A:
                p, e = j10(x.get('publie')), [j10(y['le']) for y in (r or {}).get('evenements') or [] if y.get('type') == 'change' and y.get('u') == x['u'] and str(y.get('le')) > z]
                vu.append(p if p and z < p <= auj else e[-1] if e else local(x.get('le')) or auj)
            du = le_jour(objet(d.get('prochain'), None), min(vu or [auj]), z)
            # jamais d'histoire jusqu'ici : elle commence le jour où l'ancienne valeur a été lue
            vus = sorted(j10(x['le']) for x in objet(M[i].get('lectures'), []) if j10(x.get('le')) and nombre(x.get('v')) and abs(x['v'] - anc) <= tol + 1e-9 and j10(x['le']) < du)
            H = H or [{'du': y, 'v': anc} for y in vus[:1]]
            d['histoire'], neuve = [y for y in H if y['du'] != du] + [{'du': du, 'v': J['v']}], True
            n = None if deja_dite(D, d, J['v'], auj) else nouvelle(d, anc, J['v'], auj, src)
            if n: fil[n.pop('id')] = n
            dit.append('%s : %s → %s%s' % (d.get('nom'), ecrire(anc, d), ecrire(J['v'], d), '' if X else ' (vu par le robot)'))
        if chercher(d, J, auj) and not any(e['le'][:10] == auj and e['type'] == 'cherche' for e in E):
            E.append({'le': auj, 'type': 'cherche', 'u': (L or [{'u': ''}])[0]['u'], 't': 'Il me reste %d organisme pour ce chiffre. Je cherche une autre source.' % J['vivantes']})
        if X or json.dumps(L) != nl or len(E) != ne: champs.update({'lectures': L, 'evenements': E[-EVTS:]})
        if neuve: champs['histoire'] = d['histoire']
        # le rendez-vous est passé et le chiffre relu, par l'agent ou par le robot : on affiche le suivant
        p, h1 = objet(d.get('prochain'), None), histoire(d)
        q = p if J['attend'] else suivant(p, auj, max((local(x['le']) for x in V['lectures'] if x.get('le') and x.get('v') is not None), default=None), h1[-1]['du'] if h1 else None)
        if q != p: champs['prochain'] = q
        if len(champs) == 1: return  # rien de neuf : la base ne bouge pas
        sortie[i] = champs
        if X: dit.append('%s : %s, %d organisme(s) d\'accord' % (d.get('nom'), {'sur': 'confirmé', 'seule': 'source officielle' if J['officiel'] else 'une seule source', 'desaccord': 'EN DÉSACCORD', 'gardee': 'PLUS PERSONNE, valeur gardée'}[J['verdict']], len(J['accord'])))
    for i, X in par.items():
        try: un(i, X)
        except Exception as e: dit.append('LAISSÉ TEL QUEL : %s (%s : %s)' % (i, type(e).__name__, str(e)[:120]))  # un chiffre abîmé n'arrête pas les autres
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
