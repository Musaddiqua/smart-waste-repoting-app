/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { GoogleGenAI, Type } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const appState = {
    currentView: 'user', // 'user' or 'municipality'
    image: {
        file: null as File | null,
        base64: '',
    },
    notes: '',
    location: null as { latitude: number; longitude: number; } | null,
    isAnalyzing: false,
    analysisResult: null as any,
    points: 120, // Starting points for the user
    leaderboard: [
        { id: 1, name: 'Eco Warrior', points: 250 },
        { id: 2, name: 'Recycle Ranger', points: 180 },
        { id: 3, name: 'You', points: 120 },
        { id: 4, name: 'Green Giant', points: 90 },
    ],
    wasteReports: [] as any[],
};

const root = document.getElementById('root');

function App() {
    if (!root) return;

    root.innerHTML = `
        <header class="app-header">
            <h1 id="app-title">Smart Waste Reporter</h1>
            <div class="toggle-container">
                <span>User</span>
                <label class="switch">
                    <input type="checkbox" id="view-toggle" ${appState.currentView === 'municipality' ? 'checked' : ''}>
                    <span class="slider"></span>
                </label>
                <span>Dashboard</span>
            </div>
        </header>
        <main id="main-content"></main>
    `;

    const mainContent = document.getElementById('main-content');
    if (appState.currentView === 'user') {
        mainContent.innerHTML = UserView();
        attachUserViewListeners();
    } else {
        mainContent.innerHTML = DashboardView();
        attachDashboardViewListeners();
    }

    document.getElementById('view-toggle').addEventListener('change', (e) => {
        appState.currentView = (e.target as HTMLInputElement).checked ? 'municipality' : 'user';
        App();
    });
}

function UserView() {
    return `
        <div class="main-container">
            <div class="reporting-panel">
                <div class="card">
                    <h2>1. Capture Waste</h2>
                    <div id="image-uploader" class="image-uploader" role="button" tabindex="0" aria-label="Upload or capture a photo of waste">
                        ${appState.image.base64 ?
                            `<img src="${appState.image.base64}" alt="Waste preview" class="image-preview">` :
                            `
                                <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="color: var(--light-text-color);"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
                                <p>Tap to capture or upload a photo</p>
                            `
                        }
                    </div>
                    <input type="file" id="image-input" accept="image/*" capture="environment" style="display: none;">

                    <div class="form-group">
                        <label for="notes">2. Add Notes (Optional)</label>
                        <textarea id="notes" placeholder="e.g., 'Behind the old warehouse on Main St.'">${appState.notes}</textarea>
                    </div>

                    <button id="analyze-btn" class="btn btn-primary" ${!appState.image.base64 ? 'disabled' : ''}>
                        3. Analyze & Report
                    </button>

                    <div id="results-container" class="results-container" style="display: ${appState.isAnalyzing || appState.analysisResult ? 'block' : 'none'}" aria-live="polite">
                        ${appState.isAnalyzing ? '<div class="loader"></div>' : ''}
                        ${appState.analysisResult ? ResultsView(appState.analysisResult) : ''}
                    </div>
                </div>
            </div>
            <aside class="sidebar">
                <div class="card">
                    <h2>Leaderboard</h2>
                    <ul class="leaderboard-list">
                        ${appState.leaderboard.sort((a, b) => b.points - a.points).map(user => `
                            <li class="leaderboard-item ${user.name === 'You' ? 'current-user' : ''}">
                                <span>${user.name}</span>
                                <span>${user.points} pts</span>
                            </li>
                        `).join('')}
                    </ul>
                </div>
            </aside>
        </div>
    `;
}

function ResultsView(result: any) {
    const { wasteType, hygieneScore, suggestion, pointsAwarded, requiresAction } = result;
    
    let actionButtons = '';
    if (requiresAction) {
        actionButtons = `
            <div class="action-buttons">
                <button class="btn btn-secondary" id="report-municipality-btn">Report to Municipality</button>
                <button class="btn btn-secondary" id="report-klecet-btn">Report to KLECET</button>
            </div>
        `;
    }

    return `
        <h3>Analysis Complete</h3>
        <div class="result-item">
            <strong>Waste Type:</strong>
            <span>${wasteType}</span>
        </div>
        <div class="result-item">
            <strong>Hygiene Score:</strong>
            <span>${hygieneScore}/10</span>
        </div>
         <div class="result-item">
            <strong>Points Earned:</strong>
            <span>+${pointsAwarded}</span>
        </div>
        <div class="suggestion-box ${requiresAction ? 'municipality-alert' : ''}">
            <strong>Suggestion:</strong> ${suggestion}
        </div>
        ${actionButtons}
    `;
}

