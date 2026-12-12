"""Collect official PIB RSS candidates for human review. Never publish automatically."""
import datetime as dt
import json
import re
import sys
import urllib.request
import urllib.parse
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

FEED = "https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=1"
TOPICS = {"living": (25, r"food|fuel|inflation|electricity|ration|price"), "jobs": (20, r"employment|wages|livelihood|skill|job"), "banking": (20, r"savings|bank|pension|insurance"), "loans": (15, r"loan|credit|interest|emi"), "schemes": (15, r"scheme|subsidy|benefit|welfare")}
def rank(title):
    topics = [k for k, (_, pattern) in TOPICS.items() if re.search(r"\b(?:"+pattern+r")\b",title,re.I)]
    return topics, sum(TOPICS[k][0] for k in topics)
def parse(raw, now):
    if b"<!DOCTYPE" in raw.upper() or b"<!ENTITY" in raw.upper():
        raise ValueError("Unsafe XML")
    root = ET.fromstring(raw)
    out, seen = [], set()
    for item in root.findall(".//item"):
        title = (item.findtext("title") or "").strip()
        link = (item.findtext("link") or "").strip()
        url = urllib.parse.urlsplit(link)
        if url.scheme != "https" or url.hostname not in {"pib.gov.in","www.pib.gov.in"} or link in seen or not title:
            continue
        try:
            date = parsedate_to_datetime(item.findtext("pubDate") or "")
            if date.tzinfo is None: date = date.replace(tzinfo=dt.timezone.utc)
        except (ValueError, TypeError, OverflowError):
            continue
        if not dt.timedelta(0) <= now-date <= dt.timedelta(days=7):
            continue
        topics, score = rank(title)
        if not topics: continue
        seen.add(link)
        out.append({"title":title,"url":link,"date":date.isoformat(),"topics":topics,"score":score,"source":"PIB","status":"unreviewed"})
    return sorted(out,key=lambda x:(x["score"],x["date"]),reverse=True)[:30]
def main():
    req=urllib.request.Request(FEED,headers={"User-Agent":"HealthyMoney editorial candidate collector/0.2"})
    with urllib.request.urlopen(req,timeout=25) as response:
        if urllib.parse.urlsplit(response.geturl()).hostname not in {"pib.gov.in","www.pib.gov.in"}: raise ValueError("Unexpected feed host")
        raw=response.read(2000001)
    if len(raw)>2000000: raise ValueError("Feed too large")
    now=dt.datetime.now(dt.timezone.utc)
    print(json.dumps({"collectedAt":now.isoformat(),"candidates":parse(raw,now)},ensure_ascii=False,indent=2))
if __name__=="__main__": main()
