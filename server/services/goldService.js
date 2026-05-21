import axios from 'axios';

const GOLD_URL = 'https://api.gold-api.com';

let lastPrice = null;

export function startGoldPolling(io) {
  const poll = async () => {
    try {
      const res = await axios.get(`${GOLD_URL}/price/XAU`, {
        headers: { 'x-access-token': process.env.GOLD_API_KEY },
        timeout: 3000,
      });
      const { price, ch, chp, ask, bid } = res.data;
      const payload = {
        price,
        change: ch,
        changePct: chp,
        ask,
        bid,
        timestamp: Date.now(),
      };

      // Always emit for live feel; client deduplicates if needed
      lastPrice = price;
      io.emit('gold:price', payload);
    } catch (e) {
      console.error('[Gold poll]', e.message);
    }
  };

  poll();
  setInterval(poll, 2000);
  console.log('[Gold] polling every 2s');
}

export function getLastPrice() {
  return lastPrice;
}
