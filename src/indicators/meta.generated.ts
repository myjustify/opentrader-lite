/* eslint-disable */
/**
 * 自动生成，勿手改。重新生成：
 *   node scripts/gen-indicator-meta.mjs
 *
 * 来源：lightweight-charts-indicators@0.28.1 的 sources 入口（指标源码里的字面量）。
 * 只含参数定义（inputs）、绘图配置（plots）、默认参数（defaults）与是否主图（overlay）。
 */
export interface MetaInput {
  id: string;
  type: string;
  title: string;
  defval?: unknown;
  min?: number;
  max?: number;
  step?: number;
  options?: (string | number)[];
  group?: string;
}

export interface MetaPlot {
  id: string;
  title?: string;
  color?: string;
  lineWidth?: number;
  style?: string;
}

export interface MetaEntry {
  inputs?: MetaInput[];
  plots?: MetaPlot[];
  defaults?: Record<string, unknown>;
  overlay?: boolean;
}

export const INDICATOR_META: Record<string, MetaEntry> = {
  "sma": {
    "inputs": [
      {
        "id": "len",
        "type": "int",
        "title": "Length",
        "defval": 9,
        "min": 1
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      },
      {
        "id": "offset",
        "type": "int",
        "title": "Offset",
        "defval": 0,
        "min": -500,
        "max": 500
      },
      {
        "id": "maType",
        "type": "string",
        "title": "Type",
        "defval": "None",
        "options": [
          "None",
          "SMA",
          "SMA + Bollinger Bands",
          "EMA",
          "SMMA (RMA)",
          "WMA",
          "VWMA"
        ],
        "group": "Smoothing"
      },
      {
        "id": "maLength",
        "type": "int",
        "title": "Length",
        "defval": 14,
        "group": "Smoothing"
      },
      {
        "id": "bbMult",
        "type": "float",
        "title": "BB StdDev",
        "defval": 2,
        "min": 0.001,
        "max": 50,
        "step": 0.5,
        "group": "Smoothing"
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "MA",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "SMA-based MA",
        "color": "#E2CC00",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Upper Bollinger Band",
        "color": "#089981",
        "lineWidth": 1
      },
      {
        "id": "plot3",
        "title": "Lower Bollinger Band",
        "color": "#089981",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "len": 9,
      "src": "close",
      "offset": 0,
      "maType": "None",
      "maLength": 14,
      "bbMult": 2
    },
    "overlay": true
  },
  "adr": {
    "inputs": [
      {
        "id": "lengthInput",
        "type": "int",
        "title": "Length",
        "defval": 14
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "ADR",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "lengthInput": 14
    },
    "overlay": false
  },
  "alma": {
    "inputs": [
      {
        "id": "lengthInput",
        "type": "int",
        "title": "Length",
        "defval": 9,
        "min": 1
      },
      {
        "id": "offsetInput",
        "type": "float",
        "title": "Offset",
        "defval": 0.85,
        "step": 0.01
      },
      {
        "id": "sigmaInput",
        "type": "float",
        "title": "Sigma",
        "defval": 6
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "ALMA",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "lengthInput": 9,
      "offsetInput": 0.85,
      "sigmaInput": 6
    },
    "overlay": true
  },
  "atr": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 14,
        "min": 1
      },
      {
        "id": "smoothing",
        "type": "string",
        "title": "Smoothing",
        "defval": "RMA",
        "options": [
          "RMA",
          "SMA",
          "EMA",
          "WMA"
        ]
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "ATR",
        "color": "#B71C1C",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 14,
      "smoothing": "RMA"
    },
    "overlay": false
  },
  "bb": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 20,
        "min": 1
      },
      {
        "id": "maType",
        "type": "string",
        "title": "Basis MA Type",
        "defval": "SMA",
        "options": [
          "SMA",
          "EMA",
          "SMMA (RMA)",
          "WMA",
          "VWMA"
        ]
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      },
      {
        "id": "mult",
        "type": "float",
        "title": "StdDev",
        "defval": 2,
        "min": 0.001,
        "max": 50
      },
      {
        "id": "offset",
        "type": "int",
        "title": "Offset",
        "defval": 0,
        "min": -500,
        "max": 500
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Basis",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Upper",
        "color": "#F23645",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Lower",
        "color": "#089981",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 20,
      "maType": "SMA",
      "src": "close",
      "mult": 2,
      "offset": 0
    },
    "overlay": true
  },
  "bop": {
    "plots": [
      {
        "id": "plot0",
        "title": "BOP",
        "color": "#FF0000",
        "lineWidth": 1
      }
    ],
    "defaults": {},
    "overlay": false
  },
  "cci": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "length",
        "defval": 20,
        "min": 1
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "hlc3"
      },
      {
        "id": "maType",
        "type": "string",
        "title": "Type",
        "defval": "SMA",
        "options": [
          "None",
          "SMA",
          "SMA + Bollinger Bands",
          "EMA",
          "SMMA (RMA)",
          "WMA",
          "VWMA"
        ],
        "group": "Smoothing"
      },
      {
        "id": "maLength",
        "type": "int",
        "title": "Length",
        "defval": 14,
        "group": "Smoothing"
      },
      {
        "id": "bbMult",
        "type": "float",
        "title": "BB StdDev",
        "defval": 2,
        "min": 0.001,
        "max": 50,
        "step": 0.5,
        "group": "Smoothing"
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "CCI",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "CCI-based MA",
        "color": "#E2CC00",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Upper Bollinger Band",
        "color": "#089981",
        "lineWidth": 1
      },
      {
        "id": "plot3",
        "title": "Lower Bollinger Band",
        "color": "#089981",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 20,
      "src": "hlc3",
      "maType": "SMA",
      "maLength": 14,
      "bbMult": 2
    },
    "overlay": false
  },
  "dema": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "length",
        "defval": 9,
        "min": 1
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "DEMA",
        "color": "#43A047",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 9,
      "src": "close"
    },
    "overlay": true
  },
  "ema": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 9,
        "min": 1
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      },
      {
        "id": "offset",
        "type": "int",
        "title": "Offset",
        "defval": 0,
        "min": -500,
        "max": 500
      },
      {
        "id": "maType",
        "type": "string",
        "title": "Type",
        "defval": "None",
        "options": [
          "None",
          "SMA",
          "SMA + Bollinger Bands",
          "EMA",
          "SMMA (RMA)",
          "WMA",
          "VWMA"
        ],
        "group": "Smoothing"
      },
      {
        "id": "maLength",
        "type": "int",
        "title": "Length",
        "defval": 14,
        "group": "Smoothing"
      },
      {
        "id": "bbMult",
        "type": "float",
        "title": "BB StdDev",
        "defval": 2,
        "min": 0.001,
        "max": 50,
        "step": 0.5,
        "group": "Smoothing"
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "EMA",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "EMA-based MA",
        "color": "#E2CC00",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Upper Bollinger Band",
        "color": "#089981",
        "lineWidth": 1
      },
      {
        "id": "plot3",
        "title": "Lower Bollinger Band",
        "color": "#089981",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 9,
      "src": "close",
      "offset": 0,
      "maType": "None",
      "maLength": 14,
      "bbMult": 2
    },
    "overlay": true
  },
  "hma": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 9,
        "min": 2
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "HMA",
        "color": "#00897B",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 9,
      "src": "close"
    },
    "overlay": true
  },
  "ichimoku": {
    "inputs": [
      {
        "id": "conversionPeriods",
        "type": "int",
        "title": "Conversion Line Length",
        "defval": 9,
        "min": 1
      },
      {
        "id": "basePeriods",
        "type": "int",
        "title": "Base Line Length",
        "defval": 26,
        "min": 1
      },
      {
        "id": "laggingSpan2Periods",
        "type": "int",
        "title": "Leading Span B Length",
        "defval": 52,
        "min": 1
      },
      {
        "id": "displacement",
        "type": "int",
        "title": "Lagging Span",
        "defval": 26,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Conversion Line",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Base Line",
        "color": "#B71C1C",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Lagging Span",
        "color": "#43A047",
        "lineWidth": 1
      },
      {
        "id": "plot3",
        "title": "Leading Span A",
        "color": "#A5D6A7",
        "lineWidth": 1
      },
      {
        "id": "plot4",
        "title": "Leading Span B",
        "color": "#EF9A9A",
        "lineWidth": 1
      },
      {
        "id": "plot7",
        "title": "Kumo Cloud Upper Line",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot8",
        "title": "Kumo Cloud Lower Line",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "conversionPeriods": 9,
      "basePeriods": 26,
      "laggingSpan2Periods": 52,
      "displacement": 26
    },
    "overlay": true
  },
  "keltner": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "length",
        "defval": 20,
        "min": 1
      },
      {
        "id": "mult",
        "type": "float",
        "title": "Multiplier",
        "defval": 2
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      },
      {
        "id": "useEMA",
        "type": "bool",
        "title": "Use Exponential MA",
        "defval": true
      },
      {
        "id": "bandsStyle",
        "type": "string",
        "title": "Bands Style",
        "defval": "Average True Range",
        "options": [
          "Average True Range",
          "True Range",
          "Range"
        ]
      },
      {
        "id": "atrLength",
        "type": "int",
        "title": "ATR Length",
        "defval": 10
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Upper",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Basis",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Lower",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 20,
      "mult": 2,
      "src": "close",
      "useEMA": true,
      "bandsStyle": "Average True Range",
      "atrLength": 10
    },
    "overlay": true
  },
  "lsma": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 25
      },
      {
        "id": "offset",
        "type": "int",
        "title": "Offset",
        "defval": 0
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "LSMA",
        "color": "#FF6D00",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 25,
      "offset": 0,
      "src": "close"
    },
    "overlay": true
  },
  "macd": {
    "inputs": [
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      },
      {
        "id": "fastLength",
        "type": "int",
        "title": "Fast length",
        "defval": 12,
        "min": 1
      },
      {
        "id": "slowLength",
        "type": "int",
        "title": "Slow length",
        "defval": 26,
        "min": 1
      },
      {
        "id": "signalLength",
        "type": "int",
        "title": "Signal length",
        "defval": 9,
        "min": 1
      },
      {
        "id": "oscMaType",
        "type": "string",
        "title": "Oscillator MA type",
        "defval": "EMA",
        "options": [
          "EMA",
          "SMA"
        ]
      },
      {
        "id": "signalMaType",
        "type": "string",
        "title": "Signal MA type",
        "defval": "EMA",
        "options": [
          "EMA",
          "SMA"
        ]
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Histogram",
        "color": "#2962FF",
        "lineWidth": 1,
        "style": "columns"
      },
      {
        "id": "plot1",
        "title": "MACD",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Signal line",
        "color": "#FF6D00",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "src": "close",
      "fastLength": 12,
      "slowLength": 26,
      "signalLength": 9,
      "oscMaType": "EMA",
      "signalMaType": "EMA"
    },
    "overlay": false
  },
  "mass-index": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "length",
        "defval": 10,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Mass Index",
        "color": "#E91E63",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 10
    },
    "overlay": false
  },
  "mc-ginley-dynamic": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "length",
        "defval": 14,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "McGinley Dynamic",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 14
    },
    "overlay": true
  },
  "momentum": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 10,
        "min": 1
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Mom",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 10,
      "src": "close"
    },
    "overlay": false
  },
  "obv": {
    "inputs": [
      {
        "id": "maType",
        "type": "string",
        "title": "Type",
        "defval": "None",
        "options": [
          "None",
          "SMA",
          "SMA + Bollinger Bands",
          "EMA",
          "SMMA (RMA)",
          "WMA",
          "VWMA"
        ],
        "group": "Smoothing"
      },
      {
        "id": "maLength",
        "type": "int",
        "title": "Length",
        "defval": 14,
        "group": "Smoothing"
      },
      {
        "id": "bbMult",
        "type": "float",
        "title": "BB StdDev",
        "defval": 2,
        "min": 0.001,
        "max": 50,
        "step": 0.5,
        "group": "Smoothing"
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "OnBalanceVolume",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "OBV-based MA",
        "color": "#FDD835",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Upper Bollinger Band",
        "color": "#4CAF50",
        "lineWidth": 1
      },
      {
        "id": "plot3",
        "title": "Lower Bollinger Band",
        "color": "#4CAF50",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "maType": "None",
      "maLength": 14,
      "bbMult": 2
    },
    "overlay": false
  },
  "roc": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "length",
        "defval": 9,
        "min": 1
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "ROC",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 9,
      "src": "close"
    },
    "overlay": false
  },
  "rsi": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "RSI Length",
        "defval": 14,
        "min": 1,
        "group": "RSI Settings"
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close",
        "group": "RSI Settings"
      },
      {
        "id": "calculateDivergence",
        "type": "bool",
        "title": "Calculate Divergence",
        "defval": false,
        "group": "RSI Settings"
      },
      {
        "id": "maType",
        "type": "string",
        "title": "Type",
        "defval": "SMA",
        "options": [
          "None",
          "SMA",
          "SMA + Bollinger Bands",
          "EMA",
          "SMMA (RMA)",
          "WMA",
          "VWMA"
        ],
        "group": "Smoothing"
      },
      {
        "id": "maLength",
        "type": "int",
        "title": "Length",
        "defval": 14,
        "group": "Smoothing"
      },
      {
        "id": "bbMult",
        "type": "float",
        "title": "BB StdDev",
        "defval": 2,
        "min": 0.001,
        "max": 50,
        "step": 0.5,
        "group": "Smoothing"
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "RSI",
        "color": "#7E57C2",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "RSI-based MA",
        "color": "#E2CC00",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Upper Bollinger Band",
        "color": "#089981",
        "lineWidth": 1
      },
      {
        "id": "plot3",
        "title": "Lower Bollinger Band",
        "color": "#089981",
        "lineWidth": 1
      },
      {
        "id": "plot6",
        "title": "Plot",
        "color": "transparent",
        "lineWidth": 0
      },
      {
        "id": "plot4",
        "title": "Regular Bullish",
        "color": "#4CAF50",
        "lineWidth": 2
      },
      {
        "id": "plot5",
        "title": "Regular Bearish",
        "color": "#FF5252",
        "lineWidth": 2
      }
    ],
    "defaults": {
      "length": 14,
      "src": "close",
      "calculateDivergence": false,
      "maType": "SMA",
      "maLength": 14,
      "bbMult": 2
    },
    "overlay": false
  },
  "stoch": {
    "inputs": [
      {
        "id": "periodK",
        "type": "int",
        "title": "%K Length",
        "defval": 14,
        "min": 1
      },
      {
        "id": "smoothK",
        "type": "int",
        "title": "%K Smoothing",
        "defval": 1,
        "min": 1
      },
      {
        "id": "periodD",
        "type": "int",
        "title": "%D Smoothing",
        "defval": 3,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "%K",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "%D",
        "color": "#FF6D00",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "periodK": 14,
      "smoothK": 1,
      "periodD": 3
    },
    "overlay": false
  },
  "tema": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "length",
        "defval": 9,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "TEMA",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 9
    },
    "overlay": true
  },
  "vwma": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 20,
        "min": 1
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      },
      {
        "id": "offset",
        "type": "int",
        "title": "Offset",
        "defval": 0,
        "min": -500,
        "max": 500
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "VWMA",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 20,
      "src": "close",
      "offset": 0
    },
    "overlay": true
  },
  "wma": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 9,
        "min": 1
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      },
      {
        "id": "offset",
        "type": "int",
        "title": "Offset",
        "defval": 0,
        "min": -500,
        "max": 500
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "WMA",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 9,
      "src": "close",
      "offset": 0
    },
    "overlay": true
  },
  "donchian": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "length",
        "defval": 20,
        "min": 1
      },
      {
        "id": "offset",
        "type": "int",
        "title": "Offset",
        "defval": 0
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Basis",
        "color": "#FF6D00",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Upper",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Lower",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 20,
      "offset": 0
    },
    "overlay": true
  },
  "parabolic-sar": {
    "inputs": [
      {
        "id": "start",
        "type": "float",
        "title": "start",
        "defval": 0.02
      },
      {
        "id": "increment",
        "type": "float",
        "title": "increment",
        "defval": 0.02
      },
      {
        "id": "maximum",
        "type": "float",
        "title": "Max value",
        "defval": 0.2
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "ParabolicSAR",
        "color": "#2962FF",
        "lineWidth": 1,
        "style": "cross"
      }
    ],
    "defaults": {
      "start": 0.02,
      "increment": 0.02,
      "maximum": 0.2
    },
    "overlay": true
  },
  "supertrend": {
    "inputs": [
      {
        "id": "atrPeriod",
        "type": "int",
        "title": "ATR Length",
        "defval": 10,
        "min": 1
      },
      {
        "id": "factor",
        "type": "float",
        "title": "Factor",
        "defval": 3,
        "min": 0.01,
        "step": 0.01
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Up Trend",
        "color": "#089981",
        "lineWidth": 1,
        "style": "linebr"
      },
      {
        "id": "plot1",
        "title": "Down Trend",
        "color": "#F23645",
        "lineWidth": 1,
        "style": "linebr"
      },
      {
        "id": "plot2",
        "title": "Body Middle",
        "color": "#00000000",
        "lineWidth": 0
      }
    ],
    "defaults": {
      "atrPeriod": 10,
      "factor": 3
    },
    "overlay": true
  },
  "adx": {
    "inputs": [
      {
        "id": "adxSmoothing",
        "type": "int",
        "title": "ADX Smoothing",
        "defval": 14
      },
      {
        "id": "diLength",
        "type": "int",
        "title": "DI Length",
        "defval": 14
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "ADX",
        "color": "#F23645",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "adxSmoothing": 14,
      "diLength": 14
    },
    "overlay": false
  },
  "awesome-oscillator": {
    "plots": [
      {
        "id": "plot0",
        "title": "AO",
        "color": "#009688",
        "lineWidth": 1,
        "style": "columns"
      }
    ],
    "defaults": {},
    "overlay": false
  },
  "bbtrend": {
    "inputs": [
      {
        "id": "shortLength",
        "type": "int",
        "title": "Short BB Length",
        "defval": 20,
        "min": 1
      },
      {
        "id": "longLength",
        "type": "int",
        "title": "Long BB Length",
        "defval": 50,
        "min": 1
      },
      {
        "id": "stdDev",
        "type": "float",
        "title": "StdDev",
        "defval": 2,
        "min": 0.001
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "BBTrend",
        "color": "#089981",
        "lineWidth": 1,
        "style": "columns"
      }
    ],
    "defaults": {
      "shortLength": 20,
      "longLength": 50,
      "stdDev": 2
    },
    "overlay": false
  },
  "bull-bear-power": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 13
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "BBPower",
        "color": "#089981",
        "lineWidth": 1,
        "style": "columns"
      }
    ],
    "defaults": {
      "length": 13
    },
    "overlay": false
  },
  "chande-mo": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "length",
        "defval": 9,
        "min": 1
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Chande MO",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 9,
      "src": "close"
    },
    "overlay": false
  },
  "dpo": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 21,
        "min": 1
      },
      {
        "id": "centered",
        "type": "bool",
        "title": "Centered",
        "defval": false
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "DPO",
        "color": "#43A047",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 21,
      "centered": false
    },
    "overlay": false
  },
  "elder-force": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "length",
        "defval": 13,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Elder Force Index",
        "color": "#F44336",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 13
    },
    "overlay": false
  },
  "hist-volatility": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "length",
        "defval": 10,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "HV",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 10
    },
    "overlay": false
  },
  "ma-cross": {
    "inputs": [
      {
        "id": "shortLength",
        "type": "int",
        "title": "Short MA Length",
        "defval": 9,
        "min": 1
      },
      {
        "id": "longLength",
        "type": "int",
        "title": "Long MA Length",
        "defval": 21,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Short MA",
        "color": "#FF6D00",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Long MA",
        "color": "#43A047",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Cross",
        "color": "#2962FF",
        "lineWidth": 4,
        "style": "cross"
      }
    ],
    "defaults": {
      "shortLength": 9,
      "longLength": 21
    },
    "overlay": true
  },
  "ma-ribbon": {
    "inputs": [
      {
        "id": "showMa1",
        "type": "bool",
        "title": "MA #1",
        "defval": true
      },
      {
        "id": "ma1Type",
        "type": "string",
        "title": "",
        "defval": "SMA",
        "options": [
          "SMA",
          "EMA",
          "SMMA (RMA)",
          "WMA",
          "VWMA"
        ]
      },
      {
        "id": "ma1Source",
        "type": "source",
        "title": "",
        "defval": "close"
      },
      {
        "id": "ma1Length",
        "type": "int",
        "title": "",
        "defval": 20,
        "min": 1
      },
      {
        "id": "ma1Color",
        "type": "color",
        "title": "",
        "defval": "#F6C309"
      },
      {
        "id": "showMa2",
        "type": "bool",
        "title": "MA #2",
        "defval": true
      },
      {
        "id": "ma2Type",
        "type": "string",
        "title": "",
        "defval": "SMA",
        "options": [
          "SMA",
          "EMA",
          "SMMA (RMA)",
          "WMA",
          "VWMA"
        ]
      },
      {
        "id": "ma2Source",
        "type": "source",
        "title": "",
        "defval": "close"
      },
      {
        "id": "ma2Length",
        "type": "int",
        "title": "",
        "defval": 50,
        "min": 1
      },
      {
        "id": "ma2Color",
        "type": "color",
        "title": "",
        "defval": "#FB9800"
      },
      {
        "id": "showMa3",
        "type": "bool",
        "title": "MA #3",
        "defval": true
      },
      {
        "id": "ma3Type",
        "type": "string",
        "title": "",
        "defval": "SMA",
        "options": [
          "SMA",
          "EMA",
          "SMMA (RMA)",
          "WMA",
          "VWMA"
        ]
      },
      {
        "id": "ma3Source",
        "type": "source",
        "title": "",
        "defval": "close"
      },
      {
        "id": "ma3Length",
        "type": "int",
        "title": "",
        "defval": 100,
        "min": 1
      },
      {
        "id": "ma3Color",
        "type": "color",
        "title": "",
        "defval": "#FB6500"
      },
      {
        "id": "showMa4",
        "type": "bool",
        "title": "MA #4",
        "defval": true
      },
      {
        "id": "ma4Type",
        "type": "string",
        "title": "",
        "defval": "SMA",
        "options": [
          "SMA",
          "EMA",
          "SMMA (RMA)",
          "WMA",
          "VWMA"
        ]
      },
      {
        "id": "ma4Source",
        "type": "source",
        "title": "",
        "defval": "close"
      },
      {
        "id": "ma4Length",
        "type": "int",
        "title": "",
        "defval": 200,
        "min": 1
      },
      {
        "id": "ma4Color",
        "type": "color",
        "title": "",
        "defval": "#F60C0C"
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "MA #1",
        "color": "#F6C309",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "MA #2",
        "color": "#FB9800",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "MA #3",
        "color": "#FB6500",
        "lineWidth": 1
      },
      {
        "id": "plot3",
        "title": "MA #4",
        "color": "#F60C0C",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "showMa1": true,
      "ma1Type": "SMA",
      "ma1Source": "close",
      "ma1Length": 20,
      "ma1Color": "#F6C309",
      "showMa2": true,
      "ma2Type": "SMA",
      "ma2Source": "close",
      "ma2Length": 50,
      "ma2Color": "#FB9800",
      "showMa3": true,
      "ma3Type": "SMA",
      "ma3Source": "close",
      "ma3Length": 100,
      "ma3Color": "#FB6500",
      "showMa4": true,
      "ma4Type": "SMA",
      "ma4Source": "close",
      "ma4Length": 200,
      "ma4Color": "#F60C0C"
    },
    "overlay": true
  },
  "median": {
    "inputs": [
      {
        "id": "source",
        "type": "source",
        "title": "Median Source",
        "defval": "hl2"
      },
      {
        "id": "length",
        "type": "int",
        "title": "Median Length",
        "defval": 3
      },
      {
        "id": "atrLength",
        "type": "int",
        "title": "ATR Length",
        "defval": 14
      },
      {
        "id": "atrMult",
        "type": "int",
        "title": "ATR Multiplier",
        "defval": 2
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Median",
        "color": "#F23645",
        "lineWidth": 3
      },
      {
        "id": "plot1",
        "title": "Upper Band",
        "color": "#00E676",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Lower Band",
        "color": "#E040FB",
        "lineWidth": 1
      },
      {
        "id": "plot3",
        "title": "Median EMA",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "source": "hl2",
      "length": 3,
      "atrLength": 14,
      "atrMult": 2
    },
    "overlay": true
  },
  "mfi": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 14,
        "min": 1,
        "max": 2000
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "MF",
        "color": "#7E57C2",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 14
    },
    "overlay": false
  },
  "pvt": {
    "plots": [
      {
        "id": "plot0",
        "title": "PVT",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {},
    "overlay": false
  },
  "rvi": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 10,
        "min": 1
      },
      {
        "id": "offset",
        "type": "int",
        "title": "Offset",
        "defval": 0,
        "min": -500,
        "max": 500
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "RVGI",
        "color": "#008000",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Signal",
        "color": "#FF0000",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 10,
      "offset": 0
    },
    "overlay": false
  },
  "smi-ergodic": {
    "inputs": [
      {
        "id": "longLength",
        "type": "int",
        "title": "Long Length",
        "defval": 20,
        "min": 1
      },
      {
        "id": "shortLength",
        "type": "int",
        "title": "Short Length",
        "defval": 5,
        "min": 1
      },
      {
        "id": "signalLength",
        "type": "int",
        "title": "Signal Line Length",
        "defval": 5,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "SMI",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Signal",
        "color": "#FF6D00",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "longLength": 20,
      "shortLength": 5,
      "signalLength": 5
    },
    "overlay": false
  },
  "smi-ergodic-osc": {
    "inputs": [
      {
        "id": "longLength",
        "type": "int",
        "title": "Long Length",
        "defval": 20,
        "min": 1
      },
      {
        "id": "shortLength",
        "type": "int",
        "title": "Short Length",
        "defval": 5,
        "min": 1
      },
      {
        "id": "signalLength",
        "type": "int",
        "title": "Signal Line Length",
        "defval": 5,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "SMI Ergodic Oscillator",
        "color": "#FF5252",
        "lineWidth": 1,
        "style": "histogram"
      }
    ],
    "defaults": {
      "longLength": 20,
      "shortLength": 5,
      "signalLength": 5
    },
    "overlay": false
  },
  "smma": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 7,
        "min": 1
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "SMMA",
        "color": "#673AB7",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 7,
      "src": "close"
    },
    "overlay": true
  },
  "stdev": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "length",
        "defval": 20,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "StDev",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 20
    },
    "overlay": false
  },
  "stoch-rsi": {
    "inputs": [
      {
        "id": "smoothK",
        "type": "int",
        "title": "K",
        "defval": 3,
        "min": 1
      },
      {
        "id": "smoothD",
        "type": "int",
        "title": "D",
        "defval": 3,
        "min": 1
      },
      {
        "id": "lengthRSI",
        "type": "int",
        "title": "RSI Length",
        "defval": 14,
        "min": 1
      },
      {
        "id": "lengthStoch",
        "type": "int",
        "title": "Stochastic Length",
        "defval": 14,
        "min": 1
      },
      {
        "id": "src",
        "type": "source",
        "title": "RSI Source",
        "defval": "close"
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "K",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "D",
        "color": "#FF6D00",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "smoothK": 3,
      "smoothD": 3,
      "lengthRSI": 14,
      "lengthStoch": 14,
      "src": "close"
    },
    "overlay": false
  },
  "trend-strength": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 14,
        "min": 2
      },
      {
        "id": "bullishColor",
        "type": "color",
        "title": "Bullish Color",
        "defval": "#0899811A"
      },
      {
        "id": "bearishColor",
        "type": "color",
        "title": "Bearish Color",
        "defval": "#F236451A"
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Trend Strength Index",
        "color": "#7E57C2",
        "lineWidth": 1
      },
      {
        "id": "plot3",
        "title": "Plot",
        "color": "transparent",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 14,
      "bullishColor": "#0899811A",
      "bearishColor": "#F236451A"
    },
    "overlay": false
  },
  "tsi": {
    "inputs": [
      {
        "id": "longLength",
        "type": "int",
        "title": "Long Length",
        "defval": 25
      },
      {
        "id": "shortLength",
        "type": "int",
        "title": "Short Length",
        "defval": 13
      },
      {
        "id": "signalLength",
        "type": "int",
        "title": "Signal Length",
        "defval": 13
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "True Strength Index",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Signal",
        "color": "#E91E63",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "longLength": 25,
      "shortLength": 13,
      "signalLength": 13
    },
    "overlay": false
  },
  "volume-osc": {
    "inputs": [
      {
        "id": "shortLength",
        "type": "int",
        "title": "Fast length",
        "defval": 12,
        "min": 1
      },
      {
        "id": "longLength",
        "type": "int",
        "title": "Slow length",
        "defval": 26,
        "min": 1
      },
      {
        "id": "signalLength",
        "type": "int",
        "title": "Signal length",
        "defval": 9,
        "min": 1
      },
      {
        "id": "oscMaType",
        "type": "string",
        "title": "Oscillator MA type",
        "defval": "EMA",
        "options": [
          "EMA",
          "SMA"
        ]
      },
      {
        "id": "signalMaType",
        "type": "string",
        "title": "Signal MA type",
        "defval": "EMA",
        "options": [
          "EMA",
          "SMA"
        ]
      }
    ],
    "plots": [
      {
        "id": "histogram",
        "title": "Histogram",
        "color": "#2962FF",
        "lineWidth": 1,
        "style": "columns"
      },
      {
        "id": "plot0",
        "title": "PVO",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "signal",
        "title": "Signal line",
        "color": "#FF6D00",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "shortLength": 12,
      "longLength": 26,
      "signalLength": 9,
      "oscMaType": "EMA",
      "signalMaType": "EMA"
    },
    "overlay": false
  },
  "vortex": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 14,
        "min": 2
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "VI +",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "VI -",
        "color": "#E91E63",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 14
    },
    "overlay": false
  },
  "williams-alligator": {
    "inputs": [
      {
        "id": "jawLength",
        "type": "int",
        "title": "Jaw Length",
        "defval": 13,
        "min": 1
      },
      {
        "id": "teethLength",
        "type": "int",
        "title": "Teeth Length",
        "defval": 8,
        "min": 1
      },
      {
        "id": "lipsLength",
        "type": "int",
        "title": "Lips Length",
        "defval": 5,
        "min": 1
      },
      {
        "id": "jawOffset",
        "type": "int",
        "title": "Jaw Offset",
        "defval": 8
      },
      {
        "id": "teethOffset",
        "type": "int",
        "title": "Teeth Offset",
        "defval": 5
      },
      {
        "id": "lipsOffset",
        "type": "int",
        "title": "Lips Offset",
        "defval": 3
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Jaw",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Teeth",
        "color": "#E91E63",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Lips",
        "color": "#66BB6A",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "jawLength": 13,
      "teethLength": 8,
      "lipsLength": 5,
      "jawOffset": 8,
      "teethOffset": 5,
      "lipsOffset": 3
    },
    "overlay": true
  },
  "williams-r": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 14
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "%R",
        "color": "#7E57C2",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 14,
      "src": "close"
    },
    "overlay": false
  },
  "woodies-cci": {
    "inputs": [
      {
        "id": "turboLength",
        "type": "int",
        "title": "CCI Turbo Length",
        "defval": 6,
        "min": 3,
        "max": 14
      },
      {
        "id": "cciLength",
        "type": "int",
        "title": "CCI 14 Length",
        "defval": 14,
        "min": 7,
        "max": 20
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "CCI Turbo Histogram",
        "color": "#2962FF",
        "lineWidth": 1,
        "style": "histogram"
      },
      {
        "id": "plot1",
        "title": "CCI Turbo",
        "color": "#009688",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "CCI 14",
        "color": "#F44336",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "turboLength": 6,
      "cciLength": 14
    },
    "overlay": false
  },
  "bb-percent-b": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 20,
        "min": 1
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      },
      {
        "id": "mult",
        "type": "float",
        "title": "StdDev",
        "defval": 2,
        "min": 0.001,
        "max": 50
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Bollinger Bands %b",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 20,
      "src": "close",
      "mult": 2
    },
    "overlay": false
  },
  "bb-bandwidth": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 20,
        "min": 1
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      },
      {
        "id": "mult",
        "type": "float",
        "title": "StdDev",
        "defval": 2,
        "min": 0.001,
        "max": 50
      },
      {
        "id": "expansionLength",
        "type": "int",
        "title": "Highest Expansion Length",
        "defval": 125,
        "min": 1
      },
      {
        "id": "contractionLength",
        "type": "int",
        "title": "Lowest Contraction Length",
        "defval": 125,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Bollinger BandWidth",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Highest Expansion",
        "color": "#F2364580",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Lowest Contraction",
        "color": "#08998180",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 20,
      "src": "close",
      "mult": 2,
      "expansionLength": 125,
      "contractionLength": 125
    },
    "overlay": false
  },
  "chaikin-mf": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "length",
        "defval": 20,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "CMF",
        "color": "#43A047",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 20
    },
    "overlay": false
  },
  "envelope": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 20,
        "min": 1
      },
      {
        "id": "percent",
        "type": "float",
        "title": "Percent",
        "defval": 10
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      },
      {
        "id": "exponential",
        "type": "bool",
        "title": "Exponential",
        "defval": false
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Basis",
        "color": "#FF6D00",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Upper",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Lower",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 20,
      "percent": 10,
      "src": "close",
      "exponential": false
    },
    "overlay": true
  },
  "price-oscillator": {
    "inputs": [
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      },
      {
        "id": "shortLength",
        "type": "int",
        "title": "Fast length",
        "defval": 12,
        "min": 1
      },
      {
        "id": "longLength",
        "type": "int",
        "title": "Slow length",
        "defval": 26,
        "min": 1
      },
      {
        "id": "signalLength",
        "type": "int",
        "title": "Signal length",
        "defval": 9,
        "min": 1
      },
      {
        "id": "oscMaType",
        "type": "string",
        "title": "Oscillator MA type",
        "defval": "EMA",
        "options": [
          "EMA",
          "SMA"
        ]
      },
      {
        "id": "signalMaType",
        "type": "string",
        "title": "Signal MA type",
        "defval": "EMA",
        "options": [
          "EMA",
          "SMA"
        ]
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Histogram",
        "color": "#2962FF",
        "lineWidth": 1,
        "style": "columns"
      },
      {
        "id": "plot1",
        "title": "PPO",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Signal line",
        "color": "#FF6D00",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "src": "close",
      "shortLength": 12,
      "longLength": 26,
      "signalLength": 9,
      "oscMaType": "EMA",
      "signalMaType": "EMA"
    },
    "overlay": false
  },
  "aroon": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "length",
        "defval": 14,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Aroon Up",
        "color": "#FB8C00",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Aroon Down",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 14
    },
    "overlay": false
  },
  "coppock-curve": {
    "inputs": [
      {
        "id": "wmaLength",
        "type": "int",
        "title": "WMA Length",
        "defval": 10
      },
      {
        "id": "longRocLength",
        "type": "int",
        "title": "Long RoC Length",
        "defval": 14
      },
      {
        "id": "shortRocLength",
        "type": "int",
        "title": "Short RoC Length",
        "defval": 11
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Coppock Curve",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "wmaLength": 10,
      "longRocLength": 14,
      "shortRocLength": 11
    },
    "overlay": false
  },
  "choppiness": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "length",
        "defval": 14,
        "min": 1
      },
      {
        "id": "offset",
        "type": "int",
        "title": "Offset",
        "defval": 0,
        "min": -500,
        "max": 500
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "CHOP",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 14,
      "offset": 0
    },
    "overlay": false
  },
  "eom": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "length",
        "defval": 14,
        "min": 1
      },
      {
        "id": "divisor",
        "type": "int",
        "title": "Divisor",
        "defval": 10000,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "EOM",
        "color": "#43A047",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 14,
      "divisor": 10000
    },
    "overlay": false
  },
  "chaikin-osc": {
    "inputs": [
      {
        "id": "fast",
        "type": "int",
        "title": "Fast Length",
        "defval": 3,
        "min": 1
      },
      {
        "id": "slow",
        "type": "int",
        "title": "Slow Length",
        "defval": 10,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Chaikin Oscillator",
        "color": "#EC407A",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "fast": 3,
      "slow": 10
    },
    "overlay": false
  },
  "zigzag": {
    "inputs": [
      {
        "id": "deviation",
        "type": "float",
        "title": "Price deviation for reversals (%)",
        "defval": 5,
        "min": 0.00001,
        "max": 100,
        "step": 0.5
      },
      {
        "id": "depth",
        "type": "int",
        "title": "Pivot legs",
        "defval": 10,
        "min": 2
      },
      {
        "id": "lineColor",
        "type": "color",
        "title": "Line color",
        "defval": "#2962FF"
      },
      {
        "id": "extendLast",
        "type": "bool",
        "title": "Extend to last bar",
        "defval": true
      },
      {
        "id": "showPrice",
        "type": "bool",
        "title": "Display reversal price",
        "defval": true
      },
      {
        "id": "showVolume",
        "type": "bool",
        "title": "Display cumulative volume",
        "defval": true
      },
      {
        "id": "showChange",
        "type": "bool",
        "title": "Display reversal price change",
        "defval": true
      },
      {
        "id": "priceDiff",
        "type": "string",
        "title": "",
        "defval": "Absolute",
        "options": [
          "Absolute",
          "Percent"
        ]
      }
    ],
    "defaults": {
      "deviation": 5,
      "depth": 10,
      "lineColor": "#2962FF",
      "extendLast": true,
      "showPrice": true,
      "showVolume": true,
      "showChange": true,
      "priceDiff": "Absolute"
    },
    "overlay": true
  },
  "fisher-transform": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 9,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Fisher",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Trigger",
        "color": "#FF6D00",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 9
    },
    "overlay": false
  },
  "trix": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "length",
        "defval": 18,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "TRIX",
        "color": "#F44336",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 18
    },
    "overlay": false
  },
  "dmi": {
    "inputs": [
      {
        "id": "adxSmoothing",
        "type": "int",
        "title": "ADX Smoothing",
        "defval": 14,
        "min": 1
      },
      {
        "id": "diLength",
        "type": "int",
        "title": "DI Length",
        "defval": 14,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "ADX",
        "color": "#F50057",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "+DI",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "-DI",
        "color": "#FF6D00",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "adxSmoothing": 14,
      "diLength": 14
    },
    "overlay": false
  },
  "klinger": {
    "plots": [
      {
        "id": "plot0",
        "title": "Klinger Oscillator",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Signal",
        "color": "#43A047",
        "lineWidth": 1
      }
    ],
    "defaults": {},
    "overlay": false
  },
  "ultimate-osc": {
    "inputs": [
      {
        "id": "length1",
        "type": "int",
        "title": "Fast Length",
        "defval": 7,
        "min": 1
      },
      {
        "id": "length2",
        "type": "int",
        "title": "Middle Length",
        "defval": 14,
        "min": 1
      },
      {
        "id": "length3",
        "type": "int",
        "title": "Slow Length",
        "defval": 28,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Oscillator",
        "color": "#F44336",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length1": 7,
      "length2": 14,
      "length3": 28
    },
    "overlay": false
  },
  "chande-kroll-stop": {
    "inputs": [
      {
        "id": "atrLength",
        "type": "int",
        "title": "ATR Length (p)",
        "defval": 10,
        "min": 1
      },
      {
        "id": "atrCoeff",
        "type": "int",
        "title": "ATR Coefficient (x)",
        "defval": 1,
        "min": 1
      },
      {
        "id": "stopLength",
        "type": "int",
        "title": "Stop Length (q)",
        "defval": 9,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Stop Long",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Stop Short",
        "color": "#FF6D00",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "atrLength": 10,
      "atrCoeff": 1,
      "stopLength": 9
    },
    "overlay": true
  },
  "relative-volume-at-time": {
    "inputs": [
      {
        "id": "anchorTimeframe",
        "type": "timeframe",
        "title": "Anchor Timeframe",
        "defval": "1D"
      },
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 10,
        "min": 1
      },
      {
        "id": "calculationMode",
        "type": "string",
        "title": "Calculation Mode",
        "defval": "Cumulative",
        "options": [
          "Cumulative",
          "Regular"
        ]
      },
      {
        "id": "adjustRealtime",
        "type": "bool",
        "title": "Adjust Unconfirmed",
        "defval": true
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Relative Volume Ratio",
        "color": "#4CAF504D",
        "lineWidth": 1,
        "style": "columns"
      }
    ],
    "defaults": {
      "anchorTimeframe": "1D",
      "length": 10,
      "calculationMode": "Cumulative",
      "adjustRealtime": true
    },
    "overlay": false
  },
  "rci-ribbon": {
    "inputs": [
      {
        "id": "source",
        "type": "source",
        "title": "Source",
        "defval": "close"
      },
      {
        "id": "shortLength",
        "type": "int",
        "title": "Short RCI Length",
        "defval": 10,
        "min": 1
      },
      {
        "id": "middleLength",
        "type": "int",
        "title": "Middle RCI Length",
        "defval": 30,
        "min": 1
      },
      {
        "id": "longLength",
        "type": "int",
        "title": "Long RCI Length",
        "defval": 50,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Short RCI",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Middle RCI",
        "color": "#F23645",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Long RCI",
        "color": "#4CAF50",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "source": "close",
      "shortLength": 10,
      "middleLength": 30,
      "longLength": 50
    },
    "overlay": false
  },
  "net-volume": {
    "plots": [
      {
        "id": "plot0",
        "title": "Net Volume",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "useCustomTimeframe": false,
      "lowerTimeframe": "1"
    },
    "overlay": false
  },
  "kst": {
    "inputs": [
      {
        "id": "roclen1",
        "type": "int",
        "title": "ROC Length #1",
        "defval": 10,
        "min": 1
      },
      {
        "id": "roclen2",
        "type": "int",
        "title": "ROC Length #2",
        "defval": 15,
        "min": 1
      },
      {
        "id": "roclen3",
        "type": "int",
        "title": "ROC Length #3",
        "defval": 20,
        "min": 1
      },
      {
        "id": "roclen4",
        "type": "int",
        "title": "ROC Length #4",
        "defval": 30,
        "min": 1
      },
      {
        "id": "smalen1",
        "type": "int",
        "title": "SMA Length #1",
        "defval": 10,
        "min": 1
      },
      {
        "id": "smalen2",
        "type": "int",
        "title": "SMA Length #2",
        "defval": 10,
        "min": 1
      },
      {
        "id": "smalen3",
        "type": "int",
        "title": "SMA Length #3",
        "defval": 10,
        "min": 1
      },
      {
        "id": "smalen4",
        "type": "int",
        "title": "SMA Length #4",
        "defval": 15,
        "min": 1
      },
      {
        "id": "siglen",
        "type": "int",
        "title": "Signal Line Length",
        "defval": 9,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "KST",
        "color": "#009688",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Signal",
        "color": "#F44336",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "roclen1": 10,
      "roclen2": 15,
      "roclen3": 20,
      "roclen4": 30,
      "smalen1": 10,
      "smalen2": 10,
      "smalen3": 10,
      "smalen4": 15,
      "siglen": 9
    },
    "overlay": false
  },
  "connors-rsi": {
    "inputs": [
      {
        "id": "lenrsi",
        "type": "int",
        "title": "RSI Length",
        "defval": 3
      },
      {
        "id": "lenupdown",
        "type": "int",
        "title": "UpDown Length",
        "defval": 2
      },
      {
        "id": "lenroc",
        "type": "int",
        "title": "ROC Length",
        "defval": 100
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "CRSI",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "lenrsi": 3,
      "lenupdown": 2,
      "lenroc": 100
    },
    "overlay": false
  },
  "chop-zone": {
    "plots": [
      {
        "id": "plot0",
        "title": "Chop Zone",
        "color": "#26C6DA",
        "lineWidth": 1,
        "style": "columns"
      }
    ],
    "defaults": {},
    "overlay": false
  },
  "rci": {
    "inputs": [
      {
        "id": "source",
        "type": "source",
        "title": "Source",
        "defval": "close"
      },
      {
        "id": "length",
        "type": "int",
        "title": "RCI Length",
        "defval": 10,
        "min": 1
      },
      {
        "id": "maType",
        "type": "string",
        "title": "Type",
        "defval": "SMA",
        "options": [
          "None",
          "SMA",
          "SMA + Bollinger Bands",
          "EMA",
          "SMMA (RMA)",
          "WMA",
          "VWMA"
        ],
        "group": "Smoothing"
      },
      {
        "id": "maLength",
        "type": "int",
        "title": "Length",
        "defval": 14,
        "group": "Smoothing"
      },
      {
        "id": "bbMult",
        "type": "float",
        "title": "BB StdDev",
        "defval": 2,
        "min": 0.001,
        "max": 50,
        "step": 0.5,
        "group": "Smoothing"
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "RCI",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "RCI-based MA",
        "color": "#FDD835",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Upper Bollinger Band",
        "color": "#4CAF50",
        "lineWidth": 1
      },
      {
        "id": "plot3",
        "title": "Lower Bollinger Band",
        "color": "#4CAF50",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "source": "close",
      "length": 10,
      "maType": "SMA",
      "maLength": 14,
      "bbMult": 2
    },
    "overlay": false
  },
  "rvol": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "length",
        "defval": 10,
        "min": 1
      },
      {
        "id": "offset",
        "type": "int",
        "title": "Offset",
        "defval": 0,
        "min": -500,
        "max": 500
      },
      {
        "id": "maType",
        "type": "string",
        "title": "Type",
        "defval": "SMA",
        "options": [
          "None",
          "SMA",
          "SMA + Bollinger Bands",
          "EMA",
          "SMMA (RMA)",
          "WMA",
          "VWMA"
        ],
        "group": "Smoothing"
      },
      {
        "id": "maLength",
        "type": "int",
        "title": "Length",
        "defval": 14,
        "group": "Smoothing"
      },
      {
        "id": "bbMult",
        "type": "float",
        "title": "BB StdDev",
        "defval": 2,
        "min": 0.001,
        "max": 50,
        "step": 0.5,
        "group": "Smoothing"
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "RVI",
        "color": "#7E57C2",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "RVI-based MA",
        "color": "#E2CC00",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Upper Bollinger Band",
        "color": "#089981",
        "lineWidth": 1
      },
      {
        "id": "plot3",
        "title": "Lower Bollinger Band",
        "color": "#089981",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 10,
      "offset": 0,
      "maType": "SMA",
      "maLength": 14,
      "bbMult": 2
    },
    "overlay": false
  },
  "williams-fractals": {
    "inputs": [
      {
        "id": "n",
        "type": "int",
        "title": "Periods",
        "defval": 2,
        "min": 2
      }
    ],
    "defaults": {
      "n": 2
    },
    "overlay": true
  },
  "twap": {
    "inputs": [
      {
        "id": "anchor",
        "type": "timeframe",
        "title": "Anchor Period",
        "defval": "1D"
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "ohlc4"
      },
      {
        "id": "offset",
        "type": "int",
        "title": "Offset",
        "defval": 0
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "TWAP",
        "color": "#dd7a28",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "anchor": "1D",
      "src": "ohlc4",
      "offset": 0
    },
    "overlay": true
  },
  "moon-phases": {
    "inputs": [
      {
        "id": "waxingMoonColor",
        "type": "color",
        "title": "Waxing Moon",
        "defval": "#2962FF"
      },
      {
        "id": "waningMoonColor",
        "type": "color",
        "title": "Waning Moon",
        "defval": "#FFFFFF"
      }
    ],
    "defaults": {
      "waxingMoonColor": "#2962FF",
      "waningMoonColor": "#FFFFFF"
    },
    "overlay": true
  },
  "aroon-oscillator": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 14,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Oscillator",
        "color": "#4CAF50",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "color": "transparent",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 14
    },
    "overlay": false
  },
  "nvi": {
    "inputs": [
      {
        "id": "signalLength",
        "type": "int",
        "title": "EMA length",
        "defval": 255,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "NVI",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "NVI-based EMA",
        "color": "#FF9800",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "signalLength": 255
    },
    "overlay": false
  },
  "pvi": {
    "inputs": [
      {
        "id": "signalLength",
        "type": "int",
        "title": "EMA length",
        "defval": 255,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "PVI",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "PVI-based EMA",
        "color": "#FF9800",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "signalLength": 255
    },
    "overlay": false
  },
  "ulcer-index": {
    "inputs": [
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      },
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 14,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Ulcer Index",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "src": "close",
      "length": 14
    },
    "overlay": false
  },
  "prings-special-k": {
    "plots": [
      {
        "id": "plot0",
        "title": "Special K",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {},
    "overlay": false
  },
  "volatility-stop": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 20,
        "min": 2
      },
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      },
      {
        "id": "factor",
        "type": "float",
        "title": "Multiplier",
        "defval": 2,
        "min": 0.25,
        "step": 0.25
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Volatility Stop",
        "color": "#009688",
        "lineWidth": 1,
        "style": "cross"
      }
    ],
    "defaults": {
      "length": 20,
      "src": "close",
      "factor": 2
    },
    "overlay": true
  },
  "vwap": {
    "plots": [
      {
        "id": "plot0",
        "title": "VWAP",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Upper Band #1",
        "color": "#4CAF50",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Lower Band #1",
        "color": "#4CAF50",
        "lineWidth": 1
      },
      {
        "id": "plot3",
        "title": "Upper Band #2",
        "color": "#808000",
        "lineWidth": 1
      },
      {
        "id": "plot4",
        "title": "Lower Band #2",
        "color": "#808000",
        "lineWidth": 1
      },
      {
        "id": "plot5",
        "title": "Upper Band #3",
        "color": "#089981",
        "lineWidth": 1
      },
      {
        "id": "plot6",
        "title": "Lower Band #3",
        "color": "#089981",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "hideOnDWM": false,
      "anchor": "Session",
      "src": "hlc3",
      "offset": 0,
      "calcMode": "Standard Deviation",
      "showBand1": true,
      "bandMult1": 1,
      "showBand2": false,
      "bandMult2": 2,
      "showBand3": false,
      "bandMult3": 3
    },
    "overlay": true
  },
  "up-down-volume": {
    "plots": [
      {
        "id": "plot0",
        "title": "Up Volume",
        "color": "#4CAF5066",
        "lineWidth": 1,
        "style": "columns"
      },
      {
        "id": "plot1",
        "title": "Down Volume",
        "color": "#F2364566",
        "lineWidth": 1,
        "style": "columns"
      }
    ],
    "defaults": {
      "useCustomTimeframe": false,
      "lowerTimeframe": "1"
    },
    "overlay": false
  },
  "auto-key-levels": {
    "inputs": [
      {
        "id": "pivotLength",
        "type": "int",
        "title": "Pivot Length",
        "defval": 20,
        "min": 1
      },
      {
        "id": "maxLevels",
        "type": "int",
        "title": "Max Levels",
        "defval": 6,
        "min": 1,
        "max": 50
      }
    ],
    "defaults": {
      "pivotLength": 20,
      "maxLevels": 6
    },
    "overlay": true
  },
  "auto-trend-detector": {
    "inputs": [
      {
        "id": "pivotLength",
        "type": "int",
        "title": "Pivot Length",
        "defval": 10,
        "min": 1
      }
    ],
    "defaults": {
      "pivotLength": 10
    },
    "overlay": true
  },
  "24-hour-volume": {
    "inputs": [
      {
        "id": "price",
        "type": "source",
        "title": "Price Source",
        "defval": "close"
      },
      {
        "id": "currency",
        "type": "string",
        "title": "Target Currency",
        "defval": "Default",
        "options": [
          "Default",
          "USD",
          "EUR",
          "CAD",
          "JPY",
          "GBP",
          "HKD",
          "CNY",
          "NZD",
          "RUB"
        ]
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "24H Volume",
        "color": "#2962FF",
        "lineWidth": 1,
        "style": "columns"
      }
    ],
    "defaults": {
      "price": "close",
      "currency": "Default"
    },
    "overlay": false
  },
  "accumulation-distribution": {
    "plots": [
      {
        "id": "plot0",
        "title": "Accumulation/Distribution",
        "color": "#999915",
        "lineWidth": 1
      }
    ],
    "defaults": {},
    "overlay": false
  },
  "adr-bars": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "length",
        "defval": 9,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "ADR_B",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 9
    },
    "overlay": false
  },
  "chandelier": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 22,
        "min": 1
      },
      {
        "id": "atrLength",
        "type": "int",
        "title": "ATR length",
        "defval": 22,
        "min": 1
      },
      {
        "id": "atrMult",
        "type": "float",
        "title": "ATR multiplier",
        "defval": 3,
        "min": 0,
        "step": 0.01
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Long exit",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Short exit",
        "color": "#FF6D00",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "length": 22,
      "atrLength": 22,
      "atrMult": 3
    },
    "overlay": true
  },
  "correlation-coefficient": {
    "inputs": [
      {
        "id": "symbol",
        "type": "symbol",
        "title": "Symbol",
        "defval": "GOOG"
      },
      {
        "id": "source",
        "type": "source",
        "title": "Source",
        "defval": "close"
      },
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 20
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Correlation",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "symbol": "GOOG",
      "source": "close",
      "length": 20
    },
    "overlay": false
  },
  "kama": {
    "inputs": [
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      },
      {
        "id": "erLength",
        "type": "int",
        "title": "ER length",
        "defval": 10,
        "min": 1
      },
      {
        "id": "fastLength",
        "type": "int",
        "title": "Fast length",
        "defval": 2,
        "min": 1
      },
      {
        "id": "slowLength",
        "type": "int",
        "title": "Slow length",
        "defval": 30,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "KAMA",
        "color": "#2962FF",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "src": "close",
      "erLength": 10,
      "fastLength": 2,
      "slowLength": 30
    },
    "overlay": true
  },
  "linreg-channel": {
    "inputs": [
      {
        "id": "length",
        "type": "int",
        "title": "Length",
        "defval": 100,
        "min": 1,
        "max": 5000
      },
      {
        "id": "source",
        "type": "source",
        "title": "Source",
        "defval": "close"
      },
      {
        "id": "useUpperDev",
        "type": "bool",
        "title": "Upper Deviation",
        "defval": true,
        "group": "Channel Settings"
      },
      {
        "id": "upperMult",
        "type": "float",
        "title": "",
        "defval": 2,
        "group": "Channel Settings"
      },
      {
        "id": "useLowerDev",
        "type": "bool",
        "title": "Lower Deviation",
        "defval": true,
        "group": "Channel Settings"
      },
      {
        "id": "lowerMult",
        "type": "float",
        "title": "",
        "defval": 2,
        "group": "Channel Settings"
      },
      {
        "id": "showPearson",
        "type": "bool",
        "title": "Show Pearson's R",
        "defval": true,
        "group": "Display Settings"
      },
      {
        "id": "extendLeft",
        "type": "bool",
        "title": "Extend Lines Left",
        "defval": false,
        "group": "Display Settings"
      },
      {
        "id": "extendRight",
        "type": "bool",
        "title": "Extend Lines Right",
        "defval": true,
        "group": "Display Settings"
      },
      {
        "id": "colorUpper",
        "type": "color",
        "title": "",
        "defval": "rgba(41, 98, 255, 0.15)",
        "group": "Color Settings"
      },
      {
        "id": "colorLower",
        "type": "color",
        "title": "",
        "defval": "rgba(242, 54, 69, 0.15)",
        "group": "Color Settings"
      }
    ],
    "defaults": {
      "length": 100,
      "source": "close",
      "useUpperDev": true,
      "upperMult": 2,
      "useLowerDev": true,
      "lowerMult": 2,
      "showPearson": true,
      "extendLeft": false,
      "extendRight": true,
      "colorUpper": "rgba(41, 98, 255, 0.15)",
      "colorLower": "rgba(242, 54, 69, 0.15)"
    },
    "overlay": true
  },
  "pmo": {
    "inputs": [
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      },
      {
        "id": "length1",
        "type": "int",
        "title": "Length 1",
        "defval": 35,
        "min": 1
      },
      {
        "id": "length2",
        "type": "int",
        "title": "Length 2",
        "defval": 20,
        "min": 1
      },
      {
        "id": "signalLength",
        "type": "int",
        "title": "Signal length",
        "defval": 10,
        "min": 1
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "PMO",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "Signal",
        "color": "#FF6D00",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "src": "close",
      "length1": 35,
      "length2": 20,
      "signalLength": 10
    },
    "overlay": false
  },
  "rob-booker-ziv-ghost-pivots": {
    "inputs": [
      {
        "id": "s4",
        "type": "bool",
        "title": "Show Next 4 HR Pivot",
        "defval": true
      },
      {
        "id": "sd",
        "type": "bool",
        "title": "Show Next Day (8 HR) Pivot",
        "defval": true
      },
      {
        "id": "sw",
        "type": "bool",
        "title": "Show Next Week Pivot",
        "defval": true
      },
      {
        "id": "sm",
        "type": "bool",
        "title": "Show Next Month Pivot",
        "defval": true
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Close Price",
        "color": "#00BCD4",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "s4": true,
      "sd": true,
      "sw": true,
      "sm": true
    },
    "overlay": true
  },
  "rsi-divergence-indicator": {
    "inputs": [
      {
        "id": "len",
        "type": "int",
        "title": "RSI Period",
        "defval": 14,
        "min": 1
      },
      {
        "id": "src",
        "type": "source",
        "title": "RSI Source",
        "defval": "close"
      },
      {
        "id": "lbR",
        "type": "int",
        "title": "Pivot Lookback Right",
        "defval": 5
      },
      {
        "id": "lbL",
        "type": "int",
        "title": "Pivot Lookback Left",
        "defval": 5
      },
      {
        "id": "rangeUpper",
        "type": "int",
        "title": "Max of Lookback Range",
        "defval": 60
      },
      {
        "id": "rangeLower",
        "type": "int",
        "title": "Min of Lookback Range",
        "defval": 5
      },
      {
        "id": "plotBull",
        "type": "bool",
        "title": "Plot Bullish",
        "defval": true
      },
      {
        "id": "plotHiddenBull",
        "type": "bool",
        "title": "Plot Hidden Bullish",
        "defval": false
      },
      {
        "id": "plotBear",
        "type": "bool",
        "title": "Plot Bearish",
        "defval": true
      },
      {
        "id": "plotHiddenBear",
        "type": "bool",
        "title": "Plot Hidden Bearish",
        "defval": false
      }
    ],
    "defaults": {
      "len": 14,
      "src": "close",
      "lbR": 5,
      "lbL": 5,
      "rangeUpper": 60,
      "rangeLower": 5,
      "plotBull": true,
      "plotHiddenBull": false,
      "plotBear": true,
      "plotHiddenBear": false
    },
    "overlay": false
  },
  "smi": {
    "inputs": [
      {
        "id": "lengthK",
        "type": "int",
        "title": "%K Length",
        "defval": 10,
        "min": 1,
        "max": 15000
      },
      {
        "id": "lengthD",
        "type": "int",
        "title": "%D Length",
        "defval": 3,
        "min": 1,
        "max": 4999
      },
      {
        "id": "lengthEMA",
        "type": "int",
        "title": "EMA Length",
        "defval": 3,
        "min": 1,
        "max": 4999
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "SMI",
        "color": "#2962FF",
        "lineWidth": 1
      },
      {
        "id": "plot1",
        "title": "SMI-based EMA",
        "color": "#FF9800",
        "lineWidth": 1
      },
      {
        "id": "plot2",
        "title": "Plot",
        "color": "transparent",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "lengthK": 10,
      "lengthD": 3,
      "lengthEMA": 3
    },
    "overlay": false
  },
  "technicals": {
    "plots": [
      {
        "id": "plot0",
        "title": "Rating (indicator timeframe)",
        "color": "#2962ff",
        "lineWidth": 1,
        "style": "columns"
      }
    ],
    "defaults": {
      "timeframe": "",
      "ratingSignal": "All",
      "plotConfirmed": false,
      "useMtf1": false,
      "mtf1": "60",
      "useMtf2": false,
      "mtf2": "240",
      "useMtf3": true,
      "mtf3": "1D",
      "useMtf4": true,
      "mtf4": "1W",
      "useMtf5": true,
      "mtf5": "1M",
      "tableSizeInput": "small",
      "tableYPosInput": "middle",
      "tableXPosInput": "right",
      "colText": "#ffffff",
      "colBuy": "#5b9cf6",
      "colStrongBuy": "#2962ff",
      "colNeutral": "#a8adbc",
      "colSell": "#ef9a9a",
      "colStrongSell": "#f44336",
      "tableTitleColor": "#295b79"
    },
    "overlay": false
  },
  "visible-average-price": {
    "inputs": [
      {
        "id": "src",
        "type": "source",
        "title": "Source",
        "defval": "close"
      }
    ],
    "plots": [
      {
        "id": "plot0",
        "title": "Avg Price",
        "color": "#787B86",
        "lineWidth": 1
      }
    ],
    "defaults": {
      "src": "close"
    },
    "overlay": true
  }
};

export function indicatorMeta(id: string): MetaEntry | undefined {
  return INDICATOR_META[id];
}
