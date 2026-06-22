from datetime import datetime
import random
import string


def generate_claim_number() -> str:
    """Generates a unique claim number: CLM-YYYYMMDD-XXXX"""
    date_part = datetime.utcnow().strftime("%Y%m%d")
    suffix = "".join(random.choices(string.ascii_uppercase + string.digits, k=6))
    return f"CLM-{date_part}-{suffix}"
