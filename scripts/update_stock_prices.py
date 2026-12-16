"""Market-price refresh is intentionally disabled.

HealthyMoney has no confirmed licence to republish exchange prices on its public
website. Do not fetch prices from consumer quote pages or personal-use APIs.
"""
from pathlib import Path


def main(data_path=None):
    raise RuntimeError(
        "Stock-price refresh is disabled until written public-display and "
        "redistribution rights are confirmed."
    )


if __name__ == "__main__":
    import sys
    print(
        "Disabled: no public market-data redistribution rights are configured.",
        file=sys.stderr,
    )
    sys.exit(2)
