const grid = document.getElementById("gameGrid");
const homeGames = document.getElementById("homeGames");
const navigationTabs = [...document.querySelectorAll("[data-view]")];
const darkMode = document.getElementById("darkMode");
const holidayTheming = document.getElementById("holidayTheming");
const reduceMotion = document.getElementById("reduceMotion");
const reducedMotionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const snowfall = document.getElementById("snowfall");
const search = document.getElementById("search");
const searchToolbar = document.querySelector(".search-toolbar");
const searchLightBulbs = [...document.querySelectorAll(".search-christmas-lights > span")];
const searchLightStates = searchLightBulbs.map((bulb, index) => ({
  bulb,
  angle: 0,
  velocity: 0,
  stiffness: 7 + (index % 3) * 1.2,
  damping: 2.2 + (index % 4) * .25,
  phase: index * 1.13
}));
const emptyState = document.getElementById("emptyState");
const gamePlayer = document.getElementById("gamePlayer");
const gamePlayerTitle = document.getElementById("gamePlayerTitle");
const gamePlayerClose = document.getElementById("gamePlayerClose");
const gameFullscreen = document.getElementById("gameFullscreen");
const gameOpenNewTab = document.getElementById("gameOpenNewTab");
const gameFrame = document.getElementById("gameFrame");
const gameFrameLoader = document.getElementById("gameFrameLoader");
const changelogOpen = document.getElementById("changelogOpen");
const changelogDialog = document.getElementById("changelogDialog");
const changelogClose = document.getElementById("changelogClose");
const changelogStatus = document.getElementById("changelogStatus");
const changelogContent = document.getElementById("changelogContent");
const gameWarningDialog = document.getElementById("gameWarningDialog");
const gameWarningContinue = document.getElementById("gameWarningContinue");
const gameWarningCancel = document.getElementById("gameWarningCancel");
const changelogUnreadDot = changelogOpen.querySelector(".changelog-unread-dot");
const updatePopup = document.getElementById("updatePopup");
const browserWarning = document.getElementById("browserWarning");
const batteryWarning = document.getElementById("batteryWarning");
const pagination = document.getElementById("pagination");
const previousPage = document.getElementById("previousPage");
const nextPage = document.getElementById("nextPage");
const pageNumbers = document.getElementById("pageNumbers");
const pageInput = document.getElementById("pageInput");
const pageCountLabel = document.getElementById("pageCount");
const statusBar = document.querySelector(".status-bar");
const localClock = document.getElementById("localClock");
const batteryIndicator = document.querySelector(".battery-indicator");
const batteryLevel = document.getElementById("batteryLevel");
const batteryFill = document.getElementById("batteryFill");
const clockEnabled = document.getElementById("clockEnabled");
const militaryTime = document.getElementById("militaryTime");
const batteryEnabled = document.getElementById("batteryEnabled");
const disableWarnings = document.getElementById("disableWarnings");
const gamesPerPage = 24;
const maxFavoriteGames = 4;
const favoritesStorageKey = "favoriteGames";
const homeDefaultGameTitles = [
  "Minecraft",
  "The Binding Of Issac Repentance",
  "Kour.io",
  "Ultrakill"
];

function loadFavoriteGameTitles() {
  const savedFavorites = localStorage.getItem(favoritesStorageKey);
  if (!savedFavorites) return [];

  try {
    const titles = JSON.parse(savedFavorites);
    if (!Array.isArray(titles) || titles.some(title => typeof title !== "string")) {
      throw new Error("Saved favorites must be an array of game titles.");
    }
    return [...new Set(titles)]
      .filter(title => games.some(game => game.title.toLowerCase() === title.toLowerCase()))
      .slice(0, maxFavoriteGames);
  } catch (error) {
    console.error("Unable to load saved game favorites.", error);
    return [];
  }
}

let currentPage = 1;
let filteredGames = games;
let lowBatteryWarningShown = false;
let pendingWarnedGame = null;
let favoriteGameTitles = loadFavoriteGameTitles();
let searchLightAnimationFrame = null;
let lastSearchLightFrameTime = 0;

function initializeSnowfall() {
  if (!snowfall) return;

  const width = Math.max(window.innerWidth, 1);
  const height = Math.max(window.innerHeight, 1);
  const layers = [
    { count: 700, size: 1, speed: 40, opacity: .58 },
    { count: 200, size: 2, speed: 20, opacity: .72 },
    { count: 100, size: 3, speed: 40 / 3, opacity: .86 }
  ];
  const stars = document.createDocumentFragment();

  layers.forEach(({ count, size, speed, opacity }) => {
    const layer = document.createElement("div");
    const duration = height / speed;
    const shadows = Array.from({ length: count }, () =>
      `${Math.floor(Math.random() * width)}px ${Math.floor(Math.random() * height)}px #fff`
    );

    layer.className = "snowfall-stars-layer";
    layer.style.setProperty("--star-size", `${size}px`);
    layer.style.setProperty("--star-opacity", opacity);
    layer.style.setProperty("--star-shadows", shadows.join(","));
    layer.style.setProperty("--fall-duration", `${duration}s`);
    layer.style.setProperty("--fall-delay", `${-Math.random() * duration}s`);
    stars.append(layer);
  });

  snowfall.replaceChildren(stars);
}

