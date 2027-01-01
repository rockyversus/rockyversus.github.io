"""Build a public video index. No login. Optional public frames for the feed."""
import datetime as dt
import json
import os
import re
import sys
import time
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlsplit

ESTIMATE_LIMIT = 50
MOSCOW = dt.timezone(dt.timedelta(hours=3))
CHANNEL = "F_L_R_S_80"
SOURCE = "https://t.me/s/" + CHANNEL
POST = re.compile(r"F_L_R_S_80/([1-9]\d*)$", re.I)
VIDEO = re.compile(r"https://t.me/F_L_R_S_80/([1-9]\d*)(?:\?single)?$",re.I)
# Public previews only. The index contains references only.
THUMB=re.compile(r"https://cdn[0-9]*\.(?:cdn-telegram\.org|telesco\.pe)/file/[a-zA-Z0-9_.=-]{12,1024}\.(?:jpg|jpeg|webp|png)",re.I)
BACKGROUND=re.compile(r"""url\(\s*['"]?([^'")\s]+)""",re.I)
MEDIA_CLASSES={'tgme_widget_message_video_thumb','tgme_widget_message_roundvideo_thumb',
               'tgme_widget_message_photo_wrap','tgme_widget_message_video_wrap',
               'tgme_widget_message_video_player','tgme_widget_message_photo'}
def add_preview(post,tag,attrs,classes):
    if 'tgme_widget_message_media_spoiler' in classes or any(
        'spoiler' in c or 'paid_media' in c or 'media_paid' in c for c in classes):
        post['hidden']=True
    if tag=='video':
        urls=[attrs.get('poster') or '']
    elif MEDIA_CLASSES.intersection(classes):
        urls=BACKGROUND.findall(attrs.get('style') or '')
    else:
        return
    for src in urls:
        if THUMB.fullmatch(src):
            thumbs=post.setdefault('thumbs',[])
            if src not in thumbs and len(thumbs)<3: thumbs.append(src)

CONTACT = re.compile(r"(?:https?://|www\.|t\.me/|@)\S+|\S+@\S+|(?:\+?\d[ ()-]*){7,}|[\u200b-\u200f\u202a-\u202e\u2066-\u2069]",re.I)
STOP = set('для как это еще что уже тоже так или там тут был была все его она они про если есть чем нам когда будет кто вас мне эти этом потому котором только чтобы даже очень можно нужно после при тут нас раз может тем где себя свои вот либо меня видео просто здесь совсем того чтобы хотя них без этот этой надо можно уже где всегда который работы чтобы этого всех когда таком было если каждый свои других него почему через теперь пока потом теперь жду всегда ничего сейчас этом было этом таком что кто мои сколько весь как года сам тогда будет чтобы меня тренировку записываемся записаться занятия субботу вторник записаться тренировки запись тренировка завтра сегодня которые меня эту может если так них мне поэтому может пишите ваш мой канал подписывайтесь связи телеграмм ссылка ссылке будет этого который упражнений занятия летом зимой'.split())
def compact(s):
    s = CONTACT.sub(" ",s).replace("<"," ").replace(">"," ")
    lines = [' '.join(line.split()) for line in s.splitlines() if line.strip()]
    clean = [line for line in lines if not re.match(r'(запис[ыауь]|жду (вас|на)|по (вопросам|записи)|мест[оа] сбора|по ссылке|регистрация|подписывай|напишите|оплата|реквизит)',line,re.I)]
    caption = ' '.join(clean or lines).strip()
    excerpt = caption[:104]
    if len(caption)>104: excerpt = excerpt.rsplit(" ",1)[0].rstrip(" ,.-")+'…'
    def words(text):
        return set(re.findall(r'[а-яa-z0-9]{3,26}',text.lower().replace('ё','е')))
    keys=sorted(w for w in words(caption)-words(excerpt)-STOP if not w.isnumeric())
    return excerpt, ' '.join(keys[:180])

# Only explicit widget markers, never infer a topic from an empty post.
ATTACHMENTS = {
    'message_voice_player':'Голосовое сообщение',
    'message_voice_wrap':'Голосовое сообщение',
    'message_audio_player':'Аудиозапись',
    'message_sticker_wrap':'Стикер',
    'message_sticker':'Стикер',
    'message_location_wrap':'Геопозиция',
    'message_story':'История',
    'message_story_wrap':'История',
    'message_game_wrap':'Игра',
    'message_animation_wrap':'Анимация',
    'message_gif_wrap':'Анимация',
    'message_invoice':'Счёт',
    'message_contact_wrap':'Контакт',
    'message_webpage':'Ссылка',
    'message_link_preview':'Ссылка',
}

def attachment_label(post):
    if post.get('hidden'): return ''
    return next((label for key,label in ATTACHMENTS.items() if key in post.get('markers',())),'')


