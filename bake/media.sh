#!/usr/bin/env bash
# Reprocess a completed capture without starting Chrome again.
#   bash bake/media.sh            work/orbit.h264 -> both films and media/orbit.gif
#   bash bake/media.sh --test     work/orbit-test.h264 -> work/milky-way-test.mp4 + work/orbit-test.gif
#   bash bake/media.sh --preview  rebuild only the GIF from public/milky-way-1080.mp4
set -euo pipefail
cd "$(dirname "$0")/.."
mode=${1:-full}
case "$mode" in
  full|--preview|--test) ;;
  *) echo 'Usage: bash bake/media.sh [--test|--preview]' >&2; exit 2 ;;
esac
mkdir -p work
tmp=$(mktemp -d work/media.XXXXXXXX)
trap 'rm -rf "$tmp"' EXIT
bytes() { wc -c < "$1" | tr -d ' '; }
encode() { ffmpeg -hide_banner -nostdin -loglevel error -y "$@"; }
check_film() {
  local actual
  actual=$(ffprobe -v error -show_entries stream=codec_name,width,height,avg_frame_rate,nb_frames -of csv=p=0 "$1")
  if [[ "$actual" != "h264,$2,$2,60/1,$3" ]]; then
    echo "Unexpected stream in $1: $actual" >&2
    exit 1
  fi
}
publish() {
  mv -f "$1" "$2"
  echo "$2 ($(bytes "$2") bytes)"
}
master=$tmp/main.mp4
mobile=$tmp/mobile.mp4
raw=work/orbit.h264
if [[ "$mode" == --preview ]]; then
  mobile=public/milky-way-1080.mp4
else
  if [[ "$mode" == --test ]]; then raw=work/orbit-test.h264; fi
  encode -r 60 -i "$raw" -an -c:v copy -movflags +faststart -metadata title='Milky Way' "$master"
  if [[ "$mode" == --test ]]; then
    check_film "$master" 720 180
    mobile=$master
  else
    # Hardware encoders can overshoot the requested bitrate on dense star fields.
    cap=$((96 * 1024 * 1024))
    if (( $(bytes "$master") >= cap )); then
      echo 'Applying a capped software encode for the full-resolution file.'
      encode -i "$master" -an -c:v libx264 -preset fast -crf 17 -pix_fmt yuv420p \
        -maxrate 29M -bufsize 15M -movflags +faststart "$tmp/capped.mp4"
      mv "$tmp/capped.mp4" "$master"
    fi
    if (( $(bytes "$master") >= cap )); then echo 'Master exceeds 96 MiB' >&2; exit 1; fi
    check_film "$master" 2160 1440
    encode -i "$master" -an -vf 'scale=1080:1080:flags=lanczos' -c:v libx264 -preset medium \
      -crf 20 -maxrate 5200k -bufsize 9000k -pix_fmt yuv420p -movflags +faststart "$mobile"
    check_film "$mobile" 1080 1440
  fi
fi

# Keep the entire orbit. Use a stable global palette and an integer number of
# centiseconds per frame. Reduce dithering before trading away time or detail.
preview() {
  local width=$1 rate=$2 colors=$3 dither=$4 gif=$tmp/orbit.gif
  echo "Building preview at ${width}px, ${rate} fps, ${colors} colors"
  encode -i "$mobile" -filter_complex \
    "fps=$rate,scale=$width:$width:flags=lanczos,split[frames][sample];[sample]palettegen=max_colors=$colors[palette];[frames][palette]paletteuse=dither=$dither:diff_mode=rectangle" \
    -loop 0 -an "$gif" || return 1
  if (( $(bytes "$gif") < 10000000 )); then return 0; fi
  if command -v gifsicle >/dev/null && gifsicle -O2 --lossy=55 "$gif" -o "$tmp/small.gif" && \
       (( $(bytes "$tmp/small.gif") < 10000000 )); then
    mv "$tmp/small.gif" "$gif"
    return 0
  fi
  return 1
}
if [[ "$mode" == --test ]]; then
  preview 420 10 192 'bayer:bayer_scale=4'
  publish "$master" work/milky-way-test.mp4
  publish "$tmp/orbit.gif" work/orbit-test.gif
else
  preview 420 25/2 192 'bayer:bayer_scale=4' || preview 420 25/2 128 none || \
    preview 420 10 96 none || preview 384 25/3 80 none || preview 320 25/4 48 none || \
    { echo 'Could not produce a preview under 10 MB' >&2; exit 1; }
  if [[ "$mode" == full ]]; then
    publish "$master" public/milky-way.mp4
    publish "$mobile" public/milky-way-1080.mp4
  fi
  mkdir -p media
  publish "$tmp/orbit.gif" media/orbit.gif
fi
