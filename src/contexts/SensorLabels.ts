import { createContext, useContext, useMemo } from "react";
import { buildSensorLabels, formatSensorText } from "../utils/sensorLabels";
import type { DataConfigRowParsed } from "../utils/dataConfigCsv";

export const SensorLabelsContext = createContext<readonly DataConfigRowParsed[]>([]);
export function useSensorLabel() {
  const entries = useContext(SensorLabelsContext);
  return useMemo(() => {
    const labels = buildSensorLabels(entries);
    return (text: string) => formatSensorText(text, labels);
  }, [entries]);
}
