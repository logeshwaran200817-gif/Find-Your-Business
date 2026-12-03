
import csv
from pathlib import Path

budget = int(input("Enter your available budget (₹): "))

file_path = Path(__file__).resolve().parent.parent / "Find your Business" / "data" / "business_categories.csv"

print("\nBusinesses to explore:")

with open(file_path, "r", newline="", encoding="utf-8-sig") as file:
    reader = csv.DictReader(line for line in file if line.strip())

    for row in reader:
        minimum = int(row["starting_budget_min"])

        if budget >= minimum:
            print(
                row["business_name"],
                "-",
                row["category"],
                "- Minimum budget: ₹",
                minimum
            )

import csv
from pathlib import Path

budget = int(input("Enter your available budget (₹): "))

file_path = Path(__file__).resolve().parent.parent / "Find your Business" / "data" / "business_categories.csv"

print("\nBusinesses to explore:")

with open(file_path, "r", newline="", encoding="utf-8-sig") as file:
    reader = csv.DictReader(file)

    for row in reader:
        minimum = int(row["starting_budget_min"])
        maximum = int(row["starting_budget_max"])

        if budget >= minimum:
            print(
                f'{row["business_name"]} - {row["category"]} '
                f'- Estimated range: ₹{minimum:,} - ₹{maximum:,}'
            )
