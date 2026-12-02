// Store Economy, Inventory, Pricing & Upgrades Manager
const EconomyManager = (() => {
  const UPGRADES = [
    {
      id: 'expand_store',
      title: 'گسترش فضای فروشگاه و قفسه‌ها',
      desc: 'افزایش ظرفیت نمایش کالا و جذب مشتریان بیشتر',
      baseCost: 25000000,
      maxLevel: 3
    },
    {
      id: 'marketing',
      title: 'تبلیغات دیجیتال محلی',
      desc: 'افزایش اعتبار فروشگاه و ورود مشتریان VIP',
      baseCost: 12000000,
      maxLevel: 5
    },
    {
      id: 'security_scanner',
      title: 'سیستم هوشمند تحلیل رفتار ورودی',
      desc: 'نمایش دقیق‌تر سرنخ‌های مشتریان در بدو ورود',
      baseCost: 15000000,
      maxLevel: 3
    }
  ];

  function createInitialState() {
    const inventory = {};
    const prices = {};
    PRODUCT_CATALOG.forEach((p, idx) => {
      inventory[p.id] = idx < 4 ? 2 : 1;
      prices[p.id] = p.defaultSellPrice;
    });

    return {
      money: 45000000,
      reputation: 50,
      satisfaction: 82,
      day: 1,
      todaySales: 0,
      totalProfit: 0,
      dailyRent: 2000000,
      inventory,
      prices,
      upgrades: {
        expand_store: 1,
        marketing: 0,
        security_scanner: 1
      }
    };
  }

  function formatMoney(num) {
    return Math.round(num).toLocaleString('en-US') + ' تومان';
  }

  function buyStock(state, productId, qty = 1) {
    const prod = PRODUCT_CATALOG.find(p => p.id === productId);
    if (!prod) return { ok: false, msg: 'محصول یافت نشد.' };
    const totalCost = prod.costPrice * qty;
    if (state.money < totalCost) {
      return { ok: false, msg: 'موجودی نقد کافی نیست!' };
    }
    state.money -= totalCost;
    state.inventory[productId] = (state.inventory[productId] || 0) + qty;
    return { ok: true, msg: `${qty} عدد ${prod.name} به انبار اضافه شد.` };
  }

  function adjustPrice(state, productId, delta) {
    const prod = PRODUCT_CATALOG.find(p => p.id === productId);
    if (!prod) return;
    const minP = Math.round(prod.costPrice * 0.9);
    const maxP = Math.round(prod.costPrice * 2.2);
    const next = Math.min(maxP, Math.max(minP, (state.prices[productId] || prod.defaultSellPrice) + delta));
    state.prices[productId] = next;
  }

  function processSale(state, customer) {
    const prod = customer.desiredProduct;
    const avail = state.inventory[prod.id] || 0;
    if (avail <= 0) return { ok: false, msg: 'موجودی کالا تمام شده است!' };

    const qtyWanted = customer.archetype.multiItem && avail >= 2 ? 2 : 1;
    const sellPrice = state.prices[prod.id] || prod.defaultSellPrice;
    const revenue = sellPrice * qtyWanted;
    const profit = (sellPrice - prod.costPrice) * qtyWanted;

    state.inventory[prod.id] -= qtyWanted;
    state.money += revenue;
    state.todaySales += revenue;
    state.totalProfit += profit;
    state.reputation = Math.min(100, state.reputation + 2);
    state.satisfaction = Math.min(100, state.satisfaction + 1);

    return {
      ok: true,
      msg: `فروش ${qtyWanted} عدد ${prod.name} ثبت شد (+${formatMoney(revenue)})`
    };
  }

  function buyUpgrade(state, upgradeId) {
    const upg = UPGRADES.find(u => u.id === upgradeId);
    if (!upg) return { ok: false };
    const currentLvl = state.upgrades[upgradeId] || 0;
    if (currentLvl >= upg.maxLevel) return { ok: false, msg: 'حداکثر سطح ارتقا فعال است.' };

    const cost = upg.baseCost * (currentLvl + 1);
    if (state.money < cost) return { ok: false, msg: 'بودجه کافی برای ارتقا ندارید.' };

    state.money -= cost;
    state.upgrades[upgradeId] = currentLvl + 1;
    state.reputation = Math.min(100, state.reputation + 5);

    if (upgradeId === 'expand_store') {
      Scene3D.buildStoreEnvironment(state.upgrades.expand_store);
      Scene3D.syncProductsOnShelves(state.inventory);
    }

    return { ok: true, msg: `ارتقای «${upg.title}» انجام شد!` };
  }

  function advanceDay(state) {
    state.day += 1;
    const rent = state.dailyRent + (state.upgrades.expand_store - 1) * 800000;
    state.money -= rent;
    const summary = {
      day: state.day,
      sales: state.todaySales,
      rentPaid: rent
    };
    state.todaySales = 0;
    return summary;
  }

  return {
    UPGRADES,
    createInitialState,
    formatMoney,
    buyStock,
    adjustPrice,
    processSale,
    buyUpgrade,
    advanceDay
  };
})();
