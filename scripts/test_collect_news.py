import datetime as dt
import unittest
from collect_news import parse,rank
class CollectorTests(unittest.TestCase):
    def test_rank(self):
        self.assertEqual(rank("Food price and employment")[0],["living","jobs"])
        self.assertEqual(rank("Sports match")[1],0)
    def test_parse(self):
        item="<item><title>Food price</title><link>https://pib.gov.in/a</link><pubDate>Fri, 11 Dec 2026 12:00:00 GMT</pubDate></item>"
        raw=("<rss><channel>"+item+item+"</channel></rss>").encode()
        now=dt.datetime(2026,12,12,tzinfo=dt.timezone.utc)
        self.assertEqual(len(parse(raw,now)),1)
        self.assertEqual(parse(raw,now)[0]["status"],"unreviewed")
        self.assertEqual(parse(raw,now+dt.timedelta(days=10)),[])
    def test_unsafe(self):
        with self.assertRaises(ValueError): parse(b"<!DOCTYPE rss><rss/>",dt.datetime.now(dt.timezone.utc))
if __name__=="__main__": unittest.main()
