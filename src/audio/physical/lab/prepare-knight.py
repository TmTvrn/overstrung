"""Prepare only the CC0 Knight upright strike used in study III. No game dependency."""
from pathlib import Path
import hashlib
import subprocess
import sys
import tempfile
import urllib.request

name = 'Player_vl2_rr1_F1.wav'
source = ('https://raw.githubusercontent.com/sgossner/VCSL/'
          'c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/'
          'Chordophones/Zithers/Upright%20Piano,%20Knight/Sustains/' + name)
digest = 'e5fe5e4ec9c4d4818a9ce651b284eee61d25deb228c7d9d3b46b1f90f894403b'
target = Path(__file__).with_name('knight.wav')
if target.exists():
    raise SystemExit(f'{target} already exists. Move it first to replace it.')
if len(sys.argv) == 2:
    raw = Path(sys.argv[1]).read_bytes()
elif len(sys.argv) == 1:
    with urllib.request.urlopen(source, timeout=45) as response:
        raw = response.read(7000000)
else:
    raise SystemExit('Usage: python3 prepare-knight.py [path/to/Player_vl2_rr1_F1.wav]')
if hashlib.sha256(raw).hexdigest() != digest:
    raise SystemExit('Expected the original Knight F1 file. Check the source and octave.')
with tempfile.TemporaryDirectory() as d:
    original = Path(d) / name
    original.write_bytes(raw)
    out = Path(d) / 'knight.wav'
    subprocess.run(['ffmpeg', '-v', 'error', '-i', str(original), '-t', '8',
                    '-ar', '48000', '-c:a', 'pcm_s16le', str(out)], check=True)
    with target.open('xb') as dest:
        dest.write(out.read_bytes())
print(target)
