#!/usr/bin/env bash
set -euo pipefail
mkdir -p web/vendor
cd web/vendor
get(){ curl --fail --location --retry 4 --retry-delay 2 "$1" -o "$2"; test -s "$2"; }
get https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js pdf.min.js
get https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js pdf.worker.min.js
get https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js jspdf.umd.min.js
get https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js pdf-lib.min.js
get https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js tesseract.min.js
get https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js worker.min.js
get https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core.wasm.js tesseract-core.wasm.js
get https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core.wasm tesseract-core.wasm
for lang in eng hin mar; do
  get "https://tessdata.projectnaptha.com/4.0.0_fast/${lang}.traineddata.gz" "${lang}.traineddata.gz"
  gzip -t "${lang}.traineddata.gz"
done
