#!/bin/bash
# encode.sh <master.mp4> <name> <size WxH> <out folder> [extra seconds held on the last frame]
# Blends the last 0.6 s into the first 0.6 s so the loop has no jump, and writes
# <name>.mp4 (H.264), <name>.webm (AV1) and <name>.jpg (the first frame).
set -euo pipefail
in=$1; name=$2; size=${3/x/:}; out=$4; hold=${5:-0}; fade=0.6
len=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$in" | awk -v h="$hold" '{print $1+h}')
mkdir -p "$out"; loop=$(mktemp -d)/loop.mkv
# The master is untagged and was made with ffmpeg's default BT.601 matrix.
nice -n 5 ffmpeg -v error -y -i "$in" -filter_complex "
 [0:v]tpad=stop_mode=clone:stop_duration=$hold,scale=$size:flags=lanczos:in_color_matrix=bt601:out_color_matrix=bt709:out_range=tv,format=yuv420p,split[a][b];
 [a]trim=start=$fade,setpts=PTS-STARTPTS,settb=1/30,fps=30[body];
 [b]trim=end=$fade,setpts=PTS-STARTPTS,settb=1/30,fps=30[head];
 [body][head]xfade=transition=fade:duration=$fade:offset=$(awk -v l="$len" -v f=$fade 'BEGIN{print l-2*f}'),format=yuv420p[v]" \
 -map '[v]' -c:v libx264 -preset veryfast -qp 4 "$loop" </dev/null
tags="-color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv"
nice -n 5 ffmpeg -v error -y -i "$loop" -c:v libx264 -preset slow -crf 26 -profile:v high -g 150 $tags -movflags +faststart -an "$out/$name.mp4" </dev/null &
SVT_LOG=1 nice -n 5 ffmpeg -v error -y -i "$loop" -c:v libsvtav1 -preset 4 -crf 43 -g 150 $tags -an "$out/$name.webm" </dev/null & wait
ffmpeg -v error -y -i "$loop" -frames:v 1 -vf scale=in_color_matrix=bt709:in_range=tv:out_color_matrix=bt601:out_range=pc,format=yuvj420p -q:v 4 "$out/$name.jpg" </dev/null
rm -r "$(dirname "$loop")"
ls -l "$out/$name".* | awk '{print $5, $NF}'
