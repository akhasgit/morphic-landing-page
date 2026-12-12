#!/usr/bin/env bash
# Encode the use-case carousel videos (src/config/useCases.ts) from ./assets into public/videos.
# Each video gets three widths, picked by viewport in the <video> <source media> list:
#   -960.mp4 (phones)  -1280.mp4 (tablets / small laptops)  -1920.mp4 (desktop)
# plus a poster JPG of the first frame. H.264, no audio, +faststart so playback starts early.
set -euo pipefail
cd "$(dirname "$0")/.."
out=public/videos
mkdir -p "$out"

encode() { # <source> <id>
  local src="$1" id="$2"
  for w in 960 1280 1920; do
    local crf=26; [ "$w" = 1920 ] && crf=27
    ffmpeg -v error -y -i "$src" -an -vf "fps=30,scale=${w}:-2:flags=lanczos,format=yuv420p" \
      -c:v libx264 -preset slow -crf "$crf" -profile:v high -movflags +faststart "$out/${id}-${w}.mp4"
  done
  ffmpeg -v error -y -i "$src" -frames:v 1 -vf "scale=1280:-2:flags=lanczos" -q:v 4 "$out/${id}.jpg"
}

encode "assets/Morphic Seat Map Video (2).mp4"     seat-map
encode "assets/Morphic YouTube Course Video.mp4"   video-course
encode "assets/Morphic Salesforce Video.mp4"       crm-copilot
encode "assets/Morphic Outlook Cards Video.mp4"    inbox-zero
