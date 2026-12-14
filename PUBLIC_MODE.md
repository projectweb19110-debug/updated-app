# Public mode

Settings -> Public mode (needs a password first).

When ON:
- Server keeps running even without Wi-Fi (mobile data works).
- A password is mandatory; without one every request gets 403.
- The real visitor IP is read from CF-Connecting-IP / X-Forwarded-For, but only when the
  request comes from this phone itself (a tunnel). IP approval then works per visitor.
- CORS is disabled.

Get a public link (Termux):
    pkg install cloudflared
    cloudflared tunnel --url http://localhost:8000
Share the https://....trycloudflare.com link.
