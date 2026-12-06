# Shared service groups

`frontend/src/data/serviceGroups.ts` is the single taxonomy for filters and the
reliability chart. Filters use `servicesInCategory`; chart rows use
the ordered `SERVICE_GROUPS` and the same `classifyService`. See [reliability metric and linking](service-reliability.md).

## The eight rail groups

- **ICE:** ICE and capitalization aliases.
- **IC / EC:** IC and EC.
- **Other daytime long-distance:** ECE, TGV, RJ, RJX and verified FLX labels.
- **Regional express:** RE, IRE, MEX, FEX and explicitly listed numbered aliases.
- **Regional stopping · RB:** RB and explicitly listed numbered aliases.
- **S-Bahn:** S and explicitly listed S-Bahn line labels.
- **Other regional services:** verified regional operators/brands whose raw label
  does not specify RE/RB/S-Bahn. This heterogeneous group does not infer a stopping
  pattern and is not an operator ranking. It includes local tram-train labels AVG
  and RT; these are not automatically relabelled S-Bahn.
- **Night services:** NJ and EN. Time of day does not determine membership.

This is an analytical grouping, not a DB fare-product classification. Night
services are not counted again under IC/EC.

## Records outside the eight groups

**Bus/replacement transport** and **Unclassified** remain separate, searchable,
selectable categories. The existing **All services** dashboard view still includes
them. The chart discloses them separately from its eight rail groups.
Numeric codes, missing labels and ambiguous names remain unclassified: SBB alone
does not establish regional service, D does not establish a night service, and SBH
is not S-Bahn merely because it starts with S.

Normalization trims whitespace, collapses repeated whitespace and normalizes case.
Mappings are exact reviewed aliases, never broad prefixes or arbitrary digit
stripping. Source labels are unchanged. Each label gets exactly one category;
unseen labels default to Unclassified rather than being dropped.

Records with observations but no measured delay remain in the picker. Missing
measurements mean no delay estimate, not zero delay. Reliability percentages pool exact delayed-stop and measured-stop counts rather
than averaging station percentages. Hourly exports without delayed-stop counts show an explicit rebuild message;
all-day percentages are never used as hourly values. Cancellation percentages remain rounded in the export.

## Filters and linking

Group buttons replace the selection. Checkboxes still support custom raw-code
selections. A selected group retains its identity when months/weekdays change and
resolves the available aliases again. An explicit selection with no matching records
produces an empty population, not an all-services fallback. Clearing restores all
categories. Map and hourly views filter their records with the same resolved codes.

The picker lists each group's available raw codes and labels each code with its
category. English and German translations share category IDs.

## Evidence

Reviewed 6 December 2026. These primary sources support service designations and
operator identities; different groups still have different operating conditions.

- [DB service designations](https://www.bahn.de/service/fahrplaene/fahrplan-symbole-erklaerung):
  ICE, IC/EC and regional designations.
- [FlixTrain routes](https://www.flixtrain.de/fahrplan): FLX and numbered FLX services.
- [EuroNight](https://www.nightjet.com/en/komfortkategorien/euronight): EN and distinction from Nightjet.
- [Rail Delivery Group operator directory](https://www.raildeliverygroup.com/rst/europe-and-fip/countries/469782273-germany.html),
  [Niedersachsentarif directory](https://www.diebefoerderer.de/tarife/angebot/niedersachsentarif/)
  and [NRW directory](https://www.diebefoerderer.de/tarife/angebot/nrw-tarif/): regional
  operator/brand identities, including capitalization aliases AG/ag and ME/me.
- [National Express identifies NX](https://nationalexpress.de/unternehmen/presse-news/artikel/national-express-fuehrt-dynamisches-fahrinformationssystem-ein).
- [VRR quality report](https://www.vrr.de/fileadmin/user_upload/pdf/Presse/Publikationen/Publikationen/SPNV-Qualitaetsbericht_2024.pdf):
  NX and VIA across regional lines.
- [Länderbahn conditions](https://www.laenderbahn.com/media/laenderbahn/downloads/Laenderbahn/Tarif/TBL_20211212.pdf):
  TL and TLX denote trilex/trilex-Express; retained together in Other regional services.
- [DB explains SEV](https://www.s-bahn-hamburg.de/magazin/Betrieb/SEV): replacement buses.
- [Arverio's regional timetable](https://www.arverio-bw.de/fileadmin/user_upload/102_ABW_Baustelle_MEX16_18.10-28.10.24_Stuttgart-Ulm.pdf): ARV.
- [Tariff association member list](https://www.tbne.de/fileadmin/pdfs_bef/2022/1_220401_Anlage_1_Mitgliedsbahnen.pdf):
  TD, TR, VLX and WEG.
- [Süd-Thüringen-Bahn](https://www.sued-thueringen-bahn.de/unternehmen/geschichte): STB.
- [RheinRuhrBahn's own transport policy](https://download.transdev.de/transdev/uploads/rrb/media_document/73/original.pdf): RRB.
- [Bavarian rail authority timetable](https://bahnland-bayern.de/de/infomaterial/bayern-kursbuch?cid=17429&file=files%2Fmedia%2Fshop%2Fdownloads%2Fkursbuch%2F2025%2Fbahnland-bayern-kursbuch-2025.pdf): SWE.
- [AVG's operator identity](https://www.avg.info/unternehmen/rechtliche-hinweise/impressum.html)
  and [NVV's RegioTram explanation](https://www.nvv.de/service/fragen-antworten): AVG and RT.

## Repeatable dataset audit

After the README's data setup, run from the root:

```sh
node --experimental-strip-types frontend/scripts/auditServiceGroups.ts docs/service-group-audit.json
```

The report records the generation timestamp, period, station count, and every raw
label with its observed/measured stop counts in its assigned category. It rejects
multi-label station aggregates and hourly labels without a station summary to avoid
double counting or silent omissions. Review Unclassified after each data refresh.
The report is a versioned snapshot; generated dashboard data remains ignored.

The 6 December 2026 audit covers November 2025–October 2026: 2,570 mapped stations,
229 raw labels and 142,910,306 observed stops. The eight rail groups cover 95.184%
of those stops; bus/replacement transport covers 2.244%, and 2.572% remains
unclassified (including records without delay measurements). Unclassified is a
review queue, not a claim that those records are all non-rail services.
