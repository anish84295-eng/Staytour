"""Payment providers.

Two ways to pay:
- "test": fake cards, never touches money, needs no account.
- Razorpay (Orders + Checkout): the website opens Razorpay's own payment window, so card details
  never reach our server. We create the order, and later check Razorpay's signature to be sure the
  payment is real. Only works when RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are set (use test keys).
"""
import hashlib
import hmac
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


class RazorpayError(Exception):
    pass


class Razorpay:
    API = "https://api.razorpay.com/v1"
    CURRENCY = "INR"  # other currencies need to be switched on in the Razorpay account

    def __init__(self, key_id: str, key_secret: str):
        self.key_id, self.key_secret = key_id, key_secret

    @property
    def enabled(self) -> bool:
        return bool(self.key_id and self.key_secret)

    def _call(self, path: str, body: dict) -> dict:
        import httpx

        try:
            r = httpx.post(f"{self.API}{path}", json=body, auth=(self.key_id, self.key_secret), timeout=20)
        except httpx.HTTPError as exc:
            raise RazorpayError("Could not reach Razorpay. Please try again.") from exc
        if r.status_code >= 400:
            raise RazorpayError("Razorpay refused the request.")
        return r.json()

    def create_order(self, amount_rupees: int, receipt: str) -> str:
        data = self._call("/orders", {"amount": amount_rupees * 100, "currency": self.CURRENCY, "receipt": receipt})
        return data["id"]

    def signature_ok(self, order_id: str, payment_id: str, signature: str) -> bool:
        expected = hmac.new(self.key_secret.encode(), f"{order_id}|{payment_id}".encode(), hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, signature)

    def refund(self, payment_id: str, amount_rupees: int) -> None:
        self._call(f"/payments/{payment_id}/refund", {"amount": amount_rupees * 100})


def razorpay() -> Razorpay:
    from app.config import settings

    return Razorpay(settings.razorpay_key_id, settings.razorpay_key_secret)
