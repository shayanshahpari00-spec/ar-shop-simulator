// Three.js 3D Store, Shelves, Products, Player Marker & Customer Meshes
const Scene3D = (() => {
  let scene, camera, renderer;
  let storeGroup, shelvesGroup, productsGroup, customersGroup, playerMarker;
  let quality = 'medium';
  let storePlaced = false;
  let storeLevel = 1;

  // Touch / Pinch Orbit Controls State (no D-pad)
  let spherical = { radius: 8.2, theta: 0.35, phi: 1.05 };
  let isDragging = false;
  let prevTouch = { x: 0, y: 0 };
  let prevPinchDist = 0;

  const shelfSlots = [];

  function init(canvas) {
    scene = new THREE.Scene();

    camera = new THREE.PerspectiveCamera(
      55,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );

    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: quality !== 'low',
      powerPreference: 'high-performance'
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    applyQualitySettings(quality);

    const ambient = new THREE.AmbientLight(0xffffff, 0.75);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.85);
    dirLight.position.set(5, 10, 6);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 512;
    dirLight.shadow.mapSize.height = 512;
    dirLight.name = 'mainDirLight';
    scene.add(dirLight);

    storeGroup = new THREE.Group();
    shelvesGroup = new THREE.Group();
    productsGroup = new THREE.Group();
    customersGroup = new THREE.Group();

    storeGroup.add(shelvesGroup);
    storeGroup.add(productsGroup);
    storeGroup.add(customersGroup);

    // Glowing floor beacon showing player's walking position inside the 3D store map
    const markerGeo = new THREE.RingGeometry(0.18, 0.3, 24);
    const markerMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide
    });
    playerMarker = new THREE.Mesh(markerGeo, markerMat);
    playerMarker.rotation.x = -Math.PI / 2;
    playerMarker.position.set(0, 0.02, 1.6);
    storeGroup.add(playerMarker);

    scene.add(storeGroup);

    buildStoreEnvironment(1);
    updateCameraPosition({ x: 0, z: 1.6, stepPulse: 0 });
    bindTouchControls(canvas);

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  function applyQualitySettings(level) {
    quality = level;
    if (!renderer) return;
    const dpr = level === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, level === 'high' ? 2 : 1.5);
    renderer.setPixelRatio(dpr);
    renderer.shadowMap.enabled = level !== 'low';
    const light = scene ? scene.getObjectByName('mainDirLight') : null;
    if (light) light.castShadow = level !== 'low';
  }

  function buildStoreEnvironment(level) {
    storeLevel = level;
    while (shelvesGroup.children.length > 0) {
      shelvesGroup.remove(shelvesGroup.children[0]);
    }
    shelfSlots.length = 0;

    const width = level === 1 ? 5.6 : level === 2 ? 7.0 : 8.4;
    const depth = level === 1 ? 5.2 : 6.4;

    const floorGeo = new THREE.BoxGeometry(width, 0.14, depth);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.4,
      metalness: 0.2
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.07;
    floor.receiveShadow = true;
    shelvesGroup.add(floor);

    const trimGeo = new THREE.BoxGeometry(width + 0.1, 0.06, depth + 0.1);
    const trimMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9 });
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.y = -0.11;
    shelvesGroup.add(trim);

    const wallGeo = new THREE.BoxGeometry(width, 2.2, 0.12);
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.78
    });
    const backWall = new THREE.Mesh(wallGeo, wallMat);
    backWall.position.set(0, 1.1, -depth / 2 + 0.08);
    shelvesGroup.add(backWall);

    const signGeo = new THREE.BoxGeometry(2.8, 0.42, 0.16);
    const signMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.5
    });
    const sign = new THREE.Mesh(signGeo, signMat);
    sign.position.set(0, 2.35, -depth / 2 + 0.1);
    shelvesGroup.add(sign);

    const counterGeo = new THREE.BoxGeometry(1.5, 0.9, 0.7);
    const counterMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3 });
    const counter = new THREE.Mesh(counterGeo, counterMat);
    counter.position.set(width / 2 - 1.1, 0.45, depth / 2 - 1.1);
    counter.castShadow = true;
    shelvesGroup.add(counter);

    const posGeo = new THREE.BoxGeometry(0.42, 0.32, 0.06);
    const posMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7 });
    const pos = new THREE.Mesh(posGeo, posMat);
    pos.position.set(width / 2 - 1.1, 1.1, depth / 2 - 1.1);
    shelvesGroup.add(pos);

    const shelfPositions = [
      { x: -width / 2 + 0.9, z: -depth / 2 + 0.9 },
      { x: -0.6, z: -depth / 2 + 0.9 },
      { x: 1.1, z: -depth / 2 + 0.9 },
      { x: -width / 2 + 0.9, z: 0.4 }
    ];
    if (level >= 2) shelfPositions.push({ x: 0.2, z: 0.4 });
    if (level >= 3) shelfPositions.push({ x: width / 2 - 0.9, z: -depth / 2 + 0.9 });

    shelfPositions.forEach((posCfg, idx) => {
      const shelf = createShelfUnit(posCfg.x, posCfg.z, idx);
      shelvesGroup.add(shelf);
    });
  }

  function createShelfUnit(x, z, shelfIndex) {
    const unit = new THREE.Group();
    unit.position.set(x, 0, z);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.4 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.45
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.35, 0.55), frameMat);
    base.position.y = 0.175;
    unit.add(base);

    const midTier = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.05, 0.52), glassMat);
    midTier.position.y = 0.85;
    unit.add(midTier);

    const topTier = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.05, 0.52), glassMat);
    topTier.position.y = 1.35;
    unit.add(topTier);

    shelfSlots.push({ x: x - 0.28, y: 0.95, z, shelfIndex });
    shelfSlots.push({ x: x + 0.28, y: 1.45, z, shelfIndex });

    return unit;
  }

  function syncProductsOnShelves(inventory) {
    while (productsGroup.children.length > 0) {
      productsGroup.remove(productsGroup.children[0]);
    }

    let slotIdx = 0;
    const maxItems = quality === 'low' ? 8 : 16;

    PRODUCT_CATALOG.forEach((prod) => {
      const qty = inventory[prod.id] || 0;
      const displayCount = Math.min(qty, 2);
      for (let i = 0; i < displayCount; i++) {
        if (slotIdx >= shelfSlots.length || productsGroup.children.length >= maxItems) return;
        const slot = shelfSlots[slotIdx++];
        const mesh = createProductMesh(prod);
        mesh.position.set(slot.x, slot.y, slot.z);
        productsGroup.add(mesh);
      }
    });
  }

  function createProductMesh(prod) {
    let geo;
    switch (prod.shape) {
      case 'laptop':
        geo = new THREE.BoxGeometry(0.36, 0.04, 0.26);
        break;
      case 'tower':
        geo = new THREE.BoxGeometry(0.22, 0.42, 0.34);
        break;
      case 'screen':
        geo = new THREE.BoxGeometry(0.44, 0.28, 0.05);
        break;
      case 'tablet':
        geo = new THREE.BoxGeometry(0.24, 0.03, 0.32);
        break;
      case 'headphone':
        geo = new THREE.TorusGeometry(0.12, 0.035, 8, 16);
        break;
      case 'watch':
        geo = new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12);
        break;
      default:
        geo = new THREE.BoxGeometry(0.16, 0.28, 0.05);
    }
    const mat = new THREE.MeshStandardMaterial({
      color: prod.color,
      emissive: prod.color,
      emissiveIntensity: 0.22,
      roughness: 0.3
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = quality !== 'low';
    return mesh;
  }

  function createCustomerAvatar(shirtColor) {
    const group = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.6 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.5 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.24), bodyMat);
    torso.position.y = 0.92;
    torso.castShadow = quality !== 'low';
    group.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 14), skinMat);
    head.position.y = 1.4;
    group.add(head);

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.62, 0.16), pantsMat);
    leftLeg.position.set(-0.11, 0.32, 0);
    leftLeg.name = 'leftLeg';
    group.add(leftLeg);

    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.62, 0.16), pantsMat);
    rightLeg.position.set(0.11, 0.32, 0);
    rightLeg.name = 'rightLeg';
    group.add(rightLeg);

    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.12), bodyMat);
    leftArm.position.set(-0.29, 0.92, 0);
    leftArm.name = 'leftArm';
    group.add(leftArm);

    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.12), bodyMat);
    rightArm.position.set(0.29, 0.92, 0);
    rightArm.name = 'rightArm';
    group.add(rightArm);

    customersGroup.add(group);
    return group;
  }

  function removeCustomerAvatar(mesh) {
    if (mesh && customersGroup) {
      customersGroup.remove(mesh);
    }
  }

  function placeStoreAtScreenPoint(normX, normY) {
    storeGroup.position.set(normX * 1.4, -0.4, -normY * 1.2);
    storePlaced = true;
  }

  function updateCameraPosition(playerState) {
    if (!camera) return;
    const px = playerState ? playerState.x : 0;
    const pz = playerState ? playerState.z : 1.6;
    const bob = playerState ? Math.sin(playerState.stepPulse * Math.PI) * 0.12 : 0;

    if (playerMarker) {
      playerMarker.position.set(px, 0.02, pz);
      const scale = 1 + (playerState ? playerState.stepPulse * 0.35 : 0);
      playerMarker.scale.set(scale, scale, 1);
    }

    const x = spherical.radius * Math.sin(spherical.phi) * Math.sin(spherical.theta);
    const y = spherical.radius * Math.cos(spherical.phi) + bob;
    const z = spherical.radius * Math.sin(spherical.phi) * Math.cos(spherical.theta);

    camera.position.set(x + px * 0.45, Math.max(1.2, y + 0.8), z + pz * 0.45);
    camera.lookAt(px * 0.45, 0.75, pz * 0.45);
  }

  function bindTouchControls(canvas) {
    canvas.addEventListener('pointerdown', (e) => {
      isDragging = true;
      prevTouch = { x: e.clientX, y: e.clientY };
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - prevTouch.x;
      const dy = e.clientY - prevTouch.y;
      prevTouch = { x: e.clientX, y: e.clientY };

      spherical.theta -= dx * 0.007;
      spherical.phi = Math.max(0.45, Math.min(1.38, spherical.phi - dy * 0.006));
      updateCameraPosition(MotionTracker.getPlayerPos());
    });

    window.addEventListener('pointerup', () => {
      isDragging = false;
    });

    canvas.addEventListener('touchmove', (e) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        if (prevPinchDist > 0) {
          const delta = prevPinchDist - dist;
          spherical.radius = Math.max(4.5, Math.min(15, spherical.radius + delta * 0.02));
          updateCameraPosition(MotionTracker.getPlayerPos());
        }
        prevPinchDist = dist;
      }
    }, { passive: true });

    canvas.addEventListener('touchend', () => {
      prevPinchDist = 0;
    });

    canvas.addEventListener('wheel', (e) => {
      spherical.radius = Math.max(4.5, Math.min(15, spherical.radius + e.deltaY * 0.005));
      updateCameraPosition(MotionTracker.getPlayerPos());
    }, { passive: true });
  }

  function render(playerState) {
    if (renderer && scene && camera) {
      updateCameraPosition(playerState);
      const t = performance.now() * 0.0015;
      productsGroup.children.forEach((p, idx) => {
        p.rotation.y = t + idx * 0.4;
      });
      renderer.render(scene, camera);
    }
  }

  return {
    init,
    applyQualitySettings,
    buildStoreEnvironment,
    syncProductsOnShelves,
    createCustomerAvatar,
    removeCustomerAvatar,
    placeStoreAtScreenPoint,
    isPlaced: () => storePlaced,
    render
  };
})();
