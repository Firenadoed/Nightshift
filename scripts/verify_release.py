"""Compare actual payloads without launching an installer or changing the registry."""
import hashlib
import os
import shutil
import subprocess
import tempfile
import tomllib
import zipfile
from pathlib import Path

root=Path(__file__).resolve().parents[1]
dist=root/'dist'
version=tomllib.loads((root/'Cargo.toml').read_text(encoding='utf8'))['package']['version']
exe=root/'target/release/nightshift.exe'
zip_path=dist/f'Nightshift-{version}-windows-x64-portable.zip'
setup=dist/f'Nightshift-Setup-{version}.exe'
def sha(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()
digest=sha(exe)
manifest=(dist/'SHA256SUMS.txt').read_text().splitlines()
for path in (zip_path,setup):
    assert f'{sha(path)}  {path.name}' in manifest, path
with zipfile.ZipFile(zip_path) as z:
    assert hashlib.sha256(z.read('Nightshift.exe')).hexdigest()==digest
    assert z.read('connector/index.ts')==(root/'connector/index.ts').read_bytes()
    assert b'tiny_http' in z.read('THIRD-PARTY.txt')
with tempfile.TemporaryDirectory() as temp:
    seven=shutil.which('7z') or str(Path(os.environ['ProgramFiles'])/'7-Zip/7z.exe')
    subprocess.run([seven,'x',str(setup),'-o'+temp,'-y'],check=True,stdout=subprocess.DEVNULL)
    payload=Path(temp)
    assert sha(payload/'Nightshift.exe')==digest
    assert sha(payload/'connector/index.ts')==sha(root/'connector/index.ts')
    assert sha(payload/'THIRD-PARTY.txt')==sha(dist/'portable/THIRD-PARTY.txt')
    assert (payload/'voice/smol.gguf').stat().st_size>80000000
print('PASS: setup and ZIP match release executable, plugin, notices and checksums:',digest)
