#!/usr/bin/env python3
"""L'empreinte de chaque fichier de la page, écrite dans sw.js avant une mise en ligne.
   python3 tools/empreintes.py [dossier]            remet la table de sw.js à jour
   python3 tools/empreintes.py [dossier] --verifier ne change rien ; code 1 si une empreinte est fausse ou un fichier absent
   Grâce à elle, une nouvelle version ne télécharge que les fichiers qui ont changé, et n'installe jamais un fichier abîmé ou d'une autre version."""
import hashlib, re, sys
from pathlib import Path


def empreinte(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()[:12]


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    site = Path(args[0] if args else Path(__file__).resolve().parent.parent)
    sw = site / 'sw.js'
    texte = sw.read_text(encoding='utf-8')
    m = re.search(r'const BASE = \{\n(.*?)\n\};', texte, re.S)
    if not m:
        sys.exit('sw.js : table BASE introuvable')
    lues = dict(re.findall(r"^  '([^']+)': '([0-9a-f]*)',?$", m.group(1), re.M))
    absents = [u for u in lues if not (site / u).is_file()]
    if absents:
        sys.exit('fichiers absents : ' + ', '.join(absents))
    justes = {u: empreinte(site / u) for u in lues}
    fausses = [u for u in lues if lues[u] != justes[u]]
    # chaque fichier appelé par les deux pages doit être dans la table : sinon il manquerait sans réseau
    for page in ('index.html', 'classique.html'):
        for u in re.findall(r'(?:src|href)="([^"#:]+\.(?:js|css|woff2|png|webmanifest))"', (site / page).read_text(encoding='utf-8')):
            if u not in lues:
                sys.exit(page + ' appelle ' + u + ', absent de la table de sw.js')
    if '--verifier' in sys.argv:
        print(('empreintes fausses : ' + ', '.join(fausses)) if fausses else '%d empreintes justes' % len(lues))
        sys.exit(1 if fausses else 0)
    table = ',\n'.join("  '%s': '%s'" % (u, justes[u]) for u in lues)
    sw.write_text(texte[: m.start(1)] + table + texte[m.end(1):], encoding='utf-8')
    print('%d empreintes, %d changées' % (len(lues), len(fausses)))


main()
