/**
 * Routing Service - Backend Proxy for Route APIs
 * Prevents CORS issues and keeps API keys secure
 */

const axios = require('axios');
const quotaTracker = require('../../middleware/quotaTracker');
const Logger = require('../utils/logger');
const logger = new Logger('RoutingService');

class RoutingService {
    constructor() {
        this.orsApiKey = 'eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6IjFjZmYzMGIzMDFiYzRlMjRhNjJmOTFjZDVhMjJkOWM1IiwiaCI6Im11cm11cjY0In0=';
        this.osrmBaseUrl = 'https://router.project-osrm.org';
    }
    
    /**
     * Fetch single route - tries OpenRouteService first, falls back to OSRM
     * @param {object} start - {lat, lng}
     * @param {object} end - {lat, lng}
     * @param {string} profile - 'driving-car', 'driving-hgv', etc.
     * @returns {Promise<object>} Route data
     */
    async fetchRoute(start, end, profile = 'driving-car') {
        // Check quota before making request
        if (!quotaTracker.canMakeRequest('ors', 'directionsV2')) {
            throw new Error('❌ OpenRouteService quota exceeded. Please wait before making another request or upgrade your API plan.');
        }

        // Try OpenRouteService
        try {
            logger.info(`Routing request: ${profile}`, {
                start: `[${start.lat}, ${start.lng}]`,
                end: `[${end.lat}, ${end.lng}]`
            });
            
            const requestBody = {
                coordinates: [
                    [start.lng, start.lat],
                    [end.lng, end.lat]
                ],
                extra_info: ['steepness', 'surface', 'waytype'],
                elevation: true,
                instructions: true,
                preference: 'recommended'
            };
            
            const startTime = Date.now();
            const response = await axios.post(
                `https://api.openrouteservice.org/v2/directions/${profile}/geojson`,
                requestBody,
                {
                    headers: {
                        'Authorization': this.orsApiKey,
                        'Content-Type': 'application/json',
                        'Accept': 'application/json, application/geo+json'
                    },
                    timeout: 30000
                }
            );
            
            const duration = Date.now() - startTime;
            logger.logExternalApi('OpenRouteService', `/v2/directions/${profile}`, response.status, duration);
            
            // Track successful API call
            quotaTracker.trackORS('directionsV2', true);
            
            return {
                success: true,
                routes: this.parseORSResponse(response.data),
                source: 'OpenRouteService'
            };
            
        } catch (orsError) {
            logger.error(`OpenRouteService API failed: ${orsError.message}`);
            
            if (orsError.response) {
                logger.error(`OpenRouteService error response`, {
                    status: orsError.response.status,
                    data: orsError.response.data
                });
                
                // Check for specific error codes in the response
                const errorData = orsError.response.data?.error;
                const errorCode = errorData?.code;
                const errorMessage = errorData?.message || '';
                
                if (orsError.response.status === 401) {
                    throw new Error('❌ OpenRouteService API key is invalid or expired. Please verify your API key and restart the server.');
                } else if (orsError.response.status === 403) {
                    throw new Error('❌ OpenRouteService API access forbidden. Please check your API key permissions.');
                } else if (orsError.response.status === 404) {
                    // 404 can mean either endpoint not found OR no route found near coordinates
                    if (errorCode === 2010 || errorMessage.includes('Could not find routable point')) {
                        throw new Error(`❌ No route found: ${errorMessage || 'Could not find a road within 350 meters of the specified coordinates. This location may be too remote or off-road. Please try different start/end points.'}`);
                    } else {
                        throw new Error('❌ OpenRouteService endpoint not found (404). The API key may be invalid or the service is unavailable. Please verify your API key.');
                    }
                } else if (orsError.response.status === 429) {
                    throw new Error('❌ OpenRouteService rate limit exceeded. Please wait before making another request.');
                } else if (orsError.response.status >= 500) {
                    throw new Error('❌ OpenRouteService server error. The service may be temporarily unavailable. Please try again later.');
                }
            }
            
            throw new Error(`❌ OpenRouteService API error: ${orsError.message}`);
        }
    }
    
    /**
     * Parse OSRM response (single route only)
     */
    parseOSRMResponse(data) {
        const route = data.routes[0];
        if (!route) {
            throw new Error('No route found in response');
        }
        
        return [{
            id: 0,
            coordinates: route.geometry.coordinates.map(coord => ({
                lat: coord[1],
                lng: coord[0],
                elevation: 0  // OSRM doesn't provide elevation (will be filled from SRTM)
            })),
            distance: route.distance,
            duration: route.duration,
            ascent: 0,  // Will be calculated from SRTM elevation data
            descent: 0, // Will be calculated from SRTM elevation data
            segments: route.legs,
            isAlternative: false,
            routeType: 'direct'
        }];
    }
    
    /**
     * Parse OpenRouteService response (single route only)
     */
    parseORSResponse(data) {
        // Only return the first (optimal) route
        const feature = data.features[0];
        if (!feature) {
            throw new Error('No route found in response');
        }
        
        const { properties } = feature;
        const { summary } = properties;
        
        return [{
            id: 0,
            coordinates: feature.geometry.coordinates.map(coord => ({
                lat: coord[1],
                lng: coord[0],
                elevation: coord[2] || 0
            })),
            distance: summary.distance,
            duration: summary.duration,
            ascent: properties.ascent || 0,
            descent: properties.descent || 0,
            segments: properties.segments,
            isAlternative: false,
            routeType: 'direct'
        }];
    }
}

module.exports = new RoutingService();

