from pathlib import Path
import hashlib, shutil, subprocess
out=Path('build/lamdep')
out.mkdir(parents=True,exist_ok=True)
for line in Path('models/SHA256SUMS').read_text().splitlines():
    digest,name=line.split()
    f=Path('models')/name
    if not f.exists():
        subprocess.run(['curl','-fLSs','--retry','3','-o',str(f),'https://github.com/nccong85/illum-deshadow/releases/download/v1.0.0/'+name],check=True)
    if hashlib.sha256(f.read_bytes()).hexdigest()!=digest:
        f.unlink()
        raise ValueError(name)
    shutil.copy(f,out)
for f in Path('extension').iterdir():
    if f.suffix!='.cpp': shutil.copy(f,out)
for f in ['NOTICE','LICENSE','models/SHA256SUMS']: shutil.copy(f,out)
shutil.copy('models/LICENSE',out/'MODEL-LICENSE')
ort=Path('node_modules/onnxruntime-web/dist')
for f in ['ort.wasm.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm']: shutil.copy(ort/f,out)
lite=Path('node_modules/@litertjs/core')
for f in (lite/'wasm').glob('litert_wasm_compat_internal.*'): shutil.copy(f,out)
shutil.copy(lite.parent/'wasm-utils/dist/index.js',out/'utils.js')
(out/'lite.js').write_text((lite/'dist/index.js').read_text().replace('"@litertjs/wasm-utils"','"./utils.js"'))
shutil.make_archive('build/lamdep','zip',out)
