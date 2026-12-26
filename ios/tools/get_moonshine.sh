#!/bin/bash
# Moonshine's speech library for GymDay's own voice model (moonshine-swift 0.1.6, MIT Licence, ONNX Runtime inside): about 70 MB, so it is
# downloaded here instead of being kept in the repository. The checksum is the one in moonshine-swift's own Package.swift.
set -euo pipefail
cd "$(dirname "$0")/.."
Z=$(mktemp -d)/moonshine.zip
curl -fsSL -o "$Z" https://github.com/moonshine-ai/moonshine-swift/releases/download/v0.1.6/Moonshine.xcframework.zip
echo "ab5adaf75d328eb87db72bc87efb8cf84c7d5220f1c8ed8819a9a85edf3efc33  $Z" | shasum -a 256 -c -
rm -rf Vendor && mkdir Vendor && unzip -q "$Z" -d Vendor
test -f Vendor/Moonshine.xcframework/Info.plist && echo "Vendor/Moonshine.xcframework is ready"
