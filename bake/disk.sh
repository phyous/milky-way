#!/bin/bash
set -euo pipefail
mkdir -p work public
${CXX:-g++} -O3 -ffast-math -std=c++17 -fopenmp bake/disk.cpp -o work/disk
work/disk | gzip -n -6 > work/disk.gz
mv work/disk.gz public/disk.gz
