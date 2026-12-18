# Security policy

Peephole shows live video from inside people's homes. Security reports are the top priority.

## Reporting a vulnerability

Please **do not open a public issue**. Use GitHub's private reporting instead:
[Report a vulnerability](https://github.com/CorreaJhow/peephole/security/advisories/new).

Include what you did, what you expected and what happened. A minimal reproduction against the test camera (`npm run camera-fake`) is ideal. Never send footage or addresses from a real home.

You should get a first answer within 7 days.

## Supported versions

Only the latest commit on `main` is supported while the project is pre-1.0.

## In scope

- Anyone other than the logged-in owner seeing video, the camera URL or credentials
- Reaching Peephole or go2rtc from outside `127.0.0.1`, Tailscale or (when enabled) the LAN
- Bypassing login, the Host/Origin allowlist or the session cookie
- Anything that opens a port on the router or announces the service on the network (UPnP, mDNS, SSDP)
