import json
from pathlib import Path
import unittest
import refresh
from speech import TOPICS
import re

DIR=Path(__file__).resolve().parents[2]/'leonov'

def post(i,text='',album=1):
    media=''.join(f'<a class="tgme_widget_message_video_player" href="https://t.me/F_L_R_S_80/{x}?single"><time class="message_video_duration">0:12</time></a>' for x in range(i,i+album))
    return f'<div class="tgme_widget_message" data-post="F_L_R_S_80/{i}">{media}<div class="tgme_widget_message_text">{text}</div><time datetime="2026-12-13T23:00:00+00:00"></time></div>'

class Test(unittest.TestCase):
    def test_parse(self):
        f=refresh.parse(post(6,'Слалом<br>у стены',3)+post(9,'',0))
        self.assertEqual(f.posts[6]['ids'],[6,7,8])
        self.assertEqual(f.posts[6]['day'],'2026-12-14')
        self.assertEqual(f.posts[9]['ids'],[])
        self.assertEqual(''.join(f.posts[6]['text']),'Слалом\nу стены')
        self.assertRaises(ValueError,refresh.parse,'<html>invalid</html>')
        self.assertRaises(ValueError,refresh.parse,post(3).replace('F_L_R_S_80','other'))
    def test_attachment(self):
        html=post(2253,'',0).replace('<time ', '<div class="tgme_widget_message_voice_player"></div><time ')
        item=refresh.parse(html).posts[2253]
        self.assertEqual(refresh.attachment_label(item),'Голосовое сообщение')
        self.assertEqual(refresh.attachment_label(dict(item,hidden=True)),'')
        self.assertEqual(refresh.attachment_label(refresh.parse(post(2253,'',0)).posts[2253]),'')

    def test_privacy(self):
        t,keys=refresh.compact('Восьмёрка https://t.me/public/7 @contact +7 (000) 000-00-00')
        self.assertEqual(t,'Восьмёрка')
        self.assertFalse(keys)
    def test_vocabulary(self):
        s=json.loads((DIR/'speech.json').read_text())
        self.assertTrue(all(k.isnumeric() and set(v)<=set(TOPICS) for k,v in s.items()))
    def test_update(self):
        old=json.loads((DIR/'videos.json').read_text())
        n=old['last']+1
        def fake(i):
            top=n+1 if not i else i
            low=top-20
            f=refresh.parse(''.join(post(k,'Поворот') for k in range(low,top)))
            f.before=low
            return f
        new=refresh.collect(old,fake)
        self.assertEqual(new['last'],n)
        self.assertEqual(new['rows'][0][0],n)
        self.assertEqual(refresh.collect(new,fake),new)
        self.assertRaises(ValueError,refresh.collect,new,lambda _:fake(None))
        self.assertRaises(ValueError,refresh.collect,None,lambda _:refresh.parse(post(n)))

if __name__=='__main__':unittest.main()
