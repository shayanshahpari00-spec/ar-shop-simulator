// 3D Virtual Customers AI, Behavioral Screening Clues & Pathing
const CustomerManager = (() => {
  const customers = [];
  let spawnTimer = 0;
  let idCounter = 1;

  const NAMES = [
    'امیرحسین رضایی', 'سارا محمدی', 'کیانوش کریمی', 'نگار احمدی',
    'پارسا حسینی', 'مهسا تهرانی', 'دانیال مرادی', 'الهام کاظمی'
  ];

  const ARCHETYPES = [
    {
      type: 'buyer_single',
      label: 'خرید عادی (تک کالا)',
      isSafe: true,
      budgetMult: 1.25,
      multiItem: false,
      clues: [
        'مستقیم به سمت قفسه محصولات دیجیتال حرکت می‌کند.',
        'با حوصله مشخصات فنی روی برچسب‌ها را می‌خواند.',
        'کیف پول و کارت بانکی آماده در دست دارد.'
      ]
    },
    {
      type: 'buyer_vip',
      label: 'خریدار عمده / چند محصولی',
      isSafe: true,
      budgetMult: 2.6,
      multiItem: true,
      clues: [
        'لیست خرید مشخصی همراه دارد و دنبال چند کالا است.',
        'درباره گارانتی و خدمات پس از فروش سؤال می‌پرسد.',
        'بسیار مودب و پیگیر تکمیل سبد خرید است.'
      ]
    },
    {
      type: 'window_shopper',
      label: 'بازدیدکننده مردد (پرسشگر قیمت)',
      isSafe: true,
      budgetMult: 0.95,
      multiItem: false,
      clues: [
        'چند بار قیمت‌ها را با گوشی خود مقایسه می‌کند.',
        'ممکن است فقط در صورت مناسب بودن قیمت خرید کند.'
      ]
    },
    {
      type: 'troublemaker',
      label: 'رفتار غیرعادی / اخلال‌گر داستانی',
      isSafe: false,
      budgetMult: 0,
      multiItem: false,
      clues: [
        'بدون نگاه کردن به قفسه‌ها مدام اطراف صندوق پرسه می‌زند.',
        'سعی دارد حواس فروشنده را پرت کند و نظم صف را به هم می‌زند.',
        'سابقه خروج مشکوک بدون پاسخگویی در داستان بازی دارد.'
      ]
    },
    {
      type: 'scammer',
      label: 'مشتری با رسید جعلی (سرنخ داستانی)',
      isSafe: false,
      budgetMult: 0,
      multiItem: false,
      clues: [
        'اصرار دارد بدون پرداخت آنلاین و با رسید آفلاین کالا ببرد.',
        'از پاسخ دادن درباره محصول مورد نظر طفره می‌رود.'
      ]
    }
  ];

  function spawnCustomer(gameState) {
    if (customers.length >= 4) return;

    const archetype = ARCHETYPES[Math.floor(Math.random() * ARCHETYPES.length)];
    const desiredProd = PRODUCT_CATALOG[Math.floor(Math.random() * PRODUCT_CATALOG.length)];
    const name = NAMES[Math.floor(Math.random() * NAMES.length)];

    const colors = [0x3b82f6, 0xec4899, 0x10b981, 0xf59e0b, 0x8b5cf6, 0x06b6d4];
    const shirtColor = colors[Math.floor(Math.random() * colors.length)];
    const mesh = Scene3D.createCustomerAvatar(shirtColor);

    // Spawn outside entrance (front-left)
    const startX = -2.6 + (Math.random() * 0.8 - 0.4);
    const startZ = 3.4;
    mesh.position.set(startX, 0, startZ);

    const customer = {
      id: idCounter++,
      name,
      archetype,
      desiredProduct: desiredProd,
      budget: Math.round(desiredProd.defaultSellPrice * archetype.budgetMult),
      state: 'approaching', // approaching -> screening -> browsing -> checkout -> leaving
      target: new THREE.Vector3(-1.4, 0, 2.2),
      waitTimer: 0,
      walkPhase: Math.random() * Math.PI * 2,
      mesh
    };

    customers.push(customer);
  }

  function update(dt, gameState, callbacks) {
    spawnTimer += dt;
    const spawnInterval = Math.max(5.5, 11 - gameState.reputation * 0.04);
    if (spawnTimer >= spawnInterval) {
      spawnTimer = 0;
      spawnCustomer(gameState);
    }

    for (let i = customers.length - 1; i >= 0; i--) {
      const c = customers[i];
      const dist = c.mesh.position.distanceTo(c.target);

      if (dist > 0.12) {
        // Move toward target
        const dir = new THREE.Vector3().subVectors(c.target, c.mesh.position).normalize();
        c.mesh.position.addScaledVector(dir, dt * 1.45);
        c.mesh.lookAt(c.target.x, c.mesh.position.y, c.target.z);

        // Animate legs and arms
        c.walkPhase += dt * 9;
        const swing = Math.sin(c.walkPhase) * 0.45;
        const lLeg = c.mesh.getObjectByName('leftLeg');
        const rLeg = c.mesh.getObjectByName('rightLeg');
        const lArm = c.mesh.getObjectByName('leftArm');
        const rArm = c.mesh.getObjectByName('rightArm');
        if (lLeg) lLeg.rotation.x = swing;
        if (rLeg) rLeg.rotation.x = -swing;
        if (lArm) lArm.rotation.x = -swing * 0.7;
        if (rArm) rArm.rotation.x = swing * 0.7;
      } else {
        // Reset limbs when standing
        ['leftLeg', 'rightLeg', 'leftArm', 'rightArm'].forEach(part => {
          const obj = c.mesh.getObjectByName(part);
          if (obj) obj.rotation.x = 0;
        });

        handleStateArrival(c, dt, gameState, callbacks);
      }

      if (c.state === 'leaving' && dist <= 0.2) {
        Scene3D.removeCustomerAvatar(c.mesh);
        customers.splice(i, 1);
      }
    }
  }

  function handleStateArrival(c, dt, gameState, callbacks) {
    if (c.state === 'approaching') {
      c.state = 'screening';
      callbacks.onCustomerNeedScreening(c);
    } else if (c.state === 'browsing') {
      c.waitTimer += dt;
      if (c.waitTimer >= 3.2) {
        // Check stock & price fairness
        const stock = gameState.inventory[c.desiredProduct.id] || 0;
        const sellPrice = gameState.prices[c.desiredProduct.id] || c.desiredProduct.defaultSellPrice;
        const maxAcceptable = c.desiredProduct.costPrice * 1.55;

        if (!c.archetype.isSafe) {
          // Troublemaker causes reputation loss if admitted!
          callbacks.onTroublemakerIncident(c);
          c.state = 'leaving';
          c.target.set(-3.2, 0, 3.8);
        } else if (stock <= 0) {
          callbacks.onNoStock(c);
          c.state = 'leaving';
          c.target.set(-3.2, 0, 3.8);
        } else if (sellPrice > maxAcceptable || sellPrice > c.budget) {
          callbacks.onPriceTooHigh(c);
          c.state = 'leaving';
          c.target.set(-3.2, 0, 3.8);
        } else {
          // Go to checkout counter
          c.state = 'checkout';
          c.target.set(1.5, 0, 1.3);
          callbacks.onCustomerAtCheckout(c);
        }
      }
    }
  }

  function admitCustomer(customerId) {
    const c = customers.find(x => x.id === customerId);
    if (!c) return null;
    c.state = 'browsing';
    c.waitTimer = 0;
    c.target.set((Math.random() - 0.5) * 2.2, 0, -0.8);
    return c;
  }

  function denyCustomer(customerId) {
    const c = customers.find(x => x.id === customerId);
    if (!c) return null;
    c.state = 'leaving';
    c.target.set(-3.2, 0, 3.8);
    return c;
  }

  function completeCheckout(customerId) {
    const c = customers.find(x => x.id === customerId);
    if (!c) return null;
    c.state = 'leaving';
    c.target.set(-3.2, 0, 3.8);
    return c;
  }

  function clearAll() {
    while (customers.length > 0) {
      const c = customers.pop();
      Scene3D.removeCustomerAvatar(c.mesh);
    }
  }

  return {
    update,
    admitCustomer,
    denyCustomer,
    completeCheckout,
    clearAll,
    getActiveCount: () => customers.length,
    getScreeningCustomer: () => customers.find(c => c.state === 'screening') || null,
    getCheckoutCustomer: () => customers.find(c => c.state === 'checkout') || null
  };
})();
