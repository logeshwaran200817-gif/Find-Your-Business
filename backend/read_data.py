
import csv
from pathlib import Path

file_path = Path(__file__).resolve().parent.parent / "Find your Business" / "data" / "business_categories.csv"

with open(file_path, "r", newline="", encoding="utf-8-sig") as file:
    reader = csv.DictReader(line for line in file if line.strip())

    for row in reader:
        print(row["business_name"], "-", row["category"])
