/**
 * API Response Caching Layer
 * Reduces redundant API calls with TTL-based cache
 */

class APICache {
  constructor() {
    this.cache = new Map();
    this.defaultTTL = 30000; // 30 seconds default
  }

  /**
   * Generate cache key from request parameters
   */
  generateKey(endpoint, params = {}) {
    const paramString = Object.keys(params).length > 0 
      ? JSON.stringify(params) 
      : '';
    return `${endpoint}:${paramString}`;
  }

  /**
   * Get cached data if valid
   */
  get(endpoint, params = {}) {
    const key = this.generateKey(endpoint, params);
    const cached = this.cache.get(key);

    if (!cached) {
      return null;
    }

    // Check if expired
    if (Date.now() > cached.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    console.log('✅ Cache hit:', endpoint);
    return cached.data;
  }

  /**
   * Set cache data with TTL
   */
  set(endpoint, data, params = {}, ttl = this.defaultTTL) {
    const key = this.generateKey(endpoint, params);
    this.cache.set(key, {
      data,
      expiresAt: Date.now() + ttl,
      cachedAt: Date.now()
    });
  }

  /**
   * Invalidate specific cache entry
   */
  invalidate(endpoint, params = {}) {
    const key = this.generateKey(endpoint, params);
    this.cache.delete(key);
    console.log('🗑️ Cache invalidated:', endpoint);
  }

  /**
   * Invalidate all cache entries matching pattern
   */
  invalidatePattern(pattern) {
    let count = 0;
    for (const key of this.cache.keys()) {
      if (key.includes(pattern)) {
        this.cache.delete(key);
        count++;
      }
    }
    if (count > 0) {
      console.log(`🗑️ Cache invalidated: ${count} entries matching "${pattern}"`);
    }
  }

  /**
   * Clear all cache
   */
  clear() {
    this.cache.clear();
    console.log('🗑️ Cache cleared');
  }

  /**
   * Get cache statistics
   */
  getStats() {
    return {
      size: this.cache.size,
      entries: Array.from(this.cache.keys())
    };
  }
}

// Create singleton instance
const apiCache = new APICache();

// Cache TTL configurations for different endpoints
export const CACHE_TTL = {
  FLEET_DATA: 60000,      // 1 minute - fleet overview changes slowly
  VEHICLE_DETAIL: 30000,  // 30 seconds - vehicle data changes moderately
  MISSION_LIST: 45000,    // 45 seconds - mission list changes moderately
  MISSION_DETAIL: 60000,  // 1 minute - individual missions rarely change
  TERRAIN_ANALYSIS: 300000, // 5 minutes - terrain data is static
  ELEVATION_DATA: 300000   // 5 minutes - elevation data is static
};

export default apiCache;
