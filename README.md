# Deutsche Bahn Visualization

A single-page dashboard for exploring delays at German stations over the last 12 months. It combines a binned station map, hourly playback, a linked delay pulse, a 24-hour clock and a train-type delay-frequency comparison. The browser receives compact JSON aggregates, never the source Parquet files.

## Run the App

Requirements: Node.js 20.19+, npm and Python 3.9+. From the repository root, install the pipeline and generate the data once:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -e "pipeline[test]"
.venv/bin/dbviz setup
```

Setup downloads source data and station coordinates, then generates all dashboard files locally. It may take several minutes and requires several GB of free disk space. Generated data is ignored by Git. Run it again to restore missing files or refresh station coordinates; cached summaries are reused.

Then start the app:

```sh
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173/#/map`. The Station map is the only page. Bare URLs and older bookmarked routes open the map. No backend is needed; map tiles and fonts require a network connection.

For deployment, run data setup before the frontend build and publish the generated files with the app; Git ignoring them does not make a deployed copy private.

## Dashboard

- **Appearance:** use the Light / Dark button beside DE / EN to switch themes. The initial theme follows your system preference; an explicit choice is saved in this browser. The dashboard controls and charts adapt, while the map keeps its light grey basemap and dark geographic outlines for readability. Switching preserves filters, selection, zoom and playback. The YlOrBr delay and percentage scales keep their existing colours and domains in both themes.
- **Binned map:** Tol YlOrBr represents mean delay on a fixed 0–20+ minute scale. Blue markers identify station locations. Below zoom 6.5, showing all 2,570 stations would overplot the 50 km bins, so only 20 curated long-distance transit hubs are shown, with name labels, as orientation landmarks. These are major ICE/IC hubs where long-distance lines meet. Where two hubs are close together, only one is kept so markers and labels stay readable. They are shown regardless of filters. From zoom 6.5 all mapped stations appear. The list is in `frontend/src/data/overviewHubs.ts`. Select a bin or station to inspect its details and update both linked charts.
- **Filters:** Search for a station or select one or more service codes; the eight shared rail groups include verified service aliases. Bus/replacement transport and unclassified labels remain separately selectable; all services includes both. The eight groups are prominent in the picker; **Advanced · individual service codes** contains code search, individual checkboxes and group membership details. See [grouping rules and label audit](docs/service-groups.md). Each calendar month combines that month across all available years. Click a month to start a selection, click additional months to add or remove them, and use **All months** to reset. Select a weekday to pool that weekday across the selected months. All three views update together.
- **Zoom-driven bins:** wheel/pinch zoom or the map’s +/− controls change the grid automatically: 50 km sides below zoom 6.5, 10 km from zoom 6.5 to below 9, and 2 km at zoom 9 and above. The active size is always shown above the map and in the legend. Clicking a bin, marker or station-list entry opens details without zooming.
- **Playback:** Play day loops through 00–23 at 0.5, 1, 2 or 4 hours per second. Map colours, hourly tooltips and detail counts update without resetting the camera. Changing the hour manually pauses playback; hiding the page also pauses it. The default hour is 12:00. There is one shared playback control; its hour state is visible in the map header, chart cursor and clock.
- **Hourly pulse:** the grey line shows the observation-weighted mean for the map selection. Hover shows only the hour range and delay, to one decimal place. Click, drag, or use arrow/Home/End keys to choose an hour. Missing observations break the line.
- **24-hour clock:** a circular view of the same selected hourly profile, sharing a switchable panel with the linear chart. Selecting a clock hour updates the map and reliability plot. Its adjacent readout shows the selected hour, delay and measured-stop count.

