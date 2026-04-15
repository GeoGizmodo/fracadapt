# Performance Optimization Quick Reference

## For Developers

### ✅ DO: Use Axios Instance

```javascript
// ✅ GOOD - Automatic auth, deduplication, retry
import axiosInstance from '../utils/axiosConfig';
const response = await axiosInstance.get('/api/fleet/vehicles/123');
const data = response.data;
```

```javascript
// ❌ BAD - Manual auth, no deduplication
const response = await fetch(`${apiUrl}/api/fleet/vehicles/123`, {
  headers: { 'X-API-Key': 'demo_key_fracadapt_phase1_2024' }
});
const data = await response.json();
```

---

### ✅ DO: Use Caching for Frequently Accessed Data

```javascript
// ✅ GOOD - Check cache first
import apiCache, { CACHE_TTL } from '../utils/apiCache';

const cached = apiCache.get('/api/fleet/data');
if (cached) {
  setData(cached);
  return;
}

const response = await axiosInstance.get('/api/fleet/data');
apiCache.set('/api/fleet/data', response.data, {}, CACHE_TTL.FLEET_DATA);
setData(response.data);
```

```javascript
// ❌ BAD - Always fetch, even if data unchanged
const response = await axiosInstance.get('/api/fleet/data');
setData(response.data);
```

---

### ✅ DO: Invalidate Cache After Mutations

```javascript
// ✅ GOOD - Clear stale cache after updates
await axiosInstance.post('/api/fleet/maintenance', maintenanceData);

// Invalidate affected caches
apiCache.invalidate('/api/fleet/vehicles/CLJ-HMMWV-002');
apiCache.invalidate('/api/fleet/data');

// Fetch fresh data
await fetchVehicleData(true);  // forceRefresh=true
```

```javascript
// ❌ BAD - Cache shows stale data after update
await axiosInstance.post('/api/fleet/maintenance', maintenanceData);
// User sees old health values until cache expires
```

---

### ✅ DO: Use Environment-Based Logging (Backend)

```javascript
// ✅ GOOD - Respects LOG_LEVEL
log.info('Processing request for vehicle:', vehicleId);
log.debug('Full vehicle data:', vehicleData);  // Only in debug mode
log.error('Failed to process:', error);
```

```javascript
// ❌ BAD - Always logs everything
console.log('Processing request for vehicle:', vehicleId);
console.log('Full vehicle data:', vehicleData);  // 100+ lines in production
console.error('Failed to process:', error);
```

---

### ✅ DO: Prevent State Updates After Unmount

```javascript
// ✅ GOOD - Check if mounted
const isMounted = useRef(true);

useEffect(() => {
  return () => {
    isMounted.current = false;
  };
}, []);

const fetchData = async () => {
  const data = await axiosInstance.get('/api/data');
  if (isMounted.current) {
    setData(data);
  }
};
```

```javascript
// ❌ BAD - Can cause memory leaks
const fetchData = async () => {
  const data = await axiosInstance.get('/api/data');
  setData(data);  // Error if component unmounted
};
```

---

## Cache TTL Reference

| Endpoint Type | TTL | Reason |
|---------------|-----|--------|
| Fleet data | 60s | Changes slowly |
| Vehicle detail | 30s | Moderate changes |
| Mission list | 45s | Moderate changes |
| Mission detail | 60s | Rarely changes |
| Terrain data | 5min | Static |
| Elevation data | 5min | Static |

---

## Common Patterns

### Pattern: Fetch with Cache

```javascript
const fetchWithCache = async (endpoint, ttl = 30000) => {
  const cached = apiCache.get(endpoint);
  if (cached) return cached;
  
  const response = await axiosInstance.get(endpoint);
  apiCache.set(endpoint, response.data, {}, ttl);
  return response.data;
};

// Usage
const vehicle = await fetchWithCache('/api/fleet/vehicles/123', CACHE_TTL.VEHICLE_DETAIL);
```

### Pattern: Invalidate Related Caches

```javascript
const invalidateVehicleCaches = (vehicleId) => {
  apiCache.invalidate(`/api/fleet/vehicles/${vehicleId}`);
  apiCache.invalidate('/api/fleet/data');
  apiCache.invalidatePattern('/api/missions');  // If vehicle has missions
};
```

### Pattern: Force Refresh

```javascript
const refreshData = async (forceRefresh = false) => {
  if (forceRefresh) {
    apiCache.invalidate(endpoint);
  }
  
  const cached = apiCache.get(endpoint);
  if (cached && !forceRefresh) return cached;
  
  // Fetch fresh data...
};
```

---

## Environment Variables

### Backend (.env)
```bash
LOG_LEVEL=info          # debug | info | warn | error
NODE_ENV=production     # development | production
```

### Frontend (client/.env)
```bash
REACT_APP_API_URL=http://localhost:5005
PORT=3005
```

---

## Debugging

### Enable Debug Logging
```bash
# Backend
LOG_LEVEL=debug npm run server

# Check logs for detailed output
```

### Check Cache Stats
```javascript
import apiCache from '../utils/apiCache';

console.log(apiCache.getStats());
// { size: 5, entries: ['/api/fleet/data', ...] }
```

### Clear All Caches
```javascript
import apiCache from '../utils/apiCache';

apiCache.clear();  // Nuclear option - clears everything
```

---

## Performance Checklist

Before committing code, verify:

- [ ] Using `axiosInstance` instead of `fetch()`
- [ ] Caching frequently accessed data
- [ ] Invalidating cache after mutations
- [ ] Using `log.debug()` for verbose logs
- [ ] Checking `isMounted` before state updates
- [ ] No duplicate API calls in network tab
- [ ] No 401 authentication errors

---

## Common Mistakes

### ❌ Mistake: Caching Mutations
```javascript
// DON'T cache POST/PUT/DELETE responses
const response = await axiosInstance.post('/api/fleet/maintenance', data);
apiCache.set('/api/fleet/maintenance', response.data);  // ❌ Wrong!
```

### ❌ Mistake: Not Invalidating After Update
```javascript
// Update vehicle
await axiosInstance.put('/api/fleet/vehicles/123', updates);

// ❌ Forgot to invalidate cache - user sees stale data
```

### ❌ Mistake: Logging Sensitive Data
```javascript
// ❌ Don't log full objects in production
console.log('User data:', userData);  // May contain sensitive info

// ✅ Log only necessary info
log.info('Processing user:', userData.id);
```

---

## Need Help?

- **Plan**: `docs/PERFORMANCE_OPTIMIZATION_PLAN.md`
- **Implementation**: `docs/PERFORMANCE_FIXES_IMPLEMENTATION_GUIDE.md`
- **Full Report**: `docs/BACKEND_PERFORMANCE_FIXES_FEB_2026.md`
- **This Reference**: `docs/PERFORMANCE_QUICK_REFERENCE.md`
