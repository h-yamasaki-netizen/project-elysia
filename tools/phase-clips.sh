#!/bin/sh
# Input is a 100ms simulation series, shown at 0.5x, without interpolation.
set -eu
cd "$(dirname "$0")/../docs/phase-d"
for action in cross eclipse; do
 ffmpeg -threads 2 -loglevel error -y -framerate 5 -i "before/${action}%02d.jpg" -framerate 5 -i "after/${action}%02d.jpg" -filter_complex "[0:v][1:v]hstack,pad=1792:570:0:66:color=0x0d1b34,drawtext=font=Sans:text='BEFORE    /    PHASE C':fontsize=25:fontcolor=white:x=32:y=20,drawtext=font=Sans:text='AFTER    /    PHASE D':fontsize=25:fontcolor=0x94e3f6:x=928:y=20,drawtext=font=Sans:text='PROJECT ELYSIA    •    0.5x':fontsize=22:fontcolor=0xf7dd9e:x=1420:y=23,fps=30,format=yuv420p" -threads 2 -c:v libx264 -crf 18 -movflags +faststart "${action}.mp4"
done
