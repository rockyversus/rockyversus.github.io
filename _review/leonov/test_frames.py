import tempfile
import unittest
from pathlib import Path
import frames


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

    def test_fail_closed(self):
        for url in ('https://example.org/video.mp4', 'https://cdn1.telesco.pe/file/../../file.mp4'):
            self.assertRaises(ValueError, frames.extract, url)


if __name__ == '__main__':
    unittest.main()
