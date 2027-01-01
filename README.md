# Biosensor Data Dashboard

Explore a 24-well sensor array in the browser. Follow a signal from its raw voltage through reference correction and calibration to a pH trace, or compare two wells to see where their responses diverge. Open a recorded experiment, replay it, or monitor a log as new readings arrive.

![Dashboard walkthrough showing channel selection, denoising, reference correction, calibration, pH, event labels and replay](docs/media/demo.gif)

The demo uses the [bundled recording](public/sample.csv) with **123,076 readings across 31 events**. The sensor IDs, event names and pH standards used for illustration are examples. They do not establish measured pH values for this recording.

[Quick start](#run-locally) · [Sample walkthrough](#explore-the-sample) · [Chart controls](#chart-controls) · [Analysis tools](#analysis-tools) · [Live acquisition](#recorded-files-replay-and-live-acquisition)

## Run locally

Install Node.js and npm, then run these commands from the repository root.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open the URL printed by Vite and click **Load Sample Data**. The five tabs appear once the file loads. For a file-only session, uncheck **Watch** beside **DataConfig.csv** to stop requests to the optional file watcher.

## Explore the sample

| Raw signals and channel overlays | Sensor, event and time controls |
| --- | --- |
| [![Three voltage traces, their overlay, temperature, current and event loss](docs/media/raw.png)](docs/media/raw.png) | [![Well grid, signal toggles, event checkboxes and time sliders](docs/media/controls.png)](docs/media/controls.png) |
| **Reference correction** | **Calibration results** |
| [![Two sensor and reference pairs with a combined trace](docs/media/reference.png)](docs/media/reference.png) | [![Linear fits, saved coefficients and sensor comparisons](docs/media/calibration.png)](docs/media/calibration.png) |
| **pH display** | **Experiment configuration** |
| [![Three channels shown using an illustrative calibration](docs/media/ph.png)](docs/media/ph.png) | [![Editable well identifiers and color-coded event names](docs/media/configuration.png)](docs/media/configuration.png) |

1. **Inspect a well.** Open **Raw Data** and scroll below the charts to **Sensors**. Start with **1A**, then turn on **TEMP 1** and **CURR 1** to compare the voltage traces with temperature and current.
2. **Compare two wells.** Enable **Sensor Difference** and pick **1A** and **3C** as A and B. The charts subtract B from A for each channel. Open **SE − RE** to compare readings after correcting for different references.
3. **Try a calibration.** Keep the default 500-point window, all events enabled and no filters. In **Calibration**, choose **6A**, loss **0.9** and **REF 1a**. Click **+ Add point** for a third point. Assign events **28**, **29** and **30** the illustrative pH values **5**, **7** and **9** respectively. Click **Calibrate**, inspect the fit, then **Save to table**.
4. **Apply the fit.** Open **pH Display**, choose the same well, loss and reference, then select the saved calibration. For an actual experiment, use the known standard for each event.
5. **Add labels.** Click **DataConfig.csv** in the header and select [docs/example/DataConfig.csv](docs/example/DataConfig.csv). Open **Data Configuration**, change an event name, click **Save changes** and return to **Raw Data** to see the updated legend.

## Chart controls

| To do this | Use |
| --- | --- |
| Show or hide experiment phases | Check individual **Events** or use **Select All** and **Deselect All**. Event colors follow the traces across pages. |
| Inspect recent data | **Sliding window** keeps the latest 100, 250, 500, 1,000 or 2,500 readings per token. Use **Fine tune** for another size or **All** for the full recording. |
| Zoom in without discarding data | Drag **Start** and **End** under **Time Zoom**. **Full range** resets the zoom within the active window. |
| Exclude a noisy interval | Drag horizontally across a chart. The new **Data Filters** entry excludes that interval across pages, including loss calculations and calibration. Rename it, uncheck it to restore the points, or click **×** to remove it. |
| Suppress spikes | Use **DN** on one chart or **Denoise All** for all charts. Adjust **Window** and **Threshold** to control the rolling median and median absolute deviation (MAD) filter. Calibration has its own **Use Denoised Data** option. |
| Inspect or export points | Hover over a trace for values. Use the chart’s **↓** button to download a CSV with elapsed seconds, timestamps and series values. |

**Missing an event during calibration?** The dashboard applies event selection, then the sliding window, then interval filters. Choose **All**, re-enable the event and check **Data Filters** before recalibrating. Zooming out alone cannot restore excluded points.

## Analysis tools

### Raw Data

- **Single Ended** plots upper-left (UL), upper-right (UR) and lower-left (LL) voltage channels separately and together. **Diff** displays the recorded UR−UL, UL−LL and UR−LL channels. **Sensor Difference** compares matching channels across two wells.
- **REF** overlays selected reference electrodes and shows individual traces in a horizontal strip. **Combination pH Electrode** plots the voltage difference between **REF A** and **REF B**. **DAC force** shows the heartbeat signal. The raw **pH** control is a placeholder for a pH token. Use **pH Display** for calculated values.
- **TEMP** and **CURR** independently toggle columns 1–6 in the side panel. Current is shown as an absolute magnitude.
- **Loss (%) per Event** shows the mean output, high and low averages, and color-banded percentages. High samples have positive `dacForce`, low samples have zero. Both groups are required. Export the color-coded table as an Excel workbook with **Save Excel table to data folder**. The calculation uses the configured heartbeat magnitude or falls back to the event’s mean positive `dacForce`.

```text
Loss (%) = 100 × (average high − average low) / heartbeat magnitude
```

### SE − RE

Choose a sensor, a positive **Loss** divisor and a reference electrode. **Add sensor line** creates another independent combination. Compare individual channels and the combined overlay, then select **Entry A** and **Entry B** to subtract their corrected signals point by point. **Remove** drops an entry.

```text
Corrected voltage = ADC / loss − REF
```

ADC and reference readings pair by `loopCounter`. Loops with no matching reference are skipped. The input is a divisor such as **0.9**, distinct from the percentage displayed in the raw loss table.

### Calibration

| Mode | Inputs and results |
| --- | --- |
| Sensor | Select a well, loss and reference. Map at least two distinct known pH values to events. **+ Event** groups repeats at one standard and **+ Add point** adds another standard. Inspect each channel’s fitted line, sensitivity, offset and R². |
| Combination pH Electrode | Choose two references in subtraction order, associate events with known pH values and calibrate their difference. Save the result for the combination chart on **pH Display**. |
| Target Analyte Concentration | Choose **Single Sensor** or **Sensor Difference (A − B)**. Select sensors, loss and reference settings, then enter at least four usable concentration points with units from aM to M. Inspect the four-parameter logistic (4PL) fit, parameters and R². |

Use the channel checkboxes to isolate fits. **Save to table** keeps results available during the session. **New Calibration** starts another fit. The sensor table supports coefficient edits, removal and comparison charts for sensitivity, offset and R². Use **Export Calibration** for a fit or **Export Table** for the sensor table. Keep exported files for later sessions and use **Import Calibration** in the corresponding section.

### pH Display

Choose a saved calibration for the selected sensor. **+ Add sensor** lets you overlay multiple entries and compare their difference. For a reference pair, select **REF A**, **REF B** and the matching combination calibration.

```text
pH = (corrected voltage − offset) / sensitivity
```

**Check the calibration selector before interpreting the chart.** Without a selected sensor calibration or with effectively zero sensitivity, the sensor plots show corrected voltage even though the page is labeled pH.

### Data Configuration

Only rows matching the recording’s start time appear. Use **Show layout from event** to edit sensor IDs for one event in the 4 × 6 grid. Edit event names to update chart labels and colors. **All configuration fields** exposes additional columns while keeping start time and event counter read-only.

- **Save changes** updates the dashboard and stores a copy in this browser. **Restore browser save** reloads that session’s copy. Manual uploads, saves and restores pause **Watch**.
- **Save experiment CSV** writes a separate file including draft edits. For this export and **Save Excel table to data folder** on Raw Data, use **Choose data folder** in Chrome or Edge and select the session folder. Existing files are preserved with numbered filenames.

## Recorded files, replay and live acquisition

**Open a recording.** Drop a `.csv`, `.tsv` or `.txt` file on the upload area. The session parser expects **tab-separated** fields in the following order, even for a file named CSV. Use **Click to change** to switch files.

```text
startTime   currentTime   token   eventCounter   stepCounter   dacForce   col1   col2   col3   col4   col5   col6   loopCounter
```

An optional 14th field, `eventLabel`, supplies event names. Use timestamps such as `04/25/2025 10:43:19.917`. A well’s number picks the data column, and its letter selects a triplet of ADC and DIFF tokens. For example, **3C** uses `col3` from ADC07–09 for UR, UL and LL. See [sensor mapping](src/utils/sensorLayout.ts) and the [session parser](src/utils/csvParser.ts).

**Replay a file.** With the watcher stopped, load a recording and click **Start Live**. Replay feeds up to 300 rows per poll. **Stop Live** pauses the stream and **Resume Live** continues it. Replay timing follows these batches, so it may differ from the original recording.

**Watch an instrument log.** Keep the Vite terminal open. In a second terminal at the repository root, run the following with the actual log path.

```sh
node server.cjs "/path/to/session.csv"
```

Open a fresh dashboard page and select **Start Live Stream** before loading a recording. The dashboard polls every 250 ms. Starting with an empty page avoids mixing replay rows into pauses in a live feed. The watcher reads the path argument, then `CSV_PATH`, then `public/sample.csv` in order of precedence. Run one watcher per session. Starting a new live stream resets the watcher’s shared read position.

- **Watch** checks for a companion `DataConfig.csv` beside the log every two seconds. Override its location with `DATA_CONFIG_PATH`. Use `startTime`, `eventCounter`, `wellSelect` and `eventName` as the first four columns, followed by well headers such as `A1` through `D6`. The full instrument format stores heartbeat magnitude in column 34 and force values in columns 35–40, counting from one.
- Vite proxies `/api` to port 3001 by default. Set `DASHBOARD_API_PORT` in both terminals to change it. The watcher allows cross-origin requests and does not restrict its listener to loopback. Keep it on a trusted, isolated machine and stop it when finished.
- **Windows** users can run `Start Dashboard.cmd` after installing dependencies, or `Start Dashboard (Conda).cmd` with Node installed in `dashboard-env`. Choose the log in the file picker. The launcher starts both processes.

## Development

React and TypeScript render the interface. Chart.js plots the signals, Papa Parse reads uploaded recordings, and the optional [Express watcher](server.cjs) reads appended rows.

```sh
npm test       # Display ranges, loss calculations, labels, configuration and exports
npm run build  # Type-check and build the frontend into dist/
```
