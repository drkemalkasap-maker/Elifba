const KuranModule = (() => {
  const SURAH_CACHE_KEY = 'kuran_surahs_cache';
  const BOOKMARK_KEY = 'kuran_bookmark';
  const FONT_SIZE_KEY = 'kuran_arabic_font_size';

  let surahs = [];
  let showMeal = true;
  let arabicFontSize = parseFloat(localStorage.getItem(FONT_SIZE_KEY) || '2.0');
  let currentAyahs = [];
  let currentSurahMeta = null;
  let currentAudioIndex = -1;

  const audioEl = () => document.getElementById('quranAudio');
  const audioBar = () => document.getElementById('audioBar');

  function getBookmark() {
    try {
      return JSON.parse(localStorage.getItem(BOOKMARK_KEY) || 'null');
    } catch {
      return null;
    }
  }

  function saveBookmark(surahNumber, surahName, ayahNumber) {
    const data = { surahNumber, surahName, ayahNumber };
    localStorage.setItem(BOOKMARK_KEY, JSON.stringify(data));
    renderBookmarkBanner();
  }

  function renderBookmarkBanner() {
    const bm = getBookmark();
    const banner = document.getElementById('bookmarkBanner');
    if (!bm) {
      banner.classList.add('hidden');
      return;
    }
    document.getElementById('bookmarkText').textContent = `${bm.surahName} Suresi, ${bm.ayahNumber}. Ayet`;
    banner.classList.remove('hidden');
  }

  async function loadSurahs() {
    const status = document.getElementById('surahListStatus');
    const cached = localStorage.getItem(SURAH_CACHE_KEY);

    if (cached) {
      try {
        surahs = JSON.parse(cached);
        renderSurahList(surahs);
        return;
      } catch {
        localStorage.removeItem(SURAH_CACHE_KEY);
      }
    }

    status.textContent = 'Sure listesi yükleniyor...';
    try {
      const res = await fetch('https://api.alquran.cloud/v1/surah');
      if (!res.ok) throw new Error('Ağ hatası');
      const json = await res.json();
      surahs = json.data || [];
      localStorage.setItem(SURAH_CACHE_KEY, JSON.stringify(surahs));
      status.textContent = '';
      renderSurahList(surahs);
    } catch {
      status.innerHTML = 'Sure listesi yüklenemedi. İnternet bağlantını kontrol edip tekrar dene. <button id="retrySurahsBtn" class="btn btn-sm btn-outline" type="button">Tekrar Dene</button>';
      const retryBtn = document.getElementById('retrySurahsBtn');
      if (retryBtn) retryBtn.addEventListener('click', loadSurahs);
    }
  }

  function renderSurahList(list) {
    const grid = document.getElementById('surahGrid');
    grid.innerHTML = '';

    if (!list.length) {
      grid.innerHTML = '<p class="muted">Aramana uygun sure bulunamadı.</p>';
      return;
    }

    list.forEach((s) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'surah-card card';
      card.innerHTML = `
        <div class="surah-num">${s.number}</div>
        <div class="surah-info">
          <strong>${s.englishName}</strong>
          <span class="muted">${s.numberOfAyahs} Ayet • ${s.revelationType === 'Meccan' ? 'Mekki' : 'Medeni'}</span>
        </div>
        <div class="surah-arabic arabic-text">${s.name}</div>
      `;
      card.addEventListener('click', () => openSurah(s.number));
      grid.appendChild(card);
    });
  }

  async function openSurah(surahNumber, targetAyah = null) {
    document.getElementById('surahListView').classList.add('hidden');
    document.getElementById('surahReaderView').classList.remove('hidden');

    const status = document.getElementById('readerStatus');
    const container = document.getElementById('ayahsContainer');
    container.innerHTML = '';
    status.textContent = 'Sure yükleniyor...';

    try {
      const res = await fetch(`https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,tr.diyanet,ar.alafasy`);
      if (!res.ok) throw new Error('Sure alınamadı');
      const json = await res.json();
      const [arabicEd, trEd, audioEd] = json.data;

      currentSurahMeta = {
        number: arabicEd.number,
        name: arabicEd.englishName,
        arabicName: arabicEd.name,
        ayahCount: arabicEd.numberOfAyahs
      };

      document.getElementById('readerSurahName').textContent = `${arabicEd.number}. ${arabicEd.englishName}`;
      document.getElementById('readerSurahMeta').textContent = `${arabicEd.name} • ${arabicEd.numberOfAyahs} Ayet`;

      currentAyahs = arabicEd.ayahs.map((a, idx) => ({
        numberInSurah: a.numberInSurah,
        arabic: a.text,
        tr: trEd.ayahs[idx] ? trEd.ayahs[idx].text : '',
        audio: audioEd.ayahs[idx] ? audioEd.ayahs[idx].audio : ''
      }));

      status.textContent = '';
      renderAyahs(targetAyah);
    } catch {
      status.innerHTML = 'Sure yüklenemedi. İnternet bağlantını kontrol et. <button id="retrySurahOpenBtn" class="btn btn-sm btn-outline" type="button">Tekrar Dene</button>';
      const btn = document.getElementById('retrySurahOpenBtn');
      if (btn) btn.addEventListener('click', () => openSurah(surahNumber, targetAyah));
    }
  }

  function renderAyahs(scrollToAyah = null) {
    const container = document.getElementById('ayahsContainer');
    container.innerHTML = '';
    const bm = getBookmark();

    currentAyahs.forEach((ayah, idx) => {
      const isBookmarked = bm && bm.surahNumber === currentSurahMeta.number && bm.ayahNumber === ayah.numberInSurah;
      const card = document.createElement('article');
      card.className = `card ayah-card${isBookmarked ? ' bookmarked' : ''}`;
      card.id = `ayah-${ayah.numberInSurah}`;

      card.innerHTML = `
        <div class="ayah-top">
          <span class="badge">${currentSurahMeta.number}:${ayah.numberInSurah}</span>
          <div class="ayah-actions">
            <button class="btn btn-sm btn-outline play-ayah-btn" type="button" data-index="${idx}">▶ Dinle</button>
            <button class="btn btn-sm ${isBookmarked ? 'btn-primary' : 'btn-outline'} bookmark-ayah-btn" type="button" data-ayah="${ayah.numberInSurah}">
              ${isBookmarked ? '📌 Kayıtlı' : '📌 Kaldığım Yer'}
            </button>
          </div>
        </div>
        <p class="ayah-arabic arabic-text" style="font-size: ${arabicFontSize}rem">${ayah.arabic}</p>
        <p class="ayah-tr${showMeal ? '' : ' hidden'}">${ayah.tr}</p>
      `;

      card.querySelector('.play-ayah-btn').addEventListener('click', () => playAyah(idx));
      card.querySelector('.bookmark-ayah-btn').addEventListener('click', () => {
        saveBookmark(currentSurahMeta.number, currentSurahMeta.name, ayah.numberInSurah);
        renderAyahs();
      });

      container.appendChild(card);
    });

    if (scrollToAyah) {
      const targetEl = document.getElementById(`ayah-${scrollToAyah}`);
      if (targetEl) targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function playAyah(index) {
    const ayah = currentAyahs[index];
    if (!ayah || !ayah.audio) return;

    currentAudioIndex = index;
    const player = audioEl();
    player.src = ayah.audio;
    player.play().catch(() => {});

    document.getElementById('audioBarLabel').textContent = `${currentSurahMeta.name} • ${ayah.numberInSurah}. Ayet`;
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
    renderBookmarkBanner();
    loadSurahs();

    document.getElementById('surahSearch').addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      const filtered = surahs.filter(
        (s) =>
          String(s.number) === q ||
          s.englishName.toLowerCase().includes(q) ||
          s.name.includes(q)
      );
      renderSurahList(filtered);
    });

    document.getElementById('backToSurahsBtn').addEventListener('click', () => {
      document.getElementById('surahReaderView').classList.add('hidden');
      document.getElementById('surahListView').classList.remove('hidden');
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

    document.getElementById('goToBookmarkBtn').addEventListener('click', () => {
      const bm = getBookmark();
      if (bm) openSurah(bm.surahNumber, bm.ayahNumber);
    });

    // Sonraki ayete otomatik geçiş
    audioEl().addEventListener('ended', () => {
      if (currentAudioIndex >= 0 && currentAudioIndex + 1 < currentAyahs.length) {
        playAyah(currentAudioIndex + 1);
      }
    });

    document.getElementById('closeAudioBarBtn').addEventListener('click', () => {
      audioEl().pause();
      audioBar().classList.add('hidden');
    });
  }

  return { init };
})();
