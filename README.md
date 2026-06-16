# BigQuery Release Notes Tracker

A sleek, responsive web application that monitors, searches, filters, and shares Google BigQuery release notes. Built using Python Flask for the backend, and vanilla HTML5, CSS3, and JavaScript on the frontend.

## 📋 Features

- **Atom Feed Fetching**: Automatically fetches and parses Google's BigQuery release notes feed at startup.
- **Categorization**: Breaks down day-by-day feed updates into individual, searchable entries tagged by category (Feature, Issue, Deprecation, Change, etc.).
- **Live Search & Filter**: Instant, client-side filtering by categories and keyword search.
- **Manual Force-Refresh**: A refresh button with an animated spinner that bypasses backend cache to pull the latest feed data.
- **Smart Tweet Composer**: 
  - Select any release note card to automatically populate the composer with a templated tweet.
  - Dynamic character counter that accurately implements X/Twitter's url shortening rules (automatically counting any HTTP/S link as exactly 23 characters).
  - One-click "Post on X" sharing via X's Web Intent API.
- **Modern UI & Dark Mode**:
  - Glassmorphic panels, beautiful typography, and custom micro-animations.
  - Follows OS-level theme preferences (light/dark) automatically, with a toggle button to pin custom preferences that persist in `localStorage`.

---

## 🛠️ Project Structure

The project is organized as follows:

- 🐍 **Backend**:
  - [app.py](app.py): Flask application. Fetches XML feed, parses Atom tags, strips HTML tags for Twitter text, and returns structured JSON with a 5-minute caching layer.
  - [requirements.txt](requirements.txt): Declares Python dependencies (`flask`, `requests`, `beautifulsoup4`).

- 🌐 **Frontend**:
  - [templates/index.html](templates/index.html): HTML structure using semantic tags, accessible forms, and dark-mode scripts.
  - [static/css/style.css](static/css/style.css): Modern CSS design using CSS variables, OKLCH colors, `light-dark()` overrides, custom scrollbars, and animations.
  - [static/js/main.js](static/js/main.js): Frontend controller. Handles UI rendering, search/filter queries, card selection highlights, Twitter character count matching, and X web intents.

---

## 🔄 Data & UI Flow

Here is how data flows through the application:

```mermaid
graph TD
    A[User visits UI / clicks Refresh] --> B[JS requests /api/notes]
    B --> C{Force parameter true OR Cache expired?}
    C -- Yes --> D[Backend fetches XML from Google Docs]
    D --> E[Backend parses XML and updates cache]
    C -- No --> F[Backend fetches from memory cache]
    E --> G[Backend returns JSON]
    F --> G
    G --> H[JS renders notes and categories]
    H --> I[User selects a note card]
    I --> J[Composer unfolds and loads templated tweet]
    J --> K[User edits text and clicks Post on X]
    K --> L[X Web Intent opens in new window]
```

---

## 🚀 How to Run the Application

### 1. Install Dependencies
Make sure you have Python 3 installed. Navigate to the project root and run:
```bash
pip install -r requirements.txt
```

### 2. Start the Server
Start the Flask development server:
```bash
python app.py
```
By default, the server runs on `http://127.0.0.1:8080/`.

### 3. Open in Browser
Open your browser and navigate to:
[http://127.0.0.1:8080/](http://127.0.0.1:8080/)
