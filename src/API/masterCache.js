import API from "./API";

const api = new API();
const memoryCache = {};

// Default fallback data if database connection limit is exceeded on host
const FALLBACKS = {
  'api/countries': ['INDIA', 'USA', 'UK', 'UAE', 'CANADA', 'AUSTRALIA', 'GERMANY', 'SINGAPORE'].map(c => ({ name: c, country_name: c })),
  'api/citizenships': ['INDIAN', 'FOREIGN', 'NRI'].map(c => ({ citizenship: c, name: c })),
  'api/visiting-purposes': ['BUSINESS', 'PERSONAL', 'TOURISM', 'OFFICIAL', 'MEDICAL', 'HOLIDAY', 'TRANSIT'].map(p => ({ visiting_purpose: p, name: p })),
  'api/states': ['TELANGANA', 'ANDHRA PRADESH', 'KARNATAKA', 'TAMIL NADU', 'MAHARASHTRA', 'KERALA', 'GOA', 'DELHI', 'GUJARAT', 'PUNJAB', 'WEST BENGAL', 'ODISHA', 'UTTAR PRADESH', 'RAJASTHAN', 'MADHYA PRADESH', 'HARYANA', 'ASSAM'].map(s => ({ name: s, state_name: s })),
  'api/districts': ['HYDERABAD', 'SECUNDERABAD', 'VIJAYAWADA', 'VISAKHAPATNAM', 'BENGALURU', 'CHENNAI', 'MUMBAI', 'DELHI', 'PUNE', 'KOLKATA', 'AHMEDABAD', 'SURAT', 'JAIPUR', 'LUCKNOW'].map(d => ({ name: d, district_name: d })),
  'api/payment-modes': ['CASH', 'CARD', 'UPI', 'ONLINE', 'CREDIT'].map(m => ({ mode_name: m, name: m })),
  'api/payment-statuses': ['PAID', 'PENDING', 'PARTIAL'].map(s => ({ status_name: s, name: s })),
  'api/invoice-generates': ['YES', 'NO'].map(o => ({ option_name: o, name: o })),
  'api/reference-options': ['COPY PASTE', 'TEXT', 'BOTH', 'HIDE'].map(o => ({ option_name: o, name: o })),
  'api/remark-options': ['COPY PASTE', 'TEXT', 'BOTH', 'HIDE'].map(o => ({ option_name: o, name: o })),
  'api/booking-guest-name-options': ['COPY PASTE', 'TEXT', 'BOTH', 'HIDE'].map(o => ({ option_name: o, name: o })),
  'api/booking-guest-phone-options': ['COPY PASTE', 'TEXT', 'BOTH', 'HIDE'].map(o => ({ option_name: o, name: o })),
  'api/booking-id-options': ['COPY PASTE', 'TEXT', 'BOTH', 'ID AUTO GENERATE', 'ALPHANUMERIC', 'NUMERIC', 'HIDE'].map(o => ({ option_name: o, name: o })),
  'api/total-gross-options': ['COPY PASTE', 'TEXT', 'BOTH', 'NUMERIC', 'HIDE'].map(o => ({ option_name: o, name: o }))
};

export const clearMasterCache = (endpoint) => {
  if (endpoint) {
    delete memoryCache[endpoint];
    try {
      sessionStorage.removeItem(`mcache_${endpoint.replace(/[^a-zA-Z0-9]/g, '_')}`);
    } catch (e) {}
  } else {
    Object.keys(memoryCache).forEach(k => delete memoryCache[k]);
    try {
      Object.keys(sessionStorage).forEach(k => {
        if (k.startsWith('mcache_')) sessionStorage.removeItem(k);
      });
    } catch (e) {}
  }
};

export const fetchCachedMaster = async (endpoint, forceFresh = false) => {
  if (forceFresh) {
    clearMasterCache(endpoint);
  } else {
    if (memoryCache[endpoint] && Array.isArray(memoryCache[endpoint]) && memoryCache[endpoint].length > 0) {
      return memoryCache[endpoint];
    }
    const sessionKey = `mcache_${endpoint.replace(/[^a-zA-Z0-9]/g, '_')}`;
    try {
      const stored = sessionStorage.getItem(sessionKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          memoryCache[endpoint] = parsed;
          return parsed;
        }
      }
    } catch (e) {}
  }

  try {
    const res = await api.get(endpoint, null, true);
    const data = res?.data?.data || res?.data || [];
    if (Array.isArray(data)) {
      memoryCache[endpoint] = data;
      try {
        const sessionKey = `mcache_${endpoint.replace(/[^a-zA-Z0-9]/g, '_')}`;
        sessionStorage.setItem(sessionKey, JSON.stringify(data));
      } catch (e) {}
      return data;
    }
  } catch (err) {
    console.warn(`Master fetch failed for ${endpoint}, using fallback cache`, err);
  }

  // Use fallback only if API request failed completely
  const fb = FALLBACKS[endpoint] || [];
  memoryCache[endpoint] = fb;
  return fb;
};
