"""Extract only controlled riding keywords from otherwise untitled public posts."""
import os, re, sys, json, time, tempfile, concurrent.futures
from pathlib import Path
from urllib.request import build_opener,HTTPRedirectHandler
from refresh import read_page

# No transcripts, personal names, addresses, media files or arbitrary URLs in the output.
TOPICS={
    'поворот':r'поворот|поворачива','разворот':r'разворот|разворачи','змейка':r'змейк|слалом',
    'контрруление':r'контр *рул','саморуление':r'само *рул|самостоятельн\w* управлен',
    'передний тормоз':r'передн\w+ тормоз','задний тормоз':r'задн\w+ тормоз','торможение':r'тормоз|тормож',
    'равновесие':r'равновес|баланс','медленная езда':r'медленн|слоу ?райд|мал\w+ скорост',
    'сцепление':r'сцеплен','передачи':r'передач','положение рук':r'кист[ьи]|локт|рукоят|хвата',
    'руление':r'\bрул[яьеюи]','газ':r'\bгаз[ауе]?\b|дроссел','траектория':r'траектор',
    'наклон':r'наклон|крен[ау]?\b','восьмёрка':r'восьмер|восьмёр','площадка':r'площадк',
    'конусы':r'конус','старт':r'тронуть|трога[еют]|старте','посадка':r'посадк|сидим на',
    'подножки':r'подножк','корпус':r'корпус|положен\w+ тела','перенос веса':r'перенос\w* вес',
    'ускорение':r'ускорен','замедление':r'замедлен','перекладки':r'перекладк|смен\w+ направл',
    'джимхана':r'джимхан','серпантин':r'серпантин','упражнение':r'упражнен','апекс':r'апекс',
    'синхронизация':r'синхрон','радиус':r'радиус','пассажир':r'пассажир','тренировка':r'трениров',
}
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args):return None

def download(url,target):
    if not re.fullmatch(r'https://cdn[0-9]+\.telesco\.pe/file/[A-Za-z0-9_.%~=+&?/-]+',url):return False
    try:
        with build_opener(NoRedirect).open(url,timeout=15) as r:
            if int(r.headers.get('Content-Length') or '0')>15000000: return False
            raw=r.read(15000001)
        if len(raw)>15000000 or b'ftyp' not in raw[:48]:return False
        target.write_bytes(raw)
        return True
    except Exception: return False

def load(p):
    return json.loads(p.read_text()) if p.exists() else {}

def run(folder):
    data=load(folder/'videos.json')
    guide=load(Path(__file__).resolve().parents[2]/'leonov/guide.json')
    out=folder/'speech.json'
    saved=load(out)
    active={str(r[0]) for r in data['rows'] if not r[2]}
    saved={k:v for k,v in saved.items() if k in active}
    rows={i for i,_,txt,_,ids,_ in data['rows'] if not txt and not any(guide.get(str(x),[''])[0] for x in [i]+ids) and str(i) not in saved}
    if '--check' in sys.argv:
        print(len(rows))
        return
    if not rows:
        if saved!=load(out):out.write_text(json.dumps(saved,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n')
        return
    # Retry a bounded number per run if Telegram media links expire.
    if '--incremental' in sys.argv: rows=set(sorted(rows,reverse=True)[:12])
    from faster_whisper import WhisperModel
    model=WhisperModel('base',device='cpu',compute_type='int8',cpu_threads=4)
    print('Without text:',len(rows),flush=True)
    ok=0
    media_count=0
    while rows:
        cursor=max(rows)+1
        page=read_page(cursor)
        batch=rows.intersection(page.posts)
        if not batch: raise ValueError('Missing audio page')
        with tempfile.TemporaryDirectory() as temp,concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            futures={}
            for i in batch:
                urls=page.posts[i]['media']
                if not urls: saved[str(i)]=[];continue
                dest=Path(temp)/f'{i}.mp4'
                futures[i]=(dest,pool.submit(download,urls[0],dest))
            media_count+=len(futures)
            for i,(dest,future) in futures.items():
                if not future.result():continue
                try:
                    segments,meta=model.transcribe(str(dest),language='ru',beam_size=1,condition_on_previous_text=False,vad_filter=True)
                    words=' '.join(s.text for s in segments if s.avg_logprob> -0.85 and s.no_speech_prob<.42).lower()
                    saved[str(i)]=[t for t,p in TOPICS.items() if re.search(p,words)][:8]
                    ok+=1
                except Exception: continue
        rows-=batch
        print('Remaining',len(rows),'read',ok,'tagged',sum(bool(t) for t in saved.values()),flush=True)
        time.sleep(1)
    if media_count and not ok and '--incremental' not in sys.argv: raise ValueError('No downloadable audio')
    out.write_text(json.dumps(saved,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n')
if __name__=='__main__':run(Path(sys.argv[1]))
