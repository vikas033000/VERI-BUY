require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const analyzeAmazon = require('./scrapers/amazon');
const analyzeFlipkart = require('./scrapers/flipkart');
const analyzeMyntra = require('./scrapers/myntra');
const analyzeAjio = require('./scrapers/ajio');
const analyzeGeneric = require('./scrapers/generic');

const app = express();
const PORT = 5000;

// Middleware
app.use(cors());
app.use(bodyParser.json());

// Routes
app.get('/', (req, res) => {
  res.json({ message: 'Veribuy backend is running' });
});

app.post('/api/analyze', async (req, res) => {
  try {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({ error: 'URL is required' });
    }

    let result;
    const urlLower = url.toLowerCase();

    if (urlLower.includes('amazon')) {
      result = await analyzeAmazon(url);
    } else if (urlLower.includes('flipkart')) {
      result = await analyzeFlipkart(url);
    } else if (urlLower.includes('myntra')) {
      result = await analyzeMyntra(url);
    } else if (urlLower.includes('ajio')) {
      result = await analyzeAjio(url);
    } else {
      result = await analyzeGeneric(url);
    }

    res.json(result);
  } catch (error) {
    console.error('Error analyzing product:', error);
    res.status(500).json({ 
      error: 'Failed to analyze product', 
      message: error.message 
    });
  }
});

app.listen(PORT, () => {
  console.log(`Veribuy backend running on http://localhost:${PORT}`);
});

