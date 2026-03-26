// app.js - 共用 UI 邏輯

// 動態載入導覽列
document.addEventListener('DOMContentLoaded', () => {
  const currentPath = window.location.pathname;
  
  const navHTML = `
    <nav class="navbar">
      <a href="index.html" class="nav-brand">🎲 園遊會抽籤系統</a>
      <div class="nav-links">
        <a href="index.html" class="${currentPath.endsWith('index.html') || currentPath.endsWith('/') ? 'active' : ''}">抽籤與打卡</a>
        <a href="history.html" class="${currentPath.endsWith('history.html') ? 'active' : ''}">歷史紀錄</a>
        <a href="admin.html" class="${currentPath.endsWith('admin.html') ? 'active' : ''}">系統管理</a>
      </div>
    </nav>
  `;
  
  document.body.insertAdjacentHTML('afterbegin', navHTML);
  
  // 檢查是否已設定 GAS URL，若無且不在 admin 頁面，提示設定
  if (!getGasUrl() && !currentPath.endsWith('admin.html')) {
    setTimeout(() => {
      showToast('尚未設定後端網址，請前往系統管理設定', 'error');
    }, 1000);
  }
});

// Toast 提示工具
function showToast(message, type = 'success') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span class="icon">${type === 'success' ? '✅' : '❌'}</span>
    <span class="message">${message}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'fadeOut 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// 載入遮罩工具
const Loader = {
  show: (msg = '載入中...') => {
    let overlay = document.querySelector('.loading-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'loading-overlay';
      overlay.innerHTML = `<div class="spinner"></div><div class="loading-msg" style="color:white; font-size:1.1rem;"></div>`;
      document.body.appendChild(overlay);
    }
    overlay.querySelector('.loading-msg').textContent = msg;
    overlay.classList.add('active');
  },
  hide: () => {
    const overlay = document.querySelector('.loading-overlay');
    if (overlay) overlay.classList.remove('active');
  }
};

// Tab 切換邏輯
function setupTabs() {
  const tabBtns = document.querySelectorAll('.tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-tab');
      
      // 移除所有 active
      tabBtns.forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      
      // 加入 current active
      btn.classList.add('active');
      document.getElementById(targetId).classList.add('active');
    });
  });
}