class Feed(HTMLParser):
    def __init__(self):
        super().__init__()
        self.posts = {}
        self.post = None
        self.before = None
        self.level = 0
        self.textlevel = 0
        self.in_duration = False
        self.in_date = False

    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        classes=(a.get("class") or "").split()
        if 'data-before' in a and 'js-messages_more' in classes:
            self.before=int(a['data-before'])
        if tag=='div' and 'tgme_widget_message' in classes:
            m=POST.fullmatch(a.get("data-post",""))
            if not m: raise ValueError("Unexpected channel")
            self.post=int(m[1])
            self.posts[self.post]={'media':[], 'ids':[], 'text':[], 'day':'', 'times':[]}
            self.level = self.textlevel = 0
        if not self.post: return
        p=self.posts[self.post]
        add_preview(p,tag,a,classes)
        if not p["ids"] and not p.get("kind"):
            p.setdefault('markers',set()).update(c[12:] for c in classes
                if re.fullmatch(r'tgme_widget_(?:message|link|service|poll)(?:_[a-z]+)*',c))
        if self.post>=2254 and ('tgme_widget_message_video_thumb' in classes or
                               'tgme_widget_message_roundvideo_thumb' in classes):
            for src in BACKGROUND.findall(a.get('style') or ''):
                if src.startswith('//'): src='https:'+src
                p.setdefault('video_thumbs',[]).append(src)
        for marker,kind in [('tgme_widget_message_photo_wrap','photo'),
                            ('tgme_widget_message_document_wrap','document'),
                            ('tgme_widget_message_poll','poll')]:
            if marker in classes: p['kind']=kind
        if tag=='div':
            self.level+=1
            if not self.textlevel and 'tgme_widget_message_text' in classes:
                self.textlevel=self.level
        if 'tgme_widget_message_video_player' in classes or 'tgme_widget_message_roundvideo_player' in classes:
            match=VIDEO.fullmatch(a.get('href',''))
            p['ids'].append(int(match[1]) if match else self.post)
        if tag=='video' and a.get('src') and a['src'] not in p['media']:
            p['media'].append(a['src'])
        if tag=='a':
            self.in_date='tgme_widget_message_date' in classes
        if tag=='time':
            self.in_duration=bool({'message_video_duration','message_roundvideo_duration',
                                   'tgme_widget_message_roundvideo_duration'}.intersection(classes))
            # The post footer takes priority over any quoted/forwarded timestamp.
            if a.get('datetime') and not self.in_duration and (self.in_date or not p.get('footer_date')):
                moment=dt.datetime.fromisoformat(a['datetime'].replace('Z','+00:00'))
                if moment.tzinfo is None:
                    raise ValueError('Publication time missing UTC offset')
                local=moment.astimezone(MOSCOW)
                p['day']=local.date().isoformat()
                p['published']=local.isoformat(timespec='minutes')
                p['footer_date']=self.in_date
        if self.textlevel and tag=='br': p['text'].append('\n')
    def handle_data(self,s):
        if self.post and self.textlevel: self.posts[self.post]['text'].append(s)
        if self.post and self.in_duration and re.fullmatch(r'\d{1,3}:\d\d(?::\d\d)?',s.strip()):
            self.posts[self.post]['times'].append(s.strip())
    def handle_endtag(self,tag):
        if tag=='time': self.in_duration=False
        if tag=='a': self.in_date=False
        if tag=='div' and self.post:
            if self.level==self.textlevel: self.textlevel=0
            self.level-=1
            if self.level==0: self.post=None

def parse(html):
    f=Feed()
    f.feed(html)
    f.close()
    if not f.posts or not all(x['day'] for x in f.posts.values()): raise ValueError('Missing posts or dates')
    return f

def read_page(cursor):
    url=SOURCE+('?before='+str(cursor) if cursor else '')
    for n in range(4):
        try:
            req=Request(url,headers={'User-Agent':'LeonovVideoIndex/1.0 (+https://rockyversus.github.io/leonov/)'})
            with urlopen(req,timeout=25) as response:
                if urlsplit(response.url).hostname!='t.me': raise ValueError('Redirect outside Telegram')
                return parse(response.read(5000000).decode('utf-8'))
        except Exception as e:
            if n==3 or getattr(e,'code',None) in [401,403,429]: raise
            time.sleep(3*(n+1))

def reading_counts(published, data, allowed, previous):
    # Count before excerpting. Store only a number, never the full caption.
    latest=sorted(published,key=lambda k:(published[k][:10],int(k)),reverse=True)[:ESTIMATE_LIMIT]
    counts={}
    for key in latest:
        n=int(key)
        if n in allowed:
            body=CONTACT.sub(' ',''.join(data[n]['text']))
            counts[key]=len(re.findall(r"[^\W_]+(?:[-’'][^\W_]+)*",body))
        elif n not in data and key in previous:
            counts[key]=previous[key]
    return counts


