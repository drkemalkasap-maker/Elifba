const ElifBaModule = (() => {
  const STORAGE_KEY = 'elifba_learned_ids';
  const QUIZ_KEY = 'elifba_quiz_score';

  let learnedIds = new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'));
  let selectedHareke = ELIFBA_HAREKELER[0];
  let activeLetter = null;
  let quizState = JSON.parse(localStorage.getItem(QUIZ_KEY) || '{"correct":0,"total":0}');
  let currentQuizLetter = null;

  function saveLearned() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...learnedIds]));
  }

  function saveQuiz() {
    localStorage.setItem(QUIZ_KEY, JSON.stringify(quizState));
  }

  let letterAudio = null;

  function playLetterAudio(letterId) {
    if (!letterId) return;
    if (!letterAudio) {
      letterAudio = new Audio();
    }
    letterAudio.pause();
    letterAudio.src = `./audio/letters/${letterId}.mp3?v=1.0.5`;
    letterAudio.currentTime = 0;
    letterAudio.play().catch(() => {});
  }

  function speakArabic(text, fallbackLetterId = null) {
    if ('speechSynthesis' in window) {
      const voices = window.speechSynthesis.getVoices();
      const arabicVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('ar'));
      if (arabicVoice) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.voice = arabicVoice;
        utter.lang = arabicVoice.lang;
        utter.rate = 0.85;
        window.speechSynthesis.speak(utter);
        return;
      }
    }
    if (fallbackLetterId) {
      playLetterAudio(fallbackLetterId);
    }
  }

  function updateProgress() {
    const count = learnedIds.size;
    const total = ELIFBA_LETTERS.length;
    const pct = Math.round((count / total) * 100);
    document.getElementById('elifbaProgressText').textContent = `${count} / ${total} harf öğrenildi`;
    document.getElementById('elifbaProgressFill').style.width = `${pct}%`;
  }

  function renderLetters() {
    const grid = document.getElementById('lettersGrid');
    grid.innerHTML = '';

    ELIFBA_LETTERS.forEach((item) => {
      const isLearned = learnedIds.has(item.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `letter-card card${isLearned ? ' learned' : ''}`;
      card.innerHTML = `
        ${isLearned ? '<span class="learned-badge" title="Öğrenildi">✓</span>' : ''}
        <span class="letter-arabic arabic-text">${item.char}</span>
        <span class="letter-name">${item.name}</span>
      `;
      card.addEventListener('click', () => openLetterModal(item));
      grid.appendChild(card);
    });

    updateProgress();
  }

  function openLetterModal(item) {
    activeLetter = item;
    document.getElementById('modalArabic').textContent = item.char;
    document.getElementById('modalLetterName').textContent = item.name;
    document.getElementById('modalPronunciation').textContent = item.tip;
    document.getElementById('formIsolated').textContent = item.forms.isolated;
    document.getElementById('formInitial').textContent = item.forms.initial;
    document.getElementById('formMedial').textContent = item.forms.medial;
    document.getElementById('formFinal').textContent = item.forms.final;

    updateLearnedButton();
    document.getElementById('letterModal').classList.remove('hidden');
  }

  function closeLetterModal() {
    document.getElementById('letterModal').classList.add('hidden');
  }

  function updateLearnedButton() {
    if (!activeLetter) return;
    const btn = document.getElementById('toggleLearnedBtn');
    const isLearned = learnedIds.has(activeLetter.id);
    btn.textContent = isLearned ? '✓ Öğrenildi (Kaldır)' : '✓ Öğrendim Olarak İşaretle';
    btn.classList.toggle('btn-primary', isLearned);
    btn.classList.toggle('btn-outline', !isLearned);
  }

  function renderHarekeler() {
    const btnContainer = document.getElementById('harekeButtons');
    btnContainer.innerHTML = '';

    ELIFBA_HAREKELER.forEach((h) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn btn-sm ${h.id === selectedHareke.id ? 'btn-primary' : 'btn-outline'}`;
      btn.textContent = h.label;
      btn.addEventListener('click', () => {
        selectedHareke = h;
        renderHarekeler();
      });
      btnContainer.appendChild(btn);
    });

    const grid = document.getElementById('harekeGrid');
    grid.innerHTML = '';
    ELIFBA_LETTERS.forEach((item) => {
      const combined = item.char + selectedHareke.mark;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'letter-card card';
      card.innerHTML = `
        <span class="letter-arabic arabic-text">${combined}</span>
        <span class="letter-name">${item.name}</span>
      `;
      card.addEventListener('click', () => speakArabic(combined, item.id));
      grid.appendChild(card);
    });
  }

  function updateQuizBadge() {
    document.getElementById('quizScoreBadge').textContent = `Doğru: ${quizState.correct} / ${quizState.total}`;
  }

  function generateQuizQuestion() {
    const feedback = document.getElementById('quizFeedback');
    feedback.textContent = '';
    feedback.className = 'quiz-feedback';

    const target = ELIFBA_LETTERS[Math.floor(Math.random() * ELIFBA_LETTERS.length)];
    currentQuizLetter = target;

    const options = [target];
    while (options.length < 4) {
      const candidate = ELIFBA_LETTERS[Math.floor(Math.random() * ELIFBA_LETTERS.length)];
      if (!options.some((o) => o.id === candidate.id)) {
        options.push(candidate);
      }
    }
    options.sort(() => Math.random() - 0.5);

    document.getElementById('quizArabic').textContent = target.char;
    const optionsEl = document.getElementById('quizOptions');
    optionsEl.innerHTML = '';

    options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-outline quiz-option';
      btn.textContent = opt.name;
      btn.addEventListener('click', () => handleQuizAnswer(opt, btn, optionsEl));
      optionsEl.appendChild(btn);
    });

    updateQuizBadge();
  }

  function handleQuizAnswer(selected, btn, optionsEl) {
    const buttons = optionsEl.querySelectorAll('button');
    buttons.forEach((b) => (b.disabled = true));

    const feedback = document.getElementById('quizFeedback');
    quizState.total += 1;

    if (selected.id === currentQuizLetter.id) {
      quizState.correct += 1;
      btn.classList.add('correct');
      feedback.textContent = `Tebrikler! Bu harf ${currentQuizLetter.name}.`;
      feedback.classList.add('success');
      playLetterAudio(currentQuizLetter.id);
    } else {
      btn.classList.add('wrong');
      feedback.textContent = `Yanlış. Doğru cevap: ${currentQuizLetter.name}.`;
      feedback.classList.add('error');
    }

    saveQuiz();
    updateQuizBadge();
  }

  function resetProgress() {
    learnedIds.clear();
    quizState = { correct: 0, total: 0 };
    saveLearned();
    saveQuiz();
    renderLetters();
    generateQuizQuestion();
  }

  function init() {
    renderLetters();
    renderHarekeler();
    generateQuizQuestion();

    // Alt sekmeler
    document.querySelectorAll('.sub-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.sub-tab').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.subtab-panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(`subtab-${btn.dataset.subtab}`).classList.add('active');
      });
    });

    // Modal olayları
    document.getElementById('closeModalBtn').addEventListener('click', closeLetterModal);
    document.getElementById('modalBackdrop').addEventListener('click', closeLetterModal);
    document.getElementById('speakLetterBtn').addEventListener('click', () => {
      if (activeLetter) playLetterAudio(activeLetter.id);
    });
    document.getElementById('toggleLearnedBtn').addEventListener('click', () => {
      if (!activeLetter) return;
      if (learnedIds.has(activeLetter.id)) {
        learnedIds.delete(activeLetter.id);
      } else {
        learnedIds.add(activeLetter.id);
      }
      saveLearned();
      updateLearnedButton();
      renderLetters();
    });

    document.getElementById('nextQuizBtn').addEventListener('click', generateQuizQuestion);
  }

  return { init, resetProgress };
})();
