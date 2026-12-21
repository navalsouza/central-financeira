#!/bin/sh
set -eu
mkdir -p dist/pilot dist/migration/vendor
cp pilot/index.html pilot/style.css pilot/app.js pilot/config.js pilot/period-controls.js dist/pilot/
cp pilot/manifest.webmanifest pilot/pwa.js pilot/sw.js pilot/offline.html pilot/central-icon-192.png pilot/central-icon-512.png dist/pilot/
cp migration/integrated.js migration/stock-import.js migration/production-read.js migration/barraca-sheet.js migration/analysis.js migration/reconciliation.js migration/management.js migration/vault.js migration/drive-read.js migration/google-auth.js dist/migration/
for name in barraca-diarias barraca-legacy barraca-business estoque-legacy estoque-fifo; do cp "migration/vendor/$name.js" dist/migration/vendor/; done
printf '/ /pilot/ 302\n' > dist/_redirects
