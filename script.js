// ======================
// Deploy Web Instan
// ======================

const fileInput = document.getElementById('fileInput');
const uploadArea = document.getElementById('uploadArea');
const browseBtn = document.getElementById('browseBtn');
const fileList = document.getElementById('fileList');
const step1 = document.getElementById('step1');
const step2 = document.getElementById('step2');
const step3 = document.getElementById('step3');
const steps = document.querySelectorAll('.step');
const repoNameInput = document.getElementById('repoName');
const previewName = document.getElementById('previewName');
const ghTokenInput = document.getElementById('ghToken');
const ghUserInput = document.getElementById('ghUser');
const deployBtn = document.getElementById('deployBtn');
const backBtn = document.getElementById('backBtn');
const newDeployBtn = document.getElementById('newDeployBtn');
const loading = document.getElementById('loading');
const loadingText = document.getElementById('loadingText');
const historyList = document.getElementById('historyList');
const clearHistoryBtn = document.getElementById('clearHistory');
const liveLink = document.getElementById('liveLink');
const successMsg = document.getElementById('successMsg');
const themeBtn = document.getElementById('themeBtn');

let selectedFiles = [];
let history = JSON.parse(localStorage.getItem('deployHistory') || '[]');

// ========== Theme ==========
themeBtn.addEventListener('click', () => {
  document.body.classList.toggle('light');
  themeBtn.textContent = document.body.classList.contains('light') ? '🌙 Gelap' : '☀️ Putih';
});

// ========== Upload ==========
browseBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  fileInput.click();
});

uploadArea.addEventListener('click', () => fileInput.click());

uploadArea.addEventListener('dragover', (e) => {
  e.preventDefault();
  uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
  uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
  e.preventDefault();
  uploadArea.classList.remove('dragover');
  handleFiles(e.dataTransfer.files);
});

fileInput.addEventListener('change', () => {
  handleFiles(fileInput.files);
});

async function handleFiles(files) {
  selectedFiles = Array.from(files);
  if (selectedFiles.length === 0) return;

  // Jika ZIP tunggal, extract dulu
  if (selectedFiles.length === 1 && selectedFiles[0].name.endsWith('.zip')) {
    try {
      const zip = await JSZip.loadAsync(selectedFiles[0]);
      selectedFiles = [];
      const entries = Object.keys(zip.files);
      for (const path of entries) {
        const entry = zip.files[path];
        if (!entry.dir) {
          const blob = await entry.async('blob');
          const file = new File([blob], path, { type: blob.type });
          selectedFiles.push(file);
        }
      }
    } catch (err) {
      alert('Gagal membaca ZIP: ' + err.message);
      return;
    }
  }

  renderFileList();
  goToStep(2);
}

