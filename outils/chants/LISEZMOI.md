# Fabriquer les chants

Hors du jeu : sert seulement à refaire `js/chant-*.js`. Il faut Python avec numpy, scipy, soundfile, onnxruntime, pyworld et `setuptools<80`.

1. Télécharger les voix Piper dans `tts/` (archives `vits-piper-*` de https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models).
2. `mkdir raw out`, puis `python voix.py nat`, `python voix.py 0`, `1` et `2` : chaque voix dit les cris et les syllabes.
3. `python foule.py 0` à `3` : chaque voix est accordée, décalée et placée dans la tribune, d’après `partitions.json` (sons, note, durée en temps).
4. Convertir `out/*.wav` en mp3 mono à 56 kbit/s et les ranger en base64 dans `js/chant-*.js`, puis `node build-fichier.js`.

## Voix et licences

- VCTK (109 personnes, université d’Édimbourg), CC BY 4.0 : https://datashare.ed.ac.uk/handle/10283/3443
- SIWIS (français), CC BY 4.0 : https://datashare.ed.ac.uk/handle/10283/2353
- Sharvard (espagnol), CC BY 3.0 : https://datashare.ed.ac.uk/handle/10283/574
- Artur (slovène), CC BY 4.0 : https://huggingface.co/datasets/ppisljar/artur_studio_tts
- Domaine public (CC0 ou Unlicense) : gilles, faber, cadu, jeff, nathalie, rdh, ronnie, pim, thorsten, davefx, ald

Voix transformées : hauteur, durée et timbre modifiés, puis mélangées en foule.
