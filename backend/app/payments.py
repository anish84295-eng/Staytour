"""Payment providers.

Only the "test" provider exists for now: it never touches real money and needs no account.
A real provider (Razorpay) can be added later by writing one more class with the same
`charge` method and listing it in PROVIDERS.
"""
import uuid
from dataclasses import dataclass


@dataclass
class ChargeResult:
    ok: bool
    ref: str | None = None
    message: str = ""


# Test cards, like the ones payment companies publish for developers.
TEST_CARDS = {
    "4242424242424242": (True, "Payment successful."),
    "4000000000000002": (False, "Your card was declined."),
    "4000000000009995": (False, "Your card has insufficient funds."),
}


class TestProvider:
    name = "test"

    def charge(self, card_number: str, amount: int, currency: str) -> ChargeResult:
        ok, message = TEST_CARDS.get(
            card_number, (False, "Unknown test card. Use 4242 4242 4242 4242 for a successful payment.")
        )
        return ChargeResult(ok=ok, ref=f"test_{uuid.uuid4().hex[:20]}" if ok else None, message=message)


PROVIDERS = {"test": TestProvider()}
