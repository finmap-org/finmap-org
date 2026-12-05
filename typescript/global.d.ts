import type * as D3 from 'd3';
import type { PlotlyTrace } from './histogram/types.js';

declare global {
  const d3: typeof D3;

  namespace Plotly {
    interface PlotlyHTMLElement extends HTMLElement {
      on(event: string, callback: (data: unknown) => void): void;
      removeAllListeners(event: string): void;
    }

    interface AxisLayout {
      type?: 'date';
      range?: [string, string];
      fixedrange?: boolean;
      visible?: boolean;
      side?: 'left' | 'right';
      showgrid?: boolean;
      title?: string;
      overlaying?: string;
      tickformatstops?: Array<{
        dtickrange: [string | null, string | null];
        value: string;
      }>;
      rangeslider?: {
        visible: boolean;
        range: [string, string];
      };
      rangeselector?: {
        visible: boolean;
        activecolor: string;
        bgcolor: string;
        buttons: Array<{
          step: 'month' | 'year' | 'all';
          stepmode?: 'backward' | 'todate';
          count?: number;
          label: string;
        }>;
      };
    }

    interface UpdateMenu {
      type: 'buttons';
      buttons: Array<{
        label: string;
        method: 'relayout' | 'restyle';
        args: unknown[];
        args2?: unknown[];
      }>;
      direction: 'right';
      showactive: boolean;
      x: number;
      xanchor: 'left';
      y: number;
      yanchor: 'top';
      bgcolor: string;
      borderwidth: number;
      font?: {
        lineposition?: 'none';
        color?: string;
        size?: number;
        variant?: 'all-small-caps';
      };
    }

    interface Layout {
      showlegend?: boolean;
      legend?: {
        visible?: boolean;
        traceorder?: 'normal';
        orientation?: 'h' | 'v';
        x?: number;
        xanchor?: 'left';
        y?: number;
        yanchor?: 'top';
        bgcolor?: string;
        bordercolor?: string;
        borderwidth?: number;
      };
      updatemenus?: UpdateMenu[];
      yaxis?: AxisLayout;
      yaxis2?: AxisLayout;
      yaxis3?: AxisLayout;
      xaxis?: AxisLayout;
      autosize?: boolean;
      margin?: { l?: number; r?: number; t?: number; b?: number };
      plot_bgcolor?: string;
      paper_bgcolor?: string;
      font?: { family?: string; size?: number; color?: string };
    }

    interface Config {
      responsive?: boolean;
      displaylogo?: boolean;
      displayModeBar?: boolean;
      modeBarButtonsToRemove?: string[];
      scrollZoom?: boolean;
      doubleClickDelay?: number;
      showSendToCloud?: boolean;
    }

    type Data = PlotlyTrace[];

    function newPlot(
      root: string | HTMLElement,
      data: Data,
      layout?: Partial<Layout>,
      config?: Partial<Config>,
    ): Promise<PlotlyHTMLElement>;

    function react(
      root: string | HTMLElement,
      data: Data,
      layout?: Partial<Layout>,
      config?: Partial<Config>,
    ): Promise<PlotlyHTMLElement>;

    function purge(root: string | HTMLElement): void;

    function relayout(
      root: string | HTMLElement,
      update: Partial<Layout>,
    ): Promise<PlotlyHTMLElement>;
  }

  interface BeforeInstallPromptEvent extends Event {
    readonly platforms: string[];
    readonly userChoice: Promise<{
      outcome: 'accepted' | 'dismissed';
      platform: string;
    }>;
    prompt(): Promise<void>;
  }
}

export {};
