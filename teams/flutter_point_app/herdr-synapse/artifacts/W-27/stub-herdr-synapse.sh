#!/bin/bash
case "$1" in
  install-cli) [ "$STUB_FAIL" = install-cli ] && { echo "stub: install-cli error" >&2; exit 5; }; cp "$0" "$4/herdr-synapse"; exit 0 ;;
  hooks) [ "$STUB_FAIL" = hooks ] && { echo "stub: hooks error" >&2; exit 6; }; echo "stub hooks $3"; exit 0 ;;
esac
exit 0
