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
0–100% colour key and circle/diamond symbols appear above the plot. Numeric
labels and distinct symbols support the colours. This layout does not change
any aggregation, service grouping, filter or playback behavior.

The full area/period summary remains in the toolbar; details and accessible
context retain it without repeating it visually in every panel. Map credits
remain collapsed behind their native information control. Method/source content
is in the map Help panel; the clock Help does not duplicate that content.
