const EMBEDDINGS_2D_FILE = "embeddings_2d_pca.csv";
const RAW_DATA_FILE = "housing_clean_for_vis.csv";

function specifications(containerW, containerH) {
  const w = Math.min(1400, containerW - 40);

  const scatterHeight = 400;
  const attributeHeight = 200;
  const timelineHeight = 180;

  const scatterWidth = Math.floor(w * 0.58);
  const barWidth = Math.floor(w * 0.40);

  const baseTransform = [
    {
      lookup: "Project ID",
      from: {
        data: { url: RAW_DATA_FILE },
        key: "Project ID",
        fields: [
          "Project Name",
          "Program Group",
          "projectType",
          "sizeCategory",
          "Total Units",
          "durationMonths",
          "startYear"
        ]
      }
    }
  ];

  // Scatter plot
  const scatter = {
    width: scatterWidth,
    height: scatterHeight,
    data: { url: EMBEDDINGS_2D_FILE },
    transform: [
      ...baseTransform,
      { filter: { param: "durationBrush", empty: true } },
      { filter: { param: "typeSel", empty: true } },
      { filter: { param: "sizeSel", empty: true } }
    ],
    params: [
      { name: "embedBrush", select: { type: "interval", encodings: ["x", "y"] } }
    ],
    mark: {
      type: "point",
      filled: true,
      size: 50,
      // opacity: 0.7
    },
    encoding: {
      x: {
        field: "x_pca",
        type: "quantitative",
        title: "Embedding X (PCA)",
        scale: { zero: false }
      },
      y: {
        field: "y_pca",
        type: "quantitative",
        title: "Embedding Y (PCA)",
        scale: { zero: false }
      },
      color: {
        field: "Program Group",
        type: "nominal",
        title: "Program Group",
        legend: {
          orient: "bottom",
          columns: 2,
          titleFontSize: 11,
          labelFontSize: 10
        }
      },
      tooltip: [
        { field: "Project ID", type: "quantitative" },
        { field: "Project Name", type: "nominal" },
        { field: "Program Group", type: "nominal" },
        { field: "Total Units", type: "quantitative" }
      ],
      opacity: {
        condition: { param: "embedBrush", value: 1 },
        value: 0.45
      }
    },
    title: "Embedding Space (PCA) — brush to select"
  };

  // Program bar
  const programBar = {
    width: barWidth,
    height: scatterHeight,
    data: { url: EMBEDDINGS_2D_FILE },
    transform: [
      ...baseTransform,
      { filter: { param: "embedBrush", empty: true } },
      { filter: { param: "durationBrush", empty: true } },
      { filter: { param: "typeSel", empty: true } },
      { filter: { param: "sizeSel", empty: true } }
    ],
    params: [
      { name: "programSel", select: { type: "point", fields: ["Program Group"] } }
    ],
    mark: {
      type: "bar",
      // opacity: 0.8
    },
    encoding: {
      y: {
        field: "Program Group",
        type: "nominal",
        sort: "-x",
        title: null,
        axis: { labelLimit: 200 }
      },
      x: {
        aggregate: "count",
        type: "quantitative",
        title: "Count"
      },
      color: {
        field: "Program Group",
        type: "nominal",
        legend: null
      },
      tooltip: [
        { field: "Program Group", type: "nominal" },
        { aggregate: "count", type: "quantitative", title: "Count" }
      ]
    },
    title: "Program Group (click to filter)"
  };

  // Duration histogram
  const durationHist = {
    width: w,
    height: attributeHeight,
    data: { url: EMBEDDINGS_2D_FILE },
    transform: [
      ...baseTransform,
      { filter: { param: "embedBrush", empty: true } },
      { filter: { param: "programSel", empty: true } },
      { filter: { param: "typeSel", empty: true } },
      { filter: { param: "sizeSel", empty: true } }
    ],
    params: [
      { name: "durationBrush", select: { type: "interval", encodings: ["x"] } }
    ],
    mark: "bar",
    encoding: {
      x: {
        field: "durationMonths",
        type: "quantitative",
        bin: { maxbins: 40 },
        title: "Duration (months)",
        axis: { labelAngle: -30 }
      },
      y: {
        aggregate: "count",
        type: "quantitative",
        title: "Count"
      },
      color: { value: "#4c78a8" },
      tooltip: [{ aggregate: "count", type: "quantitative", title: "Count" }]
    },
    title: "Duration (brush to filter)"
  };

  // Donut chart for Project Type
  const typeDonut = {
    width: w,
    height: attributeHeight + 80,
    data: { url: EMBEDDINGS_2D_FILE },
    transform: [
      ...baseTransform,
      { filter: { param: "embedBrush", empty: true } },
      { filter: { param: "durationBrush", empty: true } },
      { filter: { param: "programSel", empty: true } },
      { filter: { param: "sizeSel", empty: true } }
    ],
    params: [
      { name: "typeSel", select: { type: "point", fields: ["projectType"] } }
    ],
    mark: { type: "arc", innerRadius: 60, outerRadius: 100 },
    encoding: {
      theta: { aggregate: "count", type: "quantitative" },
      color: {
        field: "projectType",
        type: "nominal",
        title: "Project Type",
        scale: {
          domain: ["New Construction", "Rehabilitation", "Unknown"],
          range: ["#65922F", "#2F6592", "#922F65"]
        },
        legend: { orient: "bottom", titleFontSize: 12, labelFontSize: 11 }
      },
      tooltip: [
        { field: "projectType", type: "nominal", title: "Project Type" },
        { aggregate: "count", type: "quantitative", title: "Count" }
      ]
    },
    title: "Project Type (click to filter)"
  };

  // Bar chart based on Size Category
  const sizeBar = {
    width: w,
    height: attributeHeight,
    data: { url: EMBEDDINGS_2D_FILE },
    transform: [
      ...baseTransform,
      { filter: { param: "embedBrush", empty: true } },
      { filter: { param: "durationBrush", empty: true } },
      { filter: { param: "programSel", empty: true } },
      { filter: { param: "typeSel", empty: true } }
    ],
    params: [
      { name: "sizeSel", select: { type: "point", fields: ["sizeCategory"] } }
    ],
    mark: "bar",
    encoding: {
      x: {
        field: "sizeCategory",
        type: "nominal",
        sort: ["Small (≤25)", "Medium (26–100)", "Large (101–250)", "XL (≥251)"],
        title: "Size Category",
        axis: { labelAngle: 0, labelFontSize: 11 }
      },
      y: {
        aggregate: "count",
        type: "quantitative",
        title: "Count"
      },
      color: {
        field: "sizeCategory",
        type: "nominal",
        legend: null,
        scale: {
          domain: ["Small (≤25)", "Medium (26–100)", "Large (101–250)", "XL (≥251)"],
          range: ["#e7ba52", "#c7c7c7", "#aec7e8", "#1f77b4"],
          independent: true
        }
      },
      tooltip: [
        { field: "sizeCategory", type: "nominal", title: "Size" },
        { aggregate: "count", type: "quantitative", title: "Count" }
      ]
    },
    title: "Size Category (click to filter)"
  };

  // Line chart determining the timeline
  const timeline = {
    width: w,
    height: timelineHeight,
    data: { url: EMBEDDINGS_2D_FILE },
    transform: [
      ...baseTransform,
      { filter: { param: "embedBrush", empty: true } },
      { filter: { param: "durationBrush", empty: true } },
      { filter: { param: "programSel", empty: true } },
      { filter: { param: "typeSel", empty: true } },
      { filter: { param: "sizeSel", empty: true } }
    ],
    mark: { type: "line", point: true, strokeWidth: 2 },
    encoding: {
      x: {
        field: "startYear",
        type: "ordinal",
        title: "Start Year"
      },
      y: {
        aggregate: "count",
        type: "quantitative",
        title: "Projects"
      },
      color: { value: "#4c78a8" },
      tooltip: [
        { field: "startYear", type: "ordinal", title: "Start Year" },
        { aggregate: "count", type: "quantitative", title: "Count" }
      ]
    },
    title: "Line Chart determining the Timeline (updates with filters)"
  };

  return {
    $schema: "https://vega.github.io/schema/vega-lite/v5.json",
    vconcat: [
      { hconcat: [scatter, programBar], spacing: 15 },
      durationHist,
      typeDonut,
      sizeBar,
      timeline
    ],
    spacing: 20,
    center: true,
    resolve: {
    scale: { color: "independent" }
    },
    config: {
      view: { stroke: null },
      axis: { labelFontSize: 11, titleFontSize: 12, grid: false },
      legend: { labelLimit: 200, titleFontSize: 12, labelFontSize: 11 }
    }
  };
}

function render() {
  const el = document.getElementById("app");
  const spec = specifications(el.clientWidth, el.clientHeight);
  vegaEmbed("#app", spec, { actions: false, renderer: "svg" });
}

document.addEventListener("DOMContentLoaded", () => {
  render();
  window.addEventListener("resize", () => render());
});
