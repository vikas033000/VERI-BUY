const backendBaseUrl = "http://localhost:5000";

// DOM Elements
const productUrlInput = document.getElementById('productUrl');
const analyzeBtn = document.getElementById('analyzeBtn');
const sampleBtn = document.getElementById('sampleBtn');
const statusMessage = document.getElementById('statusMessage');

// Sample URLs
const sampleUrls = {
    amazon: 'https://www.amazon.in/dp/B08N5WRWNW',
    flipkart: 'https://www.flipkart.com/samsung-galaxy-m14-5g-icy-silver-128-gb/p/itm123456',
    myntra: 'https://www.myntra.com/tshirts',
    ajio: 'https://www.ajio.com/men-shirts/c/830216001'
};

// Smooth scrolling for navbar links
document.querySelectorAll('.nav-links a').forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        const targetId = link.getAttribute('href');
        const targetSection = document.querySelector(targetId);
        if (targetSection) {
            targetSection.scrollIntoView({ behavior: 'smooth' });
        }
    });
});

// Sample button handler
sampleBtn.addEventListener('click', () => {
    productUrlInput.value = sampleUrls.amazon;
    showStatus('Sample Amazon URL loaded. Click Analyze to proceed.', 'success');
});

// Analyze button handler
analyzeBtn.addEventListener('click', async () => {
    const url = productUrlInput.value.trim();
    
    if (!url) {
        showStatus('Please enter a product URL', 'error');
        return;
    }

    if (!isValidUrl(url)) {
        showStatus('Please enter a valid URL', 'error');
        return;
    }

    showStatus('Analyzing product... Please wait.', 'loading');
    analyzeBtn.disabled = true;

    try {
        const response = await fetch(`${backendBaseUrl}/api/analyze`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ url })
        });

        if (!response.ok) {
            throw new Error(`Server error: ${response.status}`);
        }

        const data = await response.json();
        
        // Validate response data structure
        if (!data || typeof data !== 'object') {
            throw new Error('Invalid response from server');
        }
        
        // Debug: Log received data
        console.log('Received data from backend:', data);
        console.log('Price Reality:', data.priceReality);
        console.log('Review Analysis:', data.fakeReview);
        console.log('Reality Score:', data.realityScore);
        
        displayResults(data);
        showStatus('Analysis complete!', 'success');
        
        // Scroll to results
        document.getElementById('results').scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
        console.error('Error:', error);
        const errorMessage = error.message || 'Unknown error occurred';
        showStatus(`Error: ${errorMessage}. Please check if the backend is running.`, 'error');
    } finally {
        analyzeBtn.disabled = false;
    }
});

// Enter key handler
productUrlInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        analyzeBtn.click();
    }
});

// Validate URL
function isValidUrl(string) {
    try {
        new URL(string);
        return true;
    } catch (_) {
        return false;
    }
}

// Show status message
function showStatus(message, type) {
    statusMessage.textContent = message;
    statusMessage.className = `status-message ${type}`;
    
    if (type === 'success') {
        setTimeout(() => {
            statusMessage.style.display = 'none';
        }, 3000);
    }
}

