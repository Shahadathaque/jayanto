"""Generate simulated renter choices for a provisional ranking model.

These are NOT observed user preferences. Keep them separate from real feedback.
"""
import argparse
import csv
import json
import random
import sqlite3
from pathlib import Path

DB = Path(__file__).resolve().parents[1] / 'server' / 'data' / 'flatmate.sqlite'
FIELDS = ['source', 'uid', 'listingId', 'action', 'label', 'areaMatch', 'rent', 'budgetMin', 'budgetMax', 'facilityMatches', 'facilityRequests', 'smokingMatch', 'sleepMatch', 'cleanlinessGap', 'guestMatch', 'renterType', 'listingType', 'seats', 'furnished']

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    parser.add_argument('--profiles', type=int, default=200)
    args = parser.parse_args()
    if args.profiles < 50:
        parser.error('use at least 50 simulated profiles')
    with sqlite3.connect(DB) as db:
        listings = [json.loads(row[0]) for row in db.execute("SELECT payload FROM records WHERE kind='listing'")]
    listings = [row for row in listings if row.get('status') == 'approved' and float(row.get('rent') or 0) > 0 and int(row.get('seats') or 0) > 0]
    if len(listings) < 30:
        parser.error('import at least 30 approved listings first')
    rng = random.Random(20261204)
    rows = []
    for index in range(args.profiles):
        anchor = rng.choice(listings)
        area = anchor.get('area', '').split(',')[-1].strip() or anchor.get('area', '')
        mode = rng.choice(['room', 'join_roommate', 'both'])
        def type_ok(item):
            roommate = item.get('authorRole') in ('Roommate', 'Student')
            return mode == 'both' or (mode == 'join_roommate' if roommate else mode == 'room')
        candidates = [item for item in listings if area.lower() in item.get('area','').lower() and type_ok(item)]
        if len(candidates) < 10:
            candidates = [item for item in listings if type_ok(item)]
        candidates = rng.sample(candidates, min(12, len(candidates)))
        budget_max = max(float(item['rent']) for item in candidates) + rng.randrange(1000, 6000, 500)
        budget_min = 0
        requested = rng.sample(['Wi-Fi', 'Furnished', 'Kitchen access', 'Backup Power', 'Private Bathroom', 'Bike Parking'], rng.randint(1,3))
        smoking = rng.choice(['no','outdoors','any'])
        sleep = rng.choice(['early','normal','late','any'])
        cleanliness = rng.randint(1,5)
        guests = rng.choice(['limited','welcome','any'])
        profile_rows = []
        for item in candidates:
            amenities = set(item.get('amenities') or [])
            facility_matches = len(set(requested) & amenities)
            margin = (budget_max - float(item['rent'])) / budget_max
            smoke_match = int(smoking == item.get('smoking'))
            sleep_match = int(sleep == item.get('sleepSchedule'))
            clean_gap = abs(cleanliness - int(item.get('cleanliness') or 0))
            guest_match = int(guests == item.get('guestPreference'))
            furnished = int(bool(item.get('furnished') or 'Furnished' in amenities))
            utility = 1.7*margin + 1.8*facility_matches/max(len(requested),1) + 0.7*smoke_match + 0.7*sleep_match - 0.18*clean_gap + 0.5*guest_match + 0.3*furnished + rng.gauss(0,0.35)
            profile_rows.append((utility, {'source':'synthetic','uid':f'synthetic-{index:04d}','listingId':item['id'],'action':'','label':0,'areaMatch':1,'rent':item['rent'],'budgetMin':budget_min,'budgetMax':budget_max,'facilityMatches':facility_matches,'facilityRequests':len(requested),'smokingMatch':smoke_match,'sleepMatch':sleep_match,'cleanlinessGap':clean_gap,'guestMatch':guest_match,'renterType':'student','listingType':item.get('type',''),'seats':item['seats'],'furnished':furnished}))
        profile_rows.sort(key=lambda item:item[0],reverse=True)
        positive_count = max(2, round(len(profile_rows)*0.3))
        for rank, (_, row) in enumerate(profile_rows):
            row['label'] = int(rank < positive_count)
            row['action'] = 'saved' if row['label'] else 'dismissed'
            rows.append(row)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    with args.output.open('w',newline='',encoding='utf-8') as stream:
        writer=csv.DictWriter(stream,fieldnames=FIELDS);writer.writeheader();writer.writerows(rows)
    print(f'Generated {len(rows)} clearly labelled simulated interactions from {args.profiles} synthetic renters: {args.output}')

if __name__=='__main__':
    main()
