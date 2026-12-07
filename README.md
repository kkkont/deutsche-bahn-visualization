# Deutsche Bahn Visualization

A single-page dashboard for exploring delays at German stations over the last 12 months. It combines a clustered station map, hourly playback, a linked delay pulse, a 24-hour clock and a train-type delay-frequency comparison. The browser receives compact JSON aggregates, never the source Parquet files.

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

- **Appearance:** use the Light / Dark button beside DE / EN to switch themes. The initial theme follows your system preference; an explicit choice is saved in this browser. The dashboard controls and charts adapt, while the map keeps its light grey basemap and dark geographic outlines for readability. Switching preserves filters, selection, zoom and playback. The YlOrBr delay scale and the reliability comparison colours keep the same meaning in both themes.
- **Clustered map:** Nearby stations merge into points when zoomed out and separate when zoomed in. Tol YlOrBr represents mean delay on a fixed 0–20+ minute scale; circle size shows measured stops, capped at 22 pixels radius. A number inside a cluster is its station count. Hollow points have no measured delays. Select a cluster or station to inspect details and update both linked charts.
- **Filters:** Search for a station or select one or more service codes; the eight shared rail groups include verified service aliases. Bus/replacement transport and unclassified labels remain separately selectable; all services includes both. The eight groups are prominent in the picker; **Advanced · individual service codes** contains code search, individual checkboxes and group membership details. See [grouping rules and label audit](docs/service-groups.md). Each calendar month combines that month across all available years. Click a month to start a selection, click additional months to add or remove them, and use **All months** to reset. Select a weekday to pool that weekday across the selected months. All three views update together.
- **Semantic zoom:** wheel/pinch zoom or the map’s +/− controls change which nearby stations are grouped. Clicking a point opens details without zooming.
- **Playback:** Play day loops through 00–23 at 0.5, 1, 2 or 4 hours per second. Map colours and marker sizes crossfade between hours, while the line cursor, clock highlights and train-type markers ease into place. Transitions shorten at faster playback speeds. Hourly tooltips and detail counts retain the exact selected-hour values, and the camera stays unchanged. Pausing or choosing an hour settles the view immediately; reduced-motion preferences disable these transitions. Changing the hour manually pauses playback; hiding the page also pauses it. The default hour is 12:00. There is one shared playback control; its hour state is visible in the map header, chart cursor and clock.
- **Hourly pulse:** the grey line shows the observation-weighted mean for the map selection. Hover shows only the hour range and delay, to one decimal place. Click, drag, or use arrow/Home/End keys to choose an hour. Missing observations break the line.
- **24-hour clock:** a circular view of the same selected hourly profile, sharing a switchable panel with the linear chart. Selecting a clock hour updates the map and reliability plot. Its adjacent readout shows the selected hour, delay and measured-stop count.

On desktop, the map occupies the left half of the visualization area. The hourly pulse and 24-hour clock share one panel at the upper right; use the compact Clock or Line button to switch to the other view. Switching preserves the selected hour, playback and filters. The lower-right panel compares train-type reliability for the selected stations with the mapped network. A compact common filter band above them holds the filters, playback controls and shared selection/period summary; choose the active hour in either chart. Every view uses the same reading order: title/controls, a short interaction hint, legend, then visualization. Detailed instructions are under **Help** at the top right of each view. Tablet and phone layouts rearrange the cards. Selecting a cluster or station opens a compact tray below the map, showing station count, mean delay, measured stops and the selected hour. **Stations & details** expands a bounded, internally scrolling station table with hourly delays and counts. **Hide details** collapses it without changing selection or chart linking; **Clear selection** is separate. Inspecting a station from a cluster offers **Back to group**. Coordinates, EVA identifiers and full-period statistics sit under **Additional information**. Resizing the tray keeps the existing map and camera; on phones the card grows to keep a usable map visible. Choosing **All stations** clears both station and cluster selections without changing the other filters or camera. Longer instructions, coverage notes and provenance are available under the map’s **Help** panel. Map attribution starts collapsed; click the map’s **i** button to show or hide the credits. English and German labels are supported. Reduced-motion preferences disable playback transitions and the pulse ring.

### Geographic and temporal limits

Playback is a **typical-day hourly profile pooled across the exported period**, in Europe/Berlin local time. It is not a recorded day or live feed. With no selection, both charts describe the mapped network; selecting a station or cluster restricts them to its station IDs.

Clusters use a 20-pixel radius, so isolated stations remain separate points, and split as the map zooms, with individual stations shown at zoom 13. Cluster colours pool total delay and measured stops rather than averaging station averages. Consequently busy stations have more influence and outliers can be hidden; zoom in to see individual values. Circle sizes grow with the square root of the measured-stop count and are capped. Zooming does not add observations.

**Outliers:** the **Outliers** switch beside the map’s Help turns outlier display on or off (off by default; when off, every station is grouped normally). When on, outliers are never grouped. A station is an outlier when its mean delay in the selected hour is at least four standard deviations above the average station delay. The higher of two thresholds is used: one from all-day station means for the current filters (about 10 min for the default data) and one from station means for the selected hour. The hourly threshold keeps night hours, when every station is slower, from flagging hundreds of stations; with the default data there are 0–30 outliers per hour, usually fewer than 10. Only stations with at least 30 measured stops in that hour qualify. Outliers are drawn as small fixed-size dots, excluded from group averages and group selections. Hovering a group also shows its most delayed station (again among stations with at least 30 measured stops).

A selected cluster retains the station IDs it contained when clicked, even if visible clusters change as the map moves or zooms. The selected circle gets a thicker, darker outline while it is visible at the zoom where it was clicked. A selected station that is hidden inside a group (for example when chosen in the station filter) outlines that group instead; this updates as the map moves or zooms. Its stations are not drawn separately; zoom in to see individual stations, or select another point to change the linked charts. Filters remove unavailable stations from the selection permanently; if none remain, the selection clears. Panning and zooming alone never filter charts by viewport.

## Data Coverage and Metrics

**Time window:** setup defaults to November 2025–October 2026. The source expanded from about 130 major stations to about 5,300 stations in November 2025. The default window avoids mixing those two networks. A different window can be specified, for example `dbviz setup 2024-11..2025-10`.

**Stations:** setup maps the fewest busiest stations (with known coordinates) that together account for 80% of all observed stops in the window — 2,570 of about 5,400 stations for November 2025–October 2026. Stops are spread fairly evenly across the network (the busiest 1,000 stations cover only 55% of stops and leave a quarter of 50 km bins empty), so a fixed small cap would mainly show cities and make rural areas look like they have no data. Every station has enough stops (at least about 25 per day) for a reliable mean, so the cut is set by file size: the 80% rule fills about 95% of 50 km bins at roughly half the size of mapping all stations. Use `dbviz setup --coverage 1` to map every station or `--top N` to cap the count. The dashboard shows mapped stations that have observations for the active filters. Displayed month selections omit years; the complete dataset date range is available under the map’s **Help** panel. The underlying year/month identifiers are retained for filtering. `stations.geojson` defines their canonical EVA identities and positions; `demo.json` contains station/service-type and station/service-type/hour aggregates for that same set. Despite its legacy filename, `demo.json` contains real source data. The linked clock and pulse use the same mapped population rather than a separate national aggregate.

Averages combine delay totals and measured-stop counts across service types, stations and months. Exports include `totalDelayMinutes` in station and station-hour summaries for exact delay aggregation, plus `delayedOverFiveCount` in station/service and hourly summaries for exact reliability rates. Hourly summaries also include observed-stop counts. Full-period observed-stop counts and cancellation/over-five-minute percentages are labelled separately from hourly delay measurements; pooled percentages remain approximate when reconstructed from rounded percentages.

The **train-type reliability** dot plot shows the percentage of measured stops delayed by more than five minutes for the eight shared service groups. Grey circles represent the mapped network when no geographic selection is active. The horizontal axis stays fixed at 0–100%. Selecting a station/cluster switches to a comparison: circles represent that selection and grey diamonds represent the mapped network for the same hour, months and weekday. Area circles are teal (`#02818a`) below the network rate and red (`#e31a1c`) above it; equal rates or a missing reference stay neutral grey. The right-hand column is labelled **Area %** (or **Network %** with no geographic selection) and reports the circle’s rate. The legend explains comparison direction; the map’s YlOrBr delay-minute scale is unchanged. All eight rail groups remain visible; the active service filter highlights matching rows, while other rows provide comparison context. Within highlighted groups, individual-code filters apply to both selection and network values. Click a row to filter the map and hourly view. **Reset filters**, beside Play day and Speed, restores all geographic, service and calendar filters and pauses playback, preserving the selected hour, speed, chart view and map camera. Hover or focus for rates and delayed/measured counts. The panel follows the **selected hour and hourly playback**, with its current hour range visible. Both local and network rates use that hour; missing measurements remain missing. Help discloses bus/replacement and unclassified records. See [metric and linking details](docs/service-reliability.md).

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