let snowfallResizeTimeout = null;
window.addEventListener("resize", () => {
  window.clearTimeout(snowfallResizeTimeout);
  snowfallResizeTimeout = window.setTimeout(initializeSnowfall, 150);
}, { passive: true });

function showView(viewName) {
  const viewOrder = ["settings", "home", "games"];
  const currentView = document.querySelector(".page-view:not([hidden])");
  const currentName = currentView?.id.replace("View", "");
  const directionClass = viewOrder.indexOf(viewName) > viewOrder.indexOf(currentName)
    ? "is-entering-from-right"
    : "is-entering-from-left";

  document.querySelectorAll(".page-view").forEach(view => {
    const isSelected = view.id === `${viewName}View`;
    view.hidden = !isSelected;
    view.classList.remove("is-entering-from-left", "is-entering-from-right");
    if (isSelected && currentView !== view) view.classList.add(directionClass);
  });
  document.querySelectorAll(".navigation-tab").forEach(tab => {
    const isActive = tab.dataset.view === viewName;
    tab.classList.toggle("is-active", isActive);
    if (isActive) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  });

  if (viewName === "games") startSearchLightSimulation();
  else stopSearchLightSimulation();
}

function canAnimateSearchLights() {
  const gamesView = searchToolbar?.closest(".page-view");
  return document.documentElement.dataset.season === "christmas"
    && document.visibilityState === "visible"
    && !document.documentElement.classList.contains("reduce-motion")
    && !reducedMotionPreference.matches
    && gamesView
    && !gamesView.hidden;
}

function animateSearchLights(timestamp) {
  searchLightAnimationFrame = null;
  if (!canAnimateSearchLights()) {
    lastSearchLightFrameTime = 0;
    return;
  }

  const delta = lastSearchLightFrameTime
    ? Math.min((timestamp - lastSearchLightFrameTime) / 1000, .04)
    : 1 / 60;
  lastSearchLightFrameTime = timestamp;

  searchLightStates.forEach(state => {
    const ambientAngle = Math.sin(timestamp * .0008 + state.phase) * .055;
    const acceleration = -state.stiffness * (state.angle - ambientAngle) - state.damping * state.velocity;
    state.velocity += acceleration * delta;
    state.angle += state.velocity * delta;

    if (state.angle > 1.05) {
      state.angle = 1.05;
      state.velocity = -Math.abs(state.velocity) * .35;
    } else if (state.angle < -1.05) {
      state.angle = -1.05;
      state.velocity = Math.abs(state.velocity) * .35;
    }

    state.bulb.style.setProperty("--swing-angle", `${state.angle}rad`);
  });

  searchLightAnimationFrame = requestAnimationFrame(animateSearchLights);
}

function startSearchLightSimulation() {
  if (searchLightAnimationFrame !== null || !searchLightStates.length || !canAnimateSearchLights()) return;
  searchLightAnimationFrame = requestAnimationFrame(animateSearchLights);
}

function stopSearchLightSimulation() {
  if (searchLightAnimationFrame !== null) cancelAnimationFrame(searchLightAnimationFrame);
  searchLightAnimationFrame = null;
  lastSearchLightFrameTime = 0;
  searchLightStates.forEach(state => {
    state.angle = 0;
    state.velocity = 0;
    state.bulb.style.setProperty("--swing-angle", "0rad");
  });
}

function updateLocalClock() {
  const now = new Date();
  const isChristmas = now.getMonth() === 11 && localStorage.getItem("holidayTheming") !== "false";
  document.documentElement.dataset.season = isChristmas ? "christmas" : "standard";
  if (isChristmas) startSearchLightSimulation();
  else stopSearchLightSimulation();

  if (!localClock) return;

  const formatter = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    hour12: localStorage.getItem("militaryTime") !== "true"
  });

  const formatted = formatter.format(now);
  localClock.textContent = formatted;
  localClock.setAttribute("datetime", now.toISOString());
  localClock.setAttribute("aria-label", `Current time: ${formatted}`);
}

