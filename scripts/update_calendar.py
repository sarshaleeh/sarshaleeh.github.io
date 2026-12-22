"""Reads the chalet's Google Calendar (secret iCal address) and writes booked.json with DATES ONLY.
Guest names, amounts and notes in event titles are never written anywhere."""
import datetime as dt
import json
import os
import sys
import urllib.request

import icalendar
import recurring_ical_events

URL = os.environ.get("CAL_ICS_URL", "").strip()
if not URL:
    sys.exit("CAL_ICS_URL secret is missing")

TZ = dt.timezone(dt.timedelta(hours=3))  # Asia/Riyadh, no DST
today = dt.datetime.now(TZ).date()
horizon = today + dt.timedelta(days=400)

req = urllib.request.Request(URL, headers={"User-Agent": "sarshaleeh-calendar"})
raw = urllib.request.urlopen(req, timeout=60).read()
cal = icalendar.Calendar.from_ical(raw)

booked = set()
for ev in recurring_ical_events.of(cal).between(today, horizon):
    if str(ev.get("STATUS", "")).upper() == "CANCELLED":
        continue
    start = ev.decoded("DTSTART")
    end = ev.decoded("DTEND") if "DTEND" in ev else None
    if isinstance(start, dt.datetime):
        # timed event: a stay that ends early next morning (e.g. 2 am checkout) does not block the next day
        s = start.astimezone(TZ) if start.tzinfo else start.replace(tzinfo=TZ)
        e = (end.astimezone(TZ) if end.tzinfo else end.replace(tzinfo=TZ)) if end else s
        last = max(s.date(), (e - dt.timedelta(hours=6)).date())
        d = s.date()
        while d <= last:
            booked.add(d)
            d += dt.timedelta(days=1)
    else:
        e = end if end else start + dt.timedelta(days=1)
        d = start
        while d < e:
            booked.add(d)
            d += dt.timedelta(days=1)

out = {
    "checked": today.isoformat(),
    "booked": sorted(d.isoformat() for d in booked if today <= d <= horizon),
}
path = "booked.json"
try:
    with open(path, encoding="utf-8") as f:
        old = json.load(f)
except (OSError, ValueError):
    old = None
if old == out:
    print("no change")
else:
    with open(path, "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))
    print("booked days:", len(out["booked"]))
