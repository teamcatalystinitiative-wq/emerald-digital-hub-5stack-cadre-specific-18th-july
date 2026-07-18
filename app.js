const APP_STATE = {
  session: null,
  mode: "subscriber",
  timerHandle: null,
  reviewVisible: false
};

const SCREEN_IDS = [
  "login-screen",
  "instructions-screen",
  "exam-screen",
  "result-screen",
  "status-screen"
];

const ELEMENTS = {
  projectTitle: document.getElementById("project-title"),
  creatorName: document.getElementById("creator-name"),
  creatorEmailLink: document.getElementById("creator-email-link"),
  globalStatusPill: document.getElementById("global-status-pill"),
  accessWindowText: document.getElementById("access-window-text"),
  selectedCourseContributor: document.getElementById("selected-course-contributor"),
  loginForm: document.getElementById("login-form"),
  candidateName: document.getElementById("candidate-name"),
  courseSelect: document.getElementById("course-select"),
  gradeLevelSelect: document.getElementById("grade-level-select"),
  passwordInput: document.getElementById("password-input"),
  loginMessage: document.getElementById("login-message"),
  backToLoginBtn: document.getElementById("back-to-login-btn"),
  startExamBtn: document.getElementById("start-exam-btn"),
  summaryCandidate: document.getElementById("summary-candidate"),
  summaryCourse: document.getElementById("summary-course"),
  summaryGradeLevel: document.getElementById("summary-grade-level"),
  summaryContributor: document.getElementById("summary-contributor"),
  summaryQuestionCount: document.getElementById("summary-question-count"),
  summaryDuration: document.getElementById("summary-duration"),
  examCandidate: document.getElementById("exam-candidate"),
  examCourse: document.getElementById("exam-course"),
  examGradeLevel: document.getElementById("exam-grade-level"),
  examContributor: document.getElementById("exam-contributor"),
  timerBox: document.getElementById("timer-box"),
  manualSubmitBtn: document.getElementById("manual-submit-btn"),
  paletteGrid: document.getElementById("palette-grid"),
  paletteProgress: document.getElementById("palette-progress"),
  questionCounter: document.getElementById("question-counter"),
  questionStatus: document.getElementById("question-status"),
  questionText: document.getElementById("question-text"),
  optionsForm: document.getElementById("options-form"),
  prevBtn: document.getElementById("prev-btn"),
  flagBtn: document.getElementById("flag-btn"),
  nextBtn: document.getElementById("next-btn"),
  resultCandidate: document.getElementById("result-candidate"),
  resultCourse: document.getElementById("result-course"),
  resultGradeLevel: document.getElementById("result-grade-level"),
  resultContributor: document.getElementById("result-contributor"),
  resultScore: document.getElementById("result-score"),
  resultPercentage: document.getElementById("result-percentage"),
  resultCorrect: document.getElementById("result-correct"),
  resultWrong: document.getElementById("result-wrong"),
  resultTimeUsed: document.getElementById("result-time-used"),
  resultMode: document.getElementById("result-mode"),
  resultRetakeMessage: document.getElementById("result-retake-message"),
  resultHomeBtn: document.getElementById("result-home-btn"),
  retakeBtn: document.getElementById("retake-btn"),
  reviewToggleBtn: document.getElementById("review-toggle-btn"),
  reviewPanel: document.getElementById("review-panel"),
  statusTitle: document.getElementById("status-title"),
  statusSubtitle: document.getElementById("status-subtitle"),
  statusMessage: document.getElementById("status-message"),
  statusHomeBtn: document.getElementById("status-home-btn")
};

function init() {
  hydrateBranding();
  populateSelectors();
  renderAccessWindow();
  bindEvents();
  restoreSession();
}

function hydrateBranding() {
  ELEMENTS.projectTitle.textContent = CBT_CONFIG.projectTitle;
  ELEMENTS.creatorName.textContent = CBT_CONFIG.creatorName;
  ELEMENTS.creatorEmailLink.textContent = CBT_CONFIG.creatorEmail;
  ELEMENTS.creatorEmailLink.href = `mailto:${CBT_CONFIG.creatorEmail}`;
}

