
// Quiz Player (robust, no A/B/C/D shown, correct answer text in feedback)

document.addEventListener('DOMContentLoaded', () => {
  fetch('quiz.json')
    .then(res => res.json())
    .then(data => {
      window.questionList = shuffleArray(data);
      window.currentIndex = 0;
      displayQuestion();
    })
    .catch(err => {
      console.error(err);
      const quizDiv = document.getElementById('quiz');
      if (quizDiv) quizDiv.textContent = 'Failed to load questions.';
    });
});

function shuffleArray(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function normalize(s) {
  return String(s).trim().replace(/\s+/g, ' ').toLowerCase();
}

// Build a letter map for a question: letter -> choice text
function buildLetterMap(q) {
  const map = {};
  const lettersFromJson = Array.isArray(q.letters) ? q.letters : null;
  // Preferred: explicit letters + choices
  if (lettersFromJson && Array.isArray(q.choices) && q.choices.length === lettersFromJson.length) {
    lettersFromJson.forEach((L, i) => {
      map[String(L).toUpperCase()] = q.choices[i];
    });
    return map;
  }
  // Fallback: infer A, B, C... from choices order
  if (Array.isArray(q.choices)) {
    const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    q.choices.forEach((choice, idx) => {
      if (alpha[idx]) map[alpha[idx]] = choice;
    });
    return map;
  }
  // Another fallback: object-style options {A: '...', B: '...'}
  if (q.options && typeof q.options === 'object') {
    Object.keys(q.options).forEach(k => {
      map[String(k).toUpperCase()] = q.options[k];
    });
  }
  return map;
}

function displayQuestion() {
  const quizDiv = document.getElementById('quiz');
  quizDiv.innerHTML = '';

  const progressElem = document.getElementById('progress');
  if (progressElem && window.questionList?.length) {
    const pct = (window.currentIndex / window.questionList.length) * 100;
    progressElem.style.width = pct + '%';
  }

  if (!window.questionList || window.currentIndex >= window.questionList.length) {
    quizDiv.textContent = 'Quiz complete!';
    if (progressElem) progressElem.style.width = '100%';
    return;
  }

  const q = window.questionList[window.currentIndex];
  const qContainer = document.createElement('div');

  // Question text only (no numbering)
  const qText = document.createElement('div');
  qText.className = 'question';
  qText.textContent = q.question || q.text || 'Untitled question';
  qContainer.appendChild(qText);

  // Prepare choices
  let choices = [];
  if (Array.isArray(q.choices) && q.choices.length) {
    choices = q.choices.slice();
  } else if (q.options && typeof q.options === 'object') {
    choices = Object.values(q.options);
  } else {
    // If nothing else, try to gather A/B/C/D fields directly
    const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    alpha.forEach(letter => {
      if (q.hasOwnProperty(letter)) choices.push(q[letter]);
      if (q.hasOwnProperty(letter.toLowerCase())) choices.push(q[letter.toLowerCase()]);
    });
  }

  const letterMap = buildLetterMap(q);

  const choicesList = document.createElement('ul');
  choicesList.className = 'choices';

  // Determine correct answers as *full text*
  let correctArray = q.correct ?? q.answer ?? q.answers ?? [];
  correctArray = Array.isArray(correctArray) ? correctArray : [correctArray];

  // If they are letters, convert to texts using map; else assume already text
  let correctTexts = [];
  if (correctArray.length && correctArray.every(v => /^[A-Za-z]$/.test(String(v).trim()))) {
    correctTexts = correctArray.map(L => letterMap[String(L).toUpperCase()]).filter(Boolean);
  } else {
    correctTexts = correctArray.map(String);
  }

  const multipleCorrect = correctTexts.length > 1;

  // Render choices (shuffle for randomness)
  const shuffled = shuffleArray(choices.slice());
  shuffled.forEach((choice, idx) => {
    const li = document.createElement('li');
    const input = document.createElement('input');
    input.type = multipleCorrect ? 'checkbox' : 'radio';
    input.name = 'choice';
    input.value = choice;
    input.id = `q${q.id ?? window.currentIndex}_opt${idx}`;
    const label = document.createElement('label');
    label.setAttribute('for', input.id);
    label.textContent = String(choice); // show only text, no letter prefix
    li.appendChild(input);
    li.appendChild(label);
    choicesList.appendChild(li);
  });
  if (!shuffled.length) {
    const li = document.createElement('li');
    li.textContent = 'No answer choices provided for this question.';
    choicesList.appendChild(li);
  }

  qContainer.appendChild(choicesList);

  // Feedback and controls
  const feedback = document.createElement('div');
  feedback.className = 'feedback';
  qContainer.appendChild(feedback);

  const controls = document.createElement('div');
  controls.id = 'controls';

  const checkBtn = document.createElement('button');
  checkBtn.textContent = 'Check Answer';
  checkBtn.onclick = () => {
    const selected = [];
    choicesList.querySelectorAll('input').forEach(inp => {
      if (inp.checked) selected.push(inp.value);
    });
    if (selected.length === 0) {
      feedback.textContent = 'Please select at least one option.';
      feedback.style.color = 'orange';
      return;
    }

    // Compare using normalized text
    const selectedNorm = selected.map(normalize).sort();
    const correctNorm = correctTexts.map(normalize).sort();

    if (correctNorm.length && JSON.stringify(selectedNorm) === JSON.stringify(correctNorm)) {
      feedback.textContent = 'Correct!';
      feedback.style.color = 'green';
    } else if (correctNorm.length) {
      feedback.textContent = `Incorrect. Correct answer: ${correctTexts.join(', ')}`;
      feedback.style.color = 'red';
    } else {
      // If we still couldn't resolve correct text, at least record
      feedback.textContent = 'Answer recorded.';
      feedback.style.color = '#333';
    }
    checkBtn.disabled = true;
  };
  controls.appendChild(checkBtn);

  const nextBtn = document.createElement('button');
  nextBtn.textContent = 'Next';
  nextBtn.style.marginLeft = '10px';
  nextBtn.onclick = () => {
    window.currentIndex++;
    displayQuestion();
  };
  controls.appendChild(nextBtn);

  qContainer.appendChild(controls);
  quizDiv.appendChild(qContainer);
}
