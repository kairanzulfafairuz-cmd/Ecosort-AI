console.log("camera.js dimuat");
(() => {
  const MAX_SIDE = 1600; // sisi terpanjang foto hasil jepretan (px), supaya ukuran file kecil

  let stream = null;
  let facingMode = "environment"; // kamera belakang dulu; kalau tidak ada, otomatis webcam

  const dialog = document.createElement("dialog");
  dialog.className = "camera-dialog";
  dialog.setAttribute("aria-label", "Ambil foto sampah");
  dialog.innerHTML = `
    <div class="camera-panel">
      <p class="camera-title">Arahkan kamera ke sampahmu</p>
      <div class="camera-frame">
        <video class="camera-video" autoplay playsinline muted></video>
        <p class="camera-message" role="status" hidden></p>
      </div>
      <div class="camera-actions">
        <button type="button" class="button button-secondary" data-camera-cancel>Batal</button>
        <button type="button" class="button button-primary" data-camera-capture>Jepret</button>
        <button type="button" class="button button-secondary" data-camera-switch>Ganti kamera</button>
      </div>
      <canvas hidden></canvas>
    </div>
  `;
  document.body.append(dialog);

  const video = dialog.querySelector("video");
  const message = dialog.querySelector(".camera-message");
  const canvas = dialog.querySelector("canvas");
  const captureButton = dialog.querySelector("[data-camera-capture]");

  function showMessage(text) {
    message.textContent = text;
    message.hidden = !text;
  }

  function stopCamera() {
    if (stream) stream.getTracks().forEach((track) => track.stop());
    stream = null;
    video.srcObject = null;
  }

  async function startCamera() {
    stopCamera();
    showMessage("");
    captureButton.disabled = true;
    video.classList.toggle("is-front", facingMode === "user");

    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });

      // Dialog sudah ditutup saat izin kamera masih diminta: matikan lagi kameranya
      if (!dialog.open) {
        newStream.getTracks().forEach((track) => track.stop());
        return;
      }

      stream = newStream;
      video.srcObject = stream;
      await video.play().catch(() => {});
      captureButton.disabled = false;
    } catch (error) {
      const name = error && error.name;
      if (name === "NotAllowedError" || name === "SecurityError") {
        showMessage("Izin kamera ditolak. Izinkan akses kamera di pengaturan browser, atau tutup ini dan pakai \"Pilih file\".");
      } else if (name === "NotFoundError" || name === "OverconstrainedError") {
        showMessage("Kamera tidak ditemukan di perangkat ini. Silakan pakai \"Pilih file\".");
      } else if (name === "NotReadableError") {
        showMessage("Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu, lalu coba lagi.");
      } else {
        showMessage("Kamera tidak bisa dibuka. Silakan pakai \"Pilih file\".");
      }
    }
  }

  function capturePhoto() {
    if (!video.videoWidth) return;

    const scale = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          showMessage("Foto gagal diambil. Coba jepret lagi.");
          return;
        }
        const file = new File([blob], `foto-kamera-${Date.now()}.jpg`, { type: "image/jpeg" });
        dialog.close();
        selectImage(file); // sama seperti memilih file: tampil pratinjau, lalu tekan Kirim
      },
      "image/jpeg",
      0.85,
    );
  }

  function openCamera() {
    const fileFallback = document.querySelector("#camera-input");

    // getUserMedia hanya ada di localhost atau HTTPS. Selain itu, pakai kamera bawaan HP lewat input file.
    if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      fileFallback.click();
      return;
    }

    dialog.showModal();
    startCamera();
  }

  captureButton.addEventListener("click", capturePhoto);
  dialog.querySelector("[data-camera-cancel]").addEventListener("click", () => dialog.close());
  dialog.querySelector("[data-camera-switch]").addEventListener("click", () => {
    facingMode = facingMode === "environment" ? "user" : "environment";
    startCamera();
  });
  dialog.addEventListener("close", stopCamera);
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close(); // klik area gelap di luar kotak
  });

  window.openCamera = openCamera;
})();
