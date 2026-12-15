// Extra rate-limiter settings used only on Cloudflare Workers (see workers-backend/).
import { config } from "./config.js";

// Workers don't allow timers at start-up, which the rate limiter's default store uses.
// This store does the same job and simply forgets old visitors as new ones arrive.
class TimerFreeStore {
  hits = new Map();
  init(o) {
    this.windowMs = o.windowMs;
  }
  async increment(key) {
    const now = Date.now();
    let h = this.hits.get(key);
    if (!h || h.resetTime.getTime() <= now) {
      h = { totalHits: 0, resetTime: new Date(now + this.windowMs) };
      this.hits.set(key, h);
      if (this.hits.size > 5000) for (const [k, v] of this.hits) if (v.resetTime.getTime() <= now) this.hits.delete(k);
    }
    h.totalHits++;
    return { totalHits: h.totalHits, resetTime: h.resetTime };
  }
  async decrement(key) {
    const h = this.hits.get(key);
    if (h && h.totalHits > 0) h.totalHits--;
  }
  async resetKey(key) {
    this.hits.delete(key);
  }
}

/** On Render this returns {}, so nothing changes there. */
export function workersLimiterOptions() {
  if (!config.isWorkers) return {};
  return {
    store: new TimerFreeStore(),
    // the visitor's address comes from Cloudflare's own header
    keyGenerator: (req) => req.headers["cf-connecting-ip"] || req.ip || "unknown",
    validate: false,
  };
}
