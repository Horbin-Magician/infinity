"""Package original embedded glTF assets as GLB without altering rig or animation.
Usage: python3 scripts/art/package-models.py /path/to/downloaded/quaternius
Sources and license: public/assets/models/CREDITS.md
"""
import base64, json, pathlib, struct, sys, hashlib
src=pathlib.Path(sys.argv[1]); out=pathlib.Path('public/assets/models'); out.mkdir(parents=True,exist_ok=True)
for original,target in [('Characters_Matt.gltf','survivor.glb'),('Zombie_Basic.gltf','infected.glb'),('Zombie_Chubby.gltf','brute.glb')]:
    raw=(src/original).read_bytes(); doc=json.loads(raw)
    assert len(doc['buffers'])==1 and doc['buffers'][0]['uri'].startswith('data:')
    binary=base64.b64decode(doc['buffers'][0].pop('uri').split(',')[1])
    doc['asset']['extras']={'author':'Quaternius','license':'CC0-1.0','source':'https://quaternius.com/packs/zombieapocalypsekit.html','sourceSha256':hashlib.sha256(raw).hexdigest()}
    data=json.dumps(doc,separators=(',',':')).encode();data+=b' '*((-len(data))%4);binary+=b'\0'*((-len(binary))%4)
    result=struct.pack('<III',0x46546c67,2,12+8+len(data)+8+len(binary))+struct.pack('<II',len(data),0x4e4f534a)+data+struct.pack('<II',len(binary),0x004e4942)+binary
    (out/target).write_bytes(result); print(target,len(result),'bytes',len(doc.get('animations',[])),'clips')
