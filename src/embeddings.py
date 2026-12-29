"""Build local CLIP class prototypes. Only needed to change the topic vocabulary."""
from pathlib import Path
import json,numpy as np,onnxruntime as ort,sys
tok=json.loads(Path(sys.argv[1]).read_text(encoding='utf8'))['model']
vocab=tok['vocab']
merges={tuple(pair.split()):i for i,pair in enumerate(tok['merges'])}
def bpe(word):
    parts=list(word)
    parts[-1]+='</w>'
    while len(parts)>1:
        candidates=[merges.get(pair,10**8) for pair in zip(parts,parts[1:])]
        if min(candidates)==10**8: break
        i=candidates.index(min(candidates))
        parts[i:i+2]=[parts[i]+parts[i+1]]
    return [vocab[x] for x in parts]
session=ort.InferenceSession(sys.argv[2],providers=['CPUExecutionProvider'])
def unit(x): return x/np.linalg.norm(x)
def vector(caption):
    ids=[49406]+sum(map(bpe,caption.split()),[])+[49407]
    return unit(session.run(None,{'input_ids':np.array([ids],np.int64)})[0][0])
groups=[
 'a scenic landscape wallpaper|a photo of beautiful scenery in nature|an outdoor view of mountains and sky|an anime background landscape with no characters|a city skyline and buildings',
 'a portrait photo of a person|a real human face|a photograph of people posing for a photo|a fashion photo of a man or woman|a selfie of a person',
 'an illustration of an anime character|a manga drawing of a person|an anime girl character wallpaper|a cartoon character|a video game character illustration',
 'a photo of a pet|a close up photo of an animal|a picture of a cute dog or cat|wildlife photography of an animal or bird|a fluffy animal',
 'a still life photograph of objects|a product photo of an object|a close up of flowers or a plant|a photo of food or a drink|a detailed photo of a car|a minimal abstract wallpaper',
 'a rainy night in the city|raindrops on a window',
 'a snowy winter landscape|snow covered trees',
 'the starry sky at night|northern lights in a dark sky',
 'an ocean or a beautiful lake|water and reflections',
 'a sunset with warm sunlight|a golden evening sky',
 'pink flowers in spring|cherry blossoms',
 'an autumn park with orange leaves|fall foliage',
 'a dark cyberpunk illustration|a futuristic neon wallpaper',
 'a pet in a room inside a house|a cat or dog sleeping on a sofa or bed|a photograph taken indoors by a window|pets in a cozy room on a blanket|an illustration of a pet inside an apartment',
 'a pet outdoors on grass|a dog or cat outside in nature|an animal in a forest on a sunny day|a pet in a garden or park|a bird perched outside in a tree']
np.stack([unit(np.mean([vector(c) for c in g.split('|')],axis=0)) for g in groups]).astype('<f4').tofile(Path(__file__).parent/'ui'/'topics.bin')


