"""Print an aggregate pilot snapshot using the current retained history."""

import json
from statistics import median
from .db import Attempt, DB, Owner, initialize, now


def summary():
    with DB() as db:
        owners = db.query(Owner).all()
        takes = db.query(Attempt).all()
        completed = [a for a in takes if a.report]
        practised = {a.owner for a in takes}
        successful = {a.owner for a in completed}
        latencies = [a.report["latency_seconds"] for a in completed]
        costs = [
            a.report["estimated_cost_usd"]
            for a in completed
            if a.report.get("estimated_cost_usd") is not None
        ]

        def ratio(n, d):
            return round(n / d, 3) if d else None

        def retention(days):
            eligible = [o for o in owners if o.created < now() - (days + 1) * 86400]
            active = sum(
                any(
                    a.owner == o.id
                    and days <= (a.created - o.created) / 86400 < days + 1
                    for a in takes
                )
                for o in eligible
            )
            return ratio(active, len(eligible))

        return {
            "retained_visitors": len(owners),
            "started_attempts": len(takes),
            "completed_attempts": len(completed),
            "visitor_to_practice": ratio(len(practised), len(owners)),
            "visitors_with_completed_practice": len(successful),
            "attempts_per_practising_user": ratio(len(takes), len(practised)),
            "retry_share_of_attempts": ratio(
                len(takes) - len({a.series for a in takes}), len(takes)
            ),
            "day_7_return_among_retained_users": retention(7),
            "day_30_return_among_retained_users": retention(30),
            "median_processing_seconds": median(latencies) if latencies else None,
            "median_evaluated_take_cost_usd": median(costs) if costs else None,
            "costed_takes": len(costs),
            "flagged_feedback": sum(bool(a.complaint) for a in takes),
        }


if __name__ == "__main__":
    initialize()
    print(json.dumps(summary(), indent=2))
