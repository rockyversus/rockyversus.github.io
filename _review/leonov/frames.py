"""Public feed only. One bounded, silent JPEG per displayed clip."""
import hashlib
import re
import shutil
import subprocess
import tempfile
import time
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, build_opener

CDN = re.compile(r'https://cdn[0-9]*\.(?:cdn-telegram\.org|telesco\.pe)/file/[A-Za-z0-9_.%~=+&?/-]{12,2048}')
FRAME = re.compile(r'frames/(\d+)-([0-2])-[0-9a-f]{12}\.jpg')
MAX_BYTES = 64 * 1024 * 1024


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def decode(path, ffmpeg):
    fmt = {'.jpg':'mjpeg', '.png':'png_pipe', '.webp':'webp_pipe', '.mp4':'mov'}[path.suffix]
    command = [ffmpeg, '-v', 'error', '-nostdin', '-protocol_whitelist', 'file',
               '-threads', '2', '-f', fmt, '-i', str(path), '-map', '0:v:0',
               '-an', '-sn', '-dn', '-map_metadata', '-1', '-filter_threads', '2',
               '-vf', "scale='min(640,iw)':'min(640,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1,thumbnail=40",
               '-frames:v', '1', '-q:v', '4', '-c:v', 'mjpeg', '-f', 'image2pipe', 'pipe:1']
    result = subprocess.run(command, timeout=16, capture_output=True, check=True, env={'LANG':'C'})
    jpg = result.stdout
    if not (jpg.startswith(b'\xff\xd8') and jpg.endswith(b'\xff\xd9') and len(jpg) <= 240000):
        raise ValueError('no valid frame')
    return jpg


def extract(url, picture=False):
    if not CDN.fullmatch(url) or '..' in url:
        host=urlsplit(url).hostname or ''
        print('Unrecognized media endpoint:',host if re.fullmatch(r'[a-zA-Z0-9.-]{1,60}',host) else 'other',
              'file route:',urlsplit(url).path.startswith('/file/'),'length:',len(url),flush=True)
        raise ValueError('invalid media location')
    ffmpeg = shutil.which('ffmpeg')
    if not ffmpeg:
        from imageio_ffmpeg import get_ffmpeg_exe
        ffmpeg = get_ffmpeg_exe()
    with tempfile.TemporaryDirectory() as temp:
        limit = 4*1024*1024 if picture else MAX_BYTES
        with build_opener(NoRedirect).open(url, timeout=14) as src:
            if int(src.headers.get('Content-Length') or 0) > limit:
                raise OverflowError('large clip')
            start = time.monotonic()
            chunk = src.read(256 * 1024)
            if picture and chunk.startswith(b'\xff\xd8'): suffix='.jpg'
            elif picture and chunk.startswith(b'\x89PNG\r\n\x1a\n'): suffix='.png'
            elif picture and chunk[:4]==b'RIFF' and chunk[8:12]==b'WEBP': suffix='.webp'
            elif not picture and b'ftyp' in chunk[:48]: suffix='.mp4'
            else: raise ValueError('unexpected format')
            path = Path(temp) / ('source' + suffix)
            with path.open('wb') as out:
                while chunk:
                    if out.tell() + len(chunk) > limit or time.monotonic() - start > 32:
                        raise OverflowError('clip budget')
                    out.write(chunk)
                    chunk = src.read(256 * 1024)
        return decode(path, ffmpeg)


def update(root, posts, previous, previews, capture=extract):
    folder = root / 'frames'
    folder.mkdir(exist_ok=True)
    deadline = time.monotonic() + 180
    attempts = 0
    for key in sorted(posts, reverse=True):
        p = posts[key]
        if key not in (2254, 2255) and key <= 2256:
            continue
        ids = p['ids']
        if not ids or any(i < key or (key > 2256 and i <= 2256) for i in ids):
            continue
        if p.get('hidden') or p.get('restricted'):
            continue
        pictures = p.get('video_thumbs',[])
        use_picture = len(p['media']) != len(ids) and len(pictures)==len(ids)
        media = pictures if use_picture else p['media']
        if len(media)!=len(ids):
            print('Missing source:',key,'thumbs:',len(pictures),'clips:',len(ids),flush=True)
            continue
        frames = []
        for slot, url in enumerate(media[:min(3, len(ids))]):
            prefix = f'frames/{key}-{slot}-'
            cached = next((v for v in previous.get(str(key), []) if FRAME.fullmatch(v)
                           and v.startswith(prefix) and (root/v).is_file()), None)
            if cached:
                frames.append(cached)
                continue
            if attempts >= 12 or time.monotonic() > deadline:
                continue
            attempts += 1
            try:
                jpg = capture(url, picture=True) if use_picture else capture(url)
                file = prefix + hashlib.sha256(jpg).hexdigest()[:12] + '.jpg'
                (root/file).write_bytes(jpg)
                frames.append(file)
            except Exception as exc:
                print('Frame skipped:', key, slot, type(exc).__name__, getattr(exc, 'code', ''), flush=True)
                if getattr(exc, 'code', None) in (401, 403, 429):
                    deadline = 0
        if frames:
            previews[str(key)] = frames
        print('Frames:', key, len(frames), 'of', len(ids), 'native previews:' if use_picture else 'video sources:', len(media), flush=True)
    keep = {v for group in previews.values() for v in group if FRAME.fullmatch(v)}
    for path in folder.glob('*.jpg'):
        name = 'frames/' + path.name
        if FRAME.fullmatch(name) and name not in keep:
            path.unlink()
