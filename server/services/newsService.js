import axios from 'axios';
import { analyzeSentiment } from './geminiService.js';

let newsCache = null;
let newsTs = 0;
const NEWS_TTL = 15 * 60 * 1000;

export async function fetchNewsWithSentiment(force = false) {
  if (!force && newsCache && Date.now() - newsTs < NEWS_TTL) return newsCache;

  const KEY = process.env.NEWSAPI_KEY;

  // Fallback to mock if no API key
  if (!KEY || KEY === 'your_newsapi_key_here') {
    return getMockNews();
  }

  const url = `https://newsapi.org/v2/everything?q=gold+XAU+price&sortBy=publishedAt&pageSize=20&language=en&apiKey=${KEY}`;
  const res  = await axios.get(url, { timeout: 8000 });
  const articles = (res.data.articles || [])
    .filter(a => a.title && !a.title.includes('[Removed]'))
    .map(a => ({
      title:       a.title,
      source:      a.source?.name || 'Unknown',
      url:         a.url,
      publishedAt: a.publishedAt,
      description: a.description,
    }));

  const sentiment = await analyzeSentiment(articles);

  newsCache = { articles: articles.slice(0, 8), sentiment, fetchedAt: Date.now() };
  newsTs = Date.now();
  return newsCache;
}

function getMockNews() {
  return {
    articles: [
      { title: 'Gold prices near record highs as dollar weakens', source: 'Reuters', url: '#', publishedAt: new Date().toISOString(), description: 'Gold climbed as the dollar fell.' },
      { title: 'Fed officials signal patience on rate cuts', source: 'Bloomberg', url: '#', publishedAt: new Date().toISOString(), description: 'Federal Reserve officials reiterated a data-dependent approach.' },
      { title: 'Central banks continue record gold purchases', source: 'FT', url: '#', publishedAt: new Date().toISOString(), description: 'Global central banks added to gold reserves.' },
      { title: 'Geopolitical tensions support safe-haven demand', source: 'CNBC', url: '#', publishedAt: new Date().toISOString(), description: 'Ongoing geopolitical uncertainty boosted gold.' },
    ],
    sentiment: {
      overall: 'BULLISH',
      score: 45,
      summary: 'Gold benefits from dollar weakness and persistent safe-haven demand. Central bank buying provides structural support.',
      drivers: ['Dollar weakness', 'Fed rate cut expectations', 'Central bank buying'],
      riskEvents: ['US CPI data release', 'FOMC minutes'],
    },
    fetchedAt: Date.now(),
  };
}
