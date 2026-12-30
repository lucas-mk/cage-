"""python ranger.py samba : range out/<nom>-boucle.mp3 dans js/musique-<nom>.js, puis finir par node build-fichier.js"""
import sys, os, json, base64
k = sys.argv[1]; js = os.path.join(os.path.dirname(os.path.abspath(__file__)), f'../../js/musique-{k}.js')
open(js, 'w').write(f'Musique.add({json.dumps(k)}, ' + json.dumps({'len': round(json.load(open(f'out/{k}.json'))['len'], 5), 'mp3': base64.b64encode(open(f'out/{k}-boucle.mp3', 'rb').read()).decode()}) + ');\n')
