import tempfile
import unittest
from pathlib import Path
import frames
import refresh


class Frames(unittest.TestCase):
    def test_scope_reuse_and_removal(self):
        def post(i, n=1, **extra):
            return dict(ids=list(range(i, i+n)), media=[str(k) for k in range(i, i+n)], **extra)
        posts = {2253:post(2253), 2254:post(2254), 2255:post(2255,2),
                 2256:post(2256), 2257:post(2257), 2258:post(2258, hidden=True),
                 2259:post(2259, restricted=True)}
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            calls = []
            def capture(key):
                calls.append(key)
                return key.encode()
            first, second = {}, {}
            frames.update(root, posts, {}, first, capture)
            self.assertEqual(calls, ['2257','2255','2256','2254'])
            self.assertEqual(set(first), {'2254','2255','2257'})
            self.assertEqual(len(first['2255']), 2)
            frames.update(root, posts, first, second, capture)
            self.assertEqual(first, second)
            self.assertEqual(len(calls),4)
            frames.update(root, {}, second, {}, capture)
            self.assertFalse(list(root.rglob('*.jpg')))

    def test_album_without_direct_video(self):
        player = '<a class="tgme_widget_message_video_player" href="https://t.me/F_L_R_S_80/{0}?single"><i class="tgme_widget_message_video_thumb" style="background-image:url(https://cdn1.telesco.pe/file/mock_thumb_{0})"></i></a>'
        html = ('<div class="tgme_widget_message" data-post="F_L_R_S_80/2255">'
                + player.format(2255) + player.format(2256)
                + '<time datetime="2026-12-31T08:00:00Z"></time></div>')
        data = refresh.parse(html).posts
        def take(url, picture=False):
            self.assertTrue(picture)
            return url.encode()
        with tempfile.TemporaryDirectory() as temp:
            previews = {}
            root = Path(temp)
            frames.update(root, data, {}, previews, take)
            self.assertEqual(len(previews['2255']), 2)
            self.assertEqual([(root/v).read_bytes()[-4:] for v in previews['2255']], [b'2255', b'2256'])

    def test_fail_closed(self):
        for url in ('https://example.org/video.mp4', 'https://cdn1.telesco.pe/file/../../file.mp4'):
            self.assertRaises(ValueError, frames.extract, url)


if __name__ == '__main__':
    unittest.main()
