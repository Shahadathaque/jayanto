"""Regression checks for trainer validation and reproducible model fitting."""
import csv
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

TRAINER = Path(__file__).with_name('train-ranker.py')

class TrainerTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory(prefix='flatmate-trainer-')
        self.addCleanup(self.directory.cleanup)
        self.root = Path(self.directory.name)
        self.rows = [dict(source='synthetic', uid=f'renter-{renter}', listingId=f'listing-{item}', label=item % 2,
                          rent=4000 if item % 2 else 9500, budgetMax=10000, facilityMatches=item % 2,
                          facilityRequests=1, smokingMatch=item % 2, sleepMatch=0, cleanlinessGap=1,
                          guestMatch=0, furnished=item % 2, seats=1)
                     for renter in range(10) for item in range(10)]

    def run_trainer(self, rows):
        source, output = self.root / 'training.csv', self.root / 'model.json'
        if output.exists(): output.unlink()
        with source.open('w', newline='') as stream:
            writer = csv.DictWriter(stream, fieldnames=self.rows[0].keys())
            writer.writeheader()
            writer.writerows(rows)
        result = subprocess.run([sys.executable, '-B', str(TRAINER), str(source), '--output', str(output)], capture_output=True, text=True)
        return result, output

    def test_reproducible_training_and_renter_holdout(self):
        result, output = self.run_trainer(self.rows)
        self.assertEqual(result.returncode, 0, result.stderr)
        first = json.loads(output.read_text())
        self.assertEqual(first['trainingRows'], 80)
        self.assertEqual(first['holdoutRows'], 20)
        self.assertEqual(first['holdoutRenters'], 2)
        self.assertGreater(first['holdoutPrecisionAt3'], first['holdoutUnrankedPrecisionAt3'])
        result, output = self.run_trainer(self.rows)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(first, json.loads(output.read_text()))

    def test_invalid_data_never_saves_a_model(self):
        cases = [self.rows[:20], [dict(row, label=1) for row in self.rows], self.rows + [self.rows[0]],
                 [dict(row, rent='NaN') if index == 0 else row for index, row in enumerate(self.rows)],
                 [dict(row, source='real') if index == 0 else row for index, row in enumerate(self.rows)]]
        for rows in cases:
            with self.subTest(kind=str(rows[0])):
                result, output = self.run_trainer(rows)
                self.assertNotEqual(result.returncode, 0)
                self.assertFalse(output.exists())

if __name__ == '__main__':
    unittest.main()
