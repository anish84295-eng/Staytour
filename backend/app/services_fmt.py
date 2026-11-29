from datetime import date


def money(amount: int, currency: str) -> str:
    return f"{currency} {amount:,}"


def short_range(a: date, b: date) -> str:
    return f"{a.day} {a.strftime('%b')} to {b.day} {b.strftime('%b')}"