On desktop, the map occupies the left half of the visualization area. The hourly pulse and 24-hour clock share one panel at the upper right; use the compact Clock or Line button to switch to the other view. Switching preserves the selected hour, playback and filters. The lower-right panel compares train-type reliability for the current area with the mapped network. A compact common filter band above them holds the filters, playback controls and shared selection/period summary; choose the active hour in either chart. Every view uses the same reading order: title/controls, a short interaction hint, legend, then visualization. Detailed instructions are under **Help** at the top right of each view. Tablet and phone layouts rearrange the cards. Selecting a bin or station opens a compact tray below the map, showing station count, mean delay, measured stops and the selected hour. **Stations & details** expands a bounded, internally scrolling station table with hourly delays and counts. **Hide details** collapses it without changing selection or chart linking; **Clear selection** is separate. Inspecting a station from a bin offers **Back to area**, preserving the original bin resolution across zoom changes. Coordinates, EVA identifiers and full-period statistics sit under **Additional information**. Resizing the tray keeps the existing map and camera; on phones the card grows to keep a usable map visible. Choosing **All stations** clears both station and bin selections without changing the other filters or camera. Longer instructions, coverage notes and provenance are available under the map’s **Help** panel. Map attribution starts collapsed; click the map’s **i** button to show or hide the credits. English and German labels are supported. Reduced-motion preferences disable the pulse ring.

### Geographic and temporal limits

Playback is a **typical-day hourly profile pooled across the exported period**, in Europe/Berlin local time. It is not a recorded day or live feed. With no selection, both charts describe the mapped network; selecting a station or bin restricts them to exactly its station IDs.

The grids are independent full-network grids in a spherical Lambert azimuthal equal-area projection centred on 10°E, 52°N. They do not nest and are not clipped to previously selected bins. Full cells have areas of about 6,495 km² at 50 km sides, 260 km² at 10 km sides and 10.4 km² at 2 km sides. Every resolution includes each mapped station exactly once. Empty areas are omitted; hollow bins mean no measured delays, while measured zero remains a valid low-colour value.

Zooming changes geographic grouping, not data coverage or the colour scale. A selected bin retains its geographic area, outline, size label, details and linked hourly profile across zoom levels. When filters change, its station membership updates to match the filtered population. Its stations stay highlighted; the tray’s Additional information explains when its selection resolution differs from the visible grid. New bin colours describe all stations in each current cell, while the charts continue to describe the selected group. Click another bin or clear the selection to change that population. Station selections are also preserved when zooming or panning.

A single station/bin selection in the page drives the map details, highlights, toolbar and both linked charts. Changing filters updates a surviving bin’s membership; a station or bin removed entirely by the active filters clears immediately and does not reappear when filters are restored. Map hover reuses station and hourly-bin indexes instead of rebuilding aggregates on each pointer movement.

Smaller bins do not add observations. Dense cities can still have several stations per 2 km cell; the station list and marker details provide individual values. Panning and zooming alone never filter the linked charts by viewport. The map keeps its Germany viewport constraints at every resolution.

## Data Coverage and Metrics

**Time window:** setup defaults to November 2025–October 2026. The source expanded from about 130 major stations to about 5,300 stations in November 2025. The default window avoids mixing those two networks. A different window can be specified, for example `dbviz setup 2024-11..2025-10`.

**Stations:** setup maps the fewest busiest stations (with known coordinates) that together account for 80% of all observed stops in the window — 2,570 of about 5,400 stations for November 2025–October 2026. Stops are spread fairly evenly across the network (the busiest 1,000 stations cover only 55% of stops and leave a quarter of 50 km bins empty), so a fixed small cap would mainly show cities and make rural areas look like they have no data. Every station has enough stops (at least about 25 per day) for a reliable mean, so the cut is set by file size: the 80% rule fills about 95% of 50 km bins at roughly half the size of mapping all stations. Use `dbviz setup --coverage 1` to map every station or `--top N` to cap the count. The dashboard shows mapped stations that have observations for the active filters. Displayed month selections omit years; the complete dataset date range is available under the map’s **Help** panel. The underlying year/month identifiers are retained for filtering. `stations.geojson` defines their canonical EVA identities and positions; `demo.json` contains station/service-type and station/service-type/hour aggregates for that same set. Despite its legacy filename, `demo.json` contains real source data. The linked clock and pulse use the same mapped population rather than a separate national aggregate.

Averages combine delay totals and measured-stop counts across service types, stations and months. Exports include `totalDelayMinutes` in station and station-hour summaries for exact delay aggregation, plus `delayedOverFiveCount` in station/service and hourly summaries for exact reliability rates. Hourly summaries also include observed-stop counts. Full-period observed-stop counts and cancellation/over-five-minute percentages are labelled separately from hourly delay measurements; pooled percentages remain approximate when reconstructed from rounded percentages.

