"""Import approved sample listings and renter profiles from CSV into the local SQLite DB."""
import argparse
import csv
import json
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path

DB = Path(__file__).resolve().parents[1] / 'server' / 'data' / 'flatmate.sqlite'

def read_csv(path):
    with open(path, encoding='utf-8-sig', newline='') as stream:
        return list(csv.DictReader(stream))

def required(row, key, number):
    value = (row.get(key) or '').strip()
    if not value:
        raise ValueError(f'row {number}: {key} is required')
    return value

def parse_list(value):
    return [part.strip() for part in (value or '').split('|') if part.strip()]

def listing(row, number):
    rent = float(required(row, 'rent', number))
    seats = int(required(row, 'seats', number))
    if rent <= 0 or seats < 1:
        raise ValueError(f'row {number}: rent and seats must be positive')
    role = required(row, 'authorRole', number)
    role = {'Roommate Needed': 'Roommate'}.get(role, role)
    if role not in ('Owner', 'Student', 'Roommate'):
        raise ValueError(f'row {number}: authorRole must be Owner, Student or Roommate Needed')
    if role == 'Student':
        required(row, 'educationalInstitute', number)
    raw_type = required(row, 'type', number)
    if role in ('Roommate', 'Student'):
        post_type = 'Roommate needed' if raw_type != 'Sublet Room' else 'Sublet needed'
    elif raw_type in ('Family Flat', 'Studio Apartment'):
        post_type = 'Flat for rent'
    else:
        post_type = 'Room for rent'
    smoking = {'Not Allowed':'no', 'Outdoors Only':'outdoors', 'Allowed':'yes'}.get(row.get('smoking'), row.get('smoking') or 'any')
    sleep = {'Flexible':'any','Early Sleeper':'early','Night Owl':'late'}.get(row.get('sleepSchedule'), row.get('sleepSchedule') or 'any')
    guests = {'Allowed':'welcome','Daytime Only':'limited','By Prior Notice':'limited','No Overnight Guests':'limited'}.get(row.get('guestPreference'), row.get('guestPreference') or 'any')
    now = datetime.now(timezone.utc).isoformat()
    return {'id': (row.get('id') or '').strip() or str(uuid.uuid4()), 'title': required(row,'title',number), 'area': required(row,'area',number), 'rent': rent, 'seats': seats, 'description': required(row,'description',number), 'type': post_type, 'propertyType': raw_type, 'authorRole': role, 'educationalInstitute': (row.get('educationalInstitute') or '').strip(), 'posterType': 'student' if (row.get('educationalInstitute') or '').strip() else '', 'authorName': required(row,'authorName',number), 'authorUid': (row.get('authorUid') or '').strip() or 'imported', 'amenities': parse_list(row.get('amenities')), 'preferredRenters': ['Professional' if x == 'Jobholder' else x for x in parse_list(row.get('preferredRenters'))], 'genderPreference': (row.get('genderPreference') or 'any').lower(), 'restrictions': row.get('restrictions') or '', 'smoking': smoking, 'sleepSchedule': sleep, 'guestPreference': guests, 'cleanliness': int(row.get('cleanliness') or 0), 'rentBasis': (row.get('rentBasis') or 'per seat').lower(), 'deposit': float(row.get('deposit') or 0), 'utilities': row.get('utilities') or '', 'status': 'approved', 'createdAt': now, 'updatedAt': now}

def profile(row, number):
    uid = required(row, 'uid', number)
    budget_min = float(required(row,'budgetMin',number))
    budget_max = float(required(row,'budgetMax',number))
    if budget_min < 0 or budget_max <= 0 or budget_min > budget_max:
        raise ValueError(f'row {number}: invalid budget range')
    mode = required(row, 'mode', number)
    if mode not in ('room','join_roommate','both'):
        raise ValueError(f'row {number}: invalid mode')
    renter_type = row.get('renterType') or 'any'
    if renter_type == 'student':
        required(row, 'educationalInstitute', number)
    return {'uid': uid, 'mode': mode, 'area': required(row,'area',number), 'budgetMin': budget_min, 'budgetMax': budget_max, 'renterType': renter_type, 'educationalInstitute': (row.get('educationalInstitute') or '').strip(), 'gender': row.get('gender') or 'undisclosed', 'facilities': parse_list(row.get('facilities')), 'smoking': row.get('smoking') or 'any', 'sleepSchedule': row.get('sleepSchedule') or 'any', 'cleanliness': int(row.get('cleanliness') or 0), 'guestPreference': row.get('guestPreference') or 'any', 'about': row.get('about') or ''}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--listings', type=Path)
    parser.add_argument('--profiles', type=Path)
    parser.add_argument('--dry-run', action='store_true')
    args = parser.parse_args()
    if not args.listings and not args.profiles:
        parser.error('provide --listings and/or --profiles')
    staged = []
    for kind, path, converter in [('listing', args.listings, listing), ('profile', args.profiles, profile)]:
        if path:
            staged.extend((kind, converter(row, index)) for index, row in enumerate(read_csv(path), start=2))
    if args.dry_run:
        print(f'Validated {len(staged)} records; nothing imported.')
        return
    DB.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(DB) as db:
        db.execute("CREATE TABLE IF NOT EXISTS records (kind TEXT NOT NULL, id TEXT NOT NULL, panel TEXT NOT NULL DEFAULT '', payload TEXT NOT NULL, PRIMARY KEY(kind,id,panel))")
        for kind, record in staged:
            db.execute('INSERT OR REPLACE INTO records(kind,id,panel,payload) VALUES(?,?,?,?)', (kind, record['id'] if kind == 'listing' else record['uid'], '', json.dumps(record)))
    print(f'Imported {len(staged)} records into {DB}')

if __name__ == '__main__':
    main()
