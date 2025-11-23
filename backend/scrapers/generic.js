const axios = require('axios');
const cheerio = require('cheerio');
const { analyzeWithAI, analyzeWithHeuristics } = require('./ai-helper');

async function analyzeGeneric(url) {
  try {
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    });

    const $ = cheerio.load(response.data);
    
    // Extract product title
    let title = $('h1').first().text().trim() ||
                $('title').text().trim() ||
                'Product Title Not Found';

    // Extract price - try common patterns
    let currentPrice = null;
    let mrp = null;
    
    const priceSelectors = [
      '.price', '.current-price', '.product-price', 
      '[class*="price"]', '[id*="price"]'
    ];
    
    for (const selector of priceSelectors) {
      const priceText = $(selector).first().text();
      if (priceText) {
        const price = parseFloat(priceText.replace(/[^0-9.]/g, ''));
        if (price && price > 0) {
          currentPrice = price;
          break;
        }
      }
    }

    // Try to find MRP
    const mrpSelectors = [
      '.mrp', '.original-price', '.list-price',
      '[class*="mrp"]', '[class*="original"]'
    ];
    
    for (const selector of mrpSelectors) {
      const mrpText = $(selector).first().text();
      if (mrpText) {
        const mrpValue = parseFloat(mrpText.replace(/[^0-9.]/g, ''));
        if (mrpValue && mrpValue > 0) {
          mrp = mrpValue;
          break;
        }
      }
    }

    // Extract rating - try common patterns
    let rating = null;
    const ratingSelectors = [
      '.rating', '.stars', '[class*="rating"]',
      '[itemprop="ratingValue"]'
    ];
    
    for (const selector of ratingSelectors) {
      const ratingText = $(selector).first().text();
      if (ratingText) {
        const ratingMatch = ratingText.match(/(\d+\.?\d*)/);
        if (ratingMatch) {
          rating = parseFloat(ratingMatch[1]);
          if (rating > 0 && rating <= 5) break;
        }
      }
    }

    // Extract review count
    let reviewCount = 0;
    const reviewSelectors = [
      '.review-count', '[class*="review"]',
      '[itemprop="reviewCount"]'
    ];
    
    for (const selector of reviewSelectors) {
      const reviewText = $(selector).first().text();
      if (reviewText) {
        const reviewMatch = reviewText.replace(/,/g, '').match(/(\d+)/);
        if (reviewMatch) {
          reviewCount = parseInt(reviewMatch[1]);
          break;
        }
      }
    }

    // Extract key specs
    const keySpecs = [];
    $('ul li, .specs li, .features li').each((i, elem) => {
      const text = $(elem).text().trim();
      if (text && text.length > 10 && keySpecs.length < 5) {
        keySpecs.push(text);
      }
    });

    // Extract customer reviews
    const reviews = [];
    $('.review, .comment, [class*="review"]').each((i, elem) => {
      if (reviews.length < 3) {
        const text = $(elem).text().trim();
        if (text && text.length > 20) {
          reviews.push(text);
        }
      }
    });

    // Calculate discount
    let discountPercent = 0;
    if (currentPrice && mrp && mrp > currentPrice) {
      discountPercent = Math.round(((mrp - currentPrice) / mrp) * 100);
    }

    // AI or heuristic analysis
    const hasOpenAI = !!process.env.OPENAI_API_KEY;
    let fakeReviewAnalysis, specVerification;

    // Ensure rating and reviewCount have valid values
    const validRating = rating && rating > 0 ? rating : 0;
    const validReviewCount = reviewCount || 0;

    if (hasOpenAI) {
      const aiResult = await analyzeWithAI(reviews, keySpecs, validRating, validReviewCount);
      fakeReviewAnalysis = aiResult.fakeReview || {
        fakePercent: 20,
        realPercent: 80,
        keyComplaints: []
      };
      specVerification = aiResult.specVerification || {
        mismatchScore: 10,
        suspectedFakeClaims: []
      };
    } else {
      fakeReviewAnalysis = analyzeWithHeuristics(validRating, validReviewCount, reviews);
      specVerification = {
        mismatchScore: validRating < 3.5 ? 40 : validRating < 4 ? 20 : 10,
        suspectedFakeClaims: validRating > 4.5 && validReviewCount < 50 ? ['Suspiciously high rating with few reviews'] : []
      };
    }

    // Ensure fakeReviewAnalysis has all required fields
    if (!fakeReviewAnalysis || typeof fakeReviewAnalysis !== 'object') {
      fakeReviewAnalysis = {
        fakePercent: 20,
        realPercent: 80,
        keyComplaints: []
      };
    }
    
    // Ensure keyComplaints is an array
    if (!Array.isArray(fakeReviewAnalysis.keyComplaints)) {
      fakeReviewAnalysis.keyComplaints = [];
    }
    
    // Ensure percentages are valid numbers
    fakeReviewAnalysis.fakePercent = fakeReviewAnalysis.fakePercent || 20;
    fakeReviewAnalysis.realPercent = fakeReviewAnalysis.realPercent || (100 - fakeReviewAnalysis.fakePercent);

    // Extract brand name
    const brandName = title.split(' ')[0] || 'Unknown';

    // Calculate metrics
    const fakeDiscountFlag = discountPercent > 50 && (rating < 3.5 || reviewCount < 20);
    
    const serviceRating = Math.round(
      (rating / 5) * 40 + 
      (Math.min(reviewCount / 1000, 1)) * 40 + 
      (rating >= 4 ? 20 : 0)
    );

    const returnSuccessRate = rating >= 4 && reviewCount > 200 ? 90 : 
                             rating >= 3.5 && reviewCount > 100 ? 75 : 
                             rating >= 3 ? 60 : 40;

    // Trend analysis
    let trendStatus = 'Stable';
    let trendScore = 50;
    
    if (rating >= 4.5 && reviewCount > 500) {
      trendStatus = 'Trending';
      trendScore = 85;
    } else if (rating < 3.5 || reviewCount < 50) {
      trendStatus = 'Declining';
      trendScore = 30;
    } else {
      trendScore = Math.round((rating / 5) * 50 + (Math.min(reviewCount / 500, 1)) * 50);
    }

    // Reality score - handle cases where rating might be 0 or null
    const ratingValue = rating && rating > 0 ? rating : 0;
    const realityScore = Math.round(
      (ratingValue / 5) * 40 +
      (100 - (fakeReviewAnalysis?.fakePercent || 20)) * 0.3 +
      (100 - (specVerification?.mismatchScore || 10)) * 0.2 +
      (fakeDiscountFlag ? 0 : 10)
    );

    // Alternatives - Generate actual search links for multiple platforms
    const searchTerms = title.split(' ').slice(0, 3).join(' ');
    const encodedSearch = encodeURIComponent(searchTerms);
    const encodedBrand = encodeURIComponent(brandName);
    
    const alternatives = [
      {
        name: `Search on Flipkart`,
        reason: `Find "${searchTerms}" alternatives on Flipkart`,
        url: `https://www.flipkart.com/search?q=${encodedSearch}&otracker=search&otracker1=search&marketplace=FLIPKART&as-show=on&as=off`
      },
      {
        name: `Search on Amazon`,
        reason: `Find "${searchTerms}" alternatives on Amazon`,
        url: `https://www.amazon.in/s?k=${encodedSearch}&ref=sr_pg_1`
      },
      {
        name: `Search on Myntra`,
        reason: `Find "${searchTerms}" alternatives on Myntra`,
        url: `https://www.myntra.com/${encodedSearch.toLowerCase().replace(/\s+/g, '-')}?rawQuery=${encodedSearch}`
      }
    ];

    return {
      url,
      platform: 'Other',
      productTitle: title,
      rating: rating || 0,
      reviewCount: reviewCount,
      keySpecs: keySpecs.slice(0, 5),
      priceReality: {
        currentPrice: currentPrice || 0,
        mrp: mrp || currentPrice || 0,
        discountPercent: discountPercent,
        fakeDiscountFlag: fakeDiscountFlag
      },
      fakeReview: fakeReviewAnalysis,
      specVerification: specVerification,
      brandTrust: {
        brandName: brandName,
        serviceRating: serviceRating,
        returnSuccessRate: returnSuccessRate
      },
      trend: {
        status: trendStatus,
        trendScore: trendScore
      },
      realityScore: Math.min(100, Math.max(0, realityScore)),
      alternatives: alternatives
    };
  } catch (error) {
    console.error('Generic scraper error:', error.message);
    throw new Error(`Failed to scrape product: ${error.message}`);
  }
}

module.exports = analyzeGeneric;