The **train-type reliability** dot plot shows the percentage of measured stops delayed by more than five minutes for the eight shared service groups. YlOrBr circles represent the mapped network on a fixed 0–100% scale when no area is selected. Selecting a station/bin switches to a comparison: circles represent that area and grey diamonds represent the mapped network for the same hour, months and weekday. This percentage legend is separate from the map’s delay-minute legend. All eight rail groups remain visible; the active service filter highlights matching rows, while other rows provide comparison context. Within highlighted groups, individual-code filters apply to both area and network values. Click a row to filter the map and hourly view. **Reset filters**, beside Play day and Speed, restores all geographic, service and calendar filters and pauses playback, preserving the selected hour, speed, chart view and map camera. Hover or focus for rates and delayed/measured counts. The panel follows the **selected hour and hourly playback**, with its current hour range visible. Both local and network rates use that hour; missing measurements remain missing. Help discloses bus/replacement and unclassified records. See [metric and linking details](docs/service-reliability.md).

## Refresh the Data

From the repository root, rerun `.venv/bin/dbviz setup` or specify a range such as `.venv/bin/dbviz setup 2025-11..2026-10`. It reuses current cached summaries, fetches missing data and rebuilds all exports for the selected window. Caches without hourly reliability counts are automatically regenerated from source data; this first upgrade may download several GB. Older frontend exports show a rebuild message rather than inventing hourly reliability values. It does not update cached months automatically if the upstream source changes; use `dbviz ingest --force` and `dbviz ingest --weekdays --force` for those months before running setup again.

The Python pipeline separates ingestion from export:

1. `setup` fetches each month's Parquet and caches monthly and weekday sums and counts under ignored `data/processed/YYYY-MM/` directories.
2. `stations` chooses the busiest stations covering 80% of observed stops and writes `frontend/public/data/stations.geojson`.
3. `build` combines the selected cached months into `frontend/public/data/demo.json` and writes each selected month to `frontend/public/data/months/YYYY-MM.json`, without rereading the raw Parquet. Each monthly file has the same dataset shape, with its exact month in `period` and a one-element `months` array. The aggregate's `months` array lists the files for that build; older files from other builds are not removed.

Setup removes newly downloaded source Parquet after caching unless `--keep-raw` is supplied; existing raw files are preserved. `dbviz list` shows cached months. `dbviz setup --source local --local-dir <folder> <months>` uses existing local `data-YYYY-MM.parquet` files without deleting them. Refresh the browser after rebuilding.

Stations outside the configured coverage, or without coordinates, are omitted from the dashboard. See [data sources and metric notes](docs/data-sources.md) for schema, attribution and coverage details.

Weekday files are written to `frontend/public/data/weekdays/` and can be large. Weekdays use the source's local timestamps; rows without a timestamp are excluded.

### Aggregation maintenance

Monthly and weekday summaries share one source-preparation and aggregation path.
Weekday mode adds a grouping dimension and excludes unknown timestamps; monthly
station totals still retain observations whose timestamp is missing. Delay sums,
measured-stop counts, strict over-five-minute counts and cancellation counts keep
their existing definitions and export schema. No data regeneration is required
for this refactor. Regression tests check weekday roll-ups against monthly totals
and selection/linking across filters, zoom resolutions and hours.


## Checks

From the repository root:

```sh
npm --prefix frontend run build
npm --prefix frontend run lint
node --experimental-strip-types --test frontend/tests/*.test.ts
.venv/bin/python -m pytest pipeline/tests
```

The frontend tests require Node.js with type stripping enabled, such as Node.js 22.12+.

## Stack and Attribution

- React and TypeScript with Vite
- MapLibre GL JS with a CARTO Positron basemap
- D3 for equal-area binning and linked charts
- Tailwind CSS and component styles
- i18next / react-i18next for English and German
- Python and Polars for aggregation

Train observations come from [piebro/deutsche-bahn-data](https://github.com/piebro/deutsche-bahn-data), published on [Hugging Face](https://huggingface.co/datasets/piebro/deutsche-bahn-data), under CC BY 4.0 by Deutsche Bahn. Station coordinates are derived from [derhuerst/db-stations](https://github.com/derhuerst/db-stations). Basemap attribution is shown on the map. Cite the dataset in academic work as requested by its author.

This is an independent university project and is not affiliated with Deutsche Bahn.
