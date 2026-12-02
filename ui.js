// RTL Mobile HUD, Modals, Screening & Toast Controller
const UIManager = (() => {
  function showToast(text, type = 'info') {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = text;
    container.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3400);
  }

  function updateHUD(state) {
    document.getElementById('hud-money').textContent = EconomyManager.formatMoney(state.money);
    document.getElementById('hud-rep').textContent = `${state.reputation} ★`;
    const totalStock = Object.values(state.inventory).reduce((a, b) => a + b, 0);
    document.getElementById('hud-stock').textContent = `${totalStock} عدد`;
    document.getElementById('hud-customers').textContent = CustomerManager.getActiveCount();
    document.getElementById('hud-day').textContent = state.day;
  }

  function renderInventoryModal(state, onStateChanged) {
    const list = document.getElementById('inventory-list');
    list.innerHTML = '';

    PRODUCT_CATALOG.forEach((prod) => {
      const qty = state.inventory[prod.id] || 0;
      const sellPrice = state.prices[prod.id] || prod.defaultSellPrice;
      const margin = sellPrice - prod.costPrice;

      const card = document.createElement('div');
      card.className = 'product-item';
      card.innerHTML = `
        <div class="product-top">
          <span class="product-title">${prod.name}</span>
          <span>موجودی: <strong>${qty}</strong></span>
        </div>
        <div class="product-specs">${prod.specs}</div>
        <div class="product-specs">قیمت خرید از تأمین‌کننده: ${EconomyManager.formatMoney(prod.costPrice)} | سود هر واحد: ${EconomyManager.formatMoney(margin)}</div>
        <div class="product-controls">
          <div class="price-editor">
            <button data-act="dec" data-id="${prod.id}">-</button>
            <span>فروش: <strong>${EconomyManager.formatMoney(sellPrice)}</strong></span>
            <button data-act="inc" data-id="${prod.id}">+</button>
          </div>
          <button class="btn success" data-act="buy" data-id="${prod.id}">خرید +1</button>
        </div>
      `;
      list.appendChild(card);
    });

    list.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        const act = btn.dataset.act;
        if (act === 'buy') {
          const res = EconomyManager.buyStock(state, id, 1);
          if (res.ok) {
            SoundEngine.click();
            showToast(res.msg, 'success');
            Scene3D.syncProductsOnShelves(state.inventory);
          } else {
            SoundEngine.deny();
            showToast(res.msg, 'error');
          }
        } else if (act === 'inc') {
          SoundEngine.click();
          EconomyManager.adjustPrice(state, id, 500000);
        } else if (act === 'dec') {
          SoundEngine.click();
          EconomyManager.adjustPrice(state, id, -500000);
        }
        onStateChanged();
        renderInventoryModal(state, onStateChanged);
      });
    });
  }

  function renderManageModal(state, onStateChanged) {
    document.getElementById('fin-today-sales').textContent = EconomyManager.formatMoney(state.todaySales);
    document.getElementById('fin-total-profit').textContent = EconomyManager.formatMoney(state.totalProfit);
    document.getElementById('fin-daily-rent').textContent = EconomyManager.formatMoney(state.dailyRent);
    document.getElementById('fin-satisfaction').textContent = `${state.satisfaction}%`;

    const list = document.getElementById('upgrades-list');
    list.innerHTML = '';

    EconomyManager.UPGRADES.forEach((upg) => {
      const lvl = state.upgrades[upg.id] || 0;
      const isMax = lvl >= upg.maxLevel;
      const cost = upg.baseCost * (lvl + 1);

      const card = document.createElement('div');
      card.className = 'upgrade-card';
      card.innerHTML = `
        <div>
          <h4>${upg.title} (سطح ${lvl}/${upg.maxLevel})</h4>
          <p>${upg.desc}</p>
        </div>
        <button class="btn ${isMax ? 'secondary' : 'primary'}" ${isMax ? 'disabled' : ''}>
          ${isMax ? 'تکمیل شده' : EconomyManager.formatMoney(cost)}
        </button>
      `;

      const btn = card.querySelector('button');
      if (!isMax) {
        btn.addEventListener('click', () => {
          const res = EconomyManager.buyUpgrade(state, upg.id);
          if (res.ok) {
            SoundEngine.success();
            showToast(res.msg, 'success');
            onStateChanged();
            renderManageModal(state, onStateChanged);
          } else {
            SoundEngine.deny();
            showToast(res.msg, 'error');
          }
        });
      }
      list.appendChild(card);
    });
  }

  function updateContextualPanels(state) {
    const screeningCustomer = CustomerManager.getScreeningCustomer();
    const screenPanel = document.getElementById('screening-panel');

    if (screeningCustomer) {
      screenPanel.classList.remove('hidden');
      document.getElementById('screen-customer-name').textContent = screeningCustomer.name;
      document.getElementById('screen-intent').textContent =
        `${screeningCustomer.archetype.label} (${screeningCustomer.desiredProduct.name})`;
      document.getElementById('screen-budget').textContent =
        screeningCustomer.budget > 0 ? EconomyManager.formatMoney(screeningCustomer.budget) : 'نامشخص / بدون موجودی';

      const cluesUl = document.getElementById('screen-clues');
      cluesUl.innerHTML = '';
      const maxClues = state.upgrades.security_scanner >= 2 ? screeningCustomer.archetype.clues.length : 2;
      screeningCustomer.archetype.clues.slice(0, maxClues).forEach((clue) => {
        const li = document.createElement('li');
        li.textContent = clue;
        cluesUl.appendChild(li);
      });
    } else {
      screenPanel.classList.add('hidden');
    }

    const checkoutCustomer = CustomerManager.getCheckoutCustomer();
    const checkoutPanel = document.getElementById('checkout-panel');
    if (checkoutCustomer && !screeningCustomer) {
      checkoutPanel.classList.remove('hidden');
      const price = state.prices[checkoutCustomer.desiredProduct.id] || checkoutCustomer.desiredProduct.defaultSellPrice;
      document.getElementById('checkout-title').textContent = `صندوق: ${checkoutCustomer.name}`;
      document.getElementById('checkout-desc').textContent =
        `خرید ${checkoutCustomer.desiredProduct.name} - مبلغ: ${EconomyManager.formatMoney(price)}`;
    } else {
      checkoutPanel.classList.add('hidden');
    }
  }

  return {
    showToast,
    updateHUD,
    renderInventoryModal,
    renderManageModal,
    updateContextualPanels
  };
})();
