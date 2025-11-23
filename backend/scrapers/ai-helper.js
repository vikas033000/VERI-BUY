const analyzeWithAI = async (reviews, keySpecs, rating, reviewCount) => {
  try {
    const OpenAI = require('openai');
    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });

    const prompt = `Analyze the following product information and provide insights:

Product Rating: ${rating || 'N/A'}
Review Count: ${reviewCount || 0}
Key Specs: ${keySpecs.join(', ') || 'None provided'}
Sample Reviews: ${reviews.join('\n---\n') || 'No reviews available'}

Please provide:
1. Estimated fake review percentage (0-100)
2. Main user complaints (array of 2-3 complaints)
3. Mismatch score (0-100, where 0 is perfect match, 100 is major mismatch)
4. Suspected fake claims (array of suspicious claims)

Respond in JSON format:
{
  "fakeReview": {
    "fakePercent": <number>,
    "realPercent": <number>,
    "keyComplaints": [<array of strings>]
  },
  "specVerification": {
    "mismatchScore": <number>,
    "suspectedFakeClaims": [<array of strings>]
  }
}`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        { role: 'system', content: 'You are a product analysis expert. Analyze product data and provide insights in JSON format only.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 500
    });

    const responseText = completion.choices[0].message.content;
    
    // Try to extract JSON from response
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const result = JSON.parse(jsonMatch[0]);
      return {
        fakeReview: {
          fakePercent: result.fakeReview?.fakePercent || 20,
          realPercent: 100 - (result.fakeReview?.fakePercent || 20),
          keyComplaints: result.fakeReview?.keyComplaints || []
        },
        specVerification: {
          mismatchScore: result.specVerification?.mismatchScore || 10,
          suspectedFakeClaims: result.specVerification?.suspectedFakeClaims || []
        }
      };
    }

    // Fallback if JSON parsing fails
    return analyzeWithHeuristics(rating, reviewCount, reviews);
  } catch (error) {
    console.error('OpenAI API error:', error.message);
    // Fallback to heuristics
    return analyzeWithHeuristics(rating, reviewCount, reviews);
  }
};

const analyzeWithHeuristics = (rating, reviewCount, reviews) => {
  // Ensure valid inputs
  const validRating = (rating && rating > 0) ? rating : 0;
  const validReviewCount = reviewCount || 0;
  const validReviews = Array.isArray(reviews) ? reviews : [];

  let fakePercent = 20; // Default moderate
  const keyComplaints = [];

  // Heuristic 1: High rating with few reviews
  if (validRating >= 4.5 && validReviewCount < 50) {
    fakePercent = 60;
    keyComplaints.push('Suspiciously high rating with very few reviews');
  }
  // Heuristic 2: Low rating
  else if (validRating > 0 && validRating < 3.5) {
    fakePercent = 30;
    keyComplaints.push('Low overall rating indicates quality issues');
    keyComplaints.push('Customer dissatisfaction with product quality');
  }
  // Heuristic 3: High rating with many reviews
  else if (validRating > 4 && validReviewCount > 200) {
    fakePercent = 15;
  }
  // Heuristic 4: Very low reviews or no rating
  else if (validReviewCount < 20 || validRating === 0) {
    fakePercent = 50;
    keyComplaints.push('Insufficient review data for reliable assessment');
  }

  // Analyze review text for complaints
  if (validReviews && validReviews.length > 0) {
    const reviewText = validReviews.join(' ').toLowerCase();
    if (reviewText.includes('poor') || reviewText.includes('bad') || reviewText.includes('worst')) {
      keyComplaints.push('Multiple complaints about product quality');
    }
    if (reviewText.includes('mismatch') || reviewText.includes('different') || reviewText.includes('not as described')) {
      keyComplaints.push('Product description mismatch reported');
    }
    if (reviewText.includes('return') || reviewText.includes('refund')) {
      keyComplaints.push('Return/refund issues mentioned');
    }
  }

  // Default complaints if none found
  if (keyComplaints.length === 0) {
    if (validRating === 0) {
      keyComplaints.push('No rating data available');
    } else if (validRating < 4) {
      keyComplaints.push('Mixed customer feedback');
    } else {
      keyComplaints.push('Generally positive reviews');
    }
  }

  // Calculate mismatch score
  let mismatchScore = 10;
  if (validRating > 0 && validRating < 3.5) {
    mismatchScore = 40;
  } else if (validRating > 0 && validRating < 4) {
    mismatchScore = 20;
  } else if (validRating === 0) {
    mismatchScore = 30; // No rating data available
  }

  const suspectedFakeClaims = [];
  if (validRating > 4.5 && validReviewCount < 50) {
    suspectedFakeClaims.push('Suspiciously high rating with few reviews');
  }

  return {
    fakeReview: {
      fakePercent: Math.min(100, Math.max(0, fakePercent)),
      realPercent: 100 - Math.min(100, Math.max(0, fakePercent)),
      keyComplaints: keyComplaints.slice(0, 3)
    },
    specVerification: {
      mismatchScore: mismatchScore,
      suspectedFakeClaims: suspectedFakeClaims
    }
  };
};

module.exports = {
  analyzeWithAI,
  analyzeWithHeuristics
};

