#!/usr/bin/env bash
# Creates the labels the workflow uses. "Use this template" copies files but
# not labels, so run this once in each new repo: ./scripts/setup-labels.sh
set -euo pipefail
gh label create agent-ready         --color 0e8a16 --description "Complete enough for an agent to start" --force
gh label create needs-clarification --color d93f0b --description "Questions must be answered first"     --force
gh label create ui                  --color 5319e7 --description "Touches the UI; design reviewer runs"  --force