def collect(previous=None,read=read_page,full=False,previews=None,frame_root=None):
    old=previous or {}
    partial=bool(old and not full)
    last=old.get('last',0)
    # First run only: reach the 50th visible post. Next runs reuse off-page counts.
    stop_at=last
    prior=sorted(map(int,old.get('publishedMsk',{})),reverse=True)
    if previews is not None and 'feedWords' not in old and len(prior)>=ESTIMATE_LIMIT:
        stop_at=min(last,prior[ESTIMATE_LIMIT-1])
    data={}
    cursor=None
    for i in range(220):
        f=read(cursor)
        low=min(f.posts)
        if cursor and low>=cursor: raise ValueError('Pagination did not advance')
        data.update(f.posts)
        print(f'Page {i+1}: {low} to {max(f.posts)}, {len(data)} posts',flush=True)
        if partial and low<=stop_at and i>0: break
        if not f.before:
            if low>12: raise ValueError('Archive ended prematurely')
            partial=False
            break
        if f.before!=low: raise ValueError('Inconsistent cursor')
        cursor=f.before
        if read is read_page: time.sleep(1.2)
    else: raise ValueError('Page limit exceeded')
    if max(data)<last: raise ValueError('Stale source')
    rows=[r for r in old.get('rows',[]) if partial and r[0]<low]
    # The yearbook already covers the earlier non-video entries.
    notes=[r for r in old.get('notes',[]) if partial and r[0]<low]
    published={k:v for k,v in old.get('publishedMsk',{}).items() if partial and int(k)<low}
    for k,p in data.items():
        title,keys=compact(''.join(p['text']))
        if not p['ids']:
            if p['day']>='2026-12-23':
                kind=p.get('kind','text' if title else 'unknown')
                if kind=='unknown':
                    title=attachment_label(p)
                    if not title:
                        # Record widget types only, never message bodies or media URLs.
                        print('Unclassified widget:',k,sorted(p.get('markers',set())),
                              'has text:',bool(''.join(p['text']).strip()),'hidden:',bool(p.get('hidden')))
                notes.append([k,p['day'],kind,title])
            continue
        rows.append([k,p['day'],title,keys,p['ids'],p['times']])
    rows.sort(reverse=True)
    unique={i for r in rows for i in r[4]}
    if len(rows)<max(300,len(old.get('rows',[]))*.95) or len(unique)<max(500,old.get('videos',0)*.95):
        raise ValueError('Refusing to replace a working catalogue with a partial one')
    readable=set()
    if previews is not None:
        previous=previews.copy()
        eligible={}
        # Preserve off-page references during incremental scans.
        for key in list(previews):
            if not partial or int(key)>=low: del previews[key]
        root=Path(__file__).resolve().parents[2]/'leonov'
        guide=json.loads((root/'guide.json').read_text())
        blocked={int(k) for k,v in guide.items() if len(v)>=3 and v[2]}|{2139}
        raw=(root/'yearbook-data.js').read_text()
        entries=json.loads(raw.split(' = ',1)[1].strip().rstrip(';'))['entries']
        visible={r[0] for r in rows+notes}|{n for entry in entries for n in entry[0]}
        for k,post in data.items():
            if k not in visible or post.get('hidden'): continue
            if blocked.intersection([k,*post['ids']]): continue
            if re.search(r'платн(?:ый|ое|ая) (?:урок|контент|видео|обуча)|доступ по запросу|доступ после оплаты',''.join(post['text']),re.I): continue
            readable.add(k)
            if post.get('thumbs'): previews[str(k)]=post['thumbs']
            if frame_root and post['ids'] and not re.search(
                r'закрыт(?:ый|ое|ая|ом) (?:канал|групп|чат|курс|урок|видео)|только для подписчиков|по подписке|доступ (?:к|для)|оплативш',
                ''.join(post['text']),re.I):
                eligible[k]=post
        if frame_root:
            from frames import update
            update(frame_root,eligible,previous,previews)
        print('Public preview posts:',len(previews),'albums:',sum(len(x)>1 for x in previews.values()))
    else:
        visible={r[0] for r in rows+notes}
    published.update({str(k):p['published'] for k,p in data.items() if k in visible and p.get('published')})
    print('Publication times (MSK):',len(published))
    words=reading_counts(published,data,readable,old.get('feedWords',{}))
    print('Reading counts:',len(words))
    return dict(version=1,channel=CHANNEL,publishedMsk=published,feedWords=words,last=max(data),first=old['first'] if partial else min(data),
                videos=len(unique),rows=rows,notes=sorted(notes,reverse=True))

if __name__=='__main__':
    target=Path(sys.argv[1])
    old=json.loads(target.read_text()) if target.exists() else None
    pictures=target.with_name('previews.json')
    previous=json.loads(pictures.read_text()) if pictures.exists() else {}
    previews=previous.copy()
    # Backfill the dates already read by the indexer once on migration.
    full='--full' in sys.argv or bool(old and 'publishedMsk' not in old)
    new=collect(old,full=full,previews=previews,frame_root=target.parent if '--frames' in sys.argv else None)
    if previews or not previous or '--frames' in sys.argv:
        pictures.write_text(json.dumps(previews,sort_keys=True,separators=(',',':'))+'\n')
    print('Video posts:',len(new['rows']),'clips:',new['videos'])
    tmp=target.with_suffix('.tmp')
    tmp.write_text(json.dumps(new,ensure_ascii=False,separators=(',',':'))+'\n')
    os.replace(tmp,target)
