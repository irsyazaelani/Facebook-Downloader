/**
 * ZaeLabs Facebook Downloader Controller
 */
(function () {
  const STORAGE_KEY = "zaelabs_fb_history_v1";
  const DOWNLOADS_KEY = "zaelabs_fb_downloads_v1";

  const el = {
    serverDot: document.getElementById("serverDot"),
    serverStatusText: document.getElementById("serverStatusText"),
    openFolderBtn: document.getElementById("openFolderBtn"),
    openSavedFolderBtn: document.getElementById("openSavedFolderBtn"),
    errorBanner: document.getElementById("errorBanner"),
    errorText: document.getElementById("errorText"),
    dismissErrorBtn: document.getElementById("dismissErrorBtn"),
    idleView: document.getElementById("idleView"),
    loadingView: document.getElementById("loadingView"),
    resultView: document.getElementById("resultView"),
    modeGrid: document.getElementById("modeGrid"),
    activeModePill: document.getElementById("activeModePill"),
    stageStatusChip: document.getElementById("stageStatusChip"),
    resetStageBtn: document.getElementById("resetStageBtn"),
    loadingPromptEcho: document.getElementById("loadingPromptEcho"),
    loadingTitle: document.getElementById("loadingTitle"),
    loadingSub: document.getElementById("loadingSub"),
    resultPromptEcho: document.getElementById("resultPromptEcho"),
    mediaPreviewBox: document.getElementById("mediaPreviewBox"),
    creatorAvatar: document.getElementById("creatorAvatar"),
    creatorName: document.getElementById("creatorName"),
    creatorHandle: document.getElementById("creatorHandle"),
    resultCaption: document.getElementById("resultCaption"),
    statViews: document.getElementById("statViews"),
    statLikes: document.getElementById("statLikes"),
    statDuration: document.getElementById("statDuration"),
    qualityGroup: document.getElementById("qualityGroup"),
    downloadBtn: document.getElementById("downloadBtn"),
    pinCurrentBtn: document.getElementById("pinCurrentBtn"),
    downloadReadyBox: document.getElementById("downloadReadyBox"),
    savedFileName: document.getElementById("savedFileName"),
    savedFileMeta: document.getElementById("savedFileMeta"),
    saveFileLink: document.getElementById("saveFileLink"),
    historyList: document.getElementById("historyList"),
    clearHistoryBtn: document.getElementById("clearHistoryBtn"),
    urlInput: document.getElementById("urlInput"),
    pasteBtn: document.getElementById("pasteBtn"),
    inspectBtn: document.getElementById("inspectBtn"),
  };

  const MODE_LABELS = { video: "HD Video", reels: "Facebook Reels", audio: "Audio Only" };
  const state = {
    mode: "video",
    currentData: null,
    selectedQuality: null,
    history: loadJson(STORAGE_KEY),
    downloads: loadJson(DOWNLOADS_KEY),
  };

  const toast = (m) => window.AuraThemeUI?.toast?.(m);
  const logActivity = (m) => window.AuraThemeUI?.logActivity?.(m);
  const escapeHtml = (s) =>
    String(s || "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const proxyImg = (u) => (u ? `/api/proxy?url=${encodeURIComponent(u)}` : "");

  function loadJson(key) {
    try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch { return []; }
  }
  function saveJson(key, list) {
    try { localStorage.setItem(key, JSON.stringify(list.slice(0, 20))); } catch {}
  }

  function showError(msg) {
    if (!el.errorBanner || !el.errorText) return;
    el.errorText.textContent = msg;
    el.errorBanner.classList.remove("hidden");
  }
  function clearError() { el.errorBanner?.classList.add("hidden"); }

  function setStage(stage) {
    el.idleView.classList.toggle("hidden", stage !== "idle");
    el.loadingView.classList.toggle("hidden", stage !== "loading");
    el.resultView.classList.toggle("hidden", stage !== "result");
  }

  function formatCompact(num) {
    const n = Number(num || 0);
    if (!n) return "--";
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K";
    return String(n);
  }

  function openDownloadLibrary() {
    if (!window.AuraThemeUI?.openSheet) return;
    const listHtml = state.downloads.length
      ? state.downloads
          .map(
            (d) => `
          <div style="display:flex;align-items:center;gap:12px;padding:12px;margin-bottom:10px;border-radius:16px;background:rgba(255,255,255,0.78);border:1px solid rgba(31,35,41,0.08);">
            ${d.cover ? `<img src="${proxyImg(d.cover)}" alt="" style="width:44px;height:44px;border-radius:12px;object-fit:cover;flex-shrink:0;" />` : ""}
            <div style="min-width:0;flex:1;">
              <div style="font-size:13px;font-weight:600;color:#1f2329;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(d.filename)}</div>
              <div style="font-size:11.5px;color:#5e6773;margin-top:2px;">${escapeHtml(d.label)} &bull; ${escapeHtml(d.time)}</div>
            </div>
            <a href="${escapeHtml(d.downloadUrl)}" target="_blank" rel="noopener noreferrer" download="${escapeHtml(d.filename)}"
               style="padding:6px 12px;border-radius:999px;background:#1f2329;color:#ffffff;font-size:12px;font-weight:500;text-decoration:none;flex-shrink:0;">
              Save
            </a>
          </div>`
          )
          .join("") +
        `<button type="button" id="clearLibraryBtn" style="width:100%;margin-top:6px;padding:10px;border-radius:999px;border:1px solid rgba(31,35,41,0.12);background:rgba(255,255,255,0.65);color:#5e6773;font-size:12.5px;font-weight:600;cursor:pointer;">Clear Library</button>`
      : `<div style="text-align:center;padding:32px 12px;color:#5e6773;font-size:13.5px;">
           Belum ada file yang diunduh.<br/>Video Facebook yang kamu download akan tersimpan di sini.
         </div>`;

    window.AuraThemeUI.openSheet("Library", "Saved Downloads", listHtml);

    const clearBtn = document.getElementById("clearLibraryBtn");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        state.downloads = [];
        saveJson(DOWNLOADS_KEY, state.downloads);
        openDownloadLibrary();
        toast("Download library cleared");
      });
    }
  }

  function renderHistory() {
    if (!el.historyList) return;
    el.historyList.innerHTML = "";
    [...state.history].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned)).forEach((item) => {
      const row = document.createElement("div");
      const left = document.createElement("div");
      left.style.cssText = "display:flex;align-items:center;gap:12px;min-width:0;flex:1;cursor:pointer;";
      const thumb = document.createElement("img");
      thumb.src = item.cover ? proxyImg(item.cover) : "";
      thumb.alt = "";
      thumb.onerror = () => { thumb.style.display = "none"; };
      const meta = document.createElement("div");
      meta.style.cssText = "min-width:0;flex:1;";
      const title = document.createElement("div");
      title.style.cssText = "font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
      title.textContent = (item.pinned ? "★ " : "") + (item.caption || item.url);
      const sub = document.createElement("div");
      sub.style.cssText = "font-size:12px;color:#5e6773;";
      sub.textContent = `${item.creator || "Facebook"} • ${item.duration || ""}`;
      meta.append(title, sub);
      left.append(thumb, meta);
      left.addEventListener("click", () => { el.urlInput.value = item.url; inspectUrl(item.url); });
      const loadBtn = document.createElement("button");
      loadBtn.type = "button";
      loadBtn.textContent = "Load";
      loadBtn.addEventListener("click", () => { el.urlInput.value = item.url; inspectUrl(item.url); });
      row.append(left, loadBtn);
      el.historyList.appendChild(row);
    });
  }

  function addToHistory(data, pinned = false) {
    const existing = state.history.find((h) => h.url === data.url);
    if (existing) {
      if (pinned) existing.pinned = !existing.pinned;
      existing.caption = data.caption;
      existing.cover = data.cover;
    } else {
      state.history.unshift({
        url: data.url,
        caption: data.caption,
        cover: data.cover,
        creator: data.creator?.name || "Facebook",
        duration: data.stats?.duration || "",
        pinned: Boolean(pinned),
      });
    }
    saveJson(STORAGE_KEY, state.history);
    renderHistory();
    updatePinButton();
  }

  function updatePinButton() {
    if (!el.pinCurrentBtn || !state.currentData) return;
    const found = state.history.find((h) => h.url === state.currentData.url);
    el.pinCurrentBtn.textContent = found && found.pinned ? "Pinned ★" : "Pin";
  }

  async function checkHealth() {
    try {
      const res = await fetch("/api/health");
      const json = await res.json();
      if (json.ok) {
        el.serverDot.className = "status-dot is-online";
        el.serverStatusText.textContent = "Engine ready";
        return;
      }
    } catch {}
    el.serverDot.className = "status-dot is-offline";
    el.serverStatusText.textContent = "Server offline";
  }

  function renderPreview(data) {
    el.mediaPreviewBox.innerHTML = "";
    if (data.preview_video) {
      const video = document.createElement("video");
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      if (data.cover) video.poster = proxyImg(data.cover);
      video.src = data.preview_video;
      el.mediaPreviewBox.appendChild(video);
      return;
    }
    if (data.cover) {
      const img = document.createElement("img");
      img.src = proxyImg(data.cover);
      img.alt = data.caption || "Facebook preview";
      el.mediaPreviewBox.appendChild(img);
    }
  }

  function renderResult(data) {
    state.currentData = data;
    const list = data.qualities || [];
    state.selectedQuality =
      state.mode === "audio"
        ? (list.find((q) => q.type === "audio") || list[0] || null)
        : (list[0] || null);

    el.resultPromptEcho.textContent = data.url;
    el.activeModePill.textContent = MODE_LABELS[state.mode] || "HD Video";
    el.stageStatusChip.textContent = `${list.length} format(s) ready`;
    renderPreview(data);

    const name = data.creator?.name || "Facebook Creator";
    el.creatorName.textContent = name;
    el.creatorHandle.textContent = data.creator?.handle || "facebook.com";
    el.creatorAvatar.textContent = name.charAt(0).toUpperCase();

    el.resultCaption.textContent = data.caption || "Facebook Video";
    el.statViews.textContent = formatCompact(data.stats?.views);
    el.statLikes.textContent = formatCompact(data.stats?.likes);
    el.statDuration.textContent = data.stats?.duration || "--";

    el.qualityGroup.innerHTML = "";
    list.forEach((q) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quality-pill" + (state.selectedQuality?.id === q.id ? " is-active" : "");
      btn.innerHTML = `<span>${escapeHtml(q.label)}</span><span class="q-badge">${escapeHtml(q.badge || q.ext.toUpperCase())}</span>`;
      btn.addEventListener("click", () => {
        state.selectedQuality = q;
        el.qualityGroup.querySelectorAll(".quality-pill").forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
      });
      el.qualityGroup.appendChild(btn);
    });

    el.downloadReadyBox.classList.add("hidden");
    el.downloadBtn.disabled = !list.length;
    addToHistory(data, false);
    setStage("result");
    logActivity(`Inspected Facebook video`);
  }

  async function inspectUrl(rawUrl) {
    const url = (rawUrl || el.urlInput.value || "").trim();
    if (!url) { showError("Paste link Facebook dulu."); el.urlInput.focus(); return; }
    clearError();
    el.loadingPromptEcho.textContent = url;
    el.loadingTitle.textContent = "Fetching Facebook video";
    el.loadingSub.textContent = "Checking available HD MP4, SD MP4, and audio formats...";
    setStage("loading");

    try {
      const res = await fetch("/api/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, mode: state.mode }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || "Gagal memproses link Facebook.");
      renderResult(json.data);
    } catch (err) {
      setStage("idle");
      showError(err.message || "Gagal terhubung ke server.");
    }
  }

  function startDownload() {
    if (!state.currentData || !state.selectedQuality) return;
    const q = state.selectedQuality;
    const filename = `facebook_${state.currentData.id}.${q.ext}`;

    el.savedFileName.textContent = filename;
    el.savedFileMeta.textContent = `${q.label} • Ready`;
    el.saveFileLink.href = q.url;
    el.saveFileLink.target = "_blank";
    el.saveFileLink.rel = "noopener noreferrer";
    el.saveFileLink.setAttribute("download", filename);
    el.downloadReadyBox.classList.remove("hidden");
    el.stageStatusChip.textContent = "Download Ready";

    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    state.downloads.unshift({
      filename,
      label: q.label,
      downloadUrl: q.url,
      cover: state.currentData.cover || "",
      time,
    });
    saveJson(DOWNLOADS_KEY, state.downloads);

    const a = document.createElement("a");
    a.href = q.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();

    toast("Mengunduh file...");
    logActivity(`Downloaded ${filename}`);
  }

  el.modeGrid?.querySelectorAll(".mode-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mode = btn.dataset.mode || "video";
      el.modeGrid.querySelectorAll(".mode-card").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      if (el.activeModePill) el.activeModePill.textContent = MODE_LABELS[state.mode];
    });
  });

  el.pasteBtn?.addEventListener("click", async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) { el.urlInput.value = text.trim(); toast("Link pasted"); }
    } catch { el.urlInput.focus(); toast("Tekan Ctrl+V di kolom input"); }
  });

  el.inspectBtn?.addEventListener("click", () => inspectUrl());
  el.urlInput?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); inspectUrl(); } });
  el.downloadBtn?.addEventListener("click", startDownload);
  el.dismissErrorBtn?.addEventListener("click", clearError);

  el.resetStageBtn?.addEventListener("click", () => {
    state.currentData = null;
    clearError();
    el.mediaPreviewBox.innerHTML = "";
    el.downloadReadyBox.classList.add("hidden");
    setStage("idle");
  });

  el.pinCurrentBtn?.addEventListener("click", () => {
    if (!state.currentData) return;
    addToHistory(state.currentData, true);
    toast("Pin diperbarui");
  });

  el.clearHistoryBtn?.addEventListener("click", () => {
    state.history = [];
    saveJson(STORAGE_KEY, state.history);
    renderHistory();
    toast("Riwayat dibersihkan");
  });

  el.openFolderBtn?.addEventListener("click", openDownloadLibrary);
  el.openSavedFolderBtn?.addEventListener("click", openDownloadLibrary);

  renderHistory();
  checkHealth();
})();
