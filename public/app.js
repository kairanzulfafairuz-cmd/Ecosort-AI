const chatForm = document.querySelector("#chat-form");
const chatInput = document.querySelector("#chat-input");
const chatMessages = document.querySelector("#chat-messages");
const cameraInput = document.querySelector("#camera-input");
const fileInput = document.querySelector("#file-input");
const attachmentPreview = document.querySelector("#attachment-preview");
const previewImage = document.querySelector("#preview-image");
const previewName = document.querySelector("#preview-name");
const previewStatus = document.querySelector("#preview-status");
const sendButton = chatForm.querySelector(".send-button");
const dropZone = document.querySelector("#drop-zone");
const welcomeScreen = document.querySelector("#welcome");
const workspaceScreen = document.querySelector("#beranda");

let attachedFile = null;
let previewUrl = null;
let replyTimer = null;
const MAX_HISTORY = 6;
let history = [];
const messageImageUrls = new Set();

const categoryLabels = {
  organic: "Organik · hijau",
  inorganic: "Anorganik · kuning",
  hazardous: "B3 · merah",
};

const demoAnswers = [
  {
    keywords: ["baterai", "aki", "lampu neon", "obat", "cat"],
    style: "hazardous",
    answer:
      "Jangan campur dengan sampah rumah tangga. Simpan terpisah dalam wadah tertutup, lalu serahkan ke tempat pengumpulan limbah B3.",
  },
  {
    keywords: ["botol plastik", "plastik", "kaleng", "kaca", "kemasan"],
    style: "inorganic",
    answer:
      "Kosongkan isinya, bilas, lalu keringkan. Setelah itu, pilah ke tempat sampah anorganik atau setorkan ke bank sampah.",
  },
  {
    keywords: ["kertas", "kardus", "koran", "majalah", "buku"],
    style: "inorganic",
    answer:
      "Untuk bahan kertas, pastikan bersih dan kering, lalu pilah sebagai anorganik. Ikuti aturan pemilahan setempat.",
  },
  {
    keywords: ["sisa makanan", "daun", "kulit buah", "sayur", "organik", "ampas"],
    style: "organic",
    answer:
      "Pisahkan dari sampah lain. Sisa makanan dan daun bisa diolah menjadi kompos jika memungkinkan.",
  },
];

const initialMessageNodes = Array.from(chatMessages.children);

function updateScreen() {
  const hash = window.location.hash;
  const showWorkspace = ["#beranda", "#panduan", "#tentang"].includes(hash);

  welcomeScreen.hidden = showWorkspace;
  workspaceScreen.hidden = !showWorkspace;
  document.body.dataset.view = showWorkspace ? "workspace" : "welcome";

  if (showWorkspace && hash !== "#beranda") {
    window.requestAnimationFrame(() => {
      document.querySelector(hash)?.scrollIntoView({ behavior: "smooth" });
    });
  } else if (showWorkspace) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  } else {
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }
}

window.addEventListener("hashchange", updateScreen);
updateScreen();

function scrollToLatest() {
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function createMessageRow(role, content, options = {}) {
  const row = document.createElement("div");
  row.className = `message-row ${role}-row`;
  const contentWrap = document.createElement("div");
  contentWrap.className = "message-content";

  if (role === "assistant") {
    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none"><path d="M19 5c-6.7-.2-11.7 1.8-12.7 6.3-.8 3.4 1.9 5.8 5.1 4.9C16.4 14.8 17.7 9.3 19 5Z" fill="currentColor"/><path d="M5.2 19.5c2-4.3 5.1-7.3 9.5-9.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
    row.append(avatar);
  }

  const bubble = document.createElement("div");
  bubble.className = `message-bubble ${role}-bubble`;
  bubble.textContent = content;
  contentWrap.append(bubble);

  if (options.imageUrl) {
    const image = document.createElement("img");
    image.src = options.imageUrl;
    image.alt = "Foto sampah yang dikirim";
    image.style.cssText =
      "display:block;max-width:180px;max-height:150px;margin-top:8px;border-radius:10px;object-fit:cover";
    bubble.append(image);
  }

  const time = document.createElement("span");
  time.className = "message-time";
  time.textContent = "Baru saja";
  contentWrap.append(time);
  row.append(contentWrap);
  return row;
}

function appendAssistantAnswer(answer) {
  const categoryLabel = Object.prototype.hasOwnProperty.call(categoryLabels, answer.style)
    ? categoryLabels[answer.style]
    : null;

  if (categoryLabel) {
    const row = createMessageRow("assistant", "");
    const bubble = row.querySelector(".message-bubble");
    bubble.remove();

    const card = document.createElement("div");
    card.className = "classification-card";
    const label = document.createElement("span");
    label.className = `category-label ${answer.style}`;
    label.textContent = categoryLabel;
    const description = document.createElement("p");
    description.textContent = answer.answer;
    card.append(label, description);
    row.querySelector(".message-content").prepend(card);
    chatMessages.append(row);
    return;
  }

  chatMessages.append(createMessageRow("assistant", answer.answer));
}

function getDemoAnswer(message) {
  const normalizedMessage = message.toLocaleLowerCase("id");
  const match = demoAnswers.find((entry) =>
    entry.keywords.some((keyword) => normalizedMessage.includes(keyword)),
  );

  if (match) return match;
  return {
    answer:
      "Terima kasih sudah bertanya! Ini masih tampilan demo, jadi jawaban AI belum aktif. Setelah backend terhubung, pertanyaanmu akan dianalisis untuk mendapatkan saran pemilahan yang sesuai.",
  };
}

function showTypingIndicator(statusText) {
  const row = document.createElement("div");
  row.className = "message-row assistant-row";
  row.dataset.typing = "true";
  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = "✦";
  const bubble = document.createElement("div");
  bubble.className = "message-bubble assistant-bubble typing-bubble";
  bubble.setAttribute("aria-label", statusText);
  bubble.innerHTML = "<span></span><span></span><span></span>";
  const status = document.createElement("span");
  status.className = "typing-label";
  status.textContent = statusText;
  bubble.append(status);
  row.append(avatar, bubble);
  chatMessages.append(row);
  return row;
}

function clearAttachment() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
  attachedFile = null;
  attachmentPreview.hidden = true;
  previewImage.removeAttribute("src");
  previewName.textContent = "";
  previewStatus.textContent = "";
  cameraInput.value = "";
  fileInput.value = "";
}

