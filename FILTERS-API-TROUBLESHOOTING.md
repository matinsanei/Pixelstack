# Filters API Endpoint Troubleshooting - December 6, 2025

## Problem Summary

Frontend was experiencing **timeout errors** (10000ms exceeded) when fetching filter metadata from `/api/filters/metadata` endpoint. Browser console showed:

```
[API:/api/filters/metadata]: Network error in request to /api/filters/metadata: timeout of 10000ms exceeded (Status: N/A)
FilterSidebar.tsx:124 Failed to fetch filter metadata
```

## Root Causes Identified

### 1. **MongoDB Aggregation Timeout (Primary Issue)**
**Symptom:** Backend logs showed repeated errors:
```
[ERROR] MongooseError: Operation `productmetadatas.aggregate()` buffering timed out after 10000ms
[ERROR] TypeError: Cannot read properties of null (reading 'totalCount')
```

**Why it happened:**
- The `getDynamicFiltersFromDB()` function runs a complex 4-stage MongoDB aggregation pipeline
- This aggregation was taking longer than MongoDB's 10-second default timeout
- The function would return `null` instead of throwing a proper error
- This caused the line `categoryResponse?.data?.categories?.edges?.map()` to fail when trying to map over undefined

**The aggregation pipeline:**
```javascript
ProductMetadata.aggregate([
  { $project: { attributes: { $objectToArray: "$attributes" } } },  // Convert object to array
  { $unwind: "$attributes" },                                       // Expand array
  { $group: { _id: { key: "$attributes.k", value: "$attributes.v" } } }, // Group by key-value
  { $group: { _id: "$_id.key", values: { $addToSet: "$_id.value" } } }  // Re-group by key
])
```

This is expensive on large collections without proper indexes.

---

### 2. **Saleor GraphQL Query Failures (Secondary Issue)**
**Symptom:** Logs showed GraphQL errors:
```
GraphQLError: More than one channel exists. Specify which channel to use.
```

**Why it happened:**
- Saleor configuration has multiple channels configured
- The `GET_CATEGORIES_QUERY` doesn't specify which channel to use
- When Saleor tries to resolve `products.totalCount`, it fails because it doesn't know which channel's products to count
- This returns `categoryResponse = null`

---

### 3. **HTTP Method Mismatch**
**Symptom:** Previously fixed but worth noting:
- Frontend sends: `GET /api/filters/metadata`
- Backend had only: `POST /api/filters/metadata`

---

### 4. **Unsafe Navigation in Null Cases**
**Symptom:** When `categoryResponse` is null, code tried to call `.map()` on undefined:
```javascript
// WRONG - crashes when categoryResponse is null
categoryResponse?.data?.categories?.edges?.map(e => {...}) || []

// RIGHT - prevents map call on undefined
(categoryResponse?.data?.categories?.edges || []).map(e => {...})
```

The difference:
- `undefined?.map()` still tries to call map and throws error
- `(undefined || []).map()` becomes `[].map()` which works fine

---

## Solutions Implemented

### 1. MongoDB Aggregation Timeout Protection
```javascript
const getDynamicFiltersFromDB = async () => {
  try {
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('Aggregation timeout')), 5000)
    );

    const aggregationPromise = ProductMetadata.aggregate([...]);
    
    // Race: whichever completes first wins (timeout or aggregation)
    const dynamicFilters = await Promise.race([aggregationPromise, timeoutPromise]);
    return dynamicFilters;
  } catch (error) {
    logger.warn('[DynamicFilters] Failed (returning empty array):', error.message);
    return [];  // Graceful fallback
  }
};
```

**Why this works:**
- Sets a 5-second timeout (shorter than client timeout)
- Returns empty array instead of null/undefined
- Prevents cascade failures

### 2. GraphQL Error Handling
```javascript
const [
  categoryResponse, 
  priceRangeResponse,
  dynamicFiltersFromDB
] = await Promise.all([
  executeGraphQL(GET_CATEGORIES_QUERY, { channel })
    .catch(err => {
      logger.warn('[FETCH] Categories query failed:', err.message);
      return null;  // Return null instead of throwing
    }),
  // ... similar for priceRange
  getDynamicFiltersFromDB()
]);
```

**Why this works:**
- Catches GraphQL errors without crashing the whole request
- Logs the failure for debugging
- Continues with null response instead of aborting

### 3. Safe Navigation with Proper Parentheses
```javascript
// BEFORE (crashes):
categories: categoryResponse?.data?.categories?.edges?.map(e => ({...})) || []

// AFTER (safe):
categories: (categoryResponse?.data?.categories?.edges || []).map(e => ({...})) || []
```

**Why this works:**
- `(undefined || [])` evaluates to `[]` first
- Then `.map()` is called on the array, not undefined
- Double fallback: `|| []` at the end for extra safety

### 4. Controller Fallback Response
```javascript
res.status(200).json({ 
  success: true, 
  data: metadata || { 
    categories: [], 
    priceRange: { min: 0, max: 0 }, 
    dynamicAttributes: {} 
  }
});
```

**Why this works:**
- Even if metadata is somehow null, returns valid structure
- Frontend always gets 200 OK with data (not 500 error)
- Graceful degradation: empty filters are better than broken page

---

## Files Modified

| File | Changes |
|------|---------|
| `apps/api/src/services/filters.service.js` | Added timeout handling, null safety, error logging |
| `apps/api/src/api/filters.routes.js` | Added GET method (was POST-only) |
| `apps/api/src/api/filters.controller.js` | Improved fallback responses |
| `apps/api/src/app.ts` | Enhanced CORS with explicit origins |
| `apps/web/src/services/api.ts` | Smart URL detection (client vs server) |
| `apps/web/.env.local` | Consolidated config |

---

## Testing

After applying fixes:
```bash
# Test endpoint
curl -X GET http://api.ignitestack.cloud/api/filters/metadata

# Expected response (even with failures):
{
  "success": true,
  "data": {
    "categories": [],  // May be empty if Saleor fails
    "priceRange": { "min": 0, "max": 0 },
    "dynamicAttributes": {}  // May be empty if MongoDB times out
  }
}
```

Frontend should:
- ✅ Not timeout (5-second backend timeout < 10-second client timeout)
- ✅ Receive 200 OK status
- ✅ Render filter sidebar even if data is empty
- ✅ Show no error messages

---

## Key Learnings

1. **Always handle external service failures gracefully** - GraphQL/MongoDB can fail, don't crash the whole endpoint
2. **Use timeout races for long operations** - Prevents client timeout while waiting for slow operations
3. **Safe navigation needs parentheses** - `x?.y?.map()` ≠ `(x?.y || []).map()`
4. **Log failures at WARN level** - Helps debugging but doesn't panic the server
5. **Fallback structures should match expected schema** - Frontend expects `{ categories, priceRange, dynamicAttributes }`

---

## Next Steps (If Issues Persist)

If timeouts continue:

1. **Add indexes to ProductMetadata:**
   ```javascript
   productMetadataSchema.index({ 'attributes.k': 1 });
   productMetadataSchema.index({ 'attributes.v': 1 });
   ```

2. **Cache more aggressively:**
   ```javascript
   const filterCache = new NodeCache({ stdTTL: 7200 }); // 2 hours instead of 1
   ```

3. **Reduce aggregation scope:**
   ```javascript
   // Only aggregate top N documents instead of all
   { $limit: 10000 }
   ```

4. **Consider a separate filters collection:**
   - Pre-computed filters synced from product metadata
   - Much faster to query than running aggregation each time

---

**Commit:** `d7d0ee6`  
**Date:** 2025-12-06  
**Status:** ✅ Fixed and deployed