function populateSelectors() {
  CBT_CONFIG.courses.forEach((course) => {
    ELEMENTS.courseSelect.appendChild(new Option(course, course));
  });

  CBT_CONFIG.gradeLevels.forEach((gradeLevel) => {
    ELEMENTS.gradeLevelSelect.appendChild(new Option(gradeLevel, gradeLevel));
  });

  updateContributorPreview();
}

function bindEvents() {
  ELEMENTS.courseSelect.addEventListener("change", updateContributorPreview);
  ELEMENTS.loginForm.addEventListener("submit", handleLoginSubmit);
  ELEMENTS.backToLoginBtn.addEventListener("click", () => showScreen("login-screen"));
  ELEMENTS.startExamBtn.addEventListener("click", startExam);
  ELEMENTS.prevBtn.addEventListener("click", () => moveQuestion(-1));
  ELEMENTS.flagBtn.addEventListener("click", toggleFlag);
  ELEMENTS.nextBtn.addEventListener("click", () => moveQuestion(1));
  ELEMENTS.manualSubmitBtn.addEventListener("click", () => submitExam("manual"));
  ELEMENTS.resultHomeBtn.addEventListener("click", returnHome);
  ELEMENTS.statusHomeBtn.addEventListener("click", returnHome);
  ELEMENTS.retakeBtn.addEventListener("click", handleRetake);
  ELEMENTS.reviewToggleBtn.addEventListener("click", toggleReviewPanel);
  window.addEventListener("beforeunload", persistSession);
}

function renderAccessWindow() {
  ELEMENTS.accessWindowText.textContent = "Enter your password and proceed to the instruction page.";
}

function updateContributorPreview() {
  const course = ELEMENTS.courseSelect.value;
  ELEMENTS.selectedCourseContributor.textContent = course ? getContributor(course) : "Select a course to view contributor.";
}

function getContributor(course) {
  return COURSE_METADATA?.[course]?.contributor || "Not assigned";
}

function showScreen(screenId) {
  SCREEN_IDS.forEach((id) => {
    document.getElementById(id).classList.toggle("active", id === screenId);
  });
  document.body.classList.toggle("exam-active", screenId === "exam-screen");
}

function setGlobalStatus(text) {
  ELEMENTS.globalStatusPill.textContent = text;
}

function showLoginMessage(message) {
  ELEMENTS.loginMessage.hidden = !message;
  ELEMENTS.loginMessage.textContent = message || "";
}

function handleLoginSubmit(event) {
  event.preventDefault();
  showLoginMessage("");

  const draft = {
    candidateName: ELEMENTS.candidateName.value.trim(),
    course: ELEMENTS.courseSelect.value,
    gradeLevel: ELEMENTS.gradeLevelSelect.value,
    password: ELEMENTS.passwordInput.value.trim()
  };

  const validationError = validateLogin(draft);
  if (validationError) {
    showLoginMessage(validationError);
    return;
  }

  const access = resolveAccess(draft.password);
  if (!access.allowed) {
    showStatus(access.title, access.message);
    return;
  }

  const sourceQuestions = getQuestionSet(draft.course, draft.gradeLevel);
  if (!sourceQuestions.length) {
    showStatus("Question Bank Missing", "The selected course and grade level does not currently contain uploaded questions.");
    return;
  }

  if (sourceQuestions.length < CBT_CONFIG.totalQuestions) {
    showStatus("Question Set Incomplete", `The selected course and grade level currently contains ${sourceQuestions.length} uploaded questions. ${CBT_CONFIG.totalQuestions} questions are required before this set can go live.`);
    return;
  }

  APP_STATE.mode = access.mode;
  APP_STATE.session = createSession(draft, access.mode, sourceQuestions.slice(0, CBT_CONFIG.totalQuestions));
  APP_STATE.reviewVisible = false;
  persistSession();
  renderInstructions();
  setGlobalStatus("Status: Ready");
  showScreen("instructions-screen");
}

