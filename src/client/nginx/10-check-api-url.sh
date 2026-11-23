#!/bin/sh
# Runs before nginx starts (the image runs /docker-entrypoint.d/*.sh in order).
# API_URL goes into nginx.conf and into /config.json, and BLOB_ORIGIN into nginx.conf (the img-src and connect-src of the CSP), so only a
# bare origin is accepted: no quote, space, path or query that could break the config or the JSON.
# The image does not filter which variables it replaces: an unset one would stay a literal ${...} in the config, hence the checks.
set -eu

if [ -z "${API_URL:-}" ]; then
  echo "API_URL is not set. Set it to the API origin, for example https://api.example.com" >&2
  exit 1
fi

if ! printf '%s' "$API_URL" | grep -Eq '^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?$'; then
  echo "API_URL must be an https origin without a path, for example https://api.example.com" >&2
  exit 1
fi

if [ -z "${BLOB_ORIGIN:-}" ]; then
  echo "BLOB_ORIGIN is not set. Set it to the origin of the file storage, for example https://account.blob.core.windows.net" >&2
  exit 1
fi

if ! printf '%s' "$BLOB_ORIGIN" | grep -Eq '^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?$'; then
  echo "BLOB_ORIGIN must be an https origin without a path, for example https://account.blob.core.windows.net" >&2
  exit 1
fi

if ! printf '%s' "${HSTS_MAX_AGE:-}" | grep -Eq '^[0-9]+$'; then
  echo "HSTS_MAX_AGE must be a number of seconds, for example 300" >&2
  exit 1
fi
