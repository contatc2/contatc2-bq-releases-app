// Global State
let releaseNotes = [];
let selectedNoteId = null;

// DOM Elements
const themeToggle = document.getElementById('theme-toggle');
const searchInput = document.getElementById('search-input');
const typeFilter = document.getElementById('type-filter');
const refreshButton = document.getElementById('refresh-button');
const refreshSpinner = document.getElementById('refresh-spinner');
const statusIndicator = document.getElementById('status-indicator');
const tweetComposerCard = document.getElementById('tweet-composer-card');
const tweetTextarea = document.getElementById('tweet-text');
const tweetButton = document.getElementById('tweet-button');
const charCurrent = document.getElementById('char-current');
const charLimit = document.getElementById('char-limit');
const composerWarning = document.getElementById('composer-warning');
const notesContainer = document.getElementById('notes-container');
const notesCount = document.getElementById('notes-count');
const notesLoading = document.getElementById('notes-loading');
const emptyState = document.getElementById('empty-state');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  setupEventListeners();
  fetchNotes();
});

// Theme Management
function initTheme() {
  const savedTheme = localStorage.getItem('color-scheme');
  
  if (savedTheme === 'dark' || savedTheme === 'light') {
    document.documentElement.setAttribute('data-theme', savedTheme);
    document.querySelector('meta[name="color-scheme"]').content = savedTheme;
  } else {
    // Default to system preference
    document.documentElement.removeAttribute('data-theme');
    document.querySelector('meta[name="color-scheme"]').content = 'light dark';
  }

  // React to OS theme changes
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (!localStorage.getItem('color-scheme')) {
      // Refresh system colors
      document.documentElement.removeAttribute('data-theme');
    }
  });
}

function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  let newTheme = 'light';
  
  if (!currentTheme) {
    // If not set, check system preference and toggle to opposite
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    newTheme = prefersDark ? 'light' : 'dark';
  } else {
    newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  }
  
  document.documentElement.setAttribute('data-theme', newTheme);
  document.querySelector('meta[name="color-scheme"]').content = newTheme;
  localStorage.setItem('color-scheme', newTheme);
}

// Event Listeners Setup
function setupEventListeners() {
  themeToggle.addEventListener('click', toggleTheme);
  
  refreshButton.addEventListener('click', () => {
    fetchNotes(true);
  });
  
  searchInput.addEventListener('input', renderNotes);
  typeFilter.addEventListener('change', renderNotes);
  
  tweetTextarea.addEventListener('input', updateCharCount);
  
  tweetButton.addEventListener('click', () => {
    const text = tweetTextarea.value.trim();
    if (text) {
      const tweetUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
      window.open(tweetUrl, '_blank', 'width=550,height=420');
    }
  });
}

// Fetch Notes from Backend API
async function fetchNotes(force = false) {
  setLoadingState(true);
  let url = '/api/notes';
  if (force) {
    url += '?force=true';
  }
  
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    
    if (data.error) {
      throw new Error(data.error);
    }
    
    releaseNotes = data.notes || [];
    
    // Update status bar
    const lastFetchedDate = new Date(data.last_fetched * 1000);
    const timeString = lastFetchedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    statusIndicator.textContent = `Last updated: ${timeString}`;
    if (data.warning) {
      statusIndicator.textContent += ' (Cached/Offline)';
      console.warn(data.warning);
    }
    
    renderNotes();
    
    // If we have notes and force is true, reset selection to empty
    if (force) {
      deselectNote();
    }
  } catch (error) {
    console.error('Error fetching release notes:', error);
    statusIndicator.textContent = 'Failed to load feed.';
    notesContainer.innerHTML = `<div class="empty-state"><p>Error loading updates: ${error.message}. Please try again.</p></div>`;
    notesCount.textContent = 'Showing 0 updates';
    notesLoading.classList.add('hidden');
  } finally {
    setLoadingState(false);
  }
}

function setLoadingState(isLoading) {
  if (isLoading) {
    refreshButton.classList.add('refreshing');
    refreshButton.disabled = true;
    notesLoading.classList.remove('hidden');
    notesContainer.classList.add('hidden');
    emptyState.classList.add('hidden');
  } else {
    refreshButton.classList.remove('refreshing');
    refreshButton.disabled = false;
    notesLoading.classList.add('hidden');
    notesContainer.classList.remove('hidden');
  }
}