function renderFileList() {
  fileList.innerHTML = '';
  fileList.classList.remove('hidden');
  selectedFiles.forEach(f => {
    const div = document.createElement('div');
    div.className = 'file-item';
    div.innerHTML = `
      <span class="name">${f.name}</span>
      <span class="size">${formatSize(f.size)}</span>
    `;
    fileList.appendChild(div);
  });
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

// ========== Steps ==========
function goToStep(n) {
  step1.classList.add('hidden');
  step2.classList.add('hidden');
  step3.classList.add('hidden');
  steps.forEach(s => s.classList.remove('active'));

  if (n === 1) {
    step1.classList.remove('hidden');
    steps[0].classList.add('active');
  } else if (n === 2) {
    step2.classList.remove('hidden');
    steps[1].classList.add('active');
  } else {
    step3.classList.remove('hidden');
    steps[2].classList.add('active');
  }
}

backBtn.addEventListener('click', () => goToStep(1));
newDeployBtn.addEventListener('click', () => {
  selectedFiles = [];
  fileList.classList.add('hidden');
  fileInput.value = '';
  goToStep(1);
});

repoNameInput.addEventListener('input', () => {
  previewName.textContent = repoNameInput.value.trim() || '...';
});

// ========== Deploy ==========
deployBtn.addEventListener('click', async () => {
  const repoName = repoNameInput.value.trim();
  const token = ghTokenInput.value.trim();
  const username = ghUserInput.value.trim();

  if (!repoName) return alert('Isi nama website/repo dulu.');
  if (!token) return alert('Isi GitHub Token dulu.');
  if (!username) return alert('Isi GitHub Username dulu.');
  if (selectedFiles.length === 0) return alert('Belum ada file.');

  showLoading('Membuat repository...');

  try {
    // 1. Create repo
    let repoRes = await fetch('https://api.github.com/user/repos', {
      method: 'POST',
      headers: {
        'Authorization': `token ${token}`,
        'Accept': 'application/vnd.github.v3+json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name: repoName,
        private: false,
        auto_init: true,
        description: 'Deployed via Deploy Web Instan'
      })
    });

    if (repoRes.status === 422) {
      // Repo already exists → continue
      console.log('Repo already exists, updating...');
    } else if (!repoRes.ok) {
      const err = await repoRes.json();
      throw new Error(err.message || 'Gagal membuat repo');
    }

    // 2. Upload files
    showLoading('Mengunggah file...');
    for (const file of selectedFiles) {
      const content = await fileToBase64(file);
      const path = file.name.replace(/^\/+/, ''); // clean path

      // Get existing SHA if any
      let sha = null;
      const checkRes = await fetch(
        `https://api.github.com/repos/${username}/${repoName}/contents/${path}`,
        {
          headers: {
            'Authorization': `token ${token}`,
            'Accept': 'application/vnd.github.v3+json'
          }
        }
      );
      if (checkRes.ok) {
        const data = await checkRes.json();
        sha = data.sha;
      }

      const putRes = await fetch(
        `https://api.github.com/repos/${username}/${repoName}/contents/${path}`,
        {
          method: 'PUT',
          headers: {
            'Authorization': `token ${token}`,
            'Accept': 'application/vnd.github.v3+json',
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            message: `Deploy: ${path}`,
            content: content,
            sha: sha || undefined
          })
        }
      );

      if (!putRes.ok) {
        const err = await putRes.json();
        throw new Error(`Gagal upload ${path}: ${err.message}`);
      }
    }

    // 3. Enable GitHub Pages
    showLoading('Mengaktifkan GitHub Pages...');
    const pagesRes = await fetch(
      `https://api.github.com/repos/${username}/${repoName}/pages`,
      {
        method: 'POST',
        headers: {
          'Authorization': `token ${token}`,
          'Accept': 'application/vnd.github.v3+json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          source: {
            branch: 'main',
            path: '/'
          }
        })
      }
    );

    // Pages might already be enabled (409) — ignore
    if (!pagesRes.ok && pagesRes.status !== 409) {
      // try with master branch
      await fetch(
        `https://api.github.com/repos/${username}/${repoName}/pages`,
        {
          method: 'POST',
          headers: {
            'Authorization': `token ${token}`,
            'Accept': 'application/vnd.github.v3+json',
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            source: { branch: 'master', path: '/' }
          })
        }
      );
    }

    // Success
    const liveUrl = `https://${username}.github.io/${repoName}/`;
    liveLink.href = liveUrl;
    liveLink.textContent = '🌐 ' + liveUrl;
    successMsg.textContent = `Website kamu sudah live di ${liveUrl}`;

    // Save history
    history.unshift({
      name: repoName,
      url: liveUrl,
      time: new Date().toLocaleString('id-ID')
    });
    if (history.length > 20) history = history.slice(0, 20);
    localStorage.setItem('deployHistory', JSON.stringify(history));
    renderHistory();

    hideLoading();
    goToStep(3);
  } catch (err) {
    hideLoading();
    alert('Error: ' + err.message);
    console.error(err);
  }
});

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function showLoading(text) {
  loadingText.textContent = text;
  loading.classList.remove('hidden');
}

function hideLoading() {
  loading.classList.add('hidden');
}

// ========== History ==========
function renderHistory() {
  if (history.length === 0) {
    historyList.innerHTML = '<p class="empty">Belum ada riwayat deploy.</p>';
    return;
  }

  historyList.innerHTML = history.map((item, i) => `
    <div class="history-item">
      <div class="info">
        <h4>${item.name}</h4>
        <a href="${item.url}" target="_blank">${item.url}</a>
      </div>
      <div class="history-actions">
        <button onclick="navigator.clipboard.writeText('${item.url}')" title="Copy">📋</button>
        <button onclick="window.open('${item.url}', '_blank')" title="Buka">↗</button>
      </div>
    </div>
  `).join('');
}

clearHistoryBtn.addEventListener('click', () => {
  if (confirm('Hapus semua riwayat?')) {
    history = [];
    localStorage.removeItem('deployHistory');
    renderHistory();
  }
});

// Init
renderHistory();

// Load saved token & username if any
const savedToken = localStorage.getItem('ghToken');
const savedUser = localStorage.getItem('ghUser');
if (savedToken) ghTokenInput.value = savedToken;
if (savedUser) ghUserInput.value = savedUser;

ghTokenInput.addEventListener('change', () => {
  localStorage.setItem('ghToken', ghTokenInput.value.trim());
});
ghUserInput.addEventListener('change', () => {
  localStorage.setItem('ghUser', ghUserInput.value.trim());
});
