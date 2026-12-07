#!/bin/sh
set -eu
mkdir -p dist/pilot dist/migration/vendor
cp pilot/index.html pilot/style.css pilot/app.js dist/pilot/
cp migration/integrated.js migration/analysis.js dist/migration/
for name in barraca-diarias barraca-legacy barraca-business estoque-legacy estoque-fifo; do cp "migration/vendor/$name.js" dist/migration/vendor/; done
printf '/ /pilot/ 302\n' > dist/_redirects
