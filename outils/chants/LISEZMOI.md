# Fabriquer les chants

Hors du jeu : sert seulement à refaire `js/chant-*.js`. Il faut Python avec numpy, scipy, soundfile, onnxruntime, pyworld et `setuptools<80`.

1. Télécharger les voix Piper dans `tts/` (archives `vits-piper-*` de https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models).
2. `mkdir raw out`, puis `python voix.py nat`, `python voix.py 0`, `1` et `2` : chaque voix dit les cris et les syllabes.
3. `python foule.py 0` à `3` : chaque voix est accordée, décalée et placée dans la tribune, d’après `partitions.json` (sons, note, durée en temps).
4. Télécharger les ambiances ci-dessous dans `reel/<numéro>.mp3`, puis `python melange.py` : chaque chant est posé sur une vraie foule et rangé dans `js/chant-*.js`. Finir par `node build-fichier.js`.

## Voix et licences

- VCTK (109 personnes, université d’Édimbourg), CC BY 4.0 : https://datashare.ed.ac.uk/handle/10283/3443
- SIWIS (français), CC BY 4.0 : https://datashare.ed.ac.uk/handle/10283/2353
- Sharvard (espagnol), CC BY 3.0 : https://datashare.ed.ac.uk/handle/10283/574
- Artur (slovène), CC BY 4.0 : https://huggingface.co/datasets/ppisljar/artur_studio_tts
- Domaine public (CC0 ou Unlicense) : gilles, faber, cadu, jeff, nathalie, rdh, ronnie, pim, thorsten, davefx, ald

Voix transformées : hauteur, durée et timbre modifiés, puis mélangées en foule.

## Vraies foules de stade (Freesound)

- « football game in a big arena », ckater, CC0 : https://freesound.org/s/353418/
- « CLUB ATLETICO BELGRANO CAB - HINCHADA », Atilio_Sanchez, CC BY 4.0 : https://freesound.org/s/822769/
- « Football stadium fans sing after a near miss », avakas, CC BY 4.0 : https://freesound.org/s/263679/
- « Football-crowd-chanting-cheering-goal-mouth-action… », paulw2k, CC BY 4.0 : https://freesound.org/s/196284/
- « Football-match_Chanting-crowd_Ambience », Dan_AudioFile, CC BY 4.0 : https://freesound.org/s/654084/

Extraits coupés, filtrés et mélangés aux chants.