function syncStatusToggles() {
  const clockIsEnabled = localStorage.getItem("clockEnabled") !== "false";
  const batteryIsEnabled = localStorage.getItem("batteryEnabled") !== "false";

  if (clockEnabled) clockEnabled.checked = clockIsEnabled;
  if (batteryEnabled) batteryEnabled.checked = batteryIsEnabled;

  if (localClock) {
    localClock.hidden = !clockIsEnabled;
    localClock.style.display = clockIsEnabled ? "inline-flex" : "none";
  }

  if (batteryIndicator) {
    batteryIndicator.hidden = !batteryIsEnabled;
    batteryIndicator.style.display = batteryIsEnabled ? "inline-flex" : "none";
    batteryIndicator.setAttribute("aria-hidden", String(!batteryIsEnabled));
  }

  if (statusBar) {
    const shouldShowStatusBar = clockIsEnabled || batteryIsEnabled;
    statusBar.hidden = !shouldShowStatusBar;
    statusBar.style.display = shouldShowStatusBar ? "inline-flex" : "none";
  }
}

function setClockPreference(enabled) {
  localStorage.setItem("clockEnabled", String(enabled));
  syncStatusToggles();
}

function setMilitaryTimePreference(enabled) {
  localStorage.setItem("militaryTime", String(enabled));
  updateLocalClock();
}

function setBatteryPreference(enabled) {
  localStorage.setItem("batteryEnabled", String(enabled));
  syncStatusToggles();
}

function isMacPlatform() {
  const platform = navigator.userAgentData?.platform || navigator.platform || "";
  return /^Mac/i.test(platform) && !(platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function showBatteryWarning() {
  window.clearTimeout(showBatteryWarning.hideTimeout);
  batteryWarning.hidden = false;
  showBatteryWarning.frame = requestAnimationFrame(() => batteryWarning.classList.add("is-visible"));
  showBatteryWarning.timeout = window.setTimeout(hideBatteryWarning, 5000);
}

function hideBatteryWarning() {
  window.cancelAnimationFrame(showBatteryWarning.frame);
  window.clearTimeout(showBatteryWarning.timeout);
  window.clearTimeout(showBatteryWarning.hideTimeout);
  batteryWarning.classList.remove("is-visible");
  showBatteryWarning.hideTimeout = window.setTimeout(() => {
    batteryWarning.hidden = true;
  }, 220);
}

function updateBatteryStatus() {
  if (!batteryLevel || !batteryFill) return;

  if (!navigator.getBattery) {
    batteryLevel.textContent = "--%";
    batteryFill.style.setProperty("--battery-level", "0");
    return;
  }

  navigator.getBattery().then(battery => {
    const applyStatus = () => {
      const percent = Math.round(battery.level * 100);
      batteryLevel.textContent = `${percent}%`;
      batteryFill.style.setProperty("--battery-level", String(percent / 100));
      batteryFill.style.setProperty("opacity", battery.charging ? "1" : "0.9");
      batteryFill.setAttribute("aria-label", `Battery ${percent}%`);

      const isLowOnMac = isMacPlatform() && battery.level < 0.2;
      if (isLowOnMac && !lowBatteryWarningShown) {
        lowBatteryWarningShown = true;
        showBatteryWarning();
      } else if (!isLowOnMac && lowBatteryWarningShown) {
        lowBatteryWarningShown = false;
        hideBatteryWarning();
      }
    };

    applyStatus();
    battery.addEventListener("levelchange", applyStatus);
    battery.addEventListener("chargingchange", applyStatus);
  }).catch(() => {
    batteryLevel.textContent = "--%";
    batteryFill.style.setProperty("--battery-level", "0");
  });
}

function attachImageLoadingState(container) {
  const image = container.querySelector("img");
  if (!image) return;

  const startLoading = () => {
    container.classList.add("is-loading");
    container.setAttribute("data-loading", "true");
  };

  const stopLoading = () => {
    container.classList.remove("is-loading");
    container.removeAttribute("data-loading");
  };

  startLoading();
  image.addEventListener("load", stopLoading, { once: true });
  image.addEventListener("error", stopLoading, { once: true });
}

function renderHome() {
  const favoriteGames = favoriteGameTitles
    .map(title => games.find(game => game.title.toLowerCase() === title.toLowerCase()))
    .filter(Boolean);
  const favoriteTitles = new Set(favoriteGames.map(game => game.title.toLowerCase()));
  const defaultGames = homeDefaultGameTitles
    .map(title => games.find(game => game.title.toLowerCase() === title.toLowerCase()))
    .filter(Boolean);
  const remainingDefaultGames = homeDefaultGameTitles
    .map(title => defaultGames.find(game => game.title.toLowerCase() === title.toLowerCase()))
    .filter(game => game && !favoriteTitles.has(game.title.toLowerCase()))
    .slice(favoriteGames.length);
  const defaultTitles = new Set(homeDefaultGameTitles.map(title => title.toLowerCase()));
  const otherGames = games.filter(game =>
    !favoriteTitles.has(game.title.toLowerCase()) && !defaultTitles.has(game.title.toLowerCase())
  );
  const quickAccessGames = [
    ...favoriteGames,
    ...remainingDefaultGames,
    ...otherGames.slice(0, maxFavoriteGames - favoriteGames.length - remainingDefaultGames.length)
  ];
  homeGames.innerHTML = quickAccessGames.map((game, index) => card(game, index)).join("");
  homeGames.querySelectorAll(".game-image").forEach(container => attachImageLoadingState(container));
}

function toggleFavoriteGame(title) {
  const updatedFavorites = [...favoriteGameTitles];
  const favoriteIndex = updatedFavorites.indexOf(title);
  if (favoriteIndex === -1) {
    if (updatedFavorites.length >= maxFavoriteGames) return;
    updatedFavorites.push(title);
  } else {
    updatedFavorites.splice(favoriteIndex, 1);
  }

  localStorage.setItem(favoritesStorageKey, JSON.stringify(updatedFavorites));
  favoriteGameTitles = updatedFavorites;
  render(filteredGames);
  renderHome();
}

function setReducedMotion(enabled) {
  document.documentElement.classList.toggle("reduce-motion", enabled);
  localStorage.setItem("reduceMotion", String(enabled));
  if (enabled) stopSearchLightSimulation();
  else startSearchLightSimulation();
}

function setTheme(isDark) {
  const theme = isDark ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("theme", theme);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[char]));
}

