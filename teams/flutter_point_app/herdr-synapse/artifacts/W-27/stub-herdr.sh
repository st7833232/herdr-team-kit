#!/bin/bash
# stub herdr：只動假 HOME
case "$1 $2" in
  "plugin list") [ -n "$STUB_LISTED" ] && echo "- herdr-synapse 1.0"; exit 0 ;;
  "plugin install")
    [ "$STUB_FAIL" = plugin-install ] && { echo "stub: install error" >&2; exit 3; }
    [ "$STUB_FAIL" = nodir ] && exit 0
    d="$HOME/.config/herdr/plugins/github/herdr-synapse-stub/bin"; mkdir -p "$d"
    cp "$(dirname "$0")/herdr-synapse.stub" "$d/herdr-synapse"; exit 0 ;;
  "integration install") [ "$STUB_FAIL" = integration ] && { echo "stub: integration error" >&2; exit 4; }; echo "stub integration $3"; exit 0 ;;
  "plugin link") exit 0 ;;
esac
echo "stub herdr: unexpected $*" >&2; exit 9
