#!/usr/bin/env python3
"""
ClaimX Production Smoke Tests
Run after every deployment to verify the application is serving traffic correctly.
"""
import argparse
import sys
import time
import httpx


def test_health(client: httpx.Client, base_url: str):
    """Backend health endpoint must return 200 with status ok."""
    r = client.get(f"{base_url}/api/v1/health", timeout=10)
    assert r.status_code == 200, f"Health check failed: {r.status_code}"
    data = r.json()
    assert data.get("status") == "ok", f"Unexpected health response: {data}"
    print(f"  ✓ Health check passed: {data}")


def test_frontend_loads(client: httpx.Client, base_url: str):
    """Frontend must serve HTML with ClaimX content."""
    r = client.get(base_url, timeout=10, follow_redirects=True)
    assert r.status_code == 200, f"Frontend load failed: {r.status_code}"
    assert "ClaimX" in r.text or "claimx" in r.text.lower(), "ClaimX not found in HTML"
    print("  ✓ Frontend loaded successfully")


def test_api_login_returns_401_for_bad_creds(client: httpx.Client, base_url: str):
    """Auth endpoint must reject invalid credentials with 401."""
    r = client.post(
        f"{base_url}/api/v1/auth/login",
        data={"username": "notauser@test.com", "password": "wrongpassword"},
        timeout=10,
    )
    assert r.status_code in [401, 422], f"Expected 401/422 for bad creds, got: {r.status_code}"
    print("  ✓ Auth endpoint correctly rejects invalid credentials")


def test_api_protected_endpoint_returns_401(client: httpx.Client, base_url: str):
    """Protected endpoints must return 401 without a token."""
    r = client.get(f"{base_url}/api/v1/claims", timeout=10)
    assert r.status_code == 401, f"Expected 401 for unauthorized access, got: {r.status_code}"
    print("  ✓ Protected endpoint correctly returns 401")


def test_response_headers(client: httpx.Client, base_url: str):
    """Security headers must be present."""
    r = client.get(base_url, timeout=10, follow_redirects=True)
    required_headers = [
        "x-content-type-options",
        "x-frame-options",
        "strict-transport-security",
    ]
    missing = [h for h in required_headers if h not in r.headers]
    assert not missing, f"Missing security headers: {missing}"
    print(f"  ✓ Security headers present: {required_headers}")


def run_with_retry(fn, client, base_url, retries=3, delay=5):
    """Retry a test function on failure."""
    for attempt in range(1, retries + 1):
        try:
            fn(client, base_url)
            return
        except Exception as e:
            if attempt == retries:
                raise
            print(f"  ⚠ Attempt {attempt}/{retries} failed: {e}. Retrying in {delay}s...")
            time.sleep(delay)


def main():
    parser = argparse.ArgumentParser(description="ClaimX Smoke Tests")
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--timeout", type=int, default=30)
    parser.add_argument("--retries", type=int, default=3)
    args = parser.parse_args()

    base_url = args.base_url.rstrip("/")
    print(f"\nRunning ClaimX smoke tests against: {base_url}\n")

    tests = [
        test_health,
        test_frontend_loads,
        test_api_login_returns_401_for_bad_creds,
        test_api_protected_endpoint_returns_401,
        test_response_headers,
    ]

    failed = []
    with httpx.Client(verify=False) as client:
        for test in tests:
            print(f"Running: {test.__name__}")
            try:
                run_with_retry(test, client, base_url, retries=args.retries)
            except Exception as e:
                print(f"  ✗ FAILED: {e}")
                failed.append(test.__name__)

    print(f"\n{'='*50}")
    if failed:
        print(f"FAILED: {len(failed)}/{len(tests)} tests")
        for f in failed:
            print(f"  - {f}")
        sys.exit(1)
    else:
        print(f"ALL {len(tests)} smoke tests PASSED")
        sys.exit(0)


if __name__ == "__main__":
    main()