function card(game, index, animationType = "") {
  const title = escapeHtml(game.title);
  const url = escapeHtml(game.url || "#");
  const isFavorite = favoriteGameTitles.includes(game.title);
  const favoriteLimitReached = !isFavorite && favoriteGameTitles.length >= maxFavoriteGames;
  const favoriteButtonLabel = isFavorite
    ? `Remove ${title} from favorites`
    : favoriteLimitReached
      ? `Maximum of ${maxFavoriteGames} favorites reached`
      : `Add ${title} to favorites`;
  const favoriteButtonTitle = isFavorite
    ? "Remove from favorites"
    : favoriteLimitReached
      ? `Maximum of ${maxFavoriteGames} favorites reached`
      : "Add to favorites";
  const delay = animationType === "page"
    ? Math.min((index % gamesPerPage) * 16, 192)
    : Math.min(index * 45, 540);
  const animation = animationType
    ? ` class="game-image game-image--${animationType}" style="--pop-delay: ${delay}ms"`
    : ` class="game-image"`;

  const image = game.image
    ? `<img src="${escapeHtml(game.image)}" alt="" loading="lazy"><svg viewBox="0 0 16 16" class="windows-loading-spinner" aria-hidden="true"><circle r="7" cy="8" cx="8"></circle></svg>`
    : `<div class="placeholder-art" aria-hidden="true">${["🎮", "🕹️", "👾", "🚀"][index % 4]}</div>`;

  return `
    <div class="game-card-wrap">
      <a class="game-card" href="${url}" data-game-url="${url}" data-game-title="${title}" aria-label="Play ${title}">
        <div${animation}>${image}</div>
        <h2 class="game-title">${title}</h2>
      </a>
      <button class="favorite-toggle${isFavorite ? " is-favorite" : ""}" type="button" data-favorite-title="${title}" aria-label="${favoriteButtonLabel}" aria-pressed="${isFavorite}" title="${favoriteButtonTitle}"${favoriteLimitReached ? " disabled" : ""}>
        <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="m12 2.8 2.84 5.75 6.35.92-4.6 4.48 1.09 6.32L12 17.29l-5.68 2.98 1.09-6.32-4.6-4.48 6.35-.92L12 2.8Z"/></svg>
      </button>
    </div>
  `;
}

function updatePagination(pageCount) {
  pagination.hidden = filteredGames.length <= gamesPerPage;
  previousPage.disabled = currentPage === 1;
  nextPage.disabled = currentPage === pageCount;
  pageCountLabel.textContent = `of ${pageCount}`;
  pageInput.max = String(pageCount);
  pageInput.value = String(currentPage);

  const visiblePages = new Set([1, pageCount]);
  for (let page = currentPage - 1; page <= currentPage + 1; page += 1) {
    if (page > 0 && page <= pageCount) visiblePages.add(page);
  }

  let previousVisiblePage = 0;
  pageNumbers.innerHTML = [...visiblePages].sort((first, second) => first - second)
    .map(page => {
      const gap = page - previousVisiblePage > 1 ? `<span class="page-ellipsis" aria-hidden="true">...</span>` : "";
      const current = page === currentPage;
      previousVisiblePage = page;
      return `${gap}<button class="page-number${current ? " is-current" : ""}" type="button" data-page="${page}"${current ? ` aria-current="page"` : ""}>${page}</button>`;
    }).join("");
}

