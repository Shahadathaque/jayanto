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
    parser.add_argument('--database', type=Path, default=DB)
    args = parser.parse_args()
    database = args.database
    if not database.exists():
        parser.error(f'database does not exist: {database}')
    with sqlite3.connect(database) as db:
        records = db.execute("SELECT kind,id,payload FROM records WHERE kind IN ('profile','listing','feedback')").fetchall()
    groups = {'profile': {}, 'listing': {}, 'feedback': {}}
    for kind, identifier, payload in records:
        groups[kind][identifier] = json.loads(payload)
    rows = []
    # One current label per renter/listing pair prevents repeat clicks from
    # inflating sample counts or training on contradictory actions.
    latest = {}
    for feedback in sorted(groups['feedback'].values(), key=lambda item: item.get('createdAt', '')):
        latest[(feedback['uid'], feedback['listingId'])] = feedback
    for feedback in latest.values():
        profile = feedback.get('profile') or groups['profile'].get(feedback['uid'])
        listing = feedback.get('listing') or groups['listing'].get(feedback['listingId'])
        if not profile or not listing:
            continue
        requested = {str(item).strip().lower() for item in profile.get('facilities') or [] if str(item).strip()}
        offered = {str(item).strip().lower() for item in listing.get('amenities') or []}
        area = (profile.get('area') or '').lower()
        listing_area = (listing.get('area') or '').lower()
        rows.append({'source':'real','uid': feedback['uid'], 'listingId': feedback['listingId'], 'action': feedback['action'], 'label': {'saved': 1, 'dismissed': 0, 'contacted': 2}[feedback['action']], 'areaMatch': int(bool(area and (area in listing_area or listing_area in area))), 'rent': listing.get('rent', 0), 'budgetMin': profile.get('budgetMin', 0), 'budgetMax': profile.get('budgetMax', 0), 'facilityMatches': len(requested & offered), 'facilityRequests': len(requested), 'smokingMatch': int(str(profile.get('smoking', '')).strip().lower() == str(listing.get('smoking', '')).strip().lower()), 'sleepMatch': int(str(profile.get('sleepSchedule', '')).strip().lower() == str(listing.get('sleepSchedule', '')).strip().lower()), 'cleanlinessGap': abs(float(profile.get('cleanliness') or 0) - float(listing['cleanliness'])) if listing.get('cleanliness') is not None else 4, 'guestMatch': int(str(profile.get('guestPreference', '')).strip().lower() == str(listing.get('guestPreference', '')).strip().lower()), 'renterType': profile.get('renterType',''), 'listingType': listing.get('type',''), 'seats': listing.get('seats', 1), 'furnished': int(bool(listing.get('furnished') or 'furnished' in offered))})
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open('w', newline='', encoding='utf-8') as stream:
        writer = csv.DictWriter(stream, fieldnames=FIELDS)
        writer.writeheader()
        writer.writerows(rows)
    print(f'Exported {len(rows)} labelled interactions to {args.output}')

if __name__ == '__main__':
    main()
