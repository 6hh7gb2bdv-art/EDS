#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:8787}"
VIDEO="${1:?Usage: ./benchmark.sh /path/to/source.mp4 [external-audio.m4a]}"
AUDIO="${2:-}"
JOB="phase4bench-$(date +%s)-$RANDOM"
OUT_DIR="${OUT_DIR:-./benchmark-results}"
CROP_X="${CROP_X:-0.5}"
mkdir -p "$OUT_DIR"

case "${VIDEO,,}" in *.mov) VIDEO_TYPE="video/quicktime" ;; *.m4v) VIDEO_TYPE="video/x-m4v" ;; *) VIDEO_TYPE="video/mp4" ;; esac
curl --fail --silent --show-error -X POST -H "Content-Type: $VIDEO_TYPE" --data-binary "@$VIDEO" "$BASE_URL/jobs/$JOB/video" >/dev/null
if [[ -n "$AUDIO" ]]; then
  case "${AUDIO,,}" in *.mp3) AUDIO_TYPE="audio/mpeg" ;; *.wav) AUDIO_TYPE="audio/wav" ;; *.aac) AUDIO_TYPE="audio/aac" ;; *) AUDIO_TYPE="audio/mp4" ;; esac
  curl --fail --silent --show-error -X POST -H "Content-Type: $AUDIO_TYPE" --data-binary "@$AUDIO" "$BASE_URL/jobs/$JOB/audio" >/dev/null
fi

printf 'duration_s,render_ms,input_bytes,output_bytes,source_codec,output_codec,output_duration_ms,process_rss_after_render_bytes\n' > "$OUT_DIR/results.csv"
for duration in 10 15 30 60; do
  headers="$OUT_DIR/${duration}s.headers"
  output="$OUT_DIR/${duration}s.mp4"
  mode="preserve"
  [[ -n "$AUDIO" ]] && mode="replace"
  status=$(curl --silent --show-error --output "$output" --dump-header "$headers" --write-out '%{http_code}' \
    -X POST "$BASE_URL/jobs/$JOB/render?startMs=0&durationMs=$((duration * 1000))&audioMode=$mode&text=EDS%20BENCHMARK&cropX=$CROP_X")
  if [[ "$status" != "200" ]]; then cat "$output" 2>/dev/null || true; echo "Render failed ($status)" >&2; exit 1; fi
  value() { awk -v key="$1" 'BEGIN{IGNORECASE=1} $1==key":" {gsub("\\r", "", $2); print $2}' "$headers"; }
  render_ms=$(value x-render-time-ms)
  input_bytes=$(value x-input-bytes)
  output_bytes=$(value x-output-bytes)
  source_codec=$(value x-source-video-codec)
  output_codec=$(value x-output-video-codec)
  output_duration_ms=$(value x-output-duration-ms)
  rss_bytes=$(value x-process-rss-after-render-bytes)
  printf '%s,%s,%s,%s,%s,%s,%s,%s\n' "$duration" "$render_ms" "$input_bytes" "$output_bytes" "$source_codec" "$output_codec" "$output_duration_ms" "$rss_bytes" >> "$OUT_DIR/results.csv"
  ffprobe -v error -show_entries format=duration -show_entries stream=codec_name,codec_type,width,height -of json "$output" > "$OUT_DIR/${duration}s.probe.json"
done
curl --silent --show-error -X DELETE "$BASE_URL/jobs/$JOB" >/dev/null || true
cat "$OUT_DIR/results.csv"