function validateLogin(draft) {
  if (!draft.candidateName) return "Candidate full name is required.";
  if (!draft.course) return "Please select a course.";
  if (!draft.gradeLevel) return "Please select a grade level.";
  if (!draft.password) return "Please enter a password.";
  return "";
}

function resolveAccess(password) {
  const now = Date.now();
  const start = new Date(CBT_CONFIG.startDateTimeWAT).getTime();
  const end = start + CBT_CONFIG.accessWindowHours * 3600000;

  if (password === CBT_CONFIG.adminPassword) {
    return { allowed: true, mode: "admin" };
  }

  if (password !== CBT_CONFIG.subscriberPassword) {
    return {
      allowed: false,
      title: "Invalid Password",
      message: "The password entered is not valid for this CBT session."
    };
  }

  if (now < start) {
    return {
      allowed: false,
      title: "Access Not Yet Open",
      message: "Subscriber access is not yet available for this CBT session."
    };
  }

  if (now > end) {
    return {
      allowed: false,
      title: "Access Closed",
      message: "Subscriber access is currently closed for this CBT session."
    };
  }

  return { allowed: true, mode: "subscriber" };
}

function getQuestionSet(course, gradeLevel) {
  return QUESTION_BANK?.[course]?.[gradeLevel] || [];
}

function createSession(draft, mode, rawQuestions) {
  const questions = buildExamQuestions(rawQuestions);
  return {
    candidateName: draft.candidateName,
    course: draft.course,
    gradeLevel: draft.gradeLevel,
    contributor: getContributor(draft.course),
    mode,
    questions,
    answers: new Array(questions.length).fill(null),
    visited: Array.from({ length: questions.length }, (_, index) => index === 0),
    flagged: new Array(questions.length).fill(false),
    currentQuestionIndex: 0,
    durationSeconds: CBT_CONFIG.durationMinutes * 60,
    questionCount: questions.length,
    startedAt: null,
    endsAt: null,
    submittedAt: null,
    completed: false,
    timeUp: false,
    score: 0,
    correctCount: 0,
    wrongCount: 0,
    percent: 0,
    timeUsedSeconds: 0
  };
}

function buildExamQuestions(rawQuestions) {
  const base = rawQuestions.map((question) => ({
    ...question,
    options: [...question.options]
  }));

  const questionOrder = CBT_CONFIG.randomizeQuestionOrder ? shuffleArray(base) : base;
  const safeQuestions = questionOrder.map((question) => ({ ...question, options: [...question.options] }));

  if (!CBT_CONFIG.randomizeOptionOrder) {
    return safeQuestions;
  }

  const flexibleIndexes = safeQuestions
    .map((question, index) => ({ question, index }))
    .filter(({ question }) => question.shuffleOptions !== false)
    .map(({ index }) => index);

  const balancedTargets = CBT_CONFIG.balancedAnswerSpread
    ? buildBalancedTargets(flexibleIndexes.length)
    : flexibleIndexes.map(() => null);

  let targetCursor = 0;
  return safeQuestions.map((question) => {
    if (question.shuffleOptions === false) {
      return question;
    }

    const targetAnswerIndex = balancedTargets[targetCursor] ?? randomInt(0, 3);
    targetCursor += 1;
    return shuffleQuestionOptions(question, targetAnswerIndex);
  });
}

function buildBalancedTargets(total) {
  const targets = [];
  const baseCount = Math.floor(total / 4);
  const remainder = total % 4;
  for (let index = 0; index < 4; index += 1) {
    const count = baseCount + (index < remainder ? 1 : 0);
    for (let repeat = 0; repeat < count; repeat += 1) {
      targets.push(index);
    }
  }
  return shuffleArray(targets);
}

function shuffleQuestionOptions(question, forcedCorrectIndex) {
  const correctText = question.options[question.answer];
  const incorrectOptions = question.options.filter((_, index) => index !== question.answer);
  const shuffledIncorrect = shuffleArray(incorrectOptions);
  const newOptions = [];
  let incorrectCursor = 0;

  for (let index = 0; index < question.options.length; index += 1) {
    if (index === forcedCorrectIndex) {
      newOptions.push(correctText);
    } else {
      newOptions.push(shuffledIncorrect[incorrectCursor]);
      incorrectCursor += 1;
    }
  }

  return {
    ...question,
    options: newOptions,
    answer: forcedCorrectIndex
  };
}

