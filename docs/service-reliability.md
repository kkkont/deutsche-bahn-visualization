# Train-type reliability comparison

The lower-right panel compares eight shared rail groups. YlOrBr-coloured circles represent
the selected map station/bin; without an explicit map selection they represent
all mapped stations. Hollow grey diamonds represent all mapped stations for the
same months and weekday. The reference includes the selected area; it is not an
independent control population or an official nationwide punctuality statistic.

## Metric and time scope

The horizontal axis is fixed at 0–100 percent:

`100 × sum(stops delayed >5 minutes) / sum(stops with measured delay)`

`delayedOverFiveCount` is exported from cached `over_five_count` values for the
annual, monthly and weekday files. No raw-data download is needed to rebuild these
exports. Missing measurements yield no dot/a dash; measured zero yields a zero dot.
Older exports fall back to weighted rounded percentages and display an ≈ sign.
Map station/bin over-five-minute summaries also prefer the exact count when present.

This is an **all-hours** summary, explicitly labelled in the panel. Month and weekday
filters change it; hourly playback and switching between line/clock views do not.
The stop definition, threshold and denominators come from this project's pipeline;
they do not describe unique train journeys, passengers or cancellation frequency.

## Linked selection and comparison context

- Selecting a station/bin updates local rates for that selection's current station
  membership; the mapped-network reference stays geographically fixed.
- Clicking a row selects its shared service group in the filters, map and hourly
  chart. Clicking the selected group again or **All services** clears that filter.
- The chart follows the service filter by default: Night services shows only the
  Night services row. **Compare all groups** explicitly restores the eight groups
  as context without changing the map filter. Other row labels are dimmed; dot
  opacity remains unchanged so quantitative colours keep their meaning. Within an
  active group, individually selected raw codes restrict both local and reference
  dots, so ICE-only does not compare against ICE+ice. The comparison preference
  stays set until the user changes it.
- The map continues its existing behaviour of updating a selected bin's membership
  when service/period filters change. The reliability panel uses that membership.
- Rows without local measured stops remain inspectable but cannot activate a filter
  from the plot. A missing local dot does not remove a valid reference dot.
- Bus/replacement and unclassified-only filters show an explanatory message with
  no rail rows by default. Compare all groups can reveal rail context. The method
  disclosure reports the excluded observed-stop counts separately.

The fixed row order and fixed percentage domain remain stable through filtering.
The eight groups and additional categories use `serviceGroups.ts`; no chart-specific
train-code mappings are maintained.

## Colour and visible labels

Local circles use Tol YlOrBr on a fixed **0–100%** domain. The colour ramp shares
the percentage axis; higher percentages are browner. This differs from the map
legend, which encodes mean delay in **minutes, 0–20+**. The map legend and its
colours are unchanged. Network diamonds stay grey, and selection stays light blue.
The metric title, period/area labels and playback-independent time note stay
visible. With one group shown, a sentence gives both percentages directly.

## Details and accessibility

Rows are native buttons supporting keyboard focus, Enter/Space and pressed states.
Hover or focus opens details containing both rates, their delayed/measured counts,
the period and local source codes. Low counts are shown rather than hidden behind
an arbitrary minimum threshold. Colour is reinforced by circle/diamond shapes,
direct local percentage labels and accessible row names. A method disclosure
explains context, coverage, missing values and the reference population.

The component is translated into English and German. At narrower widths the panel
stacks below the shared hourly chart. The existing hourly panel retains its fixed
half-map height and its shared selection/playback state.
