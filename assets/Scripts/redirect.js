(function () {
  "use strict";

  // ==========================================
  // CONFIGURATION
  // ==========================================

  // gid of the "Calendars" tab: the number after #gid= in the browser address
  const CALENDARS_GID = "PASTE_CALENDARS_GID_HERE";

  const PUBLISHED =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vTagonyub0K84Tg9xZVxeLhQ8rfb417bTqKwSP3xzhkQ5mbnZY6mOFFdB6kK8Hl0EZtYY7t3e8qd-kO/pub?single=true&output=csv&gid=";

  const ALL_FILES_CSV_URL = PUBLISHED + "51131841";
  const CALENDARS_CSV_URL = PUBLISHED + CALENDARS_GID;

  const PAPAPARSE_URL =
    "https://cdn.jsdelivr.net/npm/papaparse@5.4.1/papaparse.min.js";

  // ==========================================
  // HELPERS
  // ==========================================

  function show(text) {
    let p = document.getElementById("message");

    if (!p) {
      p = document.createElement("p");
      p.id = "message";
      document.body.appendChild(p);
    }

    p.textContent = text;
  }

  function whenReady(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  function loadPapaParse(onReady) {
    if (window.Papa) {
      onReady();
      return;
    }

    const script = document.createElement("script");
    script.src = PAPAPARSE_URL;
    script.onload = onReady;
    script.onerror = function () {
      show("Could not load the page. Please refresh and try again.");
    };
    document.head.appendChild(script);
  }

  // Look through the sheets in turn, then go to the matching row's Link
  function redirectFromSheet(csvUrls, columns, value) {
    if (csvUrls.length === 0) {
      show("File not found.");
      return;
    }

    Papa.parse(csvUrls[0], {
      download: true,
      header: true,
      skipEmptyLines: true,

      complete: function (results) {
        const row = results.data.find(function (r) {
          return columns.some(function (column) {
            return String(r[column] || "").trim().toLowerCase() === value;
          });
        });

        const link = row ? String(row["Link"] || "").trim() : "";

        // Only ever redirect to Google
        if (/^https:\/\/(docs|drive)\.google\.com\//.test(link)) {
          window.location.replace(link);
        } else {
          redirectFromSheet(csvUrls.slice(1), columns, value);
        }
      },

      error: function () {
        show("Could not load the file list. Please refresh and try again.");
      }
    });
  }

  function start(csvUrls, columns, value) {
    whenReady(function () {
      show("Preparing your download...");
      loadPapaParse(function () {
        redirectFromSheet(csvUrls, columns, value.toLowerCase());
      });
    });
  }

  // ==========================================
  // START
  // ==========================================

  const path = window.location.pathname;

  // 1. ID links: /downloads/FoodPolicy/FPL-0001 or .../FID-0001
  const idMatch = path.match(/^\/downloads\/[^\/]+\/([A-Z]{3}-\d+)\/?$/i);

  if (idMatch) {
    const sheets = /^FID-/i.test(idMatch[1])
      ? [ALL_FILES_CSV_URL, CALENDARS_CSV_URL]
      : [CALENDARS_CSV_URL];

    start(sheets, ["Download ID", "Old ID"], idMatch[1]);
    return;
  }

  // 2. Calendar links: /cal2027.pdf
  const calendarMatch = path.match(/^\/([^\/]+\.(?:pdf|jpe?g|png))$/i);

  if (calendarMatch) {
    start([CALENDARS_CSV_URL], ["Short Name"], calendarMatch[1]);
    return;
  }

  // 3. Anything else goes to the home page
  window.location.replace(window.location.origin + "/");
})();
