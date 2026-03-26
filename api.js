// api.js - 與 GAS 後端溝通的封裝

let GAS_URL = localStorage.getItem('lottery_gas_url') || 'https://script.google.com/macros/s/AKfycbw-q9xXYO9i3-osBIn-Zg3sM_-XAjBLTWttxlgtxZXUPlpQz47hxGE3lr-M7HAc9UfC/exec';

function setGasUrl(url) {
  GAS_URL = url;
  localStorage.setItem('lottery_gas_url', url);
}

function getGasUrl() {
  return GAS_URL;
}

/**
 * 通用 API 請求函式
 * 包含 Session Storage 快取機制，減緩 GAS 網路延遲
 */
const CACHE_TTL = 3 * 60 * 1000; // 快取 3 分鐘

async function apiCall(action, method = 'GET', payload = null) {
  if (!GAS_URL) {
    throw new Error('請先在「系統設定」設定 GAS 網址！');
  }

  // 1. GET 請求的快取命中檢查
  const cacheKey = `lottery_cache_${action}_${JSON.stringify(payload || {})}`;
  if (method === 'GET') {
    const cachedString = sessionStorage.getItem(cacheKey);
    if (cachedString) {
      const cachedData = JSON.parse(cachedString);
      if (Date.now() - cachedData.time < CACHE_TTL) {
        return cachedData.data; // 命中快取，直接秒回
      }
    }
  }

  let url = `${GAS_URL}?action=${action}`;
  let options = {
    method: method,
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
  };

  if (method === 'POST') {
    options.body = JSON.stringify(payload);
  }

  try {
    const response = await fetch(url, options);
    const result = await response.json();
    
    if (result.status === 'error') {
      throw new Error(result.message || 'API 發生錯誤');
    }

    // 2. GET 成功回來後，寫入快取
    if (method === 'GET') {
      sessionStorage.setItem(cacheKey, JSON.stringify({ time: Date.now(), data: result.data }));
    } else {
      // 3. POST 是寫入動作，成功後強制清除所有快取，確保下一頁會重新抓到最新資料
      Object.keys(sessionStorage).forEach(key => {
        if (key.startsWith('lottery_cache_')) {
          sessionStorage.removeItem(key);
        }
      });
    }

    return result.data;
  } catch (error) {
    console.error(`API Error (${action}):`, error);
    throw error;
  }
}

// ==========================================
// 具體 API 綁定
// ==========================================

const API = {
  // GET
  getStudents: () => apiCall('getStudents'),
  getPrizes: () => apiCall('getPrizes'),
  getChallengeStatus: () => apiCall('getChallengeStatus'),
  getLotteryHistory: (year = '') => apiCall('getLotteryHistory' + (year ? `&year=${year}` : '')),
  
  // POST
  importStudents: (data) => apiCall('importStudents', 'POST', { data }),
  upsertStudent: (student) => apiCall('upsertStudent', 'POST', student),
  deleteStudent: (studentId) => apiCall('deleteStudent', 'POST', { studentId }),
  
  upsertPrize: (prize) => apiCall('upsertPrize', 'POST', prize),
  deletePrize: (id) => apiCall('deletePrize', 'POST', { id }),
  
  updateChallenge: (studentId, status) => apiCall('updateChallenge', 'POST', { studentId, status }),
  
  drawLottery: (params) => apiCall('drawLottery', 'POST', params),
  saveLotteryResult: (payload) => apiCall('saveLotteryResult', 'POST', payload),
  
  resetYear: (password) => apiCall('resetYear', 'POST', { password })
};
