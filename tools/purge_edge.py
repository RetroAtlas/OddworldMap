#!/usr/bin/env python3
"""Purge the edge's copies of the site's code, as the last step of a deploy.

    CF_ZONE_ID=... CF_PURGE_TOKEN=... python3 tools/purge_edge.py

Asks Cloudflare to drop every .js and .css file the repo serves, each by its
URL on the host public/CNAME names, thirty a call, so that a visitor who
arrives after a deploy is handed none of the last one's files beside this
one's. Without the zone's id or the token in the environment it says so and
purges nothing. What it did goes to the job's summary where there is one,
and it exits non-zero where a call is refused.
"""
import http.client
import json
import os
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SERVED = "public/"
CODE = (".js", ".css")
BATCH = 30                  # the URLs the API takes in one call
API = "https://api.cloudflare.com/client/v4/zones/{zone}/purge_cache"


def urls(host, tracked):
    """the URL of each file of code among a repo's tracked files, as a visitor asks for it"""
    return [f"https://{host}/{path[len(SERVED):]}" for path in sorted(tracked)
            if path.startswith(SERVED) and path.endswith(CODE)]


def batches(items, size=BATCH):
    return [items[at:at + size] for at in range(0, len(items), size)]


def post(url, token, files):
    """(whether the API says it purged the files, what it answered)"""
    asked = urllib.request.Request(url, data=json.dumps({"files": files}).encode(), method="POST", headers={
        "Authorization": f"Bearer {token}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(asked, timeout=30) as answer:
            said = answer.read().decode(errors="replace")
    except urllib.error.HTTPError as refused:
        return False, f"{refused.code}: {refused.read().decode(errors='replace')}"
    except urllib.error.URLError as failed:
        return False, str(failed.reason)
    except (OSError, http.client.HTTPException) as failed:
        return False, f"{type(failed).__name__}: {failed}"
    try:
        return json.loads(said).get("success") is True, said
    except (ValueError, AttributeError):
        return False, said


def purge(zone, token, listed, post=post):
    """[(the URLs of a call, whether it purged them, what the API answered)] of every call, each made whatever
    the last one answered"""
    return [(files, *post(API.format(zone=zone), token, files)) for files in batches(listed)]


def tracked():
    return subprocess.run(["git", "-C", str(ROOT), "ls-files", SERVED], stdout=subprocess.PIPE, text=True,
                          check=True).stdout.splitlines()


def main(env=None, tracked=tracked, post=post):
    env = os.environ if env is None else env
    lines, status = [], 0
    zone, token = env.get("CF_ZONE_ID"), env.get("CF_PURGE_TOKEN")
    if not (zone and token):
        lines.append("The edge was not purged: CF_ZONE_ID and CF_PURGE_TOKEN are not both set.")
    else:
        listed = urls((ROOT / "public" / "CNAME").read_text().strip(), tracked())
        calls = purge(zone, token, listed, post)
        purged = sum(len(files) for files, ok, _ in calls if ok)
        lines.append(f"Purged {purged} of {len(listed)} files of code from the edge, in {len(calls)} calls.")
        for at, (files, ok, said) in enumerate(calls, 1):
            lines.append(f"- call {at}, {len(files)} files: {'purged' if ok else 'refused: ' + said.strip()}")
        status = 0 if purged == len(listed) else 1
    print("\n".join(lines))
    if env.get("GITHUB_STEP_SUMMARY"):
        with open(env["GITHUB_STEP_SUMMARY"], "a") as summary:
            summary.write("\n".join(lines) + "\n")
    return status


if __name__ == "__main__":
    sys.exit(main())
