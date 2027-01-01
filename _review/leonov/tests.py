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
    def test_publication_and_duration(self):
        html=post(100,album=2).replace('</div><time datetime=', '</div><a class="tgme_widget_message_date"><time datetime=')
        html=html.replace('2026-12-13T23:00:00+00:00','2026-12-31T21:07:43Z')
        html=html.replace('</time></div>','</time></a><time datetime="2025-01-03T08:30:00Z"></time></div>')
        item=refresh.parse(html).posts[100]
        self.assertEqual(item['published'],'2027-01-01T00:07+03:00')
        self.assertEqual(item['day'],'2027-01-01')
        self.assertEqual(item['times'],['0:12','0:12'])
        self.assertRaises(ValueError,refresh.parse,post(100).replace('+00:00',''))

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
    def test_reading_window(self):
        published={str(i):'2027-01-01T14:00+03:00' for i in range(1,53)}
        data={52:{'text':['слово '*300,'https://example.org']},51:{'text':[]},50:{'text':['скрыто']}}
        counts=refresh.reading_counts(published,data,{51,52},{k:10 for k in published})
        self.assertEqual(counts['52'],300)
        self.assertEqual(counts['51'],0)
        self.assertNotIn('50',counts)
        self.assertEqual(counts['3'],10)
        self.assertNotIn('2',counts)
        self.assertEqual(len(counts),49)
        published['53']='2027-01-02T01:00+03:00'
        self.assertNotIn('3',refresh.reading_counts(published,{},set(),counts))

    def test_update(self):
        old=json.loads((DIR/'videos.json').read_text())
        n=old['last']+1
        def fake(i):
            top=n+1 if not i else i
            low=top-20
            f=refresh.parse(''.join(post(k,'Поворот') for k in range(low,top)))
            f.before=low
            return f
        old['publishedMsk']={'100':'2025-01-01T23:59+03:00'}
        new=refresh.collect(old,fake)
        self.assertEqual(new['publishedMsk']['100'],old['publishedMsk']['100'])
        self.assertEqual(new['publishedMsk'][str(n)],'2026-12-14T02:00+03:00')
        self.assertEqual(new['last'],n)
        self.assertEqual(new['rows'][0][0],n)
        self.assertEqual(refresh.collect(new,fake),new)
        self.assertRaises(ValueError,refresh.collect,new,lambda _:fake(None))
        self.assertRaises(ValueError,refresh.collect,None,lambda _:refresh.parse(post(n)))

if __name__=='__main__':unittest.main()