function renderInstructions() {
  const session = APP_STATE.session;
  ELEMENTS.summaryCandidate.textContent = session.candidateName;
  ELEMENTS.summaryCourse.textContent = session.course;
  ELEMENTS.summaryGradeLevel.textContent = session.gradeLevel;
  ELEMENTS.summaryContributor.textContent = session.contributor;
  ELEMENTS.summaryQuestionCount.textContent = `${session.questionCount} questions`;
  ELEMENTS.summaryDuration.textContent = `${CBT_CONFIG.durationMinutes} minutes`;
}

function startExam() {
  if (!APP_STATE.session) {
    showStatus("Session Missing", "No active session was found. Return home and start again.");
    return;
  }

  if (!APP_STATE.session.startedAt) {
    APP_STATE.session.startedAt = Date.now();
    APP_STATE.session.endsAt = APP_STATE.session.startedAt + APP_STATE.session.durationSeconds * 1000;
  }
  APP_STATE.session.visited[APP_STATE.session.currentQuestionIndex] = true;

  persistSession();
  renderExam();
  showScreen("exam-screen");
  startTimer();
}

function renderExam() {
  const session = APP_STATE.session;
  ELEMENTS.examCandidate.textContent = session.candidateName;
  ELEMENTS.examCourse.textContent = session.course;
  ELEMENTS.examGradeLevel.textContent = session.gradeLevel;
  ELEMENTS.examContributor.textContent = session.contributor;
  renderPalette();
  renderQuestion();
  renderTimer();
}

function renderPalette() {
  const session = APP_STATE.session;
  ELEMENTS.paletteGrid.innerHTML = "";
  const answered = session.answers.filter((value) => value !== null).length;
  ELEMENTS.paletteProgress.textContent = `${answered}/${session.questionCount} answered`;

  session.questions.forEach((_, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "palette-btn";
    button.textContent = String(index + 1).padStart(2, "0");

    if (index === session.currentQuestionIndex) {
      button.classList.add("current");
    } else if (session.answers[index] !== null) {
      button.classList.add("answered");
    } else if (session.flagged[index] || session.visited[index]) {
      button.classList.add("visited");
    }

    button.addEventListener("click", () => {
      session.currentQuestionIndex = index;
      session.visited[index] = true;
      persistSession();
      renderExam();
    });
    ELEMENTS.paletteGrid.appendChild(button);
  });
}

function renderQuestion() {
  const session = APP_STATE.session;
  const index = session.currentQuestionIndex;
  const question = session.questions[index];
  const selected = session.answers[index];
  session.visited[index] = true;

  ELEMENTS.questionCounter.textContent = `Question ${index + 1} of ${session.questionCount}`;
  if (selected !== null) {
    ELEMENTS.questionStatus.textContent = "Answered";
  } else if (session.flagged[index]) {
    ELEMENTS.questionStatus.textContent = "Flagged";
  } else if (session.visited[index]) {
    ELEMENTS.questionStatus.textContent = "Visited";
  } else {
    ELEMENTS.questionStatus.textContent = "Unanswered";
  }
  ELEMENTS.questionText.textContent = question.question;
  ELEMENTS.optionsForm.innerHTML = "";

  question.options.forEach((optionText, optionIndex) => {
    const card = document.createElement("div");
    card.className = "option-card";

    const input = document.createElement("input");
    input.type = "radio";
    input.name = `question-${index}`;
    input.id = `question-${index}-option-${optionIndex}`;
    input.checked = selected === optionIndex;
    input.addEventListener("change", () => {
      session.answers[index] = optionIndex;
      session.visited[index] = true;
      persistSession();
      renderPalette();
      renderQuestion();
    });

    const label = document.createElement("label");
    label.htmlFor = input.id;

    const badge = document.createElement("span");
    badge.className = "option-badge";
    badge.textContent = ["A", "B", "C", "D"][optionIndex] || String(optionIndex + 1);

    const text = document.createElement("span");
    text.className = "option-text";
    text.textContent = optionText;

    label.appendChild(badge);
    label.appendChild(text);
    card.appendChild(input);
    card.appendChild(label);
    ELEMENTS.optionsForm.appendChild(card);
  });

  ELEMENTS.prevBtn.disabled = index === 0;
  ELEMENTS.nextBtn.disabled = index === session.questionCount - 1;
  ELEMENTS.flagBtn.classList.toggle("active", Boolean(session.flagged[index]));
  ELEMENTS.flagBtn.textContent = session.flagged[index] ? "Unflag" : "Flag";
}

