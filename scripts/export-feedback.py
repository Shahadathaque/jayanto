"""Export labelled renter/listing interactions for a future ranking model."""
import argparse
import csv
import json
import sqlite3
from pathlib import Path

DB = Path(__file__).resolve().parents[1] / 'server' / 'data' / 'flatmate.sqlite'
FIELDS = ['source', 'uid', 'listingId', 'action', 'label', 'areaMatch', 'rent', 'budgetMin', 'budgetMax', 'facilityMatches', 'facilityRequests', 'smokingMatch', 'sleepMatch', 'cleanlinessGap', 'guestMatch', 'renterType', 'listingType', 'seats', 'furnished']

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    if not DB.exists():
        parser.error(f'database does not exist: {DB}')
    with sqlite3.connect(DB) as db:
        records = db.execute("SELECT kind,id,payload FROM records WHERE kind IN ('profile','listing','feedback')").fetchall()
    groups = {'profile': {}, 'listing': {}, 'feedback': {}}
    for kind, identifier, payload in records:
        groups[kind][identifier] = json.loads(payload)
    rows = []
    for feedback in groups['feedback'].values():
        profile = groups['profile'].get(feedback['uid'])
        listing = groups['listing'].get(feedback['listingId'])
        if not profile or not listing:
            continue
        requested = set(profile.get('facilities') or [])
        offered = set(listing.get('amenities') or [])
        area = (profile.get('area') or '').lower()
        listing_area = (listing.get('area') or '').lower()
        rows.append({'source':'real','uid': feedback['uid'], 'listingId': feedback['listingId'], 'action': feedback['action'], 'label': {'saved': 1, 'dismissed': 0, 'contacted': 2}[feedback['action']], 'areaMatch': int(bool(area and (area in listing_area or listing_area in area))), 'rent': listing.get('rent', 0), 'budgetMin': profile.get('budgetMin', 0), 'budgetMax': profile.get('budgetMax', 0), 'facilityMatches': len(requested & offered), 'facilityRequests': len(requested), 'smokingMatch': int(profile.get('smoking') == listing.get('smoking')), 'sleepMatch': int(profile.get('sleepSchedule') == listing.get('sleepSchedule')), 'cleanlinessGap': abs((profile.get('cleanliness') or 0) - (listing.get('cleanliness') or 0)), 'guestMatch': int(profile.get('guestPreference') == listing.get('guestPreference')), 'renterType': profile.get('renterType',''), 'listingType': listing.get('type',''), 'seats': listing.get('seats', 1), 'furnished': int(bool(listing.get('furnished')))})
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open('w', newline='', encoding='utf-8') as stream:
        writer = csv.DictWriter(stream, fieldnames=FIELDS)
        writer.writeheader()
        writer.writerows(rows)
    print(f'Exported {len(rows)} labelled interactions to {args.output}')

if __name__ == '__main__':
    main()