function DashboardView() {
    document.getElementById('app-title').textContent = 'Waste Reports Dashboard';
    const municipalityReports = appState.wasteReports.filter(r => r.destination === 'municipality');
    const klecetReports = appState.wasteReports.filter(r => r.destination === 'klecet');

    return `
        <div class="dashboard-view">
            <div class="card">
                <h2>Municipality Reports (${municipalityReports.length})</h2>
                <ul class="municipality-alerts-list">
                    ${municipalityReports.length > 0 ? municipalityReports.map(ReportItem).join('') : '<li class="no-reports-item">No active reports for Municipality.</li>'}
                </ul>
            </div>
            <div class="card">
                <h2>KLECET Reports (${klecetReports.length})</h2>
                <ul class="municipality-alerts-list">
                    ${klecetReports.length > 0 ? klecetReports.map(ReportItem).join('') : '<li class="no-reports-item">No active reports for KLECET.</li>'}
                </ul>
            </div>
        </div>
    `;
}

function ReportItem(report: any) {
    const mapsUrl = `https://www.google.com/maps?q=${report.location.latitude},${report.location.longitude}`;
    return `
        <li class="municipality-alert-item" id="report-${report.id}">
            <img src="${report.image.base64}" alt="Waste report image" class="alert-img">
            <div class="alert-info">
                 <p>
                    <strong>Location:</strong> ${report.location.latitude.toFixed(5)}, ${report.location.longitude.toFixed(5)}
                    <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" class="map-link">View on Map</a>
                </p>
                 <p><strong>Waste Type:</strong> ${report.analysis.wasteType}</p>
                 <p><strong>Hygiene Score:</strong> ${report.analysis.hygieneScore}/10</p>
                 <p><strong>Notes:</strong> ${report.notes || 'N/A'}</p>
                 <button class="btn btn-resolve" data-id="${report.id}">Mark as Resolved</button>
            </div>
        </li>
    `;
}

function attachUserViewListeners() {
    document.getElementById('image-uploader').addEventListener('click', () => {
        (document.getElementById('image-input') as HTMLInputElement).click();
    });

    document.getElementById('image-input').addEventListener('change', handleImageChange);
    document.getElementById('notes').addEventListener('input', (e) => appState.notes = (e.target as HTMLTextAreaElement).value);
    document.getElementById('analyze-btn').addEventListener('click', handleAnalyzeReport);

    const reportMuniBtn = document.getElementById('report-municipality-btn');
    if (reportMuniBtn) {
        reportMuniBtn.addEventListener('click', () => handleSendReport('municipality'));
    }

    const reportKleBtn = document.getElementById('report-klecet-btn');
    if (reportKleBtn) {
        reportKleBtn.addEventListener('click', () => handleSendReport('klecet'));
    }
}

function attachDashboardViewListeners() {
    document.querySelectorAll('.btn-resolve').forEach(button => {
        button.addEventListener('click', (e) => {
            const reportId = (e.target as HTMLButtonElement).dataset.id;
            appState.wasteReports = appState.wasteReports.filter(report => report.id !== reportId);
            App();
        });
    });
}

async function handleImageChange(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) {
        appState.image.file = file;
        const reader = new FileReader();
        reader.onloadend = () => {
            if (typeof reader.result === 'string') {
                appState.image.base64 = reader.result;
                App();
            }
        };
        reader.readAsDataURL(file);
    }
}

function handleSendReport(destination: 'municipality' | 'klecet') {
    if (!appState.location) {
        alert("Could not get your location. Please ensure location services are enabled and try analyzing again.");
        return;
    }
    
    appState.wasteReports.push({
        id: `report-${Date.now()}`,
        image: { ...appState.image }, // Create a copy
        location: appState.location,
        notes: appState.notes,
        analysis: { ...appState.analysisResult }, // Create a copy
        destination: destination,
    });

    alert(`Report sent to ${destination}! Thank you for your contribution.`);

    // Reset form state after sending
    appState.image = { file: null, base64: '' };
    appState.notes = '';
    appState.analysisResult = null;
    App();
}

