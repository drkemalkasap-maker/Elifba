const KuranModule = (() => {
  const TOTAL_PAGES = 604;
  const LAST_PAGE_KEY = 'kuran_last_page';
  const BOOKMARK_PAGE_KEY = 'kuran_bookmark_page';
  const FONT_SIZE_KEY = 'kuran_arabic_font_size';

  let currentPage = Math.min(TOTAL_PAGES, Math.max(1, parseInt(localStorage.getItem(LAST_PAGE_KEY) || '1', 10) || 1));
  let showMeal = true;
  let arabicFontSize = parseFloat(localStorage.getItem(FONT_SIZE_KEY) || '2.0');
  let currentAyahs = [];
  let currentAudioIndex = -1;
  const pageCache = new Map();

  const audioEl = () => document.getElementById('quranAudio');
  const audioBar = () => document.getElementById('audioBar');

  function getBookmarkPage() {
    const val = parseInt(localStorage.getItem(BOOKMARK_PAGE_KEY) || '0', 10);
    return val >= 1 && val <= TOTAL_PAGES ? val : null;
  }

  function updateBookmarkUI() {
    const saved = getBookmarkPage();
    const saveBtn = document.getElementById('bookmarkPageBtn');
    const goBtn = document.getElementById('goBookmarkBtn');

    if (saveBtn) {
      const isCurrent = saved === currentPage;
      saveBtn.classList.toggle('btn-primary', isCurrent);
      saveBtn.classList.toggle('btn-outline', !isCurrent);
      saveBtn.textContent = isCurrent ? '📌 Kayıtlı' : '📌';
    }

    if (goBtn) {
      if (saved && saved !== currentPage) {
        goBtn.textContent = `📌 ${saved}. Sayfa`;
        goBtn.classList.remove('hidden');
      } else {
        goBtn.classList.add('hidden');
      }
    }
  }

  function updatePageButtons() {
    document.getElementById('pageInput').value = currentPage;
    const prevDisabled = currentPage <= 1;
    const nextDisabled = currentPage >= TOTAL_PAGES;
    document.getElementById('prevPageBtn').disabled = prevDisabled;
    document.getElementById('prevPageBottomBtn').disabled = prevDisabled;
    document.getElementById('nextPageBtn').disabled = nextDisabled;
    document.getElementById('nextPageBottomBtn').disabled = nextDisabled;
    updateBookmarkUI();
  }

  async function fetchPageData(pageNumber) {
    if (pageCache.has(pageNumber)) {
      return pageCache.get(pageNumber);
    }

    const base = `https://api.alquran.cloud/v1/page/${pageNumber}`;
    const [arRes, trRes, audioRes] = await Promise.all([
      fetch(`${base}/quran-uthmani`),
      fetch(`${base}/tr.diyanet`),
      fetch(`${base}/ar.alafasy`)
    ]);

    if (!arRes.ok || !trRes.ok || !audioRes.ok) {
      throw new Error('Sayfa alınamadı');
    }

    const [arJson, trJson, audioJson] = await Promise.all([
      arRes.json(),
      trRes.json(),
      audioRes.json()
    ]);

    const arAyahs = arJson.data.ayahs || [];
    const trAyahs = trJson.data.ayahs || [];
    const audioAyahs = audioJson.data.ayahs || [];

    const ayahs = arAyahs.map((a, idx) => ({
      numberInSurah: a.numberInSurah,
      surahNumber: a.surah.number,
      surahName: a.surah.englishName,
      surahArabic: a.surah.name,
      juz: a.juz,
      arabic: a.text,
      tr: trAyahs[idx] ? trAyahs[idx].text : '',
      audio: audioAyahs[idx] ? audioAyahs[idx].audio : ''
    }));

    pageCache.set(pageNumber, ayahs);
    return ayahs;
  }

  async function loadPage(pageNumber, scrollToTop = true) {
    const target = Math.min(TOTAL_PAGES, Math.max(1, parseInt(pageNumber, 10) || 1));
    currentPage = target;
    localStorage.setItem(LAST_PAGE_KEY, String(currentPage));
    updatePageButtons();

    const status = document.getElementById('readerStatus');
    const container = document.getElementById('ayahsContainer');
    const footerNav = document.getElementById('pageFooterNav');
    const metaEl = document.getElementById('pageMeta');

    container.innerHTML = '';
    footerNav.classList.add('hidden');
    metaEl.textContent = '';
    status.textContent = `${currentPage}. sayfa yükleniyor...`;

    try {
      currentAyahs = await fetchPageData(currentPage);
      status.textContent = '';

      if (currentAyahs.length) {
        const juz = currentAyahs[0].juz;
        const surahNames = [...new Set(currentAyahs.map((a) => a.surahName))].join(' • ');
        metaEl.textContent = `${currentPage}. Sayfa • Cüz ${juz} • ${surahNames}`;
      }

      renderAyahs();
      footerNav.classList.remove('hidden');
      if (scrollToTop) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch {
      status.innerHTML = `${currentPage}. sayfa yüklenemedi. İnternet bağlantını kontrol et. <button id="retryPageBtn" class="btn btn-sm btn-outline" type="button">Tekrar Dene</button>`;
      const btn = document.getElementById('retryPageBtn');
      if (btn) btn.addEventListener('click', () => loadPage(currentPage, false));
    }
  }

  function renderAyahs() {
    const container = document.getElementById('ayahsContainer');
    container.innerHTML = '';
    let lastSurahNumber = null;

    currentAyahs.forEach((ayah, idx) => {
      if (ayah.surahNumber !== lastSurahNumber) {
        lastSurahNumber = ayah.surahNumber;
        if (ayah.numberInSurah === 1 || idx === 0) {
          const divider = document.createElement('div');
          divider.className = 'surah-divider card';
          divider.innerHTML = `
            <strong>${ayah.surahNumber}. ${ayah.surahName}</strong>
            <span class="arabic-text surah-arabic">${ayah.surahArabic}</span>
          `;
          container.appendChild(divider);
        }
      }

      const card = document.createElement('article');
      card.className = 'card ayah-card';
      card.innerHTML = `
        <div class="ayah-top">
          <span class="badge">${ayah.surahNumber}:${ayah.numberInSurah}</span>
          <button class="btn btn-sm btn-outline play-ayah-btn" type="button" data-index="${idx}">▶ Dinle</button>
        </div>
        <p class="ayah-arabic arabic-text" style="font-size: ${arabicFontSize}rem">${ayah.arabic}</p>
        <p class="ayah-tr${showMeal ? '' : ' hidden'}">${ayah.tr}</p>
      `;

      card.querySelector('.play-ayah-btn').addEventListener('click', () => playAyah(idx));
      container.appendChild(card);
    });
  }

  function playAyah(index) {
    const ayah = currentAyahs[index];
    if (!ayah || !ayah.audio) return;

    currentAudioIndex = index;
    const player = audioEl();
    player.src = ayah.audio;
    player.play().catch(() => {});

    document.getElementById('audioBarLabel').textContent = `Sayfa ${currentPage} • ${ayah.surahName} ${ayah.numberInSurah}. Ayet`;
    audioBar().classList.remove('hidden');
  }

  function updateArabicFontSize(delta) {
    arabicFontSize = Math.min(3.2, Math.max(1.4, +(arabicFontSize + delta).toFixed(1)));
    localStorage.setItem(FONT_SIZE_KEY, String(arabicFontSize));
    document.querySelectorAll('.ayah-arabic').forEach((el) => {
      el.style.fontSize = `${arabicFontSize}rem`;
    });
  }

  function init() {
    const pageInput = document.getElementById('pageInput');
    const goToInputPage = () => loadPage(pageInput.value);

    document.getElementById('goPageBtn').addEventListener('click', goToInputPage);
    pageInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') goToInputPage();
    });

    document.getElementById('prevPageBtn').addEventListener('click', () => loadPage(currentPage - 1));
    document.getElementById('nextPageBtn').addEventListener('click', () => loadPage(currentPage + 1));
    document.getElementById('prevPageBottomBtn').addEventListener('click', () => loadPage(currentPage - 1));
    document.getElementById('nextPageBottomBtn').addEventListener('click', () => loadPage(currentPage + 1));

    document.getElementById('bookmarkPageBtn').addEventListener('click', () => {
      localStorage.setItem(BOOKMARK_PAGE_KEY, String(currentPage));
      updateBookmarkUI();
    });

    document.getElementById('goBookmarkBtn').addEventListener('click', () => {
      const saved = getBookmarkPage();
      if (saved) loadPage(saved);
    });

    document.getElementById('toggleMealBtn').addEventListener('click', (e) => {
      showMeal = !showMeal;
      e.target.textContent = `Meal: ${showMeal ? 'Açık' : 'Kapalı'}`;
      document.querySelectorAll('.ayah-tr').forEach((el) => {
        el.classList.toggle('hidden', !showMeal);
      });
    });

    document.getElementById('fontUpBtn').addEventListener('click', () => updateArabicFontSize(0.2));
    document.getElementById('fontDownBtn').addEventListener('click', () => updateArabicFontSize(-0.2));

    audioEl().addEventListener('ended', () => {
      if (currentAudioIndex >= 0 && currentAudioIndex + 1 < currentAyahs.length) {
        playAyah(currentAudioIndex + 1);
      }
    });

    document.getElementById('closeAudioBarBtn').addEventListener('click', () => {
      audioEl().pause();
      audioBar().classList.add('hidden');
    });

    loadPage(currentPage, false);
  }

  return { init };
})();
