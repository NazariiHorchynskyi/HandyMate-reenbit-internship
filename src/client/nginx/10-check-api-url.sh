#!/bin/sh
# Runs before nginx starts (the image runs /docker-entrypoint.d/*.sh in order).
# API_URL goes into nginx.conf and into /config.json, so only a bare origin is accepted:
# no quote, space, path or query that could break the config or the JSON.
set -eu

if [ -z "${API_URL:-}" ]; then
  echo "API_URL is not set. Set it to the API origin, for example https://api.example.com" >&2
  exit 1
fi

if ! printf '%s' "$API_URL" | grep -Eq '^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?$'; then
  echo "API_URL must be an https origin without a path, for example https://api.example.com" >&2
  exit 1
fi

if ! printf '%s' "${HSTS_MAX_AGE:-}" | grep -Eq '^[0-9]+$'; then
  echo "HSTS_MAX_AGE must be a number of seconds, for example 300" >&2
  exit 1
fi
