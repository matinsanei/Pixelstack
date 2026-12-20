#!/usr/bin/env python3
"""Turn a pytest JUnit report into a short parity summary.

Usage:
    uv run --no-sync pytest ... --junitxml=/tmp/parity.xml
    python3 saleor-rust/tests/parity_harness/summarize.py /tmp/parity.xml
"""

import collections
import sys
import xml.etree.ElementTree as ET

path = sys.argv[1] if len(sys.argv) > 1 else "/tmp/parity.xml"
root = ET.parse(path).getroot()
suites = [root] if root.tag == "testsuite" else list(root)

counts = collections.Counter()
skip_reasons = collections.Counter()
failures = []

for suite in suites:
    for case in suite.iter("testcase"):
        name = f"{case.get('classname')}::{case.get('name')}"
        bad = None
        for child in case:
            tag = child.tag
            if tag in ("failure", "error"):
                counts["failed"] += 1
                bad = (child.get("message") or "").strip().splitlines()[:1]
                failures.append((name, tag, bad[0] if bad else ""))
                break
            if tag == "skipped":
                counts["skipped"] += 1
                skip_reasons[(child.get("message") or "").strip()] += 1
                break
        else:
            counts["passed"] += 1

print(f"passed={counts['passed']} failed={counts['failed']} skipped={counts['skipped']}")
print("\nSkip reasons:")
for reason, n in skip_reasons.most_common():
    print(f"  {n:4d}  {reason}")
if failures:
    print("\nFailures:")
    for name, tag, message in failures:
        print(f"  [{tag}] {name}\n      {message[:200]}")
