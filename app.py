import os
import time
import requests
import xml.etree.ElementTree as ET
from flask import Flask, render_template, jsonify, request
from bs4 import BeautifulSoup

app = Flask(__name__)

# Simple in-memory cache
feed_cache = {
    "data": None,
    "last_fetched": 0
}
CACHE_DURATION = 300  # 5 minutes

def parse_release_notes(xml_content):
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    try:
        root = ET.fromstring(xml_content)
    except Exception as e:
        raise ValueError(f"Failed to parse XML: {str(e)}")

    entries = root.findall('atom:entry', ns)
    parsed_items = []

    for idx, entry in enumerate(entries):
        title_el = entry.find('atom:title', ns)
        date = title_el.text if title_el is not None else "Unknown Date"
        
        # Link extraction
        link_el = entry.find('atom:link[@rel="alternate"]', ns)
        if link_el is None:
            link_el = entry.find('atom:link', ns)
        link = link_el.attrib.get('href', '') if link_el is not None else "https://cloud.google.com/bigquery/docs/release-notes"
        
        content_el = entry.find('atom:content', ns)
        if content_el is None or content_el.text is None:
            continue
            
        content_html = content_el.text
        soup = BeautifulSoup(content_html, 'html.parser')
        
        current_type = "Update"
        current_elements = []
        item_sub_idx = 0
        
        for child in soup.contents:
            if child.name == 'h3':
                if current_elements:
                    html_content = "".join([str(x) for x in current_elements]).strip()
                    text_content = BeautifulSoup(html_content, 'html.parser').get_text(separator=' ').strip()
                    # Normalize whitespace
                    text_content = " ".join(text_content.split())
                    parsed_items.append({
                        'id': f"note-{idx}-{item_sub_idx}",
                        'date': date,
                        'type': current_type,
                        'html': html_content,
                        'text': text_content,
                        'link': link
                    })
                    item_sub_idx += 1
                    current_elements = []
                current_type = child.get_text().strip()
            else:
                if str(child).strip():
                    current_elements.append(child)
                    
        # Append the last section
        if current_elements:
            html_content = "".join([str(x) for x in current_elements]).strip()
            text_content = BeautifulSoup(html_content, 'html.parser').get_text(separator=' ').strip()
            text_content = " ".join(text_content.split())
            parsed_items.append({
                'id': f"note-{idx}-{item_sub_idx}",
                'date': date,
                'type': current_type,
                'html': html_content,
                'text': text_content,
                'link': link
            })
            
    return parsed_items

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/notes')
def get_notes():
    force_refresh = request.args.get('force', 'false').lower() == 'true'
    current_time = time.time()
    
    # Return cache if valid and not forced
    if not force_refresh and feed_cache["data"] and (current_time - feed_cache["last_fetched"] < CACHE_DURATION):
        return jsonify({
            "notes": feed_cache["data"],
            "cached": True,
            "last_fetched": feed_cache["last_fetched"]
        })
        
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    try:
        # Fetch the feed with a 10s timeout
        response = requests.get(url, timeout=10)
        if response.status_code != 200:
            # If fetch fails but we have cached data, return the cached data with an error warning
            if feed_cache["data"]:
                return jsonify({
                    "notes": feed_cache["data"],
                    "cached": True,
                    "last_fetched": feed_cache["last_fetched"],
                    "warning": f"Could not fetch fresh feed (HTTP {response.status_code}). Serving cached version."
                })
            return jsonify({"error": f"Failed to fetch feed: HTTP {response.status_code}"}), response.status_code
            
        notes = parse_release_notes(response.content)
        
        # Update cache
        feed_cache["data"] = notes
        feed_cache["last_fetched"] = current_time
        
        return jsonify({
            "notes": notes,
            "cached": False,
            "last_fetched": current_time
        })
        
    except requests.exceptions.RequestException as e:
        if feed_cache["data"]:
            return jsonify({
                "notes": feed_cache["data"],
                "cached": True,
                "last_fetched": feed_cache["last_fetched"],
                "warning": f"Network error: {str(e)}. Serving cached version."
            })
        return jsonify({"error": f"Network error fetching feed: {str(e)}"}), 500
    except Exception as e:
        return jsonify({"error": f"An error occurred: {str(e)}"}), 500

if __name__ == '__main__':
    port = int(os.environ.get("PORT", 8080))
    app.run(host='0.0.0.0', port=port, debug=True)