// Display results
function displayResults(data) {
    try {
        // Show results section
        const resultsSection = document.getElementById('results');
        if (!resultsSection) {
            console.error('Results section not found in DOM');
            return;
        }
        resultsSection.style.display = 'block';

        // Debug: Log what we're trying to display
        console.log('Displaying results with data:', {
            priceReality: data.priceReality,
            fakeReview: data.fakeReview,
            rating: data.rating,
            reviewCount: data.reviewCount,
            realityScore: data.realityScore
        });

    // Price Card
    const priceContent = document.getElementById('priceContent');
    const currentPrice = data.priceReality?.currentPrice;
    const mrp = data.priceReality?.mrp;
    const discountPercent = data.priceReality?.discountPercent || 0;
    
    priceContent.innerHTML = `
        <p><strong>Current Price:</strong> ${currentPrice && currentPrice > 0 ? `₹${formatNumber(currentPrice)}` : 'N/A'}</p>
        <p><strong>MRP:</strong> ${mrp && mrp > 0 ? `₹${formatNumber(mrp)}` : 'N/A'}</p>
        <p><strong>Discount:</strong> ${discountPercent}%</p>
        <p><strong>Fake Discount Flag:</strong> ${data.priceReality?.fakeDiscountFlag ? '⚠️ Yes' : '✅ No'}</p>
    `;

    // Review Card
    const reviewContent = document.getElementById('reviewContent');
    
    // Ensure fakeReview object exists and has required properties
    const fakeReview = data.fakeReview || {};
    const keyComplaints = Array.isArray(fakeReview.keyComplaints) ? fakeReview.keyComplaints : [];
    const rating = data.rating;
    const reviewCount = data.reviewCount || 0;
    const fakePercent = fakeReview.fakePercent !== undefined ? fakeReview.fakePercent : 20;
    const realPercent = fakeReview.realPercent !== undefined ? fakeReview.realPercent : (100 - fakePercent);
    
    // Ensure percentages are valid numbers
    const validFakePercent = isNaN(fakePercent) ? 20 : Math.max(0, Math.min(100, fakePercent));
    const validRealPercent = isNaN(realPercent) ? (100 - validFakePercent) : Math.max(0, Math.min(100, realPercent));
    
    reviewContent.innerHTML = `
        <p><strong>Rating:</strong> ${rating && rating > 0 ? `${rating}/5` : 'N/A'} ⭐</p>
        <p><strong>Total Reviews:</strong> ${reviewCount > 0 ? formatNumber(reviewCount) : '0'}</p>
        <p><strong>Fake Reviews:</strong> ${validFakePercent}%</p>
        <p><strong>Real Reviews:</strong> ${validRealPercent}%</p>
        <p><strong>Key Complaints:</strong></p>
        <ul>
            ${keyComplaints.length > 0 ? keyComplaints.map(complaint => `<li>${complaint}</li>`).join('') : '<li>No complaints found</li>'}
        </ul>
    `;

    // Spec Card
    const specContent = document.getElementById('specContent');
    const keySpecs = data.keySpecs || [];
    const suspectedFakeClaims = data.specVerification?.suspectedFakeClaims || [];
    specContent.innerHTML = `
        <p><strong>Mismatch Score:</strong> ${data.specVerification?.mismatchScore || 0}/100</p>
        <p><strong>Key Specs:</strong></p>
        <ul>
            ${keySpecs.length > 0 ? keySpecs.map(spec => `<li>${spec}</li>`).join('') : '<li>No specs available</li>'}
        </ul>
        ${suspectedFakeClaims.length > 0 ? `
            <p><strong>Suspected Fake Claims:</strong></p>
            <ul>
                ${suspectedFakeClaims.map(claim => `<li>⚠️ ${claim}</li>`).join('')}
            </ul>
        ` : ''}
    `;

    // Brand Card
    const brandContent = document.getElementById('brandContent');
    brandContent.innerHTML = `
        <p><strong>Brand:</strong> ${data.brandTrust?.brandName || 'N/A'}</p>
        <p><strong>Service Rating:</strong> ${data.brandTrust?.serviceRating || 0}/100</p>
        <p><strong>Return Success Rate:</strong> ${data.brandTrust?.returnSuccessRate || 0}%</p>
    `;

    // Trend Card
    const trendContent = document.getElementById('trendContent');
    const trendStatus = data.trend?.status || 'Unknown';
    const trendClass = trendStatus === 'Trending' ? 'score-high' : 
                      trendStatus === 'Declining' ? 'score-low' : 'score-medium';
    trendContent.innerHTML = `
        <p><strong>Status:</strong> ${trendStatus}</p>
        <div class="reality-score ${trendClass}">${data.trend?.trendScore || 0}</div>
        <p style="text-align: center;">Trend Score</p>
    `;

    // Reality Card
    const realityContent = document.getElementById('realityContent');
    const realityScore = data.realityScore !== undefined && data.realityScore !== null ? data.realityScore : 0;
    const realityClass = realityScore >= 80 ? 'score-high' : 
                        realityScore >= 60 ? 'score-medium' : 'score-low';
    
    console.log('Reality Score:', realityScore, 'Class:', realityClass);
    
    realityContent.innerHTML = `
        <div class="reality-score ${realityClass}">${realityScore}</div>
        <p style="text-align: center;">Overall Reality Score</p>
        <p style="text-align: center; margin-top: 1rem;">
            ${realityScore >= 80 ? '✅ Highly Reliable' : 
              realityScore >= 60 ? '⚠️ Moderate Reliability' : 
              '❌ Low Reliability'}
        </p>
    `;

    // Alternatives Card
    const altContent = document.getElementById('altContent');
    if (altContent) {
        if (data.alternatives && data.alternatives.length > 0) {
            altContent.innerHTML = `
                ${data.alternatives.map(alt => `
                    <div style="margin-bottom: 1rem; padding: 1rem; background-color: #f9f9f9; border-radius: 5px; border: 1px solid #e0e0e0;">
                        <p style="margin-bottom: 0.5rem;"><strong>${alt.name}</strong></p>
                        <p style="margin-bottom: 0.75rem; color: #666; font-size: 0.9em;">${alt.reason}</p>
                        ${alt.url ? `
                            <a href="${alt.url}" target="_blank" rel="noopener noreferrer" 
                               style="display: inline-block; padding: 0.5rem 1rem; background-color: #ff6b35; color: white; text-decoration: none; border-radius: 4px; font-weight: 500; transition: background-color 0.3s;"
                               onmouseover="this.style.backgroundColor='#e55a2b'"
                               onmouseout="this.style.backgroundColor='#ff6b35'">
                                View Products →
                            </a>
                        ` : ''}
                    </div>
                `).join('')}
            `;
        } else {
            altContent.innerHTML = '<p>No alternatives suggested at this time.</p>';
        }
    }
    } catch (error) {
        console.error('Error displaying results:', error);
        showStatus('Error displaying results. Check console for details.', 'error');
    }
}

// Format numbers with commas
function formatNumber(num) {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