function render(list, animationType = "") {
  filteredGames = list;
  const pageCount = Math.max(1, Math.ceil(list.length / gamesPerPage));
  currentPage = Math.min(currentPage, pageCount);
  const start = (currentPage - 1) * gamesPerPage;
  grid.innerHTML = list.slice(start, start + gamesPerPage)
    .map((game, index) => card(game, start + index, animationType)).join("");
  grid.querySelectorAll(".game-image").forEach(container => attachImageLoadingState(container));
  emptyState.hidden = list.length !== 0;
  updatePagination(pageCount);
}

function normalizeSearchText(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function searchEditDistance(first, second) {
  const previousPrevious = [];
  const previous = Array(second.length + 1);
  const current = Array(second.length + 1);

  for (let index = 0; index <= second.length; index++) previous[index] = index;

  for (let firstIndex = 1; firstIndex <= first.length; firstIndex++) {
    current[0] = firstIndex;
    for (let secondIndex = 1; secondIndex <= second.length; secondIndex++) {
      const substitutionCost = first[firstIndex - 1] === second[secondIndex - 1] ? 0 : 1;
      current[secondIndex] = Math.min(
        current[secondIndex - 1] + 1,
        previous[secondIndex] + 1,
        previous[secondIndex - 1] + substitutionCost
      );
      if (
        firstIndex > 1 &&
        secondIndex > 1 &&
        first[firstIndex - 1] === second[secondIndex - 2] &&
        first[firstIndex - 2] === second[secondIndex - 1]
      ) {
        current[secondIndex] = Math.min(
          current[secondIndex],
          previousPrevious[secondIndex - 2] + 1
        );
      }
    }
    previousPrevious.splice(0, previousPrevious.length, ...previous);
    previous.splice(0, previous.length, ...current);
  }

  return previous[second.length];
}

function fuzzySearchLimit(length) {
  if (length <= 2) return 0;
  if (length <= 7) return 1;
  if (length <= 11) return 2;
  return 3;
}

function getSearchScore(title, rawQuery) {
  const normalizedTitle = normalizeSearchText(title);
  const normalizedQuery = normalizeSearchText(rawQuery);
  if (!normalizedQuery) return 100;

  if (normalizedTitle === normalizedQuery) return 100;
  if (normalizedTitle.includes(normalizedQuery)) return 90;

  const compactTitle = normalizedTitle.replace(/ /g, "");
  const compactQuery = normalizedQuery.replace(/ /g, "");
  if (compactTitle.includes(compactQuery)) return 85;

  const titleWords = normalizedTitle.split(" ");
  const queryWords = normalizedQuery.split(" ");
  let totalDistance = 0;

  for (const queryWord of queryWords) {
    let bestMatch = null;
    for (const titleWord of titleWords) {
      if (titleWord === queryWord) {
        bestMatch = 0;
        break;
      }

      if (
        (queryWord.length >= 2 && titleWord.startsWith(queryWord)) ||
        (titleWord.length >= 2 && queryWord.startsWith(titleWord))
      ) {
        bestMatch = 0;
        break;
      }

      const titleSingular = titleWord.endsWith("ies")
        ? `${titleWord.slice(0, -3)}y`
        : titleWord;
      const querySingular = queryWord.endsWith("ies")
        ? `${queryWord.slice(0, -3)}y`
        : queryWord;
      if (titleSingular === querySingular || titleSingular === queryWord || titleWord === querySingular) {
        bestMatch = 0;
        break;
      }

      const distance = searchEditDistance(queryWord, titleWord);
      if (distance <= fuzzySearchLimit(Math.max(queryWord.length, titleWord.length))) {
        bestMatch = bestMatch === null ? distance : Math.min(bestMatch, distance);
      }
    }
    if (bestMatch === null) return -1;
    totalDistance += bestMatch;
  }

  if (totalDistance === 0) return 80;

  const fullDistance = searchEditDistance(compactQuery, compactTitle);
  const fullLimit = fuzzySearchLimit(Math.max(compactQuery.length, compactTitle.length));
  if (fullDistance <= fullLimit) {
    return Math.max(50, 75 - totalDistance * 5);
  }

  return 55 - totalDistance * 5;
}

function filterGames() {
  const query = normalizeSearchText(search.value);

  currentPage = 1;
  const matches = games
    .map(game => ({ game, score: getSearchScore(game.title, query) }))
    .filter(({ score }) => score >= 0)
    .sort((first, second) => second.score - first.score)
    .map(({ game }) => game);

  render(matches);
}

function goToPage(page) {
  const pageCount = Math.ceil(filteredGames.length / gamesPerPage);
  if (page < 1 || page > pageCount) return;

  currentPage = page;
  render(filteredGames, "page");
  window.scrollTo({
    top: 0,
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
  });
}

function closeDialog(dialog) {
  if (!dialog.open || dialog.dataset.closing === "true") return;

  dialog.dataset.closing = "true";
  dialog.classList.add("is-closing");

  const finishClosing = event => {
    if (event.target !== dialog || event.animationName !== "dialog-close") return;
    dialog.removeEventListener("animationend", finishClosing);
    dialog.classList.remove("is-closing");
    delete dialog.dataset.closing;
    dialog.close();
  };

  dialog.addEventListener("animationend", finishClosing);
}

function openGamePlayer(title, url) {
  gamePlayerTitle.textContent = title;
  gameFrame.title = `${title} game`;
  if (gameFrameLoader) gameFrameLoader.classList.remove("is-hidden");
  gamePlayer.classList.add("is-fullscreen");
  gamePlayer.showModal();
  gameFrame.src = url;
  syncFullscreenButton();
}

function closeGamePlayer() {
  if (!gamePlayer.open || gamePlayer.dataset.closing === "true") return;
  gamePlayer.classList.remove("is-fullscreen");
  closeDialog(gamePlayer);
}

function syncFullscreenButton() {
  const isFullscreen = document.fullscreenElement === gameFrame;
  const label = isFullscreen ? "Exit fullscreen" : "Enter fullscreen";
  gameFullscreen.setAttribute("aria-label", label);
  gameFullscreen.title = label;
}

function handleGameClick(event) {
  const target = event.target.closest("[data-game-url]");
  if (!target || event.button !== 0) return;

  const url = target.dataset.gameUrl;
  if (!url || url === "#") return;

  event.preventDefault();
  const title = target.dataset.gameTitle;
  if (title === "Nubbys Number Factory" && !disableWarnings.checked) {
    pendingWarnedGame = { title, url };
    gameWarningDialog.showModal();
    return;
  }
  openGamePlayer(title, url);
}

function handleFavoriteClick(event) {
  const button = event.target.closest("[data-favorite-title]");
  if (!button) return;

  event.preventDefault();
  event.stopPropagation();
  toggleFavoriteGame(button.dataset.favoriteTitle);
}

grid.addEventListener("click", handleGameClick, true);
homeGames.addEventListener("click", handleGameClick, true);
grid.addEventListener("click", handleFavoriteClick);
homeGames.addEventListener("click", handleFavoriteClick);
navigationTabs.forEach(tab => tab.addEventListener("click", () => showView(tab.dataset.view)));
let currentChangelogHash = "";

function getCookie(name) {
  const prefix = `${encodeURIComponent(name)}=`;
  const cookie = document.cookie.split("; ").find(value => value.startsWith(prefix));
  return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : null;
}

function setCookie(name, value) {
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`;
}

function hashChangelog(content) {
  let hash = 2166136261;
  for (let index = 0; index < content.length; index += 1) {
    hash ^= content.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function markChangelogSeen(hash = currentChangelogHash) {
  if (!hash) return;
  currentChangelogHash = hash;
  setCookie("lastSeenChangelog", hash);
  changelogUnreadDot.hidden = true;
  changelogOpen.removeAttribute("aria-label");
  hideUpdatePopup();
}

function showUpdatePopup() {
  updatePopup.hidden = false;
  updatePopup.classList.remove("is-hiding");
  updatePopup.classList.remove("is-visible");
  void updatePopup.offsetWidth;
  updatePopup.classList.add("is-visible");
  window.clearTimeout(showUpdatePopup.timeout);
  showUpdatePopup.timeout = window.setTimeout(() => {
    hideUpdatePopup();
  }, 4000);
}

function hideUpdatePopup() {
  if (updatePopup.hidden) return;
  window.clearTimeout(showUpdatePopup.timeout);
  updatePopup.classList.remove("is-visible");
  updatePopup.classList.add("is-hiding");
}

function isChromeBrowser() {
  const brands = navigator.userAgentData?.brands;
  if (brands) return brands.some(({ brand }) => brand === "Google Chrome");

  return /Chrome\//.test(navigator.userAgent)
    && !/(Edg|OPR|SamsungBrowser|Vivaldi|YaBrowser)\//.test(navigator.userAgent)
    && !navigator.brave;
}

function showBrowserWarning() {
  if (disableWarnings.checked || isChromeBrowser()) return;

  browserWarning.hidden = false;
  showBrowserWarning.frame = requestAnimationFrame(() => browserWarning.classList.add("is-visible"));
  showBrowserWarning.timeout = window.setTimeout(() => {
    browserWarning.classList.remove("is-visible");
    showBrowserWarning.hideTimeout = window.setTimeout(() => {
      browserWarning.hidden = true;
    }, 220);
  }, 5000);
}

function hideBrowserWarning() {
  window.cancelAnimationFrame(showBrowserWarning.frame);
  window.clearTimeout(showBrowserWarning.timeout);
  window.clearTimeout(showBrowserWarning.hideTimeout);
  browserWarning.classList.remove("is-visible");
  showBrowserWarning.hideTimeout = window.setTimeout(() => {
    browserWarning.hidden = true;
  }, 220);
}

updatePopup.addEventListener("animationend", event => {
  if (event.animationName === "update-popup-out") {
    updatePopup.hidden = true;
    updatePopup.classList.remove("is-hiding");
  }
});

async function checkChangelogUpdate() {
  try {
    const response = await fetch("changelog.txt", { cache: "no-store" });
    if (!response.ok) throw new Error(`Request failed with status ${response.status}`);

    const content = await response.text();
    currentChangelogHash = hashChangelog(content);
    const lastSeenHash = getCookie("lastSeenChangelog");

    if (!lastSeenHash) {
      setCookie("lastSeenChangelog", currentChangelogHash);
      return;
    }

    if (lastSeenHash !== currentChangelogHash) {
      changelogUnreadDot.hidden = false;
      changelogOpen.setAttribute("aria-label", "Changelog updated");
      showUpdatePopup();
    }
  } catch (error) {
    console.error("Unable to check changelog updates.", error);
  }
}

changelogOpen.addEventListener("click", async () => {
  changelogDialog.showModal();
  changelogStatus.textContent = "Loading changelog...";
  changelogContent.textContent = "";

  try {
    const response = await fetch("changelog.txt", { cache: "no-store" });
    if (!response.ok) throw new Error(`Request failed with status ${response.status}`);

    const content = await response.text();
    markChangelogSeen(hashChangelog(content));
    changelogContent.textContent = content;
    changelogStatus.textContent = content.trim() ? "" : "No updates yet.";
  } catch (error) {
    changelogStatus.textContent = "Unable to load changelog.txt. Make sure the file is available.";
    console.error("Unable to load changelog.txt.", error);
  }
});
changelogClose.addEventListener("click", () => changelogDialog.close());
changelogDialog.addEventListener("click", event => {
  if (event.target === changelogDialog) changelogDialog.close();
});
gameWarningContinue.addEventListener("click", () => {
  const game = pendingWarnedGame;
  pendingWarnedGame = null;
  gameWarningDialog.close();
  if (game) openGamePlayer(game.title, game.url);
});
gameWarningCancel.addEventListener("click", () => {
  pendingWarnedGame = null;
  gameWarningDialog.close();
});
gameWarningDialog.addEventListener("click", event => {
  if (event.target === gameWarningDialog) {
    pendingWarnedGame = null;
    gameWarningDialog.close();
  }
});
gameWarningDialog.addEventListener("cancel", () => {
  pendingWarnedGame = null;
});
darkMode.checked = localStorage.getItem("theme") !== "light";
document.documentElement.dataset.theme = darkMode.checked ? "dark" : "light";
darkMode.addEventListener("change", () => setTheme(darkMode.checked));
holidayTheming.checked = localStorage.getItem("holidayTheming") !== "false";
holidayTheming.addEventListener("change", () => {
  localStorage.setItem("holidayTheming", String(holidayTheming.checked));
  updateLocalClock();
});
reduceMotion.checked = localStorage.getItem("reduceMotion") === "true";
document.documentElement.classList.toggle("reduce-motion", reduceMotion.checked);
reduceMotion.addEventListener("change", () => setReducedMotion(reduceMotion.checked));
clockEnabled.checked = localStorage.getItem("clockEnabled") !== "false";
militaryTime.checked = localStorage.getItem("militaryTime") === "true";
batteryEnabled.checked = localStorage.getItem("batteryEnabled") !== "false";
disableWarnings.checked = localStorage.getItem("disableBrowserWarning") === "true";
clockEnabled.addEventListener("change", () => setClockPreference(clockEnabled.checked));
militaryTime.addEventListener("change", () => setMilitaryTimePreference(militaryTime.checked));
batteryEnabled.addEventListener("change", () => setBatteryPreference(batteryEnabled.checked));
disableWarnings.addEventListener("change", () => {
  localStorage.setItem("disableBrowserWarning", String(disableWarnings.checked));
  if (disableWarnings.checked) hideBrowserWarning();
});
syncStatusToggles();
gamePlayerClose.addEventListener("click", () => closeGamePlayer());
gameOpenNewTab.addEventListener("click", () => {
  window.open(gameFrame.src, "_blank", "noopener,noreferrer");
});
gamePlayer.addEventListener("click", event => {
  if (event.target === gamePlayer) closeGamePlayer();
});
gamePlayer.addEventListener("cancel", event => {
  event.preventDefault();
  if (document.fullscreenElement === gameFrame) {
    document.exitFullscreen().catch(error => {
      console.error("Unable to exit fullscreen.", error);
    });
    return;
  }
  closeGamePlayer();
});
gamePlayer.addEventListener("close", () => {
  gameFrame.src = "about:blank";
  if (gameFrameLoader) gameFrameLoader.classList.add("is-hidden");
  syncFullscreenButton();
});
gameFrame.addEventListener("load", () => {
  if (gameFrameLoader) gameFrameLoader.classList.add("is-hidden");
});
gameFrame.addEventListener("error", () => {
  if (gameFrameLoader) gameFrameLoader.classList.add("is-hidden");
});
gameFullscreen.addEventListener("click", async () => {
  if (document.fullscreenElement === gameFrame) {
    try {
      await document.exitFullscreen();
    } catch (error) {
      console.error("Unable to exit fullscreen.", error);
    }
    return;
  }

  try {
    if (typeof gameFrame.requestFullscreen !== "function") throw new Error("Fullscreen API is unavailable");
    await gameFrame.requestFullscreen();
  } catch (error) {
    console.error("Unable to enter fullscreen.", error);
  }
});
document.addEventListener("fullscreenchange", syncFullscreenButton);

search.addEventListener("input", filterGames);
if (searchToolbar && searchLightBulbs.length) {
  let lastPointerX = null;

  function findNearbySearchLight(clientX, clientY) {
    let nearestState = null;
    let nearestDistance = 32;

    searchLightStates.forEach(state => {
      const bulb = state.bulb.querySelector("i");
      if (!bulb) return;

      const bounds = bulb.getBoundingClientRect();
      const distanceX = Math.max(bounds.left - clientX, 0, clientX - bounds.right);
      const distanceY = Math.max(bounds.top - clientY, 0, clientY - bounds.bottom);
      const distance = Math.hypot(distanceX, distanceY);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestState = state;
      }
    });

    return nearestState
      ? { state: nearestState, influence: 1 - nearestDistance / 32 }
      : null;
  }

  function nudgeSearchLight(state, pointerDelta, influence) {
    const angle = state.angle - pointerDelta * .018 * influence;
    state.angle = Math.max(-1.05, Math.min(1.05, angle));
    const velocity = state.velocity - pointerDelta * .09 * influence;
    state.velocity = Math.max(-5, Math.min(5, velocity));
    state.bulb.style.setProperty("--swing-angle", `${state.angle}rad`);
    startSearchLightSimulation();
  }

  document.addEventListener("pointermove", event => {
    const pointerMovement = lastPointerX === null
      ? event.movementX
      : event.clientX - lastPointerX;
    lastPointerX = event.clientX;

    if ((event.pointerType === "touch" && event.buttons === 0)
      || !canAnimateSearchLights()
      || !Number.isFinite(pointerMovement)
      || pointerMovement === 0) return;

    const nearbyLight = findNearbySearchLight(event.clientX, event.clientY);
    if (!nearbyLight) return;

    const pointerDelta = Math.max(-36, Math.min(36, pointerMovement));
    nudgeSearchLight(nearbyLight.state, pointerDelta, nearbyLight.influence);
  });

  document.addEventListener("pointerdown", event => {
    if (!canAnimateSearchLights()) return;

    const nearbyLight = findNearbySearchLight(event.clientX, event.clientY);
    if (!nearbyLight) return;

    lastPointerX = event.clientX;
    const tapDirection = nearbyLight.state.angle > 0 ? 1 : -1;
    nudgeSearchLight(nearbyLight.state, tapDirection * 12, nearbyLight.influence);
  });
}
reducedMotionPreference.addEventListener("change", event => {
  if (event.matches) stopSearchLightSimulation();
  else startSearchLightSimulation();
});
previousPage.addEventListener("click", () => goToPage(currentPage - 1));
nextPage.addEventListener("click", () => goToPage(currentPage + 1));
pageNumbers.addEventListener("click", event => {
  const button = event.target.closest("[data-page]");
  if (button) goToPage(Number(button.dataset.page));
});
pageInput.addEventListener("keydown", event => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  if (!pageInput.reportValidity()) return;
  goToPage(Number(pageInput.value));
});
updateLocalClock();
initializeSnowfall();
updateBatteryStatus();
setInterval(updateLocalClock, 1000);
render(games, "pop");
renderHome();
showBrowserWarning();
checkChangelogUpdate();

