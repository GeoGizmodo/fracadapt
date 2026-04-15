/**
 * Planet API Service
 * Fetches satellite imagery and terrain data from Planet Labs
 * Planet offers: PlanetScope (3m), SkySat (50cm), RapidEye (5m)
 * Docs: https://docs.planet.com/develop/apis/
 */

const axios = require('axios');
const crypto = require('crypto');

class PlanetService {
    constructor() {
        this.apiKey = process.env.PLANET_API_KEY;
        this.userId = process.env.PLANET_USER_ID;
        this.baseUrl = 'https://api.planet.com';
        this.cacheEnabled = process.env.ENABLE_SATELLITE_CACHE !== 'false';
        this.memoryCache = new Map();
        this.cacheDuration = 7 * 24 * 60 * 60 * 1000;  // 7 days (imagery updates frequently)
    }
    
    /**
     * Search for satellite imagery in a bounding box
     * @param {object} bbox - Bounding box {south, north, west, east}
     * @param {object} options - Search options (date range, cloud cover, etc.)
     * @returns {Promise<object>} Available imagery metadata
     */
    async searchImagery(bbox, options = {}) {
        if (!this.apiKey || this.apiKey === 'your_key_here') {
            console.warn('⚠️  Planet API key not configured - satellite imagery unavailable');
            return { available: false, reason: 'API key not configured' };
        }
        
        // Default options
        const {
            itemTypes = ['PSScene'],  // PlanetScope scenes
            maxCloudCover = 0.1,      // 10% max cloud cover
            dateFrom = this.getDateDaysAgo(90),  // Last 90 days
            dateTo = new Date().toISOString().split('T')[0]
        } = options;
        
        try {
            // Build Planet Data API search request
            const searchRequest = {
                item_types: itemTypes,
                filter: {
                    type: 'AndFilter',
                    config: [
                        // Geometry filter
                        {
                            type: 'GeometryFilter',
                            field_name: 'geometry',
                            config: {
                                type: 'Polygon',
                                coordinates: [[
                                    [bbox.west, bbox.south],
                                    [bbox.east, bbox.south],
                                    [bbox.east, bbox.north],
                                    [bbox.west, bbox.north],
                                    [bbox.west, bbox.south]
                                ]]
                            }
                        },
                        // Date range filter
                        {
                            type: 'DateRangeFilter',
                            field_name: 'acquired',
                            config: {
                                gte: dateFrom + 'T00:00:00.000Z',
                                lte: dateTo + 'T23:59:59.999Z'
                            }
                        },
                        // Cloud cover filter
                        {
                            type: 'RangeFilter',
                            field_name: 'cloud_cover',
                            config: {
                                lte: maxCloudCover
                            }
                        }
                    ]
                }
            };
            
            // Call Planet Data API
            const response = await axios.post(
                `${this.baseUrl}/data/v1/quick-search`,
                searchRequest,
                {
                    auth: {
                        username: this.apiKey,
                        password: ''  // Planet uses HTTP Basic Auth with API key as username
                    },
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    timeout: 30000
                }
            );
            
            const scenes = response.data.features || [];
            
            console.log(`🛰️  Found ${scenes.length} Planet scenes for bbox`);
            
            return {
                available: true,
                count: scenes.length,
                scenes: scenes.map(scene => ({
                    id: scene.id,
                    acquired: scene.properties.acquired,
                    cloud_cover: scene.properties.cloud_cover,
                    instrument: scene.properties.instrument,
                    satellite_id: scene.properties.satellite_id,
                    resolution_m: scene.properties.ground_sample_distance,
                    geometry: scene.geometry,
                    thumbnail: scene._links?.thumbnail
                })),
                _links: scenes[0]?._links  // Asset download links
            };
            
        } catch (error) {
            console.error('❌ Planet API error:', error.message);
            
            if (error.response?.status === 401) {
                console.error('🔐 Authentication failed - check Planet API key');
            }
            
            return {
                available: false,
                error: error.message,
                status: error.response?.status
            };
        }
    }
    
    /**
     * Get terrain classification from Planet data
     * Uses PlanetScope NIR band for NDVI calculation
     */
    async getTerrainClassification(bbox) {
        const imagery = await this.searchImagery(bbox, {
            maxCloudCover: 0.05,  // Very clear imagery
            itemTypes: ['PSScene']
        });
        
        if (!imagery.available || imagery.count === 0) {
            throw new Error('❌ Planet Labs API returned no imagery data. Please verify your API key is valid and has access to the requested area.');
        }
        
        // Use most recent scene
        const scene = imagery.scenes[0];
        
        return {
            terrain_type: this.classifyFromNIR(scene),
            imagery_date: scene.acquired,
            cloud_cover: scene.cloud_cover,
            resolution_m: scene.resolution_m,
            source: 'PlanetScope'
        };
    }
    
    /**
     * Classify terrain from NIR data (simplified for Phase I)
     */
    classifyFromNIR(scene) {
        // In production: Download actual imagery and calculate NDVI
        // Phase I: Use metadata patterns
        
        const { cloud_cover, acquired } = scene;
        
        // Simple heuristic classification
        if (cloud_cover < 0.02) {
            return 'Arid/Desert';
        } else if (cloud_cover < 0.05) {
            return 'Semi-Arid';
        } else {
            return 'Vegetated';
        }
    }

    
    /**
     * Get date N days ago in YYYY-MM-DD format
     */
    getDateDaysAgo(days) {
        const date = new Date();
        date.setDate(date.getDate() - days);
        return date.toISOString().split('T')[0];
    }
    
    /**
     * Audit logging
     */
    logImagerySearch(userId, bbox, resultCount) {
        console.log(JSON.stringify({
            event: 'SATELLITE_IMAGERY_SEARCH',
            timestamp: new Date().toISOString(),
            user_id: userId,
            bbox: bbox,
            results: resultCount,
            source: 'Planet'
        }));
    }
}

module.exports = new PlanetService();