function selectImage(file) {
  if (!file) return;
  const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedImageTypes.includes(file.type.toLowerCase())) {
    appendAssistantAnswer({
      answer: "File belum bisa digunakan. Silakan pilih gambar JPG, PNG, atau WEBP.",
    });
    scrollToLatest();
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    appendAssistantAnswer({
      answer: "Ukuran foto maksimal 10 MB. Silakan pilih gambar yang lebih kecil.",
    });
    scrollToLatest();
    return;
  }

  clearAttachment();
  attachedFile = file;
  previewUrl = URL.createObjectURL(file);
  previewImage.src = previewUrl;
  previewName.textContent = file.name;
  previewStatus.textContent = "Foto siap. Tekan tombol Kirim untuk mengirim.";
  attachmentPreview.hidden = false;
}

async function askBackend(message, file) {
  const formData = new FormData();
  formData.append("message", message);
  formData.append("history", JSON.stringify(history.slice(-MAX_HISTORY)));
  if (file) formData.append("image", file);

  let response;
  try {
    response = await fetch("/api/chat", { method: "POST", body: formData });
  } catch {
    throw new Error("Tidak bisa terhubung ke server. Pastikan server EcoSort sedang berjalan.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Terjadi kesalahan. Coba lagi.");
  return data;
}

function rememberTurn(message, file, answer) {
  const userText = message
    ? file ? `${message} (dengan foto)` : message
    : "(mengirim foto sampah)";
  history.push(
    { role: "user", text: userText },
    { role: "assistant", text: answer.answer, category: answer.style || "unknown" },
  );
  history = history.slice(-MAX_HISTORY);
}

function sendMessage(message, file) {
  const trimmedMessage = message.trim();
  if (!trimmedMessage && !file) return;

  chatMessages.querySelector('[data-typing="true"]')?.remove();

  const imageUrl = file ? URL.createObjectURL(file) : null;
  if (imageUrl) messageImageUrls.add(imageUrl);
  chatMessages.append(
    createMessageRow(
      "user",
      trimmedMessage || "Bantu pilah foto ini, ya.",
      imageUrl ? { imageUrl } : {},
    ),
  );

  const typingRow = showTypingIndicator(
    file ? "Foto diterima, sedang dianalisis..." : "EcoSort sedang berpikir...",
  );
  sendButton.disabled = true;
  scrollToLatest();

  askBackend(trimmedMessage, file)
        .then((answer) => {
      appendAssistantAnswer(answer);
      rememberTurn(trimmedMessage, file, answer);
    })
    .catch((error) => appendAssistantAnswer({ answer: error.message }))
    .finally(() => {
      typingRow.remove();
      sendButton.disabled = false;
      scrollToLatest();
      chatInput.focus();
    });
}

document.querySelector("#camera-button").addEventListener("click", () =>
  window.openCamera ? window.openCamera() : cameraInput.click(),
);
document.querySelector("#file-button").addEventListener("click", () => fileInput.click());
document.querySelector("#inline-file-button").addEventListener("click", () => fileInput.click());

cameraInput.addEventListener("change", (event) => selectImage(event.target.files[0]));
fileInput.addEventListener("change", (event) => selectImage(event.target.files[0]));
document.querySelector("#remove-attachment").addEventListener("click", clearAttachment);

chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const file = attachedFile;
  sendMessage(chatInput.value, file);
  chatInput.value = "";
  clearAttachment();
});

chatMessages.addEventListener("click", (event) => {
  const button = event.target.closest("[data-suggestion]");
  if (button) {
    chatInput.value = button.dataset.suggestion;
    chatForm.requestSubmit();
  }
});

document.querySelector("[data-clear-chat]").addEventListener("click", () => {
  if (replyTimer) window.clearTimeout(replyTimer);
  replyTimer = null;
  history = [];
  sendButton.disabled = false;
  messageImageUrls.forEach((url) => URL.revokeObjectURL(url));
  messageImageUrls.clear();
  clearAttachment();
  Array.from(chatMessages.children).forEach((node) => {
    if (!initialMessageNodes.includes(node)) node.remove();
  });
  scrollToLatest();
});

dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropZone.classList.add("is-dragging");
});

dropZone.addEventListener("dragleave", (event) => {
  if (!dropZone.contains(event.relatedTarget)) dropZone.classList.remove("is-dragging");
});

dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("is-dragging");
  selectImage(event.dataTransfer.files[0]);
});

