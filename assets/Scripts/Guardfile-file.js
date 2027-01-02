(function () {
  "use strict";

  // ==========================================
  // CONFIGURATION - SINGLE GOOGLE SHEETS SOURCE
  // ==========================================

  const ALL_FILES_CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vTagonyub0K84Tg9xZVxeLhQ8rfb417bTqKwSP3xzhkQ5mbnZY6mOFFdB6kK8Hl0EZtYY7t3e8qd-kO/pub?gid=51131841&single=true&output=csv";

  // gid of the "Calendars" tab
  const CALENDARS_GID = "PASTE_CALENDARS_GID_HERE";

  const CALENDARS_CSV_URL =
    ALL_FILES_CSV_URL.replace(/gid=\d+/, "gid=" + CALENDARS_GID);

  const CATEGORIES = [
    "Acts",
    "Rules",
    "Orders",
    "Paddy Msp",
    "Procurement Guideline",
    "Food Policy",
    "Miscellaneous"
  ];

  // Categories named by season/year: the year in the name decides the order
  const YEAR_FIRST_CATEGORIES = [
    "food policy",
    "paddy msp",
    "procurement guideline"
  ];

  let allFilesData = [];
  let allFilesDataPromise = null;
  let allFilesDataTable = null;
  let calendarRows = [];

  // Reason the Calendars sheet could not be read (empty if it loaded)
  let yearlyError = "";

  // ==========================================
  // COMMON FUNCTIONS
  // ==========================================

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (char) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
      }[char];
    });
  }

  function getSafeURL(url) {
    const value = String(url || "").trim();

    try {
      const parsed = new URL(value, window.location.origin);

      if (
        parsed.protocol === "https:" ||
        parsed.protocol === "http:"
      ) {
        return parsed.href;
      }
    } catch (error) {
      console.warn("Invalid document URL:", value);
    }

    return "";
  }

  function normalizeCategory(value) {
    return String(value || "").trim().toLowerCase();
  }

  function formatDate(rawDate) {
    const value = String(rawDate || "").trim();
    const parts = value.split("/");

    if (parts.length === 3) {
      const [dd, mm, yyyy] = parts;

      if (
        dd.length <= 2 &&
        mm.length <= 2 &&
        yyyy.length === 4
      ) {
        const day = dd.padStart(2, "0");
        const month = mm.padStart(2, "0");

        return {
          display: `${day}-${month}-${yyyy}`,
          sort: `${yyyy}-${month}-${day}`
        };
      }
    }

    return {
      display: value,
      sort: ""
    };
  }

  // ==========================================
  // SORTING FOR CATEGORY TABS
  // ==========================================

  // Year taken from the name, e.g. "KMS 2026-27" gives 2026
  function getNameYear(text) {
    const match = String(text || "").match(/(?<!\d)(?:19|20)\d{2}(?!\d)/);
    return match ? Number(match[0]) : 0;
  }

  // Newest first
  function compareDocuments(a, b, category) {

    const byYear = getNameYear(b.Subject) - getNameYear(a.Subject);

    const byDate = (b.SortDate || "").localeCompare(a.SortDate || "");

    const byName = b.Subject.localeCompare(a.Subject, undefined, {
      numeric: true,
      sensitivity: "base"
    });

    const yearFirst = YEAR_FIRST_CATEGORIES.includes(
      normalizeCategory(category)
    );

    return yearFirst
      ? byYear || byDate || byName
      : byDate || byYear || byName;
  }

  // ==========================================
  // LOAD ALL FILES CSV - ONLY ONE DATA SOURCE
  // ==========================================

  function loadAllFilesData() {

    if (allFilesDataPromise) {
      return allFilesDataPromise;
    }

    function parseCSV(url) {
      return new Promise(function (resolve, reject) {
        Papa.parse(url, {
          download: true,
          header: true,
          skipEmptyLines: true,
          complete: function (results) {
            resolve(results.data || []);
          },
          error: reject
        });
      });
    }

    allFilesDataPromise = Promise.all([
      parseCSV(ALL_FILES_CSV_URL),

      // If this sheet fails, the other tabs still load
      parseCSV(CALENDARS_CSV_URL)
        .then(function (rows) {
          if (CALENDARS_GID.indexOf("PASTE_") === 0) {
            yearlyError = "Calendars gid is not set in Guardfile-file.js";
          } else if (!rows.length || !("Category" in rows[0])) {
            yearlyError = "Calendars sheet is empty, not published or the gid is wrong";
          }
          return rows;
        })
        .catch(function (error) {
          console.warn("Calendars sheet not loaded:", error);
          yearlyError = CALENDARS_GID.indexOf("PASTE_") === 0
            ? "Calendars gid is not set in Guardfile-file.js"
            : "Calendars sheet is not published or the gid is wrong";
          return [];
        })
    ])
      .then(function (sheets) {

        // Kept separately for the Govt. Calendars tab
        calendarRows = sheets[1].filter(function (row) {
          return normalizeCategory(row["Category"]) === "calendars";
        });

        // Calendars themselves stay out of the document tabs
        const yearly = sheets[1].filter(function (row) {
          return YEAR_FIRST_CATEGORIES.includes(
            normalizeCategory(row["Category"])
          );
        });

        // A file present in both sheets is shown once
        const yearlyFiles = new Set(yearly.map(function (row) {
          return row["File ID"];
        }));

        const data = sheets[0].filter(function (row) {
          return !yearlyFiles.has(row["File ID"]);
        }).concat(yearly);

      allFilesData = data.map(function (row) {

        const dateInfo = formatDate(row["Date"]);

        return {
          "S.N": row["S.N"] || "",
          "Folder Name": row["Folder Name"] || "",
          "Category": String(row["Category"] || "").trim(),
          "Letter No.": row["Letter No."] || "",
          "Date": dateInfo.display,
          "SortDate": dateInfo.sort,
          "Subject": String(row["Subject"] || "")
            .replace(/_/g, " ")
            .replace(/\.pdf$/i, "")
            .trim(),

          // Short link; falls back to the Drive link if there is no ID
          "Link": row["Download ID"]
            ? getSafeURL(
                "https://saratrout.in/downloads/" +
                String(row["Category"] || "").replace(/ /g, "") +
                "/" + row["Download ID"]
              )
            : getSafeURL(row["Link"]),
          "File ID": row["File ID"] || "",
          "Button": row["Button"] || "",
          "Direct Google Link": row["Direct Google Link"] || "",
          "Download ID": row["Download ID"] || "",
          "htaccess link": row["htaccess link"] || "",
          "File Size (MB)": row["File Size (MB)"] || "",
          "File Created Date": row["File Created Date"] || ""

        };

      }).filter(function (row) {
        return row.Subject || row.Link;
      });

      if (allFilesData.length === 0) {
        throw new Error("No valid documents found.");
      }

          return allFilesData;
      });

    return allFilesDataPromise;
  }

  // ==========================================
  // PLACEHOLDER / ERROR FUNCTIONS
  // ==========================================

  function updateAllPlaceholders(message) {

    const categories = [...CATEGORIES, "AllFiles"];

    categories.forEach(function (cat) {

      const tabDiv = document.getElementById(
        cat === "AllFiles" ? "tab-AllFiles" : `tab-${cat}`
      );

      if (!tabDiv) return;

      const placeholder = tabDiv.querySelector(
        ".csv-table-placeholder"
      );

      if (placeholder) {
        placeholder.innerHTML = message;
      }

    });
  }

  function showErrorMessage(errorText) {

    const categories = [...CATEGORIES, "AllFiles"];

    categories.forEach(function (cat) {

      const tabDiv = document.getElementById(
        cat === "AllFiles" ? "tab-AllFiles" : `tab-${cat}`
      );

      if (!tabDiv) return;

      const placeholder = tabDiv.querySelector(
        ".csv-table-placeholder"
      );

      if (placeholder) {

        placeholder.innerHTML = `
          <div style="
            text-align:center;
            padding:40px;
            background:#fff3f3;
            border-radius:8px;
          ">
            <h3 style="color:#d32f2f;">
              ⚠️ Error Loading Documents
            </h3>
            <p style="color:#666;">
              ${escapeHTML(errorText)}
            </p>
            <p style="color:#999;">
              Please refresh the page or try again later.
            </p>
          </div>
        `;

      }

    });

  }

  // ==========================================
  // CATEGORY TABLE
  // Act / Rules / Order / MSP / Procurement /
  // Food / Misc
  // ==========================================

  function buildTableHTML(category) {

    const filtered = allFilesData.filter(function (row) {

      return normalizeCategory(row["Category"]) ===
        normalizeCategory(category);

    });

    filtered.sort(function (a, b) {
      return compareDocuments(a, b, category);
    });

    // Yearly categories come from the Calendars sheet
    const isYearly = YEAR_FIRST_CATEGORIES.includes(
      normalizeCategory(category)
    );

    const tableHeader = `
      <table class="csv-table has-size">
        <thead>
          <tr>
            <th>S.No.</th>
            <th>Subject</th>
            <th>Size</th>
            <th>Download</th>
            <th>Share</th>
          </tr>
        </thead>
    `;

    if (filtered.length === 0) {

      return tableHeader + `
        <tbody>
          <tr>
            <td colspan="5"
                style="text-align:center;padding:40px;">
              📁 No documents for ${escapeHTML(category)}
              ${isYearly && yearlyError
                ? "<br><small>" + escapeHTML(yearlyError) + "</small>"
                : ""}
            </td>
          </tr>
        </tbody>
      </table>
      `;

    }

    const rowsHtml = filtered.map(function (row, idx) {

      const subject = escapeHTML(row["Subject"] || "Untitled");

      const link = row["Link"];

      const downloadButton = link
        ? `<a href="${escapeHTML(link)}"
              target="_blank"
              rel="noopener noreferrer">
              <button class="download-btn">Download</button>
           </a>`
        : "—";

      const shareText = encodeURIComponent(
        "📄 " + (row["Subject"] || "Document") +
        "\n🔗 " + link
      );

      const shareButton = link
        ? `<a href="https://wa.me/?text=${shareText}"
              target="_blank"
              rel="noopener noreferrer">
              <button class="share-btn">Share</button>
           </a>`
        : "—";

      return `
        <tr>
          <td>${idx + 1}</td>
          <td>${subject}</td>
          <td>${row["File Size (MB)"]
            ? escapeHTML(row["File Size (MB)"]) + " MB"
            : "—"}</td>
          <td>${downloadButton}</td>
          <td>${shareButton}</td>
        </tr>
      `;

    }).join("");

    return tableHeader + `<tbody>${rowsHtml}</tbody></table>`;
  }

  // ==========================================
  // POPULATE CATEGORY TABS
  // ==========================================

  function populateTableForCategory(category) {

    const tabDiv = document.getElementById(`tab-${category}`);

    if (!tabDiv) {
      console.error("Tab container not found:", category);
      return;
    }

    const placeholder = tabDiv.querySelector(
      ".csv-table-placeholder"
    );

    if (!placeholder) {
      console.error("Placeholder not found:", category);
      return;
    }

    placeholder.innerHTML = buildTableHTML(category);
  }

  function loadAllCSVTables() {

    updateAllPlaceholders("⏳ Loading documents...");

    loadAllFilesData()

      .then(function () {

        CATEGORIES.forEach(function (category) {
          populateTableForCategory(category);
        });

      })

      .catch(function (error) {

        console.error("CSV Load Error:", error);

        showErrorMessage(error.message);

      });

  }

  // ==========================================
  // ALL FILES TAB
  // ==========================================

  function loadAllFilesTab() {

    const container = document.getElementById("tab-AllFiles");

    if (!container) return;

    const placeholder = container.querySelector(
      ".csv-table-placeholder"
    );

    if (!placeholder) return;

    placeholder.innerHTML = `
      <div style="text-align:center;padding:40px;">
        ⏳ Loading All Files...
      </div>
    `;

    loadAllFilesData()

      .then(function (data) {

        if (allFilesDataTable) {

          allFilesDataTable.destroy();
          allFilesDataTable = null;

        }

        const tableContainer = document.createElement("div");

        tableContainer.className = "sara-table-container-v2";

        tableContainer.innerHTML = `
          <table id="saraCsvTableV2" class="display nowrap">

            <thead>
              <tr>
                <th>Index</th>
                <th>Letter No.</th>
                <th>Date</th>
                <th>Subject</th>
                <th>Download</th>
                <th>Size</th>
              </tr>
            </thead>

            <tbody></tbody>

          </table>
        `;

        placeholder.innerHTML = "";

        placeholder.appendChild(tableContainer);

        // Latest date first

        // ALL FILES leaves out Paddy MSP, Proc Guidelines and Food Policy
        const otherFiles = data.filter(function (row) {
          return !YEAR_FIRST_CATEGORIES.includes(
            normalizeCategory(row["Category"])
          );
        });

        const sortedData = otherFiles.sort(function (a, b) {

          if (!a.SortDate && !b.SortDate) return 0;

          if (!a.SortDate) return 1;

          if (!b.SortDate) return -1;

          return b.SortDate.localeCompare(a.SortDate);

        });

        const tbody = $("#saraCsvTableV2 tbody");

        sortedData.forEach(function (row, index) {

          const downloadButton = row["Link"]
            ? `<a href="${escapeHTML(row["Link"])}"
                  target="_blank"
                  rel="noopener noreferrer">
                  <button class="sara-download-btn">
                    Download
                  </button>
               </a>`
            : "—";

          const tableRow = `
            <tr>

              <td data-label="S.N.">
                ${index + 1}
              </td>

              <td data-label="Letter No.">
                ${escapeHTML(row["Letter No."])}
              </td>

              <td data-label="Date"
                  data-order="${escapeHTML(row["SortDate"])}">
                ${escapeHTML(row["Date"])}
              </td>

              <td data-label="Subject">
                ${escapeHTML(row["Subject"])}
              </td>

              <td data-label="Download">
                ${downloadButton}
              </td>

              <td data-label="File Size">
                ${escapeHTML(row["File Size (MB)"] || "—")}
              </td>

            </tr>
          `;

          tbody.append(tableRow);

        });

        // Initialize DataTable

        allFilesDataTable = $("#saraCsvTableV2").DataTable({

          responsive: true,

          pageLength: 10,

          lengthMenu: [
            [5, 10, 25, 50, 100, -1],
            [5, 10, 25, 50, 100, "All"]
          ],

          autoWidth: false,

          order: [[2, "desc"]],

          columnDefs: [
            {
              targets: 0,
              orderable: false
            }
          ],

          language: {

            search: "Search:",

            lengthMenu: "Show _MENU_ entries",

            info: "Showing _START_ to _END_ of _TOTAL_ entries",

            infoEmpty: "No records available",

            infoFiltered: "(filtered from _MAX_ total entries)",

            paginate: {
              first: "First",
              last: "Last",
              next: "Next",
              previous: "Previous"
            }

          },

          drawCallback: function () {

            const api = this.api();

            api.column(0, {
              page: "current"
            }).nodes().each(function (cell, i) {

              cell.innerHTML =
                i + 1 + (api.page() * api.page.len());

            });

          }

        });

      })

      .catch(function (error) {

        console.error("All Files Error:", error);

        placeholder.innerHTML = `
          <div style="text-align:center;padding:50px;">
            <h2 style="color:#0083ed;">ALL FILES</h2>
            <p style="color:#666;">
              Failed to load data. Please try again later.
            </p>
            <p style="color:#999;">
              ${escapeHTML(error.message)}
            </p>
          </div>
        `;

      });

  }

  // ==========================================
  // GOVERNMENT CALENDARS
  // ==========================================

  function buildCalendarHTML() {

    const years = {};

    calendarRows.forEach(function (row) {

      const name = String(row["Subject"] || "").trim();
      const id = String(row["Download ID"] || "").trim();
      const year = (name.match(/20\d{2}/) || [])[0];
      const ext = (name.match(/\.(pdf|jpe?g|png)$/i) || [])[1];

      if (!id || !year || !ext) return;

      const type = ext.toLowerCase() === "pdf" ? "pdf" : "image";

      years[year] = years[year] || {};

      // With two files of one type, the latest one (has a Short Name) wins
      if (!years[year][type] || row["Short Name"]) {
        years[year][type] = {
          link: "https://saratrout.in/downloads/Calendars/" + id,
          size: row["File Size (MB)"]
        };
      }

    });

    function sizeCell(file) {
      return file && file.size
        ? `<td>${escapeHTML(file.size)} MB</td>`
        : "<td>—</td>";
    }

    function cell(file) {
      return file
        ? `<td><a href="${escapeHTML(file.link)}" target="_blank"
                  rel="noopener noreferrer">DOWNLOAD</a></td>`
        : "<td>—</td>";
    }

    const rows = Object.keys(years)
      .sort(function (a, b) { return b - a; })
      .map(function (year) {
        return `<tr><td>Calendar ${year}</td>
          ${cell(years[year].pdf)}${sizeCell(years[year].pdf)}
          ${cell(years[year].image)}${sizeCell(years[year].image)}</tr>`;
      })
      .join("");

    const empty = `<tr><td colspan="5">
      No calendars found. ${escapeHTML(yearlyError)}</td></tr>`;

    return `
      <table class="csv-table">
        <thead>
          <tr><th>Calendar Year</th><th>PDF</th><th>Size (P)</th><th>JPG</th><th>Size (J)</th></tr>
        </thead>
        <tbody>${rows || empty}</tbody>
      </table>
    `;
  }

  function loadGovtCalendars() {

    const placeholder = document.querySelector(
      "[id='tab-Govt Calendars'] .csv-table-placeholder"
    );

    if (!placeholder) return;

    loadAllFilesData()

      .then(function () {
        placeholder.innerHTML = buildCalendarHTML();
      })

      .catch(function (error) {
        showErrorMessage(error.message);
      });

  }

  // ==========================================
  // TAB CLICK HANDLER
  // ==========================================

  function initTabs() {

    const tabStrip = document.querySelector(
      ".sarat-docs .tab-strip"
    );

    if (!tabStrip) return;

    const tabButtons = tabStrip.querySelectorAll(".tab-item");

    const containers = {};

    tabButtons.forEach(function (btn) {
      const category = btn.getAttribute("data-category");
      containers[category] = document.getElementById("tab-" + category);
    });

    function activateTab(category) {

      // Update active tab

      tabButtons.forEach(function (btn) {

        const btnCat = btn.getAttribute("data-category");

        btn.classList.toggle("active", btnCat === category);

      });

      // Show / hide tab containers

      Object.keys(containers).forEach(function (key) {

        if (containers[key]) {

          containers[key].style.display =
            key === category ? "block" : "none";

        }

      });

      // Load corresponding content

      if (category === "AllFiles") {

        loadAllFilesTab();

      } else if (category === "Govt Calendars") {

        loadGovtCalendars();

      } else if (CATEGORIES.includes(category)) {

        if (allFilesData.length > 0) {

          populateTableForCategory(category);

        } else {

          loadAllFilesData()

            .then(function () {
              populateTableForCategory(category);
            })

            .catch(function (error) {
              showErrorMessage(error.message);
            });

        }

      }

    }

    // Tab click events

    tabButtons.forEach(function (btn) {

      btn.addEventListener("click", function (e) {

        e.preventDefault();

        const category = this.getAttribute("data-category");

        activateTab(category);

      });

    });

    // Initial active tab

    activateTab("AllFiles");

  }

  // ==========================================
  // INITIALIZE EVERYTHING
  // ==========================================

  document.addEventListener("DOMContentLoaded", function () {

    initTabs();

    loadAllCSVTables();

  });

})();
