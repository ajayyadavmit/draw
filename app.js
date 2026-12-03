(() => {
  const cfg = window.APP_CONFIG;

  const AudioEngine = {
    ctx: null,
    playTone(freq = 520, duration = 0.06) {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!this.ctx) this.ctx = new AudioCtx();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.04, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
      } catch (_) {
        // Ignore audio errors on restricted devices
      }
    }
  };

  const ThemeManager = {
    current: cfg.THEME.defaultMode,
    init() {
      const saved = localStorage.getItem(cfg.THEME.storageKey);
      this.apply(saved === "dark" || saved === "light" ? saved : cfg.THEME.defaultMode);
      const btn = document.getElementById("themeToggleBtn");
      btn.addEventListener("click", () => {
        this.apply(this.current === "dark" ? "light" : "dark");
        AudioEngine.playTone(this.current === "dark" ? 440 : 620, 0.07);
      });
    },
    apply(mode) {
      this.current = mode;
      document.documentElement.setAttribute("data-theme", mode);
      localStorage.setItem(cfg.THEME.storageKey, mode);
      const icon = document.getElementById("themeIcon");
      const label = document.getElementById("themeLabel");
      if (mode === "dark") {
        icon.textContent = "☀️";
        label.textContent = "Light Mode";
      } else {
        icon.textContent = "🌙";
        label.textContent = "Dark Mode";
      }
    }
  };

  const GalleryController = {
    activeIndex: 0,
    items: [],
    activeItem: null,
    localObjectUrl: null,
    searchController: null,
    source: "openverse",
    init() {
      document.getElementById("imageSearchForm").addEventListener("submit", (event) => {
        event.preventDefault();
        this.searchImages(document.getElementById("imageSearchInput").value);
      });
      document.getElementById("localImageInput").addEventListener("change", (event) => {
        const [file] = event.target.files;
        if (file) this.useLocalImage(file);
        event.target.value = "";
      });
      document.querySelectorAll(".source-option").forEach((button) => {
        button.addEventListener("click", () => this.setSource(button.dataset.source));
      });
      this.setSource("openverse");
    },
    setSource(source) {
      if (source !== "openverse" && source !== "local") return;
      if (this.searchController) {
        this.searchController.abort();
        this.searchController = null;
        document.getElementById("imageSearchBtn").disabled = false;
      }
      if (this.localObjectUrl) {
        URL.revokeObjectURL(this.localObjectUrl);
        this.localObjectUrl = null;
      }
      this.source = source;
      this.items = [];
      this.activeIndex = -1;
      this.activeItem = null;
      document.querySelectorAll(".source-option").forEach((button) => {
        const selected = button.dataset.source === source;
        button.classList.toggle("active", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
      document.getElementById("imageSearchForm").hidden = source !== "openverse";
      document.getElementById("localImageControls").hidden = source !== "local";
      document.getElementById("sourceBadge").textContent = source === "local" ? "Local" : "Openverse";
      document.getElementById("imageSearchStatus").textContent = "Search openly licensed pictures by name.";
      document.getElementById("localImageStatus").textContent = "Choose an image from your device. It will not be uploaded.";
      this.clearReference(source === "local" ? "Choose a local picture" : "Search for a picture to get started");
      this.renderThumbnails();
      if (this.items.length) this.selectItem(0);
    },
    renderThumbnails() {
      const strip = document.getElementById("galleryStrip");
      strip.innerHTML = "";
      this.items.forEach((item, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "gallery-thumb" + (idx === this.activeIndex ? " active" : "");
        btn.setAttribute("role", "listitem");

        const img = document.createElement("img");
        img.src = item.thumbnailUrl || item.imageUrl;
        img.alt = item.title;
        img.loading = "lazy";

        const label = document.createElement("span");
        label.textContent = item.title;

        btn.append(img, label);
        btn.addEventListener("click", () => {
          this.selectItem(idx);
          AudioEngine.playTone(540, 0.06);
        });
        strip.appendChild(btn);
      });
    },
    selectItem(index) {
      this.activeIndex = index;
      const item = this.items[index];
      if (!item) return;
      this.activeItem = item;

      document.getElementById("refImage").src = item.imageUrl;
      document.getElementById("refImage").alt = item.title;
      document.getElementById("refTitle").textContent = item.title;
      document.getElementById("traceOverlay").src = item.imageUrl;
      document.getElementById("sourceBadge").textContent = item.source || "Openverse";
      this.renderAttribution(item);

      const thumbs = document.querySelectorAll(".gallery-thumb");
      thumbs.forEach((el, i) => el.classList.toggle("active", i === index));
    },
    renderAttribution(item) {
      const container = document.getElementById("refAttribution");
      container.replaceChildren();
      if (item.isDeviceImage) {
        container.textContent = "This picture stays on your device; it is not uploaded.";
        return;
      }
      if (item.attribution) container.append(document.createTextNode(item.attribution));
      const links = [];
      if (item.sourceUrl) links.push({ label: "View source", url: item.sourceUrl });
      if (item.license && item.licenseUrl) links.push({ label: item.license, url: item.licenseUrl });
      links.forEach((link, index) => {
        if (container.childNodes.length || index) container.append(" · ");
        const anchor = document.createElement("a");
        anchor.textContent = link.label;
        anchor.href = link.url;
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
        container.appendChild(anchor);
      });
      if (item.creator) {
        if (container.childNodes.length) container.append(" · ");
        container.append(document.createTextNode(`By ${item.creator}`));
      }
    },
    async searchImages(query) {
      const searchTerm = query.trim();
      const status = document.getElementById("imageSearchStatus");
      const searchButton = document.getElementById("imageSearchBtn");
      if (!searchTerm) {
        status.textContent = "Enter a name such as temple, bird, peacock, or lion.";
        return;
      }

      if (this.searchController) this.searchController.abort();
      const controller = new AbortController();
      this.searchController = controller;
      searchButton.disabled = true;
      status.textContent = `Searching for “${searchTerm}”…`;
      try {
        const url = new URL(cfg.IMAGE_SEARCH.endpoint);
        url.searchParams.set("q", searchTerm);
        url.searchParams.set("page_size", String(cfg.IMAGE_SEARCH.pageSize));
        url.searchParams.set("mature", "false");
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`Image search failed (${response.status}).`);
        }
        const data = await response.json();
        if (this.searchController !== controller || this.source !== "openverse") return;
        if (!Array.isArray(data.results)) {
          throw new Error("The image service returned an unexpected response.");
        }
        const results = data.results
          .filter((result) => this.isHttpsUrl(result.url))
          .map((result) => ({
            id: `openverse-${result.id}`,
            title: result.title || searchTerm,
            imageUrl: result.url,
            thumbnailUrl: this.isHttpsUrl(result.thumbnail) ? result.thumbnail : result.url,
            source: "Openverse",
            sourceUrl: this.isHttpsUrl(result.foreign_landing_url) ? result.foreign_landing_url : "",
            license: result.license ? `${result.license.toUpperCase()} ${result.license_version || ""}`.trim() : "",
            licenseUrl: this.isHttpsUrl(result.license_url) ? result.license_url : "",
            creator: result.creator || "",
            attribution: result.attribution || ""
          }));

        this.items = results;
        if (!results.length) {
          this.activeIndex = -1;
          this.activeItem = null;
          this.renderThumbnails();
          this.clearReference("No pictures found. Try another search.");
          status.textContent = `No usable images found for “${searchTerm}”. Try another name.`;
          return;
        }
        this.activeIndex = 0;
        this.renderThumbnails();
        this.selectItem(0);
        status.textContent = `${results.length} images found for “${searchTerm}”. Check the source and license before reusing an image.`;
      } catch (error) {
        if (error.name === "AbortError") return;
        status.textContent = `${error.message} Check your internet connection and try again.`;
      } finally {
        if (this.searchController === controller) {
          this.searchController = null;
          searchButton.disabled = false;
        }
      }
    },
    isHttpsUrl(value) {
      if (typeof value !== "string") return false;
      try {
        return new URL(value).protocol === "https:";
      } catch {
        return false;
      }
    },
    useLocalImage(file) {
      if (!file.type.startsWith("image/") && !/\.(avif|bmp|gif|jpe?g|png|svg|webp)$/i.test(file.name)) {
        document.getElementById("localImageStatus").textContent = "Choose an image file to use it as your drawing reference.";
        return;
      }
      this.setSource("local");
      const imageUrl = URL.createObjectURL(file);
      const title = file.name.replace(/\.[^.]+$/, "") || "Local picture";
      this.localObjectUrl = imageUrl;
      this.items = [{
        id: `local-${Date.now()}`,
        title,
        imageUrl,
        thumbnailUrl: imageUrl,
        source: "Local",
        isDeviceImage: true
      }];
      this.activeIndex = 0;
      this.renderThumbnails();
      this.selectItem(0);
      document.getElementById("localImageStatus").textContent = `Using ${file.name} from your device.`;
    },
    clearReference(title) {
      const image = document.getElementById("refImage");
      image.removeAttribute("src");
      image.alt = "";
      document.getElementById("traceOverlay").removeAttribute("src");
      document.getElementById("refTitle").textContent = title;
      document.getElementById("refAttribution").replaceChildren();
    },
    getActiveItem() {
      return this.activeItem;
    }
  };

  const CanvasEngine = {
    canvas: null,
    ctx: null,
    drawing: false,
    tool: "marker",
    color: cfg.COLORS[0].hex,
    size: cfg.BRUSH_SIZES[2].size,
    stamp: cfg.STAMPS[0],
    rainbowHue: 0,
    traceEnabled: false,
    undoStack: [],
    lastPoint: null,

    init() {
      this.canvas = document.getElementById("drawingCanvas");
      this.ctx = this.canvas.getContext("2d");
      this.canvas.width = cfg.CANVAS.width;
      this.canvas.height = cfg.CANVAS.height;

      this.fillBackground();
      this.saveSnapshot();
      this.bindControls();
      this.bindPointerEvents();
      this.updateStatus();
    },

    fillBackground() {
      this.ctx.save();
      this.ctx.globalCompositeOperation = "source-over";
      this.ctx.fillStyle = cfg.CANVAS.backgroundColor;
      this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      this.ctx.restore();
    },

    saveSnapshot() {
      if (this.undoStack.length >= cfg.CANVAS.maxUndoSteps) {
        this.undoStack.shift();
      }
      this.undoStack.push(this.canvas.toDataURL("image/png"));
    },

    undo() {
      if (this.undoStack.length <= 1) return;
      this.undoStack.pop();
      const prev = this.undoStack[this.undoStack.length - 1];
      const img = new Image();
      img.onload = () => {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx.drawImage(img, 0, 0);
        this.updateStatus("Undid last stroke");
      };
      img.src = prev;
    },

    clearCanvas() {
      this.fillBackground();
      this.saveSnapshot();
      this.updateStatus("Canvas cleared");
    },

    getCanvasCoords(evt) {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      return {
        x: (evt.clientX - rect.left) * scaleX,
        y: (evt.clientY - rect.top) * scaleY
      };
    },

    bindControls() {
      document.querySelectorAll(".tool-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.querySelectorAll(".tool-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          this.tool = btn.dataset.tool;
          this.updateStatus();
        });
      });

      const sizeGroup = document.getElementById("sizeGroup");
      cfg.BRUSH_SIZES.forEach((s, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "size-btn" + (s.size === this.size ? " active" : "");
        btn.title = `${s.label} (${s.size}px)`;
        btn.setAttribute("aria-label", `${s.label} size`);

        const dot = document.createElement("span");
        dot.className = "size-dot";
        dot.style.width = `${s.dotPx}px`;
        dot.style.height = `${s.dotPx}px`;

        btn.appendChild(dot);
        btn.addEventListener("click", () => {
          sizeGroup.querySelectorAll(".size-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          this.size = s.size;
          this.updateStatus();
        });
        if (idx === 2) btn.classList.add("active");
        sizeGroup.appendChild(btn);
      });

      const paletteRow = document.getElementById("paletteRow");
      cfg.COLORS.forEach((c, idx) => {
        const swatch = document.createElement("button");
        swatch.type = "button";
        swatch.className = "color-swatch" + (idx === 0 ? " active" : "");
        swatch.style.backgroundColor = c.hex;
        swatch.title = c.name;
        swatch.setAttribute("aria-label", c.name);
        swatch.addEventListener("click", () => {
          paletteRow.querySelectorAll(".color-swatch").forEach((el) => el.classList.remove("active"));
          swatch.classList.add("active");
          this.color = c.hex;
          if (this.tool === "eraser") {
            document.querySelector('.tool-btn[data-tool="marker"]').click();
          }
          this.updateStatus();
        });
        paletteRow.appendChild(swatch);
      });

      const customColor = document.createElement("input");
      customColor.type = "color";
      customColor.className = "custom-color-input";
      customColor.value = this.color;
      customColor.title = "Custom color";
      customColor.setAttribute("aria-label", "Custom color");
      customColor.addEventListener("input", (e) => {
        paletteRow.querySelectorAll(".color-swatch").forEach((el) => el.classList.remove("active"));
        this.color = e.target.value;
        this.updateStatus();
      });
      paletteRow.appendChild(customColor);

      const stampRow = document.getElementById("stampRow");
      cfg.STAMPS.forEach((emoji, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "stamp-btn" + (idx === 0 ? " active" : "");
        btn.textContent = emoji;
        btn.setAttribute("aria-label", `Stamp ${emoji}`);
        btn.addEventListener("click", () => {
          stampRow.querySelectorAll(".stamp-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          this.stamp = emoji;
          document.querySelector('.tool-btn[data-tool="stamp"]').click();
          this.updateStatus();
        });
        stampRow.appendChild(btn);
      });

      const traceBtn = document.getElementById("traceToggleBtn");
      const traceOverlay = document.getElementById("traceOverlay");
      traceBtn.addEventListener("click", () => {
        this.traceEnabled = !this.traceEnabled;
        traceOverlay.classList.toggle("visible", this.traceEnabled);
        traceOverlay.style.opacity = this.traceEnabled ? String(cfg.CANVAS.traceOpacity) : "0";
        traceBtn.textContent = this.traceEnabled ? "👁️ Trace: On" : "👁️ Trace: Off";
        traceBtn.setAttribute("aria-pressed", String(this.traceEnabled));
      });

      document.getElementById("undoBtn").addEventListener("click", () => this.undo());
      document.getElementById("clearBtn").addEventListener("click", () => this.clearCanvas());
      document.getElementById("saveBtn").addEventListener("click", () => this.exportPng());
    },

    bindPointerEvents() {
      this.canvas.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        this.canvas.setPointerCapture(e.pointerId);
        const pt = this.getCanvasCoords(e);

        if (this.tool === "stamp") {
          this.placeStamp(pt.x, pt.y);
          this.saveSnapshot();
          AudioEngine.playTone(680, 0.06);
          return;
        }

        this.drawing = true;
        this.lastPoint = pt;
        this.drawSegment(pt, pt);
      });

      this.canvas.addEventListener("pointermove", (e) => {
        if (!this.drawing || !this.lastPoint) return;
        const pt = this.getCanvasCoords(e);
        this.drawSegment(this.lastPoint, pt);
        this.lastPoint = pt;
      });

      const finishStroke = () => {
        if (!this.drawing) return;
        this.drawing = false;
        this.lastPoint = null;
        this.saveSnapshot();
      };

      this.canvas.addEventListener("pointerup", finishStroke);
      this.canvas.addEventListener("pointercancel", finishStroke);
    },

    placeStamp(x, y) {
      const fontSize = Math.max(28, this.size * 2.2);
      this.ctx.save();
      this.ctx.font = `${fontSize}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
      this.ctx.textAlign = "center";
      this.ctx.textBaseline = "middle";
      this.ctx.fillText(this.stamp, x, y);
      this.ctx.restore();
    },

    drawSegment(from, to) {
      this.ctx.save();
      this.ctx.lineCap = "round";
      this.ctx.lineJoin = "round";

      if (this.tool === "eraser") {
        this.ctx.strokeStyle = cfg.CANVAS.backgroundColor;
        this.ctx.lineWidth = this.size * 1.4;
        this.ctx.beginPath();
        this.ctx.moveTo(from.x, from.y);
        this.ctx.lineTo(to.x, to.y);
        this.ctx.stroke();
      } else if (this.tool === "brush") {
        this.ctx.globalAlpha = 0.45;
        this.ctx.strokeStyle = this.color;
        this.ctx.lineWidth = this.size * 1.3;
        this.ctx.beginPath();
        this.ctx.moveTo(from.x, from.y);
        this.ctx.lineTo(to.x, to.y);
        this.ctx.stroke();
      } else if (this.tool === "rainbow") {
        this.rainbowHue = (this.rainbowHue + 6) % 360;
        this.ctx.strokeStyle = `hsl(${this.rainbowHue}, 90%, 52%)`;
        this.ctx.lineWidth = this.size;
        this.ctx.beginPath();
        this.ctx.moveTo(from.x, from.y);
        this.ctx.lineTo(to.x, to.y);
        this.ctx.stroke();
      } else if (this.tool === "spray") {
        const count = Math.max(12, Math.floor(this.size * 1.2));
        const radius = Math.max(10, this.size * 1.1);
        this.ctx.fillStyle = this.color;
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const dist = Math.random() * radius;
          const sx = to.x + Math.cos(angle) * dist;
          const sy = to.y + Math.sin(angle) * dist;
          this.ctx.fillRect(sx, sy, 2.2, 2.2);
        }
      } else {
        this.ctx.strokeStyle = this.color;
        this.ctx.lineWidth = this.size;
        this.ctx.beginPath();
        this.ctx.moveTo(from.x, from.y);
        this.ctx.lineTo(to.x, to.y);
        this.ctx.stroke();
      }

      this.ctx.restore();
    },

    exportPng() {
      const active = GalleryController.getActiveItem();
      const slug = active ? active.id : "drawing";
      const link = document.createElement("a");
      link.download = `class5-${slug}-sketch.png`;
      link.href = this.canvas.toDataURL("image/png");
      link.click();
      this.updateStatus(`Saved class5-${slug}-sketch.png`);
      AudioEngine.playTone(740, 0.09);
    },

    updateStatus(customMessage) {
      const el = document.getElementById("statusText");
      if (customMessage) {
        el.textContent = customMessage;
        return;
      }
      el.textContent = `Tool: ${this.tool} • Size: ${this.size}px`;
    }
  };

  document.addEventListener("DOMContentLoaded", () => {
    ThemeManager.init();
    GalleryController.init();
    CanvasEngine.init();
  });
})();
