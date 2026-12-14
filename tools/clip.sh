#!/bin/sh
# Source: 12 fps game frames. Display at 1/4 speed without interpolation.
set -eu
cd "$(dirname "$0")/../docs/screenshots"
ffmpeg -loglevel error -y -framerate 3 -i before/side%02d.jpg -framerate 3 -i after/side%02d.jpg -filter_complex "[0:v][1:v]hstack,pad=1920:608:0:68:color=0x101e35,drawtext=font=Sans:text='BEFORE     /     v0.2.0':fontsize=26:fontcolor=white:x=40:y=20,drawtext=font=Sans:text='AFTER     /     v0.5.2':fontsize=26:fontcolor=0x97ebff:x=1000:y=20,drawtext=font=Sans:text='PROJECT ELYSIA    •    0.25x':fontsize=23:fontcolor=0xffdd99:x=1510:y=22,fps=24,format=yuv420p" -threads 2 -c:v libx264 -crf 17 -movflags +faststart comparison.mp4