function moveQuestion(direction) {
  if (!APP_STATE.session) return;
  const session = APP_STATE.session;
  const nextIndex = session.currentQuestionIndex + direction;
  if (nextIndex < 0 || nextIndex >= session.questionCount) return;
  session.currentQuestionIndex = nextIndex;
  session.visited[nextIndex] = true;
  persistSession();
  renderExam();
}

function toggleFlag() {
  if (!APP_STATE.session) return;
  const session = APP_STATE.session;
  const index = session.currentQuestionIndex;
  session.flagged[index] = !session.flagged[index];
  session.visited[index] = true;
  persistSession();
  renderPalette();
  renderQuestion();
}

function startTimer() {
  stopTimer();
  renderTimer();
  APP_STATE.timerHandle = window.setInterval(() => {
    const remaining = getRemainingSeconds();
    if (remaining <= 0) {
      renderTimer();
      submitExam("time-up");
      return;
    }
    renderTimer();
  }, 1000);
}

function stopTimer() {
  if (APP_STATE.timerHandle) {
    clearInterval(APP_STATE.timerHandle);
    APP_STATE.timerHandle = null;
  }
}

function getRemainingSeconds() {
  if (!APP_STATE.session?.endsAt) return APP_STATE.session?.durationSeconds ?? 0;
  return Math.max(0, Math.ceil((APP_STATE.session.endsAt - Date.now()) / 1000));
}

function renderTimer() {
  const remaining = getRemainingSeconds();
  ELEMENTS.timerBox.textContent = formatDuration(remaining);
  ELEMENTS.timerBox.classList.remove("warning", "danger");
  if (remaining <= 300) {
    ELEMENTS.timerBox.classList.add("danger");
  } else if (remaining <= 600) {
    ELEMENTS.timerBox.classList.add("warning");
  }
}

function submitExam(reason) {
  if (!APP_STATE.session || APP_STATE.session.completed) return;

  if (reason === "manual") {
    const unanswered = APP_STATE.session.answers.filter((answer) => answer === null).length;
    const confirmMessage = unanswered
      ? `You still have ${unanswered} unanswered question(s). Submit anyway?`
      : "Submit your exam now?";
    if (!window.confirm(confirmMessage)) {
      return;
    }
  }

  stopTimer();
  const session = APP_STATE.session;
  session.completed = true;
  session.timeUp = reason === "time-up";
  session.submittedAt = Date.now();

  const score = scoreExam(session);
  session.score = score.score;
  session.correctCount = score.correctCount;
  session.wrongCount = score.wrongCount;
  session.percent = score.percent;
  session.timeUsedSeconds = Math.min(session.durationSeconds, Math.max(0, Math.round((session.submittedAt - session.startedAt) / 1000)));

  persistSession();
  localStorage.setItem(CBT_CONFIG.storageKeys.lastResult, JSON.stringify(session));
  renderResult();
  showScreen("result-screen");
}

function scoreExam(session) {
  let correctCount = 0;
  session.questions.forEach((question, index) => {
    if (session.answers[index] === question.answer) {
      correctCount += 1;
    }
  });

  const score = correctCount;
  const wrongCount = session.questionCount - correctCount;
  const percent = Math.round((score / session.questionCount) * 100);
  return { score, correctCount, wrongCount, percent };
}

