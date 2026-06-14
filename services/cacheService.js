const NodeCache = require('node-cache');

// Standard TTL of 10 minutes (600 seconds), check for expired keys every 2 minutes
const musicCache = new NodeCache({ 
  stdTTL: 600, 
  checkperiod: 120 
});

/**
 * Get item from cache by key
 * @param {string} key 
 * @returns {any|undefined} cached value or undefined
 */
function get(key) {
  return musicCache.get(key);
}

/**
 * Set item in cache with key, value, and optional custom TTL
 * @param {string} key 
 * @param {any} value 
 * @param {number} [ttl] - Time to live in seconds
 * @returns {boolean} success status
 */
function set(key, value, ttl) {
  if (ttl !== undefined) {
    return musicCache.set(key, value, ttl);
  }
  return musicCache.set(key, value);
}

/**
 * Delete item from cache by key
 * @param {string} key 
 * @returns {number} number of deleted keys
 */
function del(key) {
  return musicCache.del(key);
}

/**
 * Flush all cached items
 */
function flush() {
  musicCache.flushAll();
}

module.exports = {
  get,
  set,
  del,
  flush
};
