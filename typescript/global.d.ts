import type * as D3 from 'd3';
import type PlotlyModule from 'plotly.js-dist-min';

declare global {
  const d3: typeof D3;
  const Plotly: typeof PlotlyModule;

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
