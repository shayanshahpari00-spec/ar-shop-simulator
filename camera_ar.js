// Live Mobile Camera & WebXR / Hybrid AR Controller
const CameraARManager = (() => {
  let stream = null;
  let isCameraActive = false;
  let webXRSupported = false;

  async function checkWebXR() {
    if (navigator.xr && navigator.xr.isSessionSupported) {
      try {
        webXRSupported = await navigator.xr.isSessionSupported('immersive-ar');
      } catch (e) {
        webXRSupported = false;
      }
    }
    return webXRSupported;
  }

  async function startCamera() {
    const video = document.getElementById('camera-feed');
    const fallbackBg = document.getElementById('virtual-bg-fallback');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      stopCamera();
      return { ok: false, reason: 'مرورگر از دسترسی به دوربین پشتیبانی نمی‌کند.' };
    }

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });
      video.srcObject = stream;
      await video.play();
      video.style.display = 'block';
      fallbackBg.style.display = 'none';
      isCameraActive = true;
      return { ok: true, webXRSupported };
    } catch (err) {
      stopCamera();
      return {
        ok: false,
        reason: 'مجوز دوربین داده نشد یا اتصال HTTPS برقرار نیست. حالت محیط سه‌بعدی فعال شد.'
      };
    }
  }

  function stopCamera() {
    const video = document.getElementById('camera-feed');
    const fallbackBg = document.getElementById('virtual-bg-fallback');
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      stream = null;
    }
    video.srcObject = null;
    video.style.display = 'none';
    fallbackBg.style.display = 'block';
    isCameraActive = false;
  }

  async function toggleCamera() {
    if (isCameraActive) {
      stopCamera();
      return { ok: false, active: false };
    } else {
      const res = await startCamera();
      return { ok: res.ok, active: isCameraActive, reason: res.reason };
    }
  }

  return {
    checkWebXR,
    startCamera,
    stopCamera,
    toggleCamera,
    isActive: () => isCameraActive
  };
})();