function renderResult() {
  const session = APP_STATE.session;
  ELEMENTS.resultCandidate.textContent = session.candidateName;
  ELEMENTS.resultCourse.textContent = session.course;
  ELEMENTS.resultGradeLevel.textContent = session.gradeLevel;
  ELEMENTS.resultContributor.textContent = session.contributor;
  ELEMENTS.resultScore.textContent = `${session.score}/${session.questionCount}`;
  ELEMENTS.resultPercentage.textContent = `${session.percent}%`;
  ELEMENTS.resultCorrect.textContent = String(session.correctCount);
  ELEMENTS.resultWrong.textContent = String(session.wrongCount);
  ELEMENTS.resultTimeUsed.textContent = formatDuration(session.timeUsedSeconds);
  ELEMENTS.resultMode.textContent = `${labelize(session.mode)}${session.timeUp ? " · Auto-submitted" : ""}`;

  const canRetake = isRetakeAllowed(session.mode);
  ELEMENTS.retakeBtn.disabled = !canRetake;
  ELEMENTS.resultRetakeMessage.textContent = canRetake
    ? "Retake is currently available for this session."
    : "Retake is currently unavailable for this subscriber session.";

  APP_STATE.reviewVisible = false;
  ELEMENTS.reviewPanel.hidden = true;
  ELEMENTS.reviewPanel.innerHTML = "";
  ELEMENTS.reviewToggleBtn.disabled = !CBT_CONFIG.reviewAnswersAfterSubmit;
  ELEMENTS.reviewToggleBtn.textContent = "Review Answers";
}

function toggleReviewPanel() {
  if (!APP_STATE.session || !CBT_CONFIG.reviewAnswersAfterSubmit) return;
  APP_STATE.reviewVisible = !APP_STATE.reviewVisible;
  ELEMENTS.reviewPanel.hidden = !APP_STATE.reviewVisible;
  ELEMENTS.reviewToggleBtn.textContent = APP_STATE.reviewVisible ? "Hide Review" : "Review Answers";
  if (APP_STATE.reviewVisible) {
    renderReview();
  }
}

function renderReview() {
  const session = APP_STATE.session;
  ELEMENTS.reviewPanel.innerHTML = "";

  session.questions.forEach((question, index) => {
    const card = document.createElement("article");
    const selected = session.answers[index];
    const isCorrect = selected === question.answer;
    card.className = `review-card ${isCorrect ? "correct" : "wrong"}`;

    const title = document.createElement("h4");
    title.textContent = `Question ${index + 1}`;
    card.appendChild(title);

    const questionText = document.createElement("p");
    questionText.textContent = question.question;
    card.appendChild(questionText);

    const optionList = document.createElement("div");
    optionList.className = "review-option-list";

    question.options.forEach((option, optionIndex) => {
      const item = document.createElement("div");
      item.className = "review-option";
      if (selected === optionIndex) item.classList.add("user");
      if (question.answer === optionIndex) item.classList.add("correct");
      const prefix = ["A", "B", "C", "D"][optionIndex] || String(optionIndex + 1);
      item.textContent = `${prefix}. ${option}`;
      optionList.appendChild(item);
    });

    card.appendChild(optionList);

    const meta = document.createElement("div");
    meta.className = "review-meta";
    const yourAnswer = document.createElement("div");
    yourAnswer.textContent = `Your Answer: ${selected === null ? "Not answered" : formatOptionLabel(selected, question.options[selected])}`;
    const correctAnswer = document.createElement("div");
    correctAnswer.textContent = `Correct Answer: ${formatOptionLabel(question.answer, question.options[question.answer])}`;
    const explanation = document.createElement("div");
    explanation.textContent = `Explanation: ${question.explanation || "No explanation provided."}`;
    meta.appendChild(yourAnswer);
    meta.appendChild(correctAnswer);
    meta.appendChild(explanation);
    if (question.reference) {
      const reference = document.createElement("div");
      reference.textContent = `Reference: ${question.reference}`;
      meta.appendChild(reference);
    }
    card.appendChild(meta);
    ELEMENTS.reviewPanel.appendChild(card);
  });
}