// Filter and Render Notes
function renderNotes() {
  const query = searchInput.value.toLowerCase().trim();
  const filterType = typeFilter.value;
  
  const filtered = releaseNotes.filter(note => {
    const matchesSearch = note.text.toLowerCase().includes(query) || 
                          note.type.toLowerCase().includes(query) || 
                          note.date.toLowerCase().includes(query);
    const matchesType = filterType === 'all' || note.type === filterType;
    return matchesSearch && matchesType;
  });
  
  notesCount.textContent = `Showing ${filtered.length} update${filtered.length === 1 ? '' : 's'}`;
  
  if (filtered.length === 0) {
    emptyState.classList.remove('hidden');
    notesContainer.classList.add('hidden');
    return;
  }
  
  emptyState.classList.add('hidden');
  notesContainer.classList.remove('hidden');
  
  notesContainer.innerHTML = '';
  
  filtered.forEach(note => {
    const isSelected = selectedNoteId === note.id;
    
    const card = document.createElement('article');
    card.className = `note-card ${isSelected ? 'selected' : ''}`;
    card.id = note.id;
    card.setAttribute('aria-selected', isSelected);
    card.tabIndex = 0;
    
    // Category specific badge class suffix
    const badgeType = note.type.toLowerCase();
    
    card.innerHTML = `
      <div class="note-card-meta">
        <span class="badge badge-${badgeType}">${note.type}</span>
        <time class="card-date">${note.date}</time>
      </div>
      <div class="note-card-content">
        ${note.html}
      </div>
      <div class="select-indicator" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
      </div>
    `;
    
    // Click interaction to select note
    card.addEventListener('click', () => {
      selectNote(note);
    });
    
    // Keyboard navigation accessibility
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectNote(note);
      }
    });
    
    notesContainer.appendChild(card);
  });
}

// Select a specific release note card
function selectNote(note) {
  selectedNoteId = note.id;
  
  // Highlight selected card visually
  document.querySelectorAll('.note-card').forEach(card => {
    if (card.id === note.id) {
      card.classList.add('selected');
      card.setAttribute('aria-selected', 'true');
    } else {
      card.classList.remove('selected');
      card.setAttribute('aria-selected', 'false');
    }
  });
  
  // Expand Tweet Composer
  tweetComposerCard.classList.remove('collapsed');
  
  // Generate default tweet text
  const prefix = `[BigQuery] ${note.type}: `;
  const linkText = `\n\nRead more: ${note.link}\n#BigQuery #GoogleCloud`;
  
  // Calculate maximum characters for description based on Twitter url shortening rules.
  // All URLs in tweets are wrapped to 23 characters by X automatically.
  const linkPlaceholder = '12345678901234567890123'; // 23 characters
  const tempHashtag = linkText.replace(note.link, linkPlaceholder);
  
  const allowedDescLength = 280 - prefix.length - tempHashtag.length;
  
  let description = note.text;
  if (description.length > allowedDescLength) {
    description = description.substring(0, allowedDescLength - 3) + '...';
  }
  
  const defaultTweet = prefix + description + linkText;
  
  // Populate composer
  tweetTextarea.value = defaultTweet;
  updateCharCount();
  
  // Scroll composer into view on mobile if needed
  if (window.innerWidth <= 960) {
    tweetComposerCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function deselectNote() {
  selectedNoteId = null;
  document.querySelectorAll('.note-card').forEach(card => {
    card.classList.remove('selected');
    card.setAttribute('aria-selected', 'false');
  });
  
  tweetComposerCard.classList.add('collapsed');
  tweetTextarea.value = '';
  tweetButton.disabled = true;
  charCurrent.textContent = '0';
  charCurrent.className = '';
  composerWarning.classList.add('hidden');
}

// Calculate Twitter Character Length
function calculateTwitterLength(text) {
  // Replace links with 23 characters as X handles links
  const urlRegex = /https?:\/\/[^\s]+/g;
  const processedText = text.replace(urlRegex, '12345678901234567890123');
  return processedText.length;
}

// Update Composer UI and Char count
function updateCharCount() {
  const text = tweetTextarea.value;
  const count = calculateTwitterLength(text);
  
  charCurrent.textContent = count;
  
  if (count > 280) {
    charCurrent.classList.add('warning');
    composerWarning.classList.remove('hidden');
    // We can still let them click (e.g. if they have Premium), but flag it.
    tweetButton.disabled = text.trim().length === 0;
  } else {
    charCurrent.classList.remove('warning');
    composerWarning.classList.add('hidden');
    tweetButton.disabled = text.trim().length === 0;
  }
}
