import { writeFileSync } from "node:fs";
import { join } from "node:path";

export function buildCharts(dist, tokens) {
  const modes = Object.fromEntries([["dark", tokens.semantic], ["paper", tokens.paper]].map(([mode, palette]) => [mode, {
    background: palette.bg,
    text: palette.fg,
    grid: palette.border,
    series: [
      { color: palette.accent, dash: [], marker: "circle" },
      { color: palette.info, dash: [6, 3], marker: "square" },
      { color: palette["fg-dim"], dash: [2, 3], marker: "diamond" },
    ],
    status: {
      low: palette.info,
      medium: palette.warning,
      high: palette.failure,
      critical: palette.danger,
      resolved: palette.success,
    },
  }]));
  writeFileSync(join(dist, "charts.json"), JSON.stringify(modes, null, 2) + "\n");
}