async function handleAnalyzeReport() {
    if (!appState.image.base64) {
        alert("Please provide an image.");
        return;
    }

    appState.isAnalyzing = true;
    appState.analysisResult = null;
    App();

    try {
        const prompt = `Analyze this image of waste. Be as specific as possible with the waste type (e.g., 'Plastic bottle', 'Cardboard box', 'Fabric/Textile waste', 'Food scraps'). Also consider the user's notes: '${appState.notes}'. Determine if the quantity of waste is large enough to require municipal attention. Provide a hygiene score from 1 (very unsanitary) to 10 (clean). Respond only with the JSON object.`;
        
        const schema = {
            type: Type.OBJECT,
            properties: {
                wasteType: { 
                    type: Type.STRING,
                    description: "A specific classification of the waste material."
                },
                isLargeWaste: { 
                    type: Type.BOOLEAN,
                    description: "True if the waste volume is significant and requires cleanup."
                },
                hygieneScore: { 
                    type: Type.NUMBER,
                    description: "A score from 1 (very dirty) to 10 (very clean)."
                },
            },
            required: ['wasteType', 'isLargeWaste', 'hygieneScore']
        };

        const imagePart = {
            inlineData: {
                data: appState.image.base64.split(',')[1],
                mimeType: appState.image.file.type,
            },
        };

        const textPart = { text: prompt };

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts: [imagePart, textPart] },
            config: {
                responseMimeType: "application/json",
                responseSchema: schema
            }
        });

        const result = JSON.parse(response.text);
        
        const pointsAwarded = 10 + Math.floor(10 - result.hygieneScore);
        appState.points += pointsAwarded;
        const userInLeaderboard = appState.leaderboard.find(u => u.name === 'You');
        if (userInLeaderboard) {
            userInLeaderboard.points = appState.points;
        }

        let suggestion = getRecyclingTip(result.wasteType);
        if (result.isLargeWaste) {
            suggestion = `This appears to be a large amount of waste. ` + suggestion;
        }

        // Always show reporting options after a successful analysis.
        const requiresAction = true;

        appState.analysisResult = { ...result, suggestion, pointsAwarded, requiresAction };

    } catch (error) {
        console.error("AI analysis failed:", error);
        appState.analysisResult = { 
            wasteType: 'Error', 
            hygieneScore: 'N/A', 
            suggestion: 'Could not analyze the image. Please try again.',
            pointsAwarded: 0,
            requiresAction: false,
        };
    } finally {
        appState.isAnalyzing = false;
        App();
    }
}

function getRecyclingTip(wasteType: string): string {
    const tips: { [key: string]: string } = {
        'Recyclable': 'Remember to rinse containers before recycling. Check local guidelines for what\'s accepted.',
        'Organic': 'Consider composting organic waste to create nutrient-rich soil for your garden.',
        'Plastic': 'Try to reduce single-use plastic. Many plastic items can be recycled, but check the number.',
        'Hazardous': 'Never throw hazardous waste in the regular trash. Find a local hazardous waste disposal facility.',
        'E-waste': 'Electronic waste contains valuable materials and should be taken to a certified e-waste recycler.',
        'General': 'Let\'s try to reduce our general waste by recycling and composting more!',
        'Fabric/Textile waste': 'Old clothes and textiles can often be donated or recycled at specific collection points. Check for local textile recycling programs.',
    };
    const tipKey = Object.keys(tips).find(key => wasteType.toLowerCase().includes(key.toLowerCase().replace(/ waste$/, '')));
    return tips[tipKey] || 'Dispose of this item thoughtfully according to local regulations.';
}

function getGeolocation() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                appState.location = {
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                };
            },
            (error) => {
                console.error("Error getting location: ", error);
                // Don't alert here, as it can be annoying on load. We'll check for location when it's needed.
            }
        );
    } else {
        console.warn("Geolocation is not supported by this browser.");
    }
}

// Initial Load
getGeolocation();
App();