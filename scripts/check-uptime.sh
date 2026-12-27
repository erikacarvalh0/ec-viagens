#!/usr/bin/env bash
# Probes the health check. After three consecutive failures it opens an issue
# (one at a time); once the site answers again it closes that issue.
# Needs HEALTH_URL and an authenticated gh. See .github/workflows/uptime.yml.
set -euo pipefail

TITLE="Production is not responding"
INTERVAL="${PROBE_INTERVAL_SECONDS:-60}"

healthy=false
code=""
for attempt in 1 2 3; do
  code=$(curl -sS -o /dev/null -m 20 -w '%{http_code}' "$HEALTH_URL" || true)
  echo "Attempt ${attempt}: HTTP ${code}"
  if [[ "$code" == "200" ]]; then healthy=true; break; fi
  if [[ "$attempt" != 3 ]]; then sleep "$INTERVAL"; fi
done

issue=$(gh issue list --state open --author "app/github-actions" --limit 100 --json number,title \
  --jq "map(select(.title == \"${TITLE}\"))[0].number // empty")

if [[ "$healthy" == true ]]; then
  if [[ -n "$issue" ]]; then
    gh issue close "$issue" --comment "The health check answers 200 again."
  fi
elif [[ -z "$issue" ]]; then
  gh issue create --title "$TITLE" --body "\`${HEALTH_URL}\` failed three probes in a row (last status: ${code}; 000 means no answer). Follow \"Incident response and rollback\" in docs/production-release-runbook.md. This issue closes by itself when the site recovers."
fi
