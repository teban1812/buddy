#!/usr/bin/env bash
# Copies the shared fixture project (a bakery's online orders, in Spanish) into the case's empty working folder.
set -euo pipefail
cp -R "$(dirname "$0")/../fixture/." .
