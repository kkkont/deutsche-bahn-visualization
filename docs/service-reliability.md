# Train-type reliability comparison

The lower-right panel compares eight shared rail groups. Circles represent
the selected map station/cluster; without an explicit map selection they represent
all mapped stations. In the network overview, each row shows only one coloured
circle, labelled Mapped network. Selecting a station/cluster adds hollow grey
diamonds representing all mapped stations for the
same selected hour, months and weekday. The reference includes the selected area; it is not an
independent control population or an official nationwide punctuality statistic.

## Metric and time scope

The horizontal axis is fixed at 0–100 percent:

`100 × sum(stops delayed >5 minutes) / sum(stops with measured delay)`

`delayedOverFiveCount` and `observations` are exported in every hourly row, using
the cached `over_five_count`, `delay_count` and observed-stop counts. This applies
to annual, monthly and weekday exports. Older caches only had hourly sums/counts
and must be upgraded from source data using `dbviz setup`; their hourly late rates
cannot be recovered from means. Setup checks the cache columns and upgrades monthly
and weekday summaries automatically. `dbviz build` reports stale caches rather than
creating an incorrect export. Missing measurements yield no dot/a dash; measured
zero yields a zero dot. A legacy frontend export without the new hourly counts
shows an explicit rebuild message, never an estimated or all-day substitute.
Station-profile full-period rates remain separately labelled in the map details.

This summary follows the shared **selected hour and playback**, as well as month
and weekday filters. Both the local and network reference rates update for the same
hour. Switching between line/clock views preserves the hour. The displayed hour
range uses Europe/Berlin local time, including 23:00–00:00. It pools that hour across
the selected period, not one specific recorded day. Hours are indexed once per
period and reused during playback.
The stop definition, threshold and denominators come from this project's pipeline;
they do not describe unique train journeys, passengers or cancellation frequency.

## Linked selection and comparison context

- Selecting a station/cluster updates local rates for that selection's current station
  membership; the mapped-network reference stays geographically fixed.
- Clicking a row selects its shared service group in the filters, map and hourly
  chart. Clicking the selected group again or **All services** clears that filter.
- All eight rail groups stay visible. Service filters highlight matching rows;
  other row labels remain dimmed as comparison context. Dot opacity stays unchanged
  so quantitative colours retain their meaning. Within an active group, selected
  raw codes restrict both local and reference dots, so ICE-only does not compare
  against ICE+ice. No comparison toggle is needed.
- A selected cluster retains the station IDs it contained when clicked. Filters
  remove unavailable stations from the selection; the reliability panel uses the
  remaining membership.
- Rows without local measured stops remain inspectable but cannot activate a filter
  from the plot. A missing local dot does not remove a valid reference dot.
- Bus/replacement and unclassified-only filters leave all eight rail rows visible
  as context, with none highlighted. Help explains this and reports the excluded
  observed-stop counts separately.

The fixed row order and fixed percentage domain remain stable through filtering.
The eight groups and additional categories use `serviceGroups.ts`; no chart-specific
train-code mappings are maintained.

## Colour and visible labels

The visible title is **Delay frequency by train type**. A shared header places
Help at the top right and the interaction hint below the title. The percentage
metric and legend precede the plot; see [chart layout rationale](chart-layout.md).

With a geographic selection, local circles are teal (`#02818a`) when the local
rate is below the network reference and red (`#e31a1c`) when it is above. Equal
rates, a missing reference, and network-only views use neutral grey. Comparisons
use raw percentages, including valid zero rates; missing measurements remain absent.
Grey diamonds identify the network reference, and horizontal position independently
shows which rate is larger. The 0–100% axis stays fixed. The map and hourly charts
retain their YlOrBr mean-delay scale in minutes.

A compact **Area %** header identifies the right-hand values as the local circles’
rates. With no geographic selection it changes to **Network %**. A circle symbol
connects the column visually to the plotted circles. Value tooltips and accessible
row names identify the population explicitly; network rates and percentage-point
differences remain in the detailed tooltip.
The metric title and selected hour stay visible; the common toolbar names the area and period. With one group shown, a sentence gives the network rate or both percentages when comparing an area.

## Details and accessibility

Rows are native buttons supporting keyboard focus, Enter/Space and pressed states.
Hover or focus opens details containing both rates, their delayed/measured counts,
the hour range, period and local source codes. Low counts are shown rather than hidden behind
an arbitrary minimum threshold. Colour is reinforced by circle/diamond shapes,
direct local percentage labels and accessible row names. A method disclosure
explains context, coverage, missing values and the reference population.

The component is translated into English and German. At narrower widths the panel
stacks below the shared hourly chart. The existing hourly panel retains its fixed
half-map height and its shared selection/playback state.
