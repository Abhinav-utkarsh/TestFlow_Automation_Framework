// script.js

document.addEventListener('DOMContentLoaded', () => {
    // --- DOM Element Selections ---
    const themeToggle = document.getElementById('theme-toggle');
    const suiteCards = document.querySelectorAll('.card');
    const startTestBtn = document.getElementById('start-test-btn');
    const runAgainBtn = document.getElementById('run-again-btn');
    const buildSelect = document.getElementById('build-select');
    const downloadPdfBtn = document.getElementById('download-pdf-btn');
    const accordionHeader = document.querySelector('.accordion-header');
    const views = document.querySelectorAll('.view');

    // Execution View Elements
    const executionTitle = document.getElementById('execution-title');
    const progressBar = document.getElementById('progress-bar');
    const progressText = document.getElementById('progress-text');
    const testCasesList = document.getElementById('test-cases-list');
    const liveLogs = document.getElementById('live-logs');

    // Results View Elements
    const resultsPieChartCanvas = document.getElementById('results-pie-chart-canvas');
    const pieChartCtx = resultsPieChartCanvas.getContext('2d');
    const totalTestsEl = document.getElementById('total-tests');
    const passedTestsEl = document.getElementById('passed-tests');
    const failedTestsEl = document.getElementById('failed-tests');
    const totalDurationEl = document.getElementById('total-duration');
    const passPercentageEl = document.getElementById('pass-percentage');
    const resultsSuiteNameEl = document.getElementById('results-suite-name');
    const resultsBuildInfoEl = document.getElementById('results-build-info');
    const finalLogs = document.getElementById('final-logs');
    const filterBtns = document.querySelectorAll('.filter-btn');
    const logSearchInput = document.getElementById('log-search');
    const toastContainer = document.getElementById('toast-container');

    // --- Application State ---
    let appState = {
        selectedSuite: null,
        selectedBuild: null,
        testResults: {
            passed: 0,
            failed: 0,
            total: 0,
            duration: 0,
            logs: [],
            testCases: []
        },
    };

    // --- Pre-calculate colors for PDF and chart generation ---
    const rootStyles = getComputedStyle(document.documentElement);
    const passColor = rootStyles.getPropertyValue('--color-pass').trim();
    const failColor = rootStyles.getPropertyValue('--color-fail').trim();

    // --- Mock Data ---
    const MOCK_TESTS = {
        Smoke: Array.from({ length: 5 }, (_, i) => `Smoke Test Case ${i + 1}`),
        Regression: Array.from({ length: 20 }, (_, i) => `Regression Test Case ${i + 1}`),
        Sanity: Array.from({ length: 8 }, (_, i) => `Sanity Test Case ${i + 1}`),
    };

    // --- Helper Functions ---
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
    const formatTime = (ms) => `${(ms / 1000).toFixed(2)}s`;

    // --- New Pie Chart Drawing Function ---
    const drawPieChart = (passPercentageValue) => {
        const size = 200;
        const center = size / 2;
        const radius = size / 2 - 10; // Leave some padding
        const lineWidth = 20;

        // Clear canvas
        pieChartCtx.clearRect(0, 0, size, size);

        // Background (Failed part)
        pieChartCtx.beginPath();
        pieChartCtx.arc(center, center, radius, 0, 2 * Math.PI);
        pieChartCtx.strokeStyle = failColor;
        pieChartCtx.lineWidth = lineWidth;
        pieChartCtx.stroke();

        // Foreground (Passed part)
        if (passPercentageValue > 0) {
            pieChartCtx.beginPath();
            pieChartCtx.arc(center, center, radius, -0.5 * Math.PI, (passPercentageValue / 100) * 2 * Math.PI - 0.5 * Math.PI);
            pieChartCtx.strokeStyle = passColor;
            pieChartCtx.lineWidth = lineWidth;
            pieChartCtx.stroke();
        }
    };

    // --- View Switching ---
    const switchView = (viewId) => {
        views.forEach(view => {
            view.classList.remove('active');
            if (view.id === viewId) {
                view.classList.add('active');
            }
        });
    };

    // --- Theme Management ---
    const applyTheme = (isDarkMode) => {
        document.body.classList.toggle('dark-mode', isDarkMode);
        themeToggle.checked = isDarkMode;
    };

    themeToggle.addEventListener('change', (e) => {
        applyTheme(e.target.checked);
        localStorage.setItem('darkMode', e.target.checked);
    });

    // Load theme from local storage
    const savedTheme = localStorage.getItem('darkMode') === 'true';
    applyTheme(savedTheme);

    // --- Populate Test Counts on Cards ---
    const populateTestCounts = () => {
        document.querySelectorAll('.test-count').forEach(el => {
            const suite = el.dataset.suiteName;
            if (MOCK_TESTS[suite]) {
                el.textContent = `${MOCK_TESTS[suite].length} Tests`;
            }
        });
    };

    // --- Module 1: Suite Selection ---
    suiteCards.forEach(card => {
        card.addEventListener('click', () => {
            suiteCards.forEach(c => c.classList.remove('selected'));
            card.classList.add('selected');
            appState.selectedSuite = card.dataset.suite;
            startTestBtn.classList.remove('hidden');
        });
    });

    startTestBtn.addEventListener('click', () => {
        if (appState.selectedSuite) {
            appState.selectedBuild = buildSelect.value;
            runTestSuite();
        }
    });

    // --- Interactive Test Simulation ---
    const simulateTestWithWindow = (testName) => {
        return new Promise((resolve) => {
            addLog(`[ACTION] Opening test window for: "${testName}".`);

            // Open a blank, same-origin window. This is key for reliable closing.
            const testWindow = window.open('about:blank', '_blank', 'width=800,height=600,resizable=yes,scrollbars=yes');

            // Handle popup blockers
            if (!testWindow || testWindow.closed || typeof testWindow.closed == 'undefined') {
                addLog(`[ERROR] Popup blocked! Could not open test window. Marking test as failed.`);
                showToast('Popup was blocked. Please allow popups for this site.', 'error');
                resolve({ environmentError: true });
                return;
            }

            // Write content to the new window to make it look like a test environment
            try {
                testWindow.document.write(/*html*/`
                    <html>
                        <head>
                            <title>Executing: ${testName}</title>
                            <style>
                                body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background-color: #282c34; color: #abb2bf; display: grid; place-items: center; height: 100vh; margin: 0; }
                                .container { text-align: center; }
                                h1 { color: #61afef; }
                                p { font-size: 1.2rem; }
                                .spinner { border: 4px solid rgba(255,255,255,0.2); border-top: 4px solid #56b6c2; border-radius: 50%; width: 40px; height: 40px; animation: spin 1s linear infinite; margin: 20px auto; }
                                @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
                            </style>
                        </head>
                        <body>
                            <div class="container">
                                <h1>Testflow Execution</h1>
                                <p>Running test: <strong>${testName}</strong></p>
                                <div class="spinner"></div>
                                <p><em>This window will close automatically...</em></p>
                            </div>
                        </body>
                    </html>
                `);
                testWindow.document.close(); // Finalize document writing
            } catch (e) {
                console.error("Could not write to test window:", e);
            }

            testWindow.focus();

            // Wait for 2 seconds, then automatically close the window and continue.
            setTimeout(() => {
                if (testWindow && !testWindow.closed) {
                    testWindow.close();
                }
                addLog(`[ACTION] Test window for "${testName}" closed automatically.`);
                resolve({ environmentError: false }); 
            }, 2000); // 2-second hold time
        });
    };

    // --- Module 2: Test Execution ---
    const runTestSuite = async () => {
        switchView('execution-view');
        resetExecutionUI();
        
        const tests = MOCK_TESTS[appState.selectedSuite];
        appState.testResults.total = tests.length;
        executionTitle.textContent = `Running ${appState.selectedSuite} Suite...`;

        const totalStartTime = Date.now();

        for (let i = 0; i < tests.length; i++) {
            const testName = tests[i];
            const testCaseEl = createTestCaseElement(testName);
            testCasesList.appendChild(testCaseEl);

            addLog(`[INFO] Starting test: "${testName}"`);
            
            const testStartTime = Date.now();
            // Instead of sleeping, we now open a window and wait for it to be closed.
            const simResult = await simulateTestWithWindow(testName);
            const testDuration = Date.now() - testStartTime;

            let isPassed;
            if (simResult.environmentError) {
                // If the popup was blocked, the test automatically fails.
                isPassed = false;
            } else {
                // Otherwise, determine pass/fail randomly as before.
                isPassed = Math.random() > 0.2; // 80% pass rate
            }

            updateTestCaseStatus(testCaseEl, isPassed, testDuration);

            const testResultData = {
                name: testName,
                passed: isPassed,
                duration: testDuration
            };
            appState.testResults.testCases.push(testResultData);

            if (isPassed) {
                appState.testResults.passed++;
                addLog(`[PASS] Test "${testName}" completed in ${formatTime(testDuration)}.`);
            } else {
                appState.testResults.failed++;
                const reason = simResult.environmentError ? "due to popup blocker" : `after ${formatTime(testDuration)}`;
                addLog(`[FAIL] Test "${testName}" failed ${reason}.`);
                if ('vibrate' in navigator) navigator.vibrate(200);
            }

            updateProgressBar(i + 1, tests.length);
        }

        appState.testResults.duration = Date.now() - totalStartTime;
        addLog(`[INFO] Test suite finished in ${formatTime(appState.testResults.duration)}.`);

        // Save results for historical comparison
        saveResultsToHistory(appState.selectedSuite, appState.testResults);
        
        await sleep(1500); // Wait before showing results
        displayResults();
        showToast('Test Suite Completed!', 'success');
    };

    const resetExecutionUI = () => {
        appState.testResults = { passed: 0, failed: 0, total: 0, duration: 0, logs: [], testCases: [] };
        testCasesList.innerHTML = '';
        liveLogs.innerHTML = '';
        progressBar.style.width = '0%';
        progressText.textContent = '0%';
    };

    const createTestCaseElement = (name) => {
        const el = document.createElement('div');
        el.className = 'test-case';
        el.innerHTML = /*html*/`
            <span class="test-case-name">${name}</span>
            <span class="test-case-status status-progress"><i class="fa-solid fa-spinner fa-spin"></i> In Progress</span>
            <span class="test-case-duration">...</span>
        `;
        return el;
    };

    const updateTestCaseStatus = (el, isPassed, duration) => {
        const statusEl = el.querySelector('.test-case-status');
        const durationEl = el.querySelector('.test-case-duration');

        statusEl.innerHTML = isPassed
            ? /*html*/`<i class="fa-solid fa-check-circle"></i> Passed`
            : /*html*/`<i class="fa-solid fa-times-circle"></i> Failed`;

        statusEl.classList.remove('status-progress');
        statusEl.classList.add(isPassed ? 'status-passed' : 'status-failed');
        durationEl.textContent = formatTime(duration);
    };

    const updateProgressBar = (current, total) => {
        const percentage = Math.round((current / total) * 100);
        progressBar.style.width = `${percentage}%`;
        progressText.textContent = `${percentage}%`;
    };

    // --- Module 3: Results Dashboard ---

    // Helper to create a structured, styled log entry element
    const createLogElement = (logData) => {
        const { raw, timestamp } = logData;
        const logEntry = document.createElement('div');
        logEntry.className = 'log-entry';

        // Extract level and the actual message (e.g., from "[PASS] Test passed")
        const match = raw.match(/^\[(\w+)\]\s*(.*)/);
        let level = 'info';
        let cleanMessage = raw;

        if (match) {
            level = match[1].toLowerCase(); // pass, fail, info, action, error
            cleanMessage = match[2];
            logEntry.classList.add(`log-${level}`);
        }

        // Create timestamp, level badge, and message content
        logEntry.innerHTML = /*html*/`
            <span class="log-timestamp">[${timestamp}]</span>
            <span class="log-level">${level.toUpperCase()}</span>
            <span class="log-message">${cleanMessage}</span>
        `;

        return logEntry;
    }

    // Refactored addLog to use the new structured element
    const addLog = (message) => {
        const logData = {
            raw: message,
            timestamp: new Date().toLocaleTimeString('en-US', { hour12: false })
        };
        const logEntry = createLogElement(logData);
        liveLogs.appendChild(logEntry);
        liveLogs.scrollTop = liveLogs.scrollHeight; // Auto-scroll
        appState.testResults.logs.push(logData);
    };

    const getResultsFromHistory = (suiteName) => {
        const history = localStorage.getItem(`testHistory_${suiteName}`);
        return history ? JSON.parse(history) : null;
    };

    const displayResults = () => {
        switchView('results-view');
        const { passed, failed, total, duration } = appState.testResults;
        // Set the suite name on the results page
        resultsSuiteNameEl.textContent = `${appState.selectedSuite} Suite Report`;
        resultsBuildInfoEl.textContent = `Result for Release: ${appState.selectedBuild}`;

        // Update pass percentage text
        const passPercentageValue = total > 0 ? Math.round((passed / total) * 100) : 0;
        animateCountUp(passPercentageEl, passPercentageValue, '%');
        passPercentageEl.style.color = passPercentageValue < 50 ? 'var(--color-fail)' : 'var(--color-pass)';

        // Clear previous comparison indicators
        document.querySelectorAll('.comparison').forEach(el => el.textContent = '');

        // Animate counters
        animateCountUp(totalTestsEl, total);
        animateCountUp(passedTestsEl, passed);
        animateCountUp(failedTestsEl, failed);

        totalDurationEl.querySelector('.value').textContent = formatTime(duration);

        // Update pie chart
        drawPieChart(passPercentageValue);

        // Display historical comparison
        const previousResults = getResultsFromHistory(appState.selectedSuite);
        if (previousResults) {
            displayComparison(appState.testResults, previousResults);
        }

        // Populate final logs in the accordion
        renderFinalLogs();
    };

    const displayComparison = (current, previous) => {
        const createIndicator = (diff, isImprovement) => {
            if (diff === 0) return '';
            const arrow = diff > 0 ? '▲' : '▼';
            const className = isImprovement ? 'improvement' : 'regression';
            return `<span class="comparison visible ${className}">${arrow} (${diff > 0 ? '+' : ''}${diff})</span>`;
        };

        const createDurationIndicator = (diff) => {
            if (diff === 0) return '';
            const arrow = diff > 0 ? '▲' : '▼';
            const className = diff > 0 ? 'regression' : 'improvement'; // Higher duration is worse
            return `<span class="comparison visible ${className}">${arrow} (${diff > 0 ? '+' : ''}${(diff/1000).toFixed(1)}s)</span>`;
        };

        const passedDiff = current.passed - previous.passed;
        const failedDiff = current.failed - previous.failed;
        const durationDiff = current.duration - previous.duration;

        passedTestsEl.querySelector('.comparison').innerHTML = createIndicator(passedDiff, passedDiff > 0);
        failedTestsEl.querySelector('.comparison').innerHTML = createIndicator(failedDiff, failedDiff < 0);
        totalDurationEl.querySelector('.comparison').innerHTML = createDurationIndicator(durationDiff);
    };

    const saveResultsToHistory = (suiteName, results) => {
        // We only need to store the summary for comparison
        const summary = {
            passed: results.passed,
            failed: results.failed,
            total: results.total,
            duration: results.duration,
        };
        localStorage.setItem(`testHistory_${suiteName}`, JSON.stringify(summary));
    };
    
    const animateCountUp = (el, finalValue, suffix = '') => {
        // Use the element itself or a specific '.value' child if it exists
        const targetEl = el.querySelector('.value') || el;

        if (finalValue === 0) {
            targetEl.textContent = `0${suffix}`;
            return;
        }
    
        let start = 0;
        const duration = 1000; // 1 second
        const stepTime = Math.max(1, Math.floor(duration / finalValue));
        
        const timer = setInterval(() => {
            start = Math.min(finalValue, start + 1); // Increment but don't overshoot
            targetEl.textContent = `${start}${suffix}`;
            
            if (start >= finalValue) { // Use >= for a safer exit condition
                targetEl.textContent = `${finalValue}${suffix}`; // Ensure final value is exact
                clearInterval(timer); 
            }
        }, stepTime);
    };

    const updateAccordionHeight = () => {
        if (accordionHeader.classList.contains('active')) {
            const content = accordionHeader.nextElementSibling;
            content.style.maxHeight = content.scrollHeight + "px";
        }
    };

    // --- Accordion ---
    accordionHeader.addEventListener('click', () => {
        const content = accordionHeader.nextElementSibling;
        accordionHeader.classList.toggle('active');
        if (content.style.maxHeight) {
            content.style.maxHeight = null;
        } else {
            content.style.maxHeight = content.scrollHeight + "px";
        }
    });

    // --- Run Again ---
    runAgainBtn.addEventListener('click', () => {
        // Reset accordion
        accordionHeader.classList.remove('active');
        logSearchInput.value = '';
        accordionHeader.nextElementSibling.style.maxHeight = null;
        // Go to first screen
        switchView('suite-selector-view');
    });

    // --- Download PDF ---
    const generatePdfReport = async () => {
        if (typeof window.jspdf === 'undefined') {
            showToast('PDF library (jsPDF) not loaded. Please check file paths and browser extensions.', 'error');
            return;
        }

        const { jsPDF } = window.jspdf;
        const originalButtonHTML = downloadPdfBtn.innerHTML;
        downloadPdfBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generating...';
        downloadPdfBtn.disabled = true;

        try {
            const doc = new jsPDF('p', 'pt', 'a4');
            const { passed, failed, total, duration, logs } = appState.testResults;
            const passPercentage = total > 0 ? Math.round((passed / total) * 100) : 0;

            // --- Document Constants ---
            const margin = 40;
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const contentWidth = pageWidth - margin * 2;
            let y = margin;

            // --- Helper to add page numbers ---
            const addFooters = () => {
                const pageCount = doc.internal.getNumberOfPages();
                for (let i = 1; i <= pageCount; i++) {
                    doc.setPage(i);
                    doc.setFontSize(8);
                    doc.setTextColor(150, 150, 150);
                    doc.text(`Page ${i} of ${pageCount}`, pageWidth / 2, pageHeight - 20, { align: 'center' });
                }
            };

            // --- 1. Report Header ---
            doc.setFontSize(24);
            doc.setTextColor('#4a90e2');
            doc.text('Testflow Execution Report', pageWidth / 2, y, { align: 'center' });
            y += 35; // Increased spacing

            doc.setFontSize(11);
            doc.setTextColor(51, 51, 51); // Darker text for better visibility

            // --- Left side ---
            // Suite
            doc.setFont('helvetica', 'bold');
            doc.text('Suite:', margin, y);
            doc.setFont('helvetica', 'normal');
            doc.text(appState.selectedSuite, margin + 35, y);

            // --- Right side ---
            const generatedDateText = new Date().toLocaleString();
            const generatedLabel = 'Report Generated:';

            // Draw value first, right-aligned
            doc.setFont('helvetica', 'normal');
            doc.text(generatedDateText, pageWidth - margin, y, { align: 'right' });

            // Then draw the label to its left
            const dateWidth = doc.getTextWidth(generatedDateText);
            doc.setFont('helvetica', 'bold');
            doc.text(generatedLabel, pageWidth - margin - dateWidth - 5, y, { align: 'right' }); // 5pt space

            // --- New line for Build info ---
            y += 18;
            doc.setFont('helvetica', 'bold');
            doc.text('Build:', margin, y);
            doc.setFont('helvetica', 'normal');
            doc.text(appState.selectedBuild, margin + 35, y);

            y += 20;
            doc.setDrawColor(220, 220, 220);
            doc.line(margin, y, pageWidth - margin, y);
            y += 25;

            // --- 2. Summary Section ---
            const summaryStartY = y;

            // 2a. Pie Chart (as a Donut Chart)
            const chartX = margin + 75;
            const chartY = y + 75;
            const radius = 60;
            doc.setLineWidth(20);
            // Draw 'failed' arc
            doc.setDrawColor(failColor);
            doc.circle(chartX, chartY, radius, 'S');
            // Draw 'passed' arc on top
            if (passPercentage > 0) {
                doc.setDrawColor(passColor);
                const startAngle = -90; // Degrees
                const endAngle = -90 + 360 * (passPercentage / 100); // Degrees

                // Convert degrees to radians for Math functions
                const startRad = startAngle * (Math.PI / 180);
                const endRad = endAngle * (Math.PI / 180);

                // Approximate arc with small line segments as doc.arc() is not available
                const steps = 90; // Number of segments to make the arc smooth
                const angleStep = (endRad - startRad) / steps;

                // Move to the start of the arc
                doc.moveTo(chartX + radius * Math.cos(startRad), chartY + radius * Math.sin(startRad));

                // Draw the segments
                for (let i = 1; i <= steps; i++) {
                    const angle = startRad + i * angleStep;
                    doc.lineTo(chartX + radius * Math.cos(angle), chartY + radius * Math.sin(angle));
                }
                doc.stroke(); // Stroke the path to draw the arc
            }
            doc.setFontSize(28);
            doc.setTextColor(passColor);
            doc.text(`${passPercentage}%`, chartX, chartY + 10, { align: 'center' });
            doc.setFontSize(10);
            doc.setTextColor(100, 100, 100);
            doc.text('PASSED', chartX, chartY + 25, { align: 'center' });

            // 2b. Detail Cards
            const cardX = margin + 180;
            const cardWidth = (contentWidth - 180) / 2 - 10;
            const cardHeight = 65;
            const cards = [
                { label: 'Total Tests', value: total, color: '#333333' },
                { label: 'Passed', value: passed, color: passColor },
                { label: 'Failed', value: failed, color: failColor },
                { label: 'Duration', value: formatTime(duration), color: '#4a90e2' }
            ];

            cards.forEach((card, index) => {
                const xPos = cardX + (index % 2) * (cardWidth + 20);
                const yPos = summaryStartY + Math.floor(index / 2) * (cardHeight + 20);
                
                doc.setFillColor(248, 249, 252);
                doc.roundedRect(xPos, yPos, cardWidth, cardHeight, 5, 5, 'F');
                
                doc.setFontSize(10);
                doc.setTextColor(120, 120, 120);
                doc.text(card.label, xPos + cardWidth / 2, yPos + 20, { align: 'center' });
                
                doc.setFontSize(22);
                doc.setTextColor(card.color);
                doc.text(String(card.value), xPos + cardWidth / 2, yPos + 48, { align: 'center' });
            });
            y = summaryStartY + 2 * (cardHeight + 20);

            // --- 3. Logs Section ---
            doc.setDrawColor(220, 220, 220);
            doc.line(margin, y, pageWidth - margin, y);
            y += 25;

            doc.setFontSize(16);
            doc.setTextColor(80, 80, 80);
            doc.text('Test Logs', margin, y);
            y += 15;

            // --- New Log Table ---
            const tableHeader = (currentY) => {
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(9);
                doc.setFillColor(235, 236, 240);
                doc.roundedRect(margin, currentY, contentWidth, 22, 3, 3, 'F');
                doc.setTextColor(80, 80, 80);
                const headerY = currentY + 15;
                doc.text('Status', margin + 20, headerY, { align: 'center' });
                doc.text('Timestamp', margin + 75, headerY, { align: 'center' });
                doc.text('Level', margin + 145, headerY, { align: 'center' });
                doc.text('Message', margin + 180, headerY);
                return currentY + 27;
            };

            y = tableHeader(y);

            doc.setFont('courier', 'normal');
            doc.setFontSize(9);

            const col1X = margin;
            const col2X = margin + 40;
            const col3X = margin + 110;
            const col4X = margin + 180;
            const messageWidth = contentWidth - 180;

            logs.forEach((logData, index) => {
                const { raw, timestamp } = logData;
                const match = raw.match(/^\[(\w+)\]\s*(.*)/);
                let level = 'info';
                let cleanMessage = raw;

                if (y > pageHeight - margin) {
                    doc.addPage();
                    y = margin;
                    y = tableHeader(y);
                    // Reset font to normal for log entries on the new page
                    doc.setFont('courier', 'normal');
                    doc.setFontSize(9);
                }
                
                if (match) {
                    level = match[1].toLowerCase();
                    cleanMessage = match[2];
                }

                const lines = doc.splitTextToSize(cleanMessage, messageWidth);
                const rowHeight = Math.max(20, lines.length * 11 + 9);

                if (y + rowHeight > pageHeight - margin) {
                    doc.addPage();
                    y = margin;
                    y = tableHeader(y);
                    // Reset font to normal for log entries on the new page
                    doc.setFont('courier', 'normal');
                    doc.setFontSize(9);
                }

                // Alternating row color
                if (index % 2 === 0) {
                    doc.setFillColor(248, 249, 252);
                    doc.rect(margin, y, contentWidth, rowHeight, 'F');
                }

                const textY = y + 15;
                const iconY = y + rowHeight / 2;

                // --- Draw Status Icon ---
                let iconColor = '#888888';
                switch (level) {
                    case 'pass': iconColor = passColor; break;
                    case 'fail': case 'error': iconColor = failColor; break;
                    case 'action': iconColor = '#805ad5'; break;
                    case 'info': iconColor = '#4a90e2'; break;
                }
                doc.setFillColor(iconColor);
                doc.circle(col1X + 20, iconY, 4, 'F');

                // --- Draw Text ---
                doc.setTextColor(100, 100, 100);
                doc.text(timestamp, col2X, textY);
                doc.text(level.toUpperCase(), col3X, textY);

                doc.setTextColor(51, 51, 51);
                doc.text(lines, col4X, textY);
                
                y += rowHeight;
            });

            // --- 4. Finalize and Save ---
            addFooters();
            const fileName = `Testflow-Report-${appState.selectedSuite}-${appState.selectedBuild}-${new Date().toISOString().slice(0, 10)}.pdf`;
            doc.save(fileName);
            showToast('PDF report downloaded!', 'success');

        } catch (error) {
            console.error("PDF Generation failed:", error);
            showToast('PDF generation failed. See console for details.', 'error');
        } finally {
            // --- ALWAYS restore the UI ---
            downloadPdfBtn.innerHTML = originalButtonHTML;
            downloadPdfBtn.disabled = false;
        }
    };

    downloadPdfBtn.addEventListener('click', generatePdfReport);

    // --- Toast Notifications ---
    const showToast = (message, type = 'success') => {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = /*html*/`
            <i class="fa-solid ${type === 'success' ? 'fa-check-circle' : 'fa-times-circle'}"></i>
            <span>${message}</span>
        `;
        toastContainer.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    };

    // --- Log Filtering and Search ---
    const renderFinalLogs = () => {
        const filter = document.querySelector('.filter-btn.active').dataset.filter;
        const searchTerm = logSearchInput.value.toLowerCase();
        finalLogs.innerHTML = '';

        const filteredLogs = appState.testResults.logs.filter(logData => {
            const logLower = logData.raw.toLowerCase();
            const matchesSearch = logLower.includes(searchTerm);

            if (!matchesSearch) return false;

            switch (filter) {
                case 'all': return true;
                case 'passed': return logLower.startsWith('[pass]');
                case 'failed': return logLower.startsWith('[fail]') || logLower.startsWith('[error]');
                default: return false;
            }
        });

        if (filteredLogs.length === 0) {
            finalLogs.innerHTML = `<p style="text-align: center; color: var(--text-muted);">No logs match your criteria.</p>`;
        } else {
            filteredLogs.forEach(logData => finalLogs.appendChild(createLogElement(logData)));
        }

        updateAccordionHeight();
    };

    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            renderFinalLogs();
        });
    });

    logSearchInput.addEventListener('input', renderFinalLogs);

    // --- Initial View ---
    switchView('suite-selector-view');
    populateTestCounts();
});
