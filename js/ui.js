import { isChartType, isExchange, isSearchableChart } from './types.js';
import { fetchMarketData } from './treemap/data.js';
import { TreemapChart } from './treemap/index.js';
import { HistogramChart } from './histogram/index.js';
import { getConfig, updateConfig, onConfigChange, EXCHANGE_INFO, getDateRange, toggleLanguage, getFallbackDate, } from './config.js';
import { toggleCurrency } from './currency/data.js';
import { OverlayComponent } from './overlay/index.js';
import { getExchangeRate } from './currency/index.js';
import { HttpError, isAbortError, toError } from './services/api.js';
import { formatDisplayDate } from './utils.js';
let currentRenderer = null;
let currentData = [];
let currentFetchController = null;
let activePortfolioCsv = null;
export function initializeUI() {
    onConfigChange(() => {
        updateUIState();
    });
    setupEventListeners();
    setupMenu();
    setupShareFeature();
    setupInstallFeature();
    void renderChart();
}
function setupEventListeners() {
    setupDateInput();
    setupSearchInput();
    setupFileInput();
    setupPortfolioControls();
    setupDocumentActions();
}
function setupDateInput() {
    const dateInput = document.getElementById('date');
    if (!(dateInput instanceof HTMLInputElement))
        return;
    dateInput.addEventListener('change', async () => {
        const [year, month, day] = dateInput.value.split('-');
        if (!year || !month || !day)
            return;
        const formattedDate = `${year}/${month.padStart(2, '0')}/${day.padStart(2, '0')}`;
        updateConfig({ date: formattedDate });
        const currentConfig = getConfig();
        const exchangeInfo = EXCHANGE_INFO[currentConfig.exchange];
        try {
            const currencyExchangeRate = await getExchangeRate(exchangeInfo.nativeCurrency, 'USD', currentConfig.date);
            updateConfig({ currencyExchangeRate });
        }
        catch (error) {
            console.warn('Failed to fetch exchange rate:', error);
        }
        await renderChart();
    });
}
function setupSearchInput() {
    const searchInput = document.getElementById('search');
    if (!(searchInput instanceof HTMLInputElement))
        return;
    searchInput.addEventListener('keydown', event => {
        if (event.key !== 'Enter')
            return;
        event.preventDefault();
        const query = searchInput.value.trim();
        if (query && isSearchableChart(currentRenderer)) {
            currentRenderer.searchAndHighlight(query);
        }
        searchInput.value = '';
    });
}
function setupFileInput() {
    const fileInput = document.getElementById('inputFile');
    if (!(fileInput instanceof HTMLInputElement))
        return;
    fileInput.addEventListener('change', event => {
        const input = event.currentTarget;
        if (!(input instanceof HTMLInputElement))
            return;
        const file = input.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (loadEvent) => {
                const csvContent = loadEvent.target?.result;
                if (typeof csvContent !== 'string' || csvContent.length === 0)
                    return;
                activePortfolioCsv = csvContent;
                updateFilterVisibility();
                void renderChart();
                const dialog = document.getElementById('portfolio-dialog');
                if (dialog instanceof HTMLDialogElement && dialog.open) {
                    dialog.close();
                }
            };
            reader.readAsText(file);
        }
        input.value = '';
    });
}
function setupPortfolioControls() {
    const filterLabel = document.getElementById('inputFileLabel');
    const dialog = document.getElementById('portfolio-dialog');
    const selectButton = document.getElementById('portfolio-select-btn');
    const closeButton = document.getElementById('portfolio-close-btn');
    const fileInput = document.getElementById('inputFile');
    filterLabel?.addEventListener('click', event => {
        event.preventDefault();
        if (activePortfolioCsv !== null) {
            activePortfolioCsv = null;
            updateFilterVisibility();
            void renderChart();
        }
        else if (dialog instanceof HTMLDialogElement) {
            dialog.showModal();
        }
    });
    if (selectButton && fileInput instanceof HTMLInputElement) {
        selectButton.addEventListener('click', () => fileInput.click());
    }
    if (closeButton && dialog instanceof HTMLDialogElement) {
        closeButton.addEventListener('click', () => dialog.close());
    }
    if (dialog instanceof HTMLDialogElement) {
        dialog.addEventListener('click', event => {
            if (event.target === dialog)
                dialog.close();
        });
    }
}
function setupDocumentActions() {
    document.addEventListener('click', async (event) => {
        if (!(event.target instanceof HTMLElement))
            return;
        const target = event.target;
        const chartType = target.dataset.chartType;
        if (isChartType(chartType)) {
            event.preventDefault();
            updateConfig({ chartType });
            await renderChart();
            return;
        }
        const exchange = target.dataset.exchange;
        if (isExchange(exchange)) {
            event.preventDefault();
            cleanupOnConfigChange();
            updateConfig({ exchange });
            const config = getConfig();
            const exchangeInfo = EXCHANGE_INFO[config.exchange];
            try {
                const currencyExchangeRate = await getExchangeRate(exchangeInfo.nativeCurrency, 'USD', config.date);
                updateConfig({ currencyExchangeRate });
            }
            catch (error) {
                console.warn('Failed to fetch exchange rate:', error);
            }
            updateDateInputLimits();
            await renderChart();
            return;
        }
        const currencyButton = target.closest('[data-action="currency-toggle"]') ??
            (target.id === 'currencyToggle' ? target : null);
        if (currencyButton) {
            event.preventDefault();
            if (currencyButton.hasAttribute('currency-toggle-disabled'))
                return;
            const config = getConfig();
            const exchangeInfo = EXCHANGE_INFO[config.exchange];
            if (exchangeInfo.nativeCurrency === 'USD')
                return;
            cleanupOnConfigChange();
            toggleCurrency();
            const newConfig = getConfig();
            currencyButton.textContent = newConfig.currency;
            try {
                const currencyExchangeRate = await getExchangeRate(exchangeInfo.nativeCurrency, 'USD', newConfig.date);
                updateConfig({ currencyExchangeRate });
            }
            catch (error) {
                console.warn('Failed to fetch exchange rate:', error);
            }
            await renderChart();
            return;
        }
        if (target.id === 'langToggle') {
            event.preventDefault();
            cleanupOnConfigChange();
            toggleLanguage();
            target.textContent = getConfig().language;
            await renderChart();
            return;
        }
        if (target.dataset.action === 'erase-filter') {
            event.preventDefault();
            activePortfolioCsv = null;
            updateFilterVisibility();
            await renderChart();
        }
    });
}
function setupMenu() {
    const menuButton = document.querySelector('.hamburger');
    const menu = document.querySelector('.menu');
    if (menuButton && menu) {
        menuButton.addEventListener('click', () => {
            const isOpen = menu.classList.contains('showMenu');
            if (isOpen) {
                menu.classList.remove('showMenu');
                menuButton.classList.remove('active');
            }
            else {
                menu.classList.add('showMenu');
                menuButton.classList.add('active');
            }
        });
        // Close menu when clicking on menu items
        menu.addEventListener('click', e => {
            const target = e.target;
            if (target.classList.contains('menuItem')) {
                menu.classList.remove('showMenu');
                menuButton.classList.remove('active');
            }
        });
        // Close menu when clicking outside
        document.addEventListener('click', e => {
            if (!menuButton.contains(e.target) && !menu.contains(e.target)) {
                menu.classList.remove('showMenu');
                menuButton.classList.remove('active');
            }
        });
    }
}
export async function renderChart() {
    try {
        const container = document.getElementById('chart');
        if (!container)
            return;
        if (currentFetchController) {
            currentFetchController.abort();
        }
        currentFetchController = new AbortController();
        showLoadingState(container);
        currentData = await fetchMarketData(currentFetchController.signal);
        if (currentRenderer) {
            currentRenderer.destroy();
        }
        const config = getConfig();
        switch (config.chartType) {
            case 'treemap':
                currentRenderer = new TreemapChart();
                break;
            case 'histogram':
                currentRenderer = new HistogramChart();
                break;
            default: {
                const exhaustiveCheck = config.chartType;
                throw new Error(exhaustiveCheck);
            }
        }
        const filteredData = applyFilters(currentData);
        if (currentRenderer) {
            currentRenderer.render(filteredData, container);
        }
        updateUIState();
        hideLoadingState(container);
    }
    catch (error) {
        if (isAbortError(error)) {
            return;
        }
        if (error instanceof HttpError && error.status === 404) {
            const config = getConfig();
            handle404Error(config.date, config.exchange);
            return;
        }
        showErrorState(toError(error));
    }
}
function handle404Error(requestedDateStr, exchange) {
    const container = document.getElementById('chart');
    if (container) {
        container.innerHTML = '<div class="error">Data not available for this date.</div>';
    }
    const fallbackDateStr = getFallbackDate(requestedDateStr, exchange);
    const dialog = document.getElementById('fallback-dialog');
    const desc = document.getElementById('fallback-dialog-desc');
    const yesBtn = document.getElementById('fallback-yes-btn');
    const noBtn = document.getElementById('fallback-no-btn');
    if (dialog && desc && yesBtn && noBtn) {
        const formattedReq = formatDisplayDate(requestedDateStr);
        const formattedFallback = formatDisplayDate(fallbackDateStr);
        const isFutureOrLatest = requestedDateStr >= fallbackDateStr;
        const dateDesc = isFutureOrLatest ? 'the latest available date' : 'the nearest available date';
        desc.textContent = `No data is available for ${formattedReq}. Show the chart for ${formattedFallback}, ${dateDesc}?`;
        const onYes = () => {
            cleanupDialog();
            updateConfig({ date: fallbackDateStr });
            void renderChart();
        };
        const onNo = () => {
            cleanupDialog();
        };
        const cleanupDialog = () => {
            yesBtn.removeEventListener('click', onYes);
            noBtn.removeEventListener('click', onNo);
            dialog.removeEventListener('cancel', onNo);
            if (typeof dialog.close === 'function') {
                dialog.close();
            }
            else {
                dialog.removeAttribute('open');
            }
        };
        yesBtn.addEventListener('click', onYes);
        noBtn.addEventListener('click', onNo);
        dialog.addEventListener('cancel', onNo, { once: true });
        if (typeof dialog.showModal === 'function') {
            dialog.showModal();
        }
        else {
            dialog.setAttribute('open', '');
        }
    }
}
function cleanupOnConfigChange() {
    if (currentFetchController) {
        currentFetchController.abort();
        currentFetchController = null;
    }
    OverlayComponent.destroyInstance();
    currentData.length = 0;
    if (currentRenderer) {
        currentRenderer.destroy();
        currentRenderer = null;
    }
}
function applyFilters(data) {
    const config = getConfig();
    const exchangeInfo = EXCHANGE_INFO[config.exchange];
    const csvData = activePortfolioCsv;
    if (!csvData)
        return data;
    try {
        const portfolioData = parsePortfolioCSV(csvData);
        if (portfolioData.length === 0)
            return data;
        const portfolioTickers = portfolioData.map(item => item.ticker.toUpperCase());
        const filteredData = data.filter(item => portfolioTickers.includes(item.ticker.toUpperCase()) || item.type === 'sector');
        return filteredData.map(item => {
            if (item.type === 'sector')
                return {
                    ...item,
                    isPortfolio: true,
                };
            const portfolioItem = portfolioData.find(p => p.ticker.toUpperCase() === item.ticker.toUpperCase());
            if (portfolioItem) {
                let positionValue = item.priceLastSale * portfolioItem.amount;
                if (config.currency !== exchangeInfo.nativeCurrency) {
                    positionValue = positionValue / config.currencyExchangeRate;
                }
                return {
                    ...item,
                    positionValue: positionValue,
                    isPortfolio: true,
                };
            }
            return item;
        });
    }
    catch (error) {
        console.warn('Failed to parse portfolio CSV:', error);
        return data;
    }
}
function parsePortfolioCSV(csvContent) {
    const lines = csvContent.split('\n').filter(line => line.trim());
    const portfolioData = [];
    for (const line of lines) {
        const parts = line.split(',').map(part => part.trim());
        if (parts.length >= 2 && parts[0] && parts[1]) {
            const ticker = parts[0];
            const amount = parseFloat(parts[1]);
            if (ticker && !isNaN(amount) && amount > 0) {
                portfolioData.push({ ticker, amount });
            }
        }
    }
    return portfolioData;
}
function updateUIState() {
    const config = getConfig();
    const exchangeSelect = document.getElementById('exchange');
    const chartTypeSelect = document.getElementById('chartType');
    const dateInput = document.getElementById('date');
    const currencyToggle = document.querySelector('[data-action="currency-toggle"]');
    const langToggle = document.getElementById('langToggle');
    if (exchangeSelect)
        exchangeSelect.value = config.exchange;
    if (chartTypeSelect)
        chartTypeSelect.value = config.chartType;
    if (dateInput && config.date) {
        const parts = config.date.split('/');
        if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
            dateInput.value = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
        }
    }
    if (currencyToggle) {
        const exchangeInfo = EXCHANGE_INFO[config.exchange];
        currencyToggle.textContent = config.currency;
        currencyToggle.style.display = 'inline-block';
        if (!exchangeInfo || exchangeInfo.nativeCurrency === 'USD') {
            currencyToggle.setAttribute('currency-toggle-disabled', 'true');
        }
        else {
            currencyToggle.removeAttribute('currency-toggle-disabled');
        }
    }
    if (langToggle) {
        langToggle.textContent = config.language;
    }
    updateDateInputLimits();
    updateFilterVisibility();
}
function updateDateInputLimits() {
    const config = getConfig();
    const dateInput = document.getElementById('date');
    if (dateInput) {
        const { min, max } = getDateRange(config.exchange);
        dateInput.min = min;
        dateInput.max = max;
        // Set current value if not already set or if it's outside the new range
        if (!dateInput.value || dateInput.value < min || dateInput.value > max) {
            dateInput.value = max;
            updateConfig({ date: max.replace(/-/g, '/') });
        }
    }
}
function updateFilterVisibility() {
    const filterLabel = document.getElementById('inputFileLabel');
    const eraseFilterLink = document.getElementById('linkEraseFilter');
    const hasFilter = activePortfolioCsv !== null;
    if (filterLabel) {
        filterLabel.style.display = 'inline-block';
        if (hasFilter) {
            filterLabel.textContent = 'My Portfolio (×)';
            filterLabel.title = 'Click to remove portfolio filter';
        }
        else {
            filterLabel.textContent = 'My Portfolio';
            filterLabel.title = 'Upload portfolio CSV';
        }
    }
    if (eraseFilterLink) {
        eraseFilterLink.style.display = 'none';
    }
}
function showLoadingState(container) {
    container.innerHTML = '<div class="loading">Loading...</div>';
}
function hideLoadingState(container) {
    const loading = container.querySelector('.loading');
    if (loading) {
        loading.remove();
    }
}
function showErrorState(error) {
    const container = document.getElementById('chart');
    if (!container)
        return;
    const errorElement = document.createElement('div');
    errorElement.className = 'error';
    errorElement.textContent = `Error: ${error.message}`;
    container.replaceChildren(errorElement);
}
function setupShareFeature() {
    const shareLink = document.getElementById('share');
    if (shareLink) {
        shareLink.addEventListener('click', handleShareClick);
    }
}
let installPrompt = null;
window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
window.addEventListener('appinstalled', handleAppInstalled);
function setupInstallFeature() {
    const installLink = document.getElementById('install');
    if (installLink) {
        installLink.addEventListener('click', handleInstallClick);
        if (installPrompt) {
            installLink.removeAttribute('hidden');
        }
    }
}
function handleShareClick() {
    if (navigator.share) {
        navigator
            .share({
            title: document.title,
            url: window.location.href,
        })
            .catch(console.error);
    }
}
function handleBeforeInstallPrompt(event) {
    event.preventDefault();
    installPrompt = event;
    const installLink = document.getElementById('install');
    if (installLink) {
        installLink.removeAttribute('hidden');
    }
}
function handleAppInstalled() {
    installPrompt = null;
    const installLink = document.getElementById('install');
    if (installLink) {
        installLink.setAttribute('hidden', '');
    }
}
async function handleInstallClick() {
    if (!installPrompt)
        return;
    await installPrompt.prompt();
    const choiceResult = await installPrompt.userChoice;
    console.log(`Install prompt result: ${choiceResult.outcome}`);
    installPrompt = null;
    const installLink = document.getElementById('install');
    if (installLink) {
        installLink.setAttribute('hidden', '');
    }
}
//# sourceMappingURL=ui.js.map