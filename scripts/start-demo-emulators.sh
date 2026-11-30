#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

firebase_bin=$(command -v "${UNIQBOOK_FIREBASE_BIN:-firebase}") ||
  { echo "Install Firebase CLI or set UNIQBOOK_FIREBASE_BIN to its executable." >&2; exit 1; }
bind_host=${UNIQBOOK_DEMO_BIND_HOST:-127.0.0.1}
case "$bind_host" in
  127.0.0.1|0.0.0.0) ;;
  *) echo "Set the demo bind host to loopback or 0.0.0.0." >&2; exit 1 ;;
esac

for port in 4401 4501 5101 8187 9199 9399; do
  if lsof -tiTCP:"$port" -sTCP:LISTEN >/dev/null; then
    echo "Demo port $port is already in use. Leave the existing process running and check which stack owns it." >&2
    exit 1
  fi
done

npm --prefix functions run build
demo_dir=$(mktemp -d "${TMPDIR:-/tmp}/uniqbook-demo.XXXXXXXX")
mkdir "$demo_dir/functions" "$demo_dir/cli-config"
cp firestore.rules firestore.indexes.json "$demo_dir/"
cp functions/package.json "$demo_dir/functions/"
cp -R functions/lib "$demo_dir/functions/lib"
ln -s "$PWD/functions/node_modules" "$demo_dir/functions/node_modules"
# The CLI otherwise attempts a Secret Manager lookup. This is a dummy in the isolated workspace.
printf 'RESEND_API_KEY=demo-placeholder\n' > "$demo_dir/functions/.secret.local"
printf '%s\n' 'RESEND_FROM_EMAIL=no-reply@example.invalid' 'EMAIL_DELIVERY_DRY_RUN=true' > "$demo_dir/functions/.env.demo-uniqbook"
node - "$demo_dir" "$bind_host" <<'NODE'
const fs = require('node:fs');
const [dir, host] = process.argv.slice(2);
const config = require('./firebase.json');
config.emulators = {
  auth: { host, port: 9199 },
  firestore: { host, port: 8187 },
  functions: { host, port: 5101 },
  eventarc: { host: '127.0.0.1', port: 9399 },
  hub: { host: '127.0.0.1', port: 4401 },
  logging: { host: '127.0.0.1', port: 4501 },
  ui: { enabled: false },
};
fs.writeFileSync(dir + '/firebase.json', JSON.stringify(config));
NODE

cd "$demo_dir"
echo "Starting demo-uniqbook. Use the seed command in another terminal to check readiness."
env -u FIREBASE_TOKEN -u GOOGLE_APPLICATION_CREDENTIALS -u GOOGLE_CLOUD_PROJECT -u GCLOUD_PROJECT \
  CI=1 XDG_CONFIG_HOME="$demo_dir/cli-config" METADATA_SERVER_DETECTION=none \
  EMAIL_DELIVERY_DRY_RUN=true RESEND_FROM_EMAIL=notifications@example.invalid \
  "$firebase_bin" emulators:start --project demo-uniqbook --only auth,firestore,functions,eventarc \
  > "$demo_dir/emulators.log" 2>&1 || { echo "The isolated emulator stack exited with an error." >&2; exit 1; }
