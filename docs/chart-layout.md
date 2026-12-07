# Dashboard chart layout

All views use one `ChartHeader`: title and controls, a short interaction hint,
then a legend followed by the visualization. Help is named **Help** in English
and **Hilfe** in German, always at the right of the header. Escape closes it and
returns focus to its summary; clicking outside also closes it. Hourly view
switches and train-type comparison/reset controls stay beside the title.

This follows the [ONS chart-elements guidance](https://service-manual.ons.gov.uk/data-visualisation/build-specifications/chart-elements),
which recommends consistent elements, direct labelling where practical, and
legends above and aligned with the chart. This is a layout convention suited to
this dashboard, not a claim that one position is universally optimal. Short,
nearby hints follow the [ONS annotation guidance](https://service-manual.ons.gov.uk/data-visualisation/guidance/annotations).
The numerical axis ticks remain attached to their plots.

Map, pulse and clock share `DelayLegend` with a fixed 0–20+ minute colour domain.
The pulse also identifies its grey weighted-mean line. The train-type plot is
called **Delay frequency by train type**, with its metric explicitly stated as
the percentage of measured stops more than five minutes late. Its separate
0–100% colour key appears above the plot. The network overview uses one circle
per row. Circle/diamond comparisons appear only for an explicit area selection. Numeric
labels and distinct symbols support the colours. This layout does not change
any aggregation, service grouping, filter or playback behavior.

The shared area summary remains in the toolbar; the redundant top-centre month range is omitted; details and accessible
context retain it without repeating it visually in every panel. Map credits
remain collapsed behind their native information control. Method/source content
is in the map Help panel; the clock Help does not duplicate that content.

Reset filters sits on the same line as Play day and Speed, with a separate Reset label. It
cancels pending period requests and restores all months, all weekdays, all
services and network scope. It clears picker
searches and pauses playback, while retaining the hour, playback speed, chart
view and map camera. Playback and Reset sit alongside Months and Day of week, below the station/service
selectors. The blue Play day button has a play/pause icon for visibility. At narrower widths the cards stack earlier to protect label space.

Filter groups share a 24 px horizontal gap. The Play day / Speed / Reset controls form
one group and use the same smaller 6 px internal gap as the calendar options.

The station-marker key is shown only when the current zoom resolution displays
blue station markers (zoom 6.5 and above). Overview selection outlines are not
blue station markers. Selection has one owner in `App`: a station ID or a bin ID
and its original resolution. `resolveMapSelection` derives the active membership
for every linked view. Filtered-out selections are discarded before child views
render, without synchronization effects or map-to-page scope feedback. Camera
zoom remains local to the map and cannot replace the selected bin's resolution.

## Docked map details

The inspector sits below the map rather than covering geographic marks. A new
selection starts with a compact summary; Stations & details expands a scrollable
body (144 px maximum) with a sticky table header. Rows show each station’s mean
delay and measured-stop count for the selected hour. Missing delay measurements
remain explicit and are never displayed as zero.

Hide details and Escape collapse the body without changing selection. Clear
selection is a separate action. A station inspected from an area offers Back to
area, restoring the original bin identity and resolution. Filtered-out selections
and return destinations are discarded. Additional information contains secondary
identifiers, coordinates and full-period metrics.

The map instance stays mounted, using its existing ResizeObserver without fitting
the camera to the selection. Desktop expansion uses map height; phone layouts let
the card grow to preserve at least 240 px of map. Both themes use the same tray
structure and selection behaviour.
