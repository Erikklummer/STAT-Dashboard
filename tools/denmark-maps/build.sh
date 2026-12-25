#!/usr/bin/env bash
# Rebuilds every Denmark map. Run it in an empty work folder (about 6 GB):
#   mkdir work && cd work && bash ../tools/denmark-maps/build.sh
# See README.md in this folder for the sources and what each step makes.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
cp "$HERE"/*.py .   # the steps read each other and their data from the work folder
mkdir -p raw cache dk out era pop
[ -f kommuner.geojson ] || { echo "Put kommuner.geojson (the 98 municipalities) here first"; exit 1; }

# 1. Download Denmark from Overture Maps (public bucket, no key)
python3 get.py base infrastructure id,bbox,geometry,subtype,class,names,source_tags,height &
python3 get.py base land           id,bbox,geometry,subtype,class,names,source_tags,elevation &
python3 get.py base land_use       id,bbox,geometry,subtype,class,names,source_tags &
python3 get.py base water          id,bbox,geometry,subtype,class,names,source_tags &
wait
python3 get.py places place id,geometry,bbox,names,basic_category,taxonomy,confidence,brand,sources,operating_status &
python3 get.py divisions division id,geometry,bbox,country,subtype,class,names,population &
python3 get.py transportation segment id,geometry,subtype,class,names,routes,rail_flags,bbox,road_flags,road_surface,speed_limits &
wait
python3 get.py addresses address bbox,postcode,number,street,postal_city &
python3 get.py buildings building id,bbox,subtype,class,height,num_floors,names &
wait

# 2. The outline of Denmark, and the lists the other steps share
[ -d node ] || npm install --prefix node mapshaper
python3 mkmuni.py && python3 mkbase.py
python3 c1.py & python3 c6s.py & python3 dem.py & python3 era.py & wait

# 3. The maps (c5 and c7 read what earlier steps made)
python3 c2a.py & python3 c2b.py & wait
python3 c3.py & python3 c4.py & python3 c5.py & python3 c6a.py & python3 c6b.py & python3 c8.py & wait
python3 c7.py

# 4. People: Eurostat's list of municipalities (two files, see README)
if [ -f pop/lau25.xlsx ] && [ -f pop/lau20.xlsx ]; then
  python3 readlau.py pop/lau25.xlsx && python3 readlau.py pop/lau20.xlsx && python3 people.py && python3 c9.py
fi

# 5. Write js/data/denmark
python3 "$HERE/assemble.py"
