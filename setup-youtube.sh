#!/bin/sh
set -eu
python3 -m venv .yt-venv
.yt-venv/bin/python -m pip install --upgrade yt-dlp