function formatOptionLabel(index, text) {
  return `${["A", "B", "C", "D"][index] || String(index + 1)}. ${text}`;
}

function isRetakeAllowed(mode) {
  if (mode === "admin") return true;
  const start = new Date(CBT_CONFIG.startDateTimeWAT).getTime();
  const end = start + CBT_CONFIG.accessWindowHours * 3600000;
  const now = Date.now();
  return now >= start && now <= end;
}

function handleRetake() {
  if (!APP_STATE.session || !isRetakeAllowed(APP_STATE.session.mode)) {
    renderResult();
    return;
  }

  const session = APP_STATE.session;
  const rawSet = getQuestionSet(session.course, session.gradeLevel);
  APP_STATE.session = createSession({
    candidateName: session.candidateName,
    course: session.course,
    gradeLevel: session.gradeLevel
  }, session.mode, rawSet.slice(0, CBT_CONFIG.totalQuestions));
  persistSession();
  renderInstructions();
  showScreen("instructions-screen");
}

function showStatus(title, message) {
  stopTimer();
  ELEMENTS.statusTitle.textContent = title;
  ELEMENTS.statusSubtitle.textContent = "Please review the message below.";
  ELEMENTS.statusMessage.textContent = message;
  setGlobalStatus(title);
  showScreen("status-screen");
}

function returnHome() {
  stopTimer();
  APP_STATE.session = null;
  APP_STATE.reviewVisible = false;
  localStorage.removeItem(CBT_CONFIG.storageKeys.session);
  setGlobalStatus("Status: Ready");
  showScreen("login-screen");
}

function persistSession() {
  if (!APP_STATE.session) return;
  localStorage.setItem(CBT_CONFIG.storageKeys.session, JSON.stringify(APP_STATE.session));
}


function ensureSessionCollections(session) {
  const questionCount = session?.questionCount || session?.questions?.length || 0;
  if (!Array.isArray(session.answers)) {
    session.answers = new Array(questionCount).fill(null);
  }
  if (!Array.isArray(session.visited) || session.visited.length !== questionCount) {
    session.visited = Array.from({ length: questionCount }, (_, index) => index === 0);
  }
  if (!Array.isArray(session.flagged) || session.flagged.length !== questionCount) {
    session.flagged = new Array(questionCount).fill(false);
  }
  session.currentQuestionIndex = Number.isInteger(session.currentQuestionIndex) ? session.currentQuestionIndex : 0;
  if (questionCount > 0 && session.currentQuestionIndex >= 0 && session.currentQuestionIndex < questionCount) {
    session.visited[session.currentQuestionIndex] = true;
  }
}

function restoreSession() {
  const raw = localStorage.getItem(CBT_CONFIG.storageKeys.session);
  if (!raw) return;

  try {
    const session = JSON.parse(raw);
    if (!session || typeof session !== "object") return;
    ensureSessionCollections(session);
    APP_STATE.session = session;
    APP_STATE.mode = session.mode || "subscriber";
    setGlobalStatus("Status: Ready");

    if (session.completed) {
      renderResult();
      showScreen("result-screen");
      return;
    }

    if (session.startedAt && session.endsAt) {
      if (getRemainingSeconds() <= 0) {
        submitExam("time-up");
        return;
      }
      renderExam();
      showScreen("exam-screen");
      startTimer();
      return;
    }

    renderInstructions();
    showScreen("instructions-screen");
  } catch (error) {
    localStorage.removeItem(CBT_CONFIG.storageKeys.session);
  }
}

function shuffleArray(values) {
  const clone = [...values];
  for (let index = clone.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [clone[index], clone[swapIndex]] = [clone[swapIndex], clone[index]];
  }
  return clone;
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function labelize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatDuration(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function formatDateTime(date) {
  const day = String(date.getDate()).padStart(2, "0");
  const month = date.toLocaleString("en-GB", { month: "short" });
  const year = date.getFullYear();
  const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: true });
  return `${day} ${month} ${year} ${time}`;
}

init();