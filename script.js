// ==========================================
// 1. 全域變數與 API 設定
// ==========================================

// Supabase Edge Function API 控制點
const EDGE_FUNCTION_URL = 'https://xczcsikjdpicvevulipc.supabase.co/functions/v1/app';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhjemNzaWtqZHBpY3ZldnVsaXBjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY5NDY5MDMsImV4cCI6MjEwMjUyMjkwM30.F-Wvk9_Uz3yyd_wWZwrimvsyjHBFCVQK2Gn5_0O65wI';


const CURRENCY_SYMBOLS = {
  TWD: 'NT$',
  HKD: 'HK$',
  USD: '$'
};

let currentCalculation = null;

// ==========================================
// 2. DOM 初始化與事件綁定
// ==========================================

document.addEventListener('DOMContentLoaded', () => {
  console.log('前端 JS 初始化成功！UI 與介面外觀控制已啟動。');
  initTabs();
  initQuickAddButtons();
  initCalculator();
  initComparisonTable();
  initOfferEvaluator();
  initHistoryActions();
});

// Tab 切換與外觀控制
function initTabs() {
  const tabs = document.querySelectorAll('.tab-btn');
  const contents = document.querySelectorAll('.tab-content');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      tabs.forEach(t => t.classList.remove('active'));
      contents.forEach(c => c.classList.remove('active'));

      tab.classList.add('active');
      const targetEl = document.getElementById(target);
      if (targetEl) targetEl.classList.add('active');
    });
  });
}

// 快速點擊按鈕增加目標寶石
function initQuickAddButtons() {
  const targetInput = document.getElementById('target-gems');
  if (!targetInput) return;

  document.querySelectorAll('.btn-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const addVal = parseInt(btn.dataset.add || '0', 10);
      targetInput.value = addVal;
    });
  });
}

// 試算主邏輯（發送數據至 Deno TS 後端計算，前端僅負責 UI 渲染）
function initCalculator() {
  const btnCalculate = document.getElementById('btn-calculate');
  if (!btnCalculate) return;

  btnCalculate.addEventListener('click', async () => {
    const currency = document.getElementById('currency-select')?.value || 'TWD';
    const targetGems = parseInt(document.getElementById('target-gems')?.value || '0', 10);
    const currentGems = parseInt(document.getElementById('current-gems')?.value || '0', 10);
    const channel = document.getElementById('channel-select')?.value || 'supercell_store';

    try {
      // 呼叫 Edge Function 執行算數邏輯
      const response = await fetch(`${EDGE_FUNCTION_URL}?action=calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currency, targetGems, currentGems, channel })
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        alert('計算失敗：' + (result.error || '未知錯誤'));
        return;
      }

      const data = result.data;
      const symbol = CURRENCY_SYMBOLS[currency] || '$';

      // 暫存歷史紀錄（供儲存至雲端使用）
      currentCalculation = {
        currency,
        target_gems: targetGems,
        current_gems: currentGems,
        needed_gems: data.neededGems,
        channel,
        total_cost: data.totalCost,
        total_gems: data.totalGems,
        unit_price: data.unitPrice
      };

      // UI 渲染至 DOM
      const resNeeded = document.getElementById('res-needed-gems');
      const resCost = document.getElementById('res-total-cost');
      const resGems = document.getElementById('res-total-gems');
      const resUnit = document.getElementById('res-unit-price');
      const resTip = document.getElementById('res-saving-tip');

      if (resNeeded) resNeeded.textContent = `${data.neededGems} 顆`;
      if (resCost) resCost.textContent = `${symbol} ${data.totalCost.toLocaleString()}`;
      if (resGems) resGems.textContent = `${data.totalGems} 顆`;
      if (resUnit) resUnit.textContent = `${symbol} ${data.unitPrice.toFixed(2)} / 顆`;
      if (resTip) {
        resTip.textContent = channel === 'supercell_store' 
          ? '已套用官網 10% 寶石加碼優惠！' 
          : '建議至官網商店購買可獲得額外 10% 寶石。';
      }

      // 渲染組合清單 UI
      const pkgListUI = document.getElementById('res-package-list');
      if (pkgListUI) {
        if (data.packagePlan && data.packagePlan.length > 0) {
          pkgListUI.innerHTML = data.packagePlan
            .map(item => `<li><strong>${item.name}</strong> × ${item.count} 包 (小計: ${symbol} ${item.price})</li>`)
            .join('');
        } else {
          pkgListUI.innerHTML = '<li>現有寶石已足夠，無需購買！</li>';
        }
      }

      // 切換顯示外觀
      document.getElementById('result-placeholder')?.classList.add('hidden');
      document.getElementById('result-content')?.classList.remove('hidden');

    } catch (err) {
      alert('連線計算服務失敗：' + err.message);
    }
  });
}

// 渲染比價表格 UI（從 Deno TS 後端取得商品價格資料）
async function initComparisonTable() {
  const tbody = document.querySelector('#table-comparison tbody') || document.getElementById('table-comparison-body');
  if (!tbody) return;

  try {
    const response = await fetch(`${EDGE_FUNCTION_URL}?action=get_packages`);
    const result = await response.json();

    if (!response.ok || !result.success) return;

    const { gemPackages, passPackages } = result.data;

    // 渲染寶石包列表
    let html = (gemPackages || []).map(pkg => {
      const priceTWD = pkg.prices?.TWD || 0;
      const inGameUnit = (priceTWD / pkg.inGameGems).toFixed(2);
      const storeUnit = (priceTWD / pkg.storeGems).toFixed(2);
      const bonus = pkg.storeGems - pkg.inGameGems;

      return `
        <tr>
          <td><strong>${pkg.name}</strong></td>
          <td>${pkg.inGameGems} 顆</td>
          <td>${pkg.storeGems} 顆</td>
          <td>NT$ ${priceTWD}</td>
          <td>NT$ ${inGameUnit}</td>
          <td>NT$ ${storeUnit}</td>
          <td>+${bonus} 顆 (10%)</td>
        </tr>
      `;
    }).join('');

    // 渲染通行券列表
    if (passPackages) {
      html += passPackages.map(pass => {
        const unitPrice = (pass.priceTWD / pass.equivalentGems).toFixed(2);
        return `
          <tr style="background-color: #f9f0ff;">
            <td><strong>[通行券] ${pass.name}</strong></td>
            <td>-</td>
            <td>折算 ~${pass.equivalentGems} 顆</td>
            <td>NT$ ${pass.priceTWD}</td>
            <td>-</td>
            <td>NT$ ${unitPrice}</td>
            <td>超值獎勵內容</td>
          </tr>
        `;
      }).join('');
    }

    tbody.innerHTML = html;
  } catch (err) {
    console.error('比價表格取得失敗：', err);
  }
}

// 評估特惠包 CP 值 (純 UI 計算表現)
function initOfferEvaluator() {
  const btnEval = document.getElementById('btn-eval-offer');
  if (!btnEval) return;

  btnEval.addEventListener('click', () => {
    const price = parseFloat(document.getElementById('offer-price')?.value || '0');
    const gems = parseInt(document.getElementById('offer-gems')?.value || '0', 10);
    const gold = parseInt(document.getElementById('offer-gold')?.value || '0', 10);
    const starr = parseInt(document.getElementById('offer-starr')?.value || '0', 10);
    const currency = document.getElementById('currency-select')?.value || 'TWD';

    if (price <= 0 || (gems <= 0 && gold <= 0 && starr <= 0)) {
      alert('請輸入有效的台幣價格與資源數量！');
      return;
    }

    const totalEquivalentGems = gems + Math.floor(gold / 10) + Math.floor(starr / 2);
    const unitPrice = price / (totalEquivalentGems || 1);
    const baseUnitPrice = 70 / 30; // 30 寶石基準價對比
    const multiplier = Math.max(1, Math.round((baseUnitPrice / (unitPrice || 1)) * 10) / 10);
    const symbol = CURRENCY_SYMBOLS[currency] || '$';

    document.getElementById('offer-res-badge').textContent = multiplier >= 3 ? '超值爆款' : '一般特惠';
    document.getElementById('offer-res-total-gems').textContent = totalEquivalentGems.toLocaleString();
    document.getElementById('offer-res-unit').textContent = `${symbol} ${unitPrice.toFixed(2)}`;
    document.getElementById('offer-res-multiplier').textContent = `${multiplier}x 超值`;

    document.getElementById('offer-eval-result')?.classList.remove('hidden');
  });
}

// ==========================================
// 3. 雲端動作綁定 (串接 Deno TS Edge Function)
// ==========================================

function initHistoryActions() {
  const btnSave = document.getElementById('btn-save-history');
  const btnFetch = document.getElementById('btn-fetch-history');

  // 1. 發送 POST 請求至 Deno TS 後端儲存歷史紀錄
  if (btnSave) {
    btnSave.addEventListener('click', async () => {
      if (!currentCalculation) return alert('請先輸入條件並點擊「立即計算」！');

      try {
        const response = await fetch(`${EDGE_FUNCTION_URL}?action=save_history`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(currentCalculation)
        });

        const result = await response.json();

        if (response.ok && result.success) {
          alert('已透過 Deno TS 控制系統成功儲存至 Supabase！');
          fetchHistoryList();
        } else {
          alert('儲存失敗：' + (result.error || '未知錯誤'));
        }
      } catch (err) {
        alert('連線 Deno TS 後端失敗：' + err.message);
      }
    });
  }

  // 2. 發送 GET 請求從 Deno TS 後端讀取歷史紀錄
  if (btnFetch) {
    btnFetch.addEventListener('click', fetchHistoryList);
  }
}

async function fetchHistoryList() {
  const historyListUI = document.getElementById('history-list');
  if (!historyListUI) return;

  historyListUI.innerHTML = '<p class="placeholder-text">讀取雲端資料中...</p>';

  try {
    const response = await fetch(`${EDGE_FUNCTION_URL}?action=get_history`);
    const result = await response.json();

    if (!response.ok || !result.data || result.data.length === 0) {
      historyListUI.innerHTML = '<p class="placeholder-text">尚無試算紀錄。</p>';
      return;
    }

    historyListUI.innerHTML = result.data.map(item => `
      <div class="history-item" style="padding: 10px; border-bottom: 1px solid #eee;">
        <div>
          <strong>目標: ${item.target_gems} 寶石 (${item.channel === 'supercell_store' ? '官網' : '遊戲內'})</strong><br>
          <small>總價: ${item.currency} ${item.total_cost} | 取得寶石: ${item.total_gems}</small>
        </div>
        <span style="font-size: 12px; color: #888;">${item.created_at ? new Date(item.created_at).toLocaleDateString() : ''}</span>
      </div>
    `).join('');
  } catch (err) {
    historyListUI.innerHTML = `<p class="placeholder-text" style="color: red;">讀取失敗：${err.message}</p>`;
  }
}