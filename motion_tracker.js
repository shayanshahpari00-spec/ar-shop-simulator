// Real-World Walking & Surrounding Environment Analyzer (No D-Pad Buttons)
const MotionTracker = (() => {
  let enabled = true;
  let headingDeg = 0;
  let stepPulse = 0;
  let lastAccelMag = 0;
  let stepCooldown = 0;

  // Player position inside the 3D store map (meters)
  const playerPos = { x: 0, z: 1.6 };
  const mapBounds = { minX: -2.1, maxX: 2.1, minZ: -1.8, maxZ: 2.2 };

  // Optical flow canvas for camera surrounding analysis
  let analysisCanvas = null;
  let analysisCtx = null;
  let prevFrameData = null;

  function init() {
    analysisCanvas = document.createElement('canvas');
    analysisCanvas.width = 64;
    analysisCanvas.height = 48;
    analysisCtx = analysisCanvas.getContext('2d', { willReadFrequently: true });

    bindSensors();
  }

  function bindSensors() {
    // 1. Device Orientation (Compass / Yaw)
    window.addEventListener('deviceorientation', (e) => {
      if (!enabled) return;
      if (typeof e.alpha === 'number') {
        headingDeg = e.alpha;
      }
    }, { passive: true });

    // 2. Device Motion (Step / Walking detection via accelerometer)
    window.addEventListener('devicemotion', (e) => {
      if (!enabled || !e.accelerationIncludingGravity) return;
      const { x = 0, y = 0, z = 0 } = e.accelerationIncludingGravity;
      const mag = Math.sqrt(x * x + y * y + z * z);
      const delta = Math.abs(mag - lastAccelMag);
      lastAccelMag = mag;

      // Detect human walking step impulse
      if (delta > 2.2 && stepCooldown <= 0) {
        stepCooldown = 0.34;
        stepPulse = 1.0;
        advanceAlongHeading(0.32);
      }
    }, { passive: true });
  }

  function advanceAlongHeading(stepMeters) {
    const rad = (headingDeg * Math.PI) / 180;
    const dx = Math.sin(rad) * stepMeters;
    const dz = -Math.cos(rad) * stepMeters;

    playerPos.x = Math.max(mapBounds.minX, Math.min(mapBounds.maxX, playerPos.x + dx));
    playerPos.z = Math.max(mapBounds.minZ, Math.min(mapBounds.maxZ, playerPos.z + dz));
  }

  // 3. Analyze surrounding camera view (optical motion & brightness)
  function analyzeSurroundings(videoEl, isCamActive) {
    if (!enabled) {
      return { status: 'تحلیل محیط غیرفعال', motionScore: 0 };
    }

    if (!isCamActive || !videoEl || videoEl.readyState < 2 || !analysisCtx) {
      return { status: 'محیط سه‌بعدی: آماده حرکت با قدم زدن', motionScore: 0 };
    }

    analysisCtx.drawImage(videoEl, 0, 0, analysisCanvas.width, analysisCanvas.height);
    const frame = analysisCtx.getImageData(0, 0, analysisCanvas.width, analysisCanvas.height);
    const data = frame.data;

    let diffSum = 0;
    let brightSum = 0;
    const pixelCount = data.length / 4;

    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      brightSum += lum;
      if (prevFrameData) {
        const prevLum =
          0.299 * prevFrameData[i] +
          0.587 * prevFrameData[i + 1] +
          0.114 * prevFrameData[i + 2];
        diffSum += Math.abs(lum - prevLum);
      }
    }

    prevFrameData = new Uint8ClampedArray(data);
    const avgDiff = prevFrameData ? diffSum / pixelCount : 0;
    const avgBright = brightSum / pixelCount;

    // If surrounding camera sees strong visual movement while phone is held upright/forward
    if (avgDiff > 11 && stepCooldown <= 0) {
      stepCooldown = 0.45;
      stepPulse = Math.min(1, avgDiff / 24);
      advanceAlongHeading(0.18);
    }

    const lightLabel = avgBright < 45 ? 'کم‌نور' : avgBright > 195 ? 'پر نور' : 'نور متعادل';
    const moveLabel = avgDiff > 9 ? 'در حال حرکت در محیط' : 'ایستا';

    return {
      status: `محیط اطراف (${lightLabel}) • ${moveLabel}`,
      motionScore: avgDiff
    };
  }

  function update(dt, videoEl, isCamActive) {
    if (stepCooldown > 0) stepCooldown = Math.max(0, stepCooldown - dt);
    if (stepPulse > 0) stepPulse = Math.max(0, stepPulse - dt * 2.5);
    return analyzeSurroundings(videoEl, isCamActive);
  }

  return {
    init,
    update,
    setEnabled(val) { enabled = val; },
    isEnabled: () => enabled,
    getPlayerPos: () => ({ ...playerPos, headingDeg, stepPulse }),
    resetPlayerPos() {
      playerPos.x = 0;
      playerPos.z = 1.6;
    }
  };
})();
