import { fetchHistoricalData, fetchExchangeRates, fetchCommodityData, convertCurrency, calculateTotalValues, } from './data.js';
import { getConfig, EXCHANGE_INFO } from '../config.js';
import { getCurrencyInfo } from '../currency/index.js';
import { isAbortError, toError } from '../services/api.js';
const PLOT_CONFIG = {
    responsive: true,
    displaylogo: false,
    displayModeBar: true,
    modeBarButtonsToRemove: ['toImage', 'lasso2d', 'select2d'],
    scrollZoom: true,
    doubleClickDelay: 300,
    showSendToCloud: false,
};
function getSectorValues(sector, dataType) {
    switch (dataType) {
        case 'marketcap':
            return sector.marketCap;
        case 'value':
            return sector.value;
        case 'trades':
            return sector.tradesNumber;
        case 'nestedItems':
            return sector.itemsNumber;
        default: {
            const exhaustiveCheck = dataType;
            return exhaustiveCheck;
        }
    }
}
function buildHistogramTraces({ data, exchangeRates, commodityData, nativeCurrency, currencySign, dataType, }) {
    const traces = [];
    if (data.dates.length === 0)
        return traces;
    const valueFormat = dataType === 'marketcap' || dataType === 'value' ? `${currencySign}%{y:,.0f}` : '%{y:,.0f}';
    const startDate = data.dates[0];
    const endDate = data.dates[data.dates.length - 1];
    if (!startDate || !endDate)
        return traces;
    const exchangeEntries = Object.entries(exchangeRates).filter(([date, rate]) => date >= startDate && date <= endDate && Number.isFinite(rate) && rate > 0);
    if (exchangeEntries.length > 0) {
        traces.push({
            name: nativeCurrency,
            type: 'scatter',
            mode: 'lines',
            yaxis: 'y2',
            connectgaps: true,
            customdata: exchangeEntries.map(([, rate]) => rate),
            hoverinfo: 'all',
            hovertemplate: `%{x|%x}<br>%{customdata:,.2f}<br>${nativeCurrency} per USD<br>%{fullData.name}<extra></extra>`,
            x: exchangeEntries.map(([date]) => date),
            y: exchangeEntries.map(([, rate]) => Number((1 / rate).toFixed(4))),
        });
    }
    const commodityEntries = Object.entries(commodityData).filter(([date, value]) => date >= startDate && date <= endDate && Number.isFinite(value));
    if (commodityEntries.length > 0) {
        traces.push({
            name: 'Brent',
            type: 'scatter',
            mode: 'lines',
            yaxis: 'y3',
            connectgaps: true,
            customdata: commodityEntries.map(([, value]) => value),
            hoverinfo: 'all',
            hovertemplate: '%{x|%x}<br>%{customdata:,.2f} USD<br>%{fullData.name}<extra></extra>',
            x: commodityEntries.map(([date]) => date),
            y: commodityEntries.map(([, value]) => value),
        });
    }
    for (const sector of data.sectors) {
        if (sector.sectorName === '')
            continue;
        const values = getSectorValues(sector, dataType);
        if (!values.some(value => value > 0))
            continue;
        traces.push({
            name: sector.sectorName,
            type: 'scatter',
            mode: 'lines',
            stackgroup: 'one',
            connectgaps: true,
            hoverinfo: 'all',
            hovertemplate: `%{x|%x}<br>${valueFormat}<br>%{fullData.name}<extra></extra>`,
            x: data.dates,
            y: values,
        });
    }
    traces.push({
        name: 'TOTAL',
        fill: 'tozeroy',
        type: 'scatter',
        mode: 'lines',
        line: { width: 3, dash: 'solid', color: 'rgba(212, 64, 64, 0.7)' },
        fillcolor: 'rgba(0, 0, 0, 0.7)',
        x: data.dates,
        y: calculateTotalValues(data, dataType),
        hovertemplate: `%{x|%x}<br>${valueFormat}<br>%{fullData.name}<extra></extra>`,
        hoverinfo: 'all',
        visible: false,
        showlegend: false,
    });
    return traces;
}
function createUpdateMenus(totalTraceIndex) {
    const menus = [
        {
            type: 'buttons',
            buttons: [
                {
                    label: 'Show Legend',
                    method: 'relayout',
                    args: [{ showlegend: true }],
                    args2: [{ showlegend: false }],
                },
            ],
            direction: 'right',
            showactive: true,
            x: 0.02,
            xanchor: 'left',
            y: 1.0,
            yanchor: 'top',
            bgcolor: 'rgba(65, 69, 84, 1)',
            borderwidth: 0,
            font: {
                lineposition: 'none',
                color: 'black',
                size: 14,
                variant: 'all-small-caps',
            },
        },
    ];
    if (totalTraceIndex !== null) {
        menus.push({
            type: 'buttons',
            buttons: [
                {
                    label: 'Show Totals',
                    method: 'restyle',
                    args: [{ visible: false }, [totalTraceIndex]],
                    args2: [{ visible: true }, [totalTraceIndex]],
                },
            ],
            direction: 'right',
            showactive: false,
            x: 0.2,
            xanchor: 'left',
            y: 1.0,
            yanchor: 'top',
            bgcolor: 'rgba(255, 255, 84, 1)',
            borderwidth: 0,
            font: {
                lineposition: 'none',
                color: 'black',
                size: 14,
                variant: 'all-small-caps',
            },
        });
    }
    return menus;
}
function createXAxisLayout(dates) {
    const firstDate = dates[0] ?? '';
    const lastDate = dates[dates.length - 1] ?? '';
    return {
        type: 'date',
        range: [firstDate, lastDate],
        fixedrange: false,
        tickformatstops: [
            { dtickrange: [null, 'M1'], value: '%e\n%b %Y' },
            { dtickrange: ['M1', 'M12'], value: '%b\n%Y' },
            { dtickrange: ['M12', null], value: '%Y' },
        ],
        rangeslider: {
            visible: true,
            range: [firstDate, lastDate],
        },
        rangeselector: {
            visible: true,
            activecolor: '#000000',
            bgcolor: 'rgb(38, 38, 39)',
            buttons: [
                { step: 'month', stepmode: 'backward', count: 1, label: '1m' },
                { step: 'month', stepmode: 'backward', count: 6, label: '6m' },
                { step: 'year', stepmode: 'todate', count: 1, label: 'YTD' },
                { step: 'year', stepmode: 'backward', count: 1, label: '1y' },
                { step: 'all', count: 1, label: 'all' },
            ],
        },
        showgrid: true,
    };
}
function createHistogramLayout(dates, totalTraceIndex) {
    return {
        showlegend: true,
        legend: {
            visible: true,
            traceorder: 'normal',
            orientation: 'h',
            x: 0,
            xanchor: 'left',
            y: 0.89,
            yanchor: 'top',
            bgcolor: 'rgba(65, 69, 84, 0)',
            bordercolor: 'rgba(65, 69, 84, 0)',
            borderwidth: 0,
        },
        updatemenus: createUpdateMenus(totalTraceIndex),
        yaxis: {
            visible: true,
            fixedrange: true,
            side: 'right',
            showgrid: true,
        },
        yaxis2: {
            title: { text: 'Currency Rate' },
            overlaying: 'y',
            visible: false,
            fixedrange: true,
            side: 'left',
        },
        yaxis3: {
            title: { text: 'Oil prices' },
            overlaying: 'y',
            visible: false,
            fixedrange: true,
            side: 'left',
        },
        xaxis: createXAxisLayout(dates),
        autosize: true,
        margin: { l: 0, r: 30, t: 0, b: 20 },
        plot_bgcolor: 'rgb(66, 70, 83)',
        paper_bgcolor: 'rgb(65, 69, 85)',
        font: {
            family: 'Arial',
            size: 12,
            color: 'rgba(245, 246, 249, 1)',
        },
    };
}
export class HistogramChart {
    container = null;
    plotElement = null;
    chartData = [];
    isFirstRender = true;
    fetchController = null;
    render(_data, container) {
        this.fetchController?.abort();
        if (this.plotElement && typeof Plotly !== 'undefined') {
            Plotly.purge(this.plotElement);
        }
        this.container = container;
        this.plotElement = null;
        this.chartData.length = 0;
        this.isFirstRender = true;
        this.setupContainer();
        void this.loadAndRenderChart();
    }
    destroy() {
        this.fetchController?.abort();
        this.fetchController = null;
        if (this.plotElement && typeof Plotly !== 'undefined') {
            Plotly.purge(this.plotElement);
        }
        if (this.container) {
            this.container.innerHTML = '';
        }
        this.chartData.length = 0;
        this.plotElement = null;
        this.container = null;
        this.isFirstRender = true;
    }
    setupContainer() {
        if (!this.container)
            return;
        this.container.innerHTML =
            '<div id="histogram-chart" style="width: 100%; height: 100%;"></div>';
        this.plotElement = this.container.querySelector('#histogram-chart');
    }
    async loadAndRenderChart() {
        const controller = new AbortController();
        this.fetchController = controller;
        const { signal } = controller;
        try {
            const config = getConfig();
            const exchangeInfo = EXCHANGE_INFO[config.exchange];
            const [historicalData, exchangeRates, commodityData] = await Promise.all([
                fetchHistoricalData(signal),
                fetchExchangeRates(exchangeInfo.nativeCurrency, signal),
                fetchCommodityData(signal),
            ]);
            if (signal.aborted ||
                this.fetchController !== controller ||
                !this.container ||
                !this.plotElement) {
                return;
            }
            let processedData = historicalData;
            let visibleExchangeRates = exchangeRates;
            if (config.currency === 'USD' && exchangeInfo.nativeCurrency !== 'USD') {
                const startDate = historicalData.dates[0] ?? '';
                visibleExchangeRates = Object.fromEntries(Object.entries(exchangeRates).filter(([date, rate]) => date >= startDate && Number.isFinite(rate) && rate > 0));
                processedData = convertCurrency(historicalData, visibleExchangeRates);
            }
            const startDate = processedData.dates[0] ?? '';
            const visibleCommodityData = Object.fromEntries(Object.entries(commodityData).filter(([date]) => date >= startDate));
            await this.renderChart(processedData, visibleExchangeRates, visibleCommodityData, exchangeInfo.nativeCurrency);
        }
        catch (error) {
            if (signal.aborted || this.fetchController !== controller || isAbortError(error)) {
                return;
            }
            this.showError(toError(error));
        }
    }
    async renderChart(data, exchangeRates, commodityData, nativeCurrency) {
        const plotElement = this.plotElement;
        if (!plotElement || data.dates.length === 0)
            return;
        const config = getConfig();
        const currencySign = getCurrencyInfo(config.currency).symbol;
        this.chartData = buildHistogramTraces({
            data,
            exchangeRates,
            commodityData,
            nativeCurrency,
            currencySign,
            dataType: config.dataType,
        });
        const filteredChartData = this.chartData.filter(trace => 'y' in trace &&
            Array.isArray(trace.y) &&
            trace.y.some(value => value !== 0 && Number.isFinite(value)));
        const totalTraceIndex = filteredChartData.findIndex(trace => trace.name === 'TOTAL');
        const layout = createHistogramLayout(data.dates, totalTraceIndex >= 0 ? totalTraceIndex : null);
        if (this.isFirstRender) {
            await Plotly.newPlot(plotElement, filteredChartData, layout, PLOT_CONFIG);
        }
        else {
            await Plotly.react(plotElement, filteredChartData, layout, PLOT_CONFIG);
        }
        if (this.plotElement !== plotElement) {
            Plotly.purge(plotElement);
            return;
        }
        this.isFirstRender = false;
    }
    showError(error) {
        if (!this.container)
            return;
        const errorElement = document.createElement('div');
        errorElement.className = 'error';
        errorElement.style.color = '#ff6b6b';
        errorElement.style.textAlign = 'center';
        errorElement.style.padding = '20px';
        errorElement.style.fontFamily = 'Arial';
        errorElement.textContent = `Error: ${error.message}`;
        this.container.replaceChildren(errorElement);
    }
}
//# sourceMappingURL=index.js.map