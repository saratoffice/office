(function () {
  "use strict";

  // ==========================================
  // CONFIGURATION
  // ==========================================

  const CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vTagonyub0K84Tg9xZVxeLhQ8rfb417bTqKwSP3xzhkQ5mbnZY6mOFFdB6kK8Hl0EZtYY7t3e8qd-kO/pub?gid=51131841&single=true&output=csv";

  const PAPAPARSE_URL =
    "https://cdn.jsdelivr.net/npm/papaparse@5.4.1/papaparse.min.js";

  const DRIVE = "https://drive.google.com/uc?export=download&id=";
  const DOCS = "https://docs.google.com/uc?export=download&id=";

  // ==========================================
  // CALENDAR LINKS (fixed list)
  // ==========================================

  const redirects = {
    "/cal2027.pdf": DRIVE + "1HQab9G5Va2jXk0CrECz7JYFUDRUon6Jz",
    "/cal2027.jpeg": DRIVE + "1lruqTtFOr7IuQLDM8IgOLMjlKJg00cZj",
    "/cal2026.pdf": DRIVE + "1jc_oIf5tSoTTaZq3IbtT3DSlWnrq8rzG",
    "/cal2026.jpg": DRIVE + "1f3PM0UYG9Iad2ULI5dHiJ5FkP5YBwWp7",
    "/cal2025.pdf": DOCS + "12gGs7CJSUvNzNAacYuwQa4tro7IYaegM",
    "/cal2025.jpg": DOCS + "12aqGCOOyRx5NYf3nHGQrjihTAzIJTN8N",
    "/cal2024.pdf": DOCS + "19kRKHCdNnXDDl3vGRSielHLtCaoxHlk7",
    "/cal2024.jpg": DOCS + "19odhMvJXJGUwtTEUVpExbU0M354ehOJA",
    "/cal2023.pdf": DOCS + "19vUcPhlmQgNCJV3XpnZqAHkUXuF4AWQd",
    "/cal2023.jpg": DOCS + "19ohGTvexeEyCVV79lHrkif6l5kqmmOJ4",
    "/cal2022.pdf": DOCS + "19kT2padJ7EErVjiZ-Eq2SijhAOHWNhHN",
    "/cal2022.jpg": DOCS + "19wsvnjKYOjKoIZdIKREamtF3UgFwVjtv",
    "/cal2021.pdf": DOCS + "19oNCHuuHoTWkUxC86oR8X-qJoEPkw4LA",
    "/cal2021.jpg": DOCS + "19oN4__ws5i5aDNSrBzSTk8m4lvo5FXTc",
    "/cal2020.pdf": DOCS + "19kIL8uumVl-77SCCdlswrMFKRSiA95zH",
    "/cal2020.jpg": DOCS + "19gtRaRov0YGAV6BeAQGM_0_2t6wP-1gp",
    "/cal2019.pdf": DOCS + "19kCM8xIY0Y-kGMYfyuXEMLswIx6POj-H",
    "/cal2019.jpg": DOCS + "19orjKyUum1jaADOSZA2LzIe9mV-tdaNH",
    "/cal2018.pdf": DOCS + "19fnCsvD3xkchwngxS_q9vdVrZccf2ouC",
    "/cal2018.jpg": DOCS + "19iRxOe2Nq25RUXpf3YzwxTM030KqOTzF",
    "/cal2017.pdf": DOCS + "19p9mFN2B9JUWt5jCV2h0Kh7fFkROZO_o",
    "/cal2017.jpg": DOCS + "19rFtaSLuHRVVHcZdNtVzSd_e8ExKV7ja",
    "/cal2016.pdf": DOCS + "19vKhsgbfBV1x7t1kcsoSKaOCz72sCf9d",
    "/cal2016.jpg": DOCS + "19ibKAzzUzYaEY0fJDOFLPYYHdjibk-Uv",
    "/cal2015.pdf": DOCS + "19i0qPtAnudzjuIKZnUBwbxVO4IoIssVe",
    "/cal2015.jpg": DOCS + "19jJUeKUpVlZPvbiHRmvfPKzJE_vvF2WR",
    "/cal2014.pdf": DOCS + "19pClC5GzgrsH716ysSfArtl-CkJ4zh7P",
    "/cal2014.jpg": DOCS + "19umf_frNz8Y-VfD12TlgdaCv_dRmMyqX",
    "/cal2013.pdf": DOCS + "19hXEmII3yO4DxiAJXusaDb0KjVhF_zGp",
    "/cal2013.jpg": DOCS + "19rhAS62ATjWYTWWq1hF3b4DCIHiV5afo",
    "/cal2012.pdf": DOCS + "19u23z_ubId4iXMuv_xdQOMmEo329Y5rU",
    "/cal2012.jpg": DOCS + "19hv6USzYZFaNyHnGzBa2PL-kuShks--s"
  };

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

  // ==========================================
  // GOOGLE SHEET LOOKUP
  // ==========================================

  function redirectFromSheet(id) {
    Papa.parse(CSV_URL, {
      download: true,
      header: true,
      skipEmptyLines: true,

      complete: function (results) {
        const row = results.data.find(function (r) {
          return String(r["Download ID"] || "").trim().toUpperCase() === id;
        });

        const link = row ? String(row["Link"] || "").trim() : "";

        // Only ever redirect to Google
        if (/^https:\/\/(docs|drive)\.google\.com\//.test(link)) {
          window.location.replace(link);
        } else {
          show("File not found.");
        }
      },

      error: function () {
        show("Could not load the file list. Please refresh and try again.");
      }
    });
  }

  // ==========================================
  // START
  // ==========================================

  const path = window.location.pathname;

  // 1. Calendar links
  if (Object.prototype.hasOwnProperty.call(redirects, path)) {
    window.location.replace(redirects[path]);
    return;
  }

  // 2. Sheet links: /downloads/FoodPolicy/FID-0001
  const match = path.match(/^\/downloads\/[^\/]+\/(FID-\d+)\/?$/i);

  if (match) {
    whenReady(function () {
      show("Preparing your download...");
      loadPapaParse(function () {
        redirectFromSheet(match[1].toUpperCase());
      });
    });
    return;
  }

  // 3. Anything else goes to the home page
  window.location.replace(window.location.origin + "/");
})();
