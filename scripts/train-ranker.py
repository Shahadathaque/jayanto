"""Train a lightweight binary ranking model from labelled interaction CSV."""
import argparse
import csv
import json
import math
import random
from collections import defaultdict
from pathlib import Path

MODEL = Path(__file__).resolve().parents[1] / 'server' / 'data' / 'matching-model.json'
FEATURES = ['budgetMargin', 'facilityCoverage', 'smokingMatch', 'sleepMatch', 'cleanlinessMatch', 'guestMatch', 'furnished', 'extraSeats']

def number(row, name):
    return float(row.get(name) or 0)

def features(row):
    budget = max(number(row, 'budgetMax'), 1)
    requests = number(row, 'facilityRequests')
    return [max(0, min(1, (budget - number(row,'rent'))/budget)), max(0,min(1,number(row,'facilityMatches')/max(requests,1))), number(row,'smokingMatch'), number(row,'sleepMatch'), max(0,1-number(row,'cleanlinessGap')/4), number(row,'guestMatch'), number(row,'furnished'), max(0,min(number(row,'seats')/4,1))]

def sigmoid(value):
    return 1/(1+math.exp(-max(-30,min(30,value))))

def predict(weights, bias, vector):
    return sigmoid(bias+sum(weight*value for weight,value in zip(weights,vector)))

def precision_at_k(rows, weights, bias, k=3):
    groups=defaultdict(list)
    for uid,vector,label in rows:
        groups[uid].append((predict(weights,bias,vector),label))
    scores=[]
    for group in groups.values():
        if len(group)<k: continue
        random.Random(42).shuffle(group)
        top=sorted(group,key=lambda item:item[0],reverse=True)[:k]
        scores.append(sum(label for _,label in top)/k)
    return sum(scores)/len(scores) if scores else None

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('csv_file',type=Path)
    parser.add_argument('--output',type=Path,default=MODEL)
    args=parser.parse_args()
    with args.csv_file.open(encoding='utf-8-sig',newline='') as stream:
        raw=list(csv.DictReader(stream))
    if any(not row.get('uid', '').strip() or not row.get('listingId', '').strip() for row in raw):
        parser.error('Each interaction needs a renter and listing ID. No model was saved.')
    if len(raw)<50 or len({row['uid'] for row in raw})<10:
        parser.error('Need at least 50 labelled rows from 10 renters. No model was saved.')
    try:
        if any(not row.get('uid', '').strip() or not row.get('listingId', '').strip() for row in raw):
            raise ValueError('Each interaction needs a renter and listing ID')
        if len({(row['uid'], row['listingId']) for row in raw}) != len(raw):
            raise ValueError('Use one current label per renter/listing pair')
        for row in raw:
            if not all(math.isfinite(number(row, name)) for name in ['budgetMax', 'rent', 'facilityMatches', 'facilityRequests', 'smokingMatch', 'sleepMatch', 'cleanlinessGap', 'guestMatch', 'furnished', 'seats', 'label']):
                raise ValueError('Training values must be finite numbers')
            vector = features(row)
            if not all(math.isfinite(value) for value in vector) or not math.isfinite(number(row, 'label')):
                raise ValueError('Training values must be finite numbers')
            if number(row, 'label') not in (0, 1, 2):
                raise ValueError('Labels must be 0, 1 or 2')
    except (ValueError, TypeError) as error:
        parser.error(f'{error}. No model was saved.')
    labels=[int(number(row,'label')>0) for row in raw]
    if min(sum(labels),len(labels)-sum(labels))<10:
        parser.error('Need at least 10 positive and 10 dismissed examples. No model was saved.')
    source_set={row.get('source','real') for row in raw}
    if len(source_set)!=1 or not source_set.issubset({'real','synthetic'}):
        parser.error('Train synthetic and real feedback separately; source must be real or synthetic.')
    source=source_set.pop()
    renters=sorted({row['uid'] for row in raw})
    random.Random(42).shuffle(renters)
    held_out=set(renters[:max(2,round(len(renters)*0.2))])
    data=[(row['uid'],features(row),int(number(row,'label')>0)) for row in raw]
    train=[item for item in data if item[0] not in held_out]
    test=[item for item in data if item[0] in held_out]
    if not train or not test: parser.error('Could not create a renter-level holdout')
    if len({item[2] for item in train}) != 2 or len({item[2] for item in test}) != 2:
        parser.error('Training and holdout splits must each contain positive and negative examples. No model was saved.')
    weights=[0.0]*len(FEATURES)
    bias=0.0
    rng=random.Random(42)
    for epoch in range(250):
        rng.shuffle(train)
        rate=0.08/(1+epoch/100)
        for _,vector,label in train:
            error=predict(weights,bias,vector)-label
            weights=[weight-rate*(error*value+0.015*weight) for weight,value in zip(weights,vector)]
            bias-=rate*error
    metric=precision_at_k(test,weights,bias)
    baseline=precision_at_k(test,[0.0]*len(FEATURES),0.0)
    artifact={'version':1,'source':source,'features':FEATURES,'weights':weights,'bias':bias,'trainingRows':len(train),'holdoutRows':len(test),'holdoutRenters':len(held_out),'holdoutPrecisionAt3':round(metric,3) if metric is not None else None,'holdoutUnrankedPrecisionAt3':round(baseline,3) if baseline is not None else None}
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(artifact,indent=2)+'\n')
    print(f"Trained {source} model: {len(train)} training rows, {len(test)} holdout rows, precision@3={artifact['holdoutPrecisionAt3']} (unranked={artifact['holdoutUnrankedPrecisionAt3']}). Saved {args.output}")

if __name__=='__main__':
    main()
