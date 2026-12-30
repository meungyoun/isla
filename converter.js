const sizeData = window.NAIL_SIZE_DATA || {};

const FINGERS = [
  { key: "thumb", label: "엄지" },
  { key: "index", label: "검지" },
  { key: "middle", label: "중지" },
  { key: "ring", label: "약지" },
  { key: "pinky", label: "소지" }
];

const SHAPE_CATEGORIES = [
  { key: "short", label: "숏", shapes: ["숏라운드", "숏오발", "숏코핀", "숏아몬드"] },
  { key: "medium", label: "미디엄", shapes: ["오발", "아몬드", "스퀘어", "코핀"] },
  { key: "long", label: "롱", shapes: ["스틸레토"] }
];

const SHAPE_PATHS = {
  "숏라운드": "M7.2 6h9.6c.7 0 1.2.5 1.2 1.2v10.2c0 2.2-1.4 3.6-3.6 3.6h-4.8c-2.2 0-3.6-1.4-3.6-3.6V7.2C6 6.5 6.5 6 7.2 6z",
  "숏오발": "M12 4C8.5 4 7 7.5 7 12.5v5.5a5 5 0 0 0 10 0v-5.5C17 7.5 15.5 4 12 4z",
  "숏코핀": "M9 4h6l2 14a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3L9 4z",
  "숏아몬드": "M12 3.5C9.5 6.5 7 10 7 14v4a5 5 0 0 0 10 0v-4c0-4-2.5-7.5-5-10.5z",
  "오발": "M12 2C8 2 6.5 6 6.5 12v6.5a5.5 5.5 0 0 0 11 0V12C17.5 6 16 2 12 2z",
  "아몬드": "M12 1.5C9.2 5.5 6.5 9.5 6.5 14.5v3.5a5.5 5.5 0 0 0 11 0v-3.5c0-5-2.7-9-5.5-13z",
  "스퀘어": "M7 3h10a1 1 0 0 1 1 1v14a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V4a1 1 0 0 1 1-1z",
  "코핀": "M8.5 2h7l2 16.5a3.5 3.5 0 0 1-3.5 3.5h-4a3.5 3.5 0 0 1-3.5-3.5L8.5 2z",
  "스틸레토": "M12 1C10.5 7 7 13 7 18.5a5 5 0 0 0 10 0C17 13 13.5 7 12 1z"
};

let sourceShape = "숏라운드";
let targetShape = "오발";
let sameHands = true;
const selectedHosuOverride = {};

function getShapeSVG(shape, w = 24, h = 24) {
  const path = SHAPE_PATHS[shape] || SHAPE_PATHS["오발"];
  const gradId = `inv_${shape.replace(/[^a-zA-Z0-9가-힣]/g, "")}`;
  return `<svg width="${w}" height="${h}" viewBox="0 0 24 24">
    <defs>
      <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#e2a8c2" stop-opacity="0.88"/>
        <stop offset="55%" stop-color="#9ce0be" stop-opacity="0.72"/>
        <stop offset="100%" stop-color="#193328" stop-opacity="0.92"/>
      </linearGradient>
    </defs>
    <path d="${path}" fill="url(#${gradId})" stroke="#9ce0be" stroke-width="1.35"/>
  </svg>`;
}

function parseHosuNumber(raw) {
  if (!raw) return NaN;
  const cleaned = String(raw).replace(/호/g, "").trim();
  if (!cleaned) return NaN;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

function getSourceWidth(shape, hosuNum) {
  const sizes = sizeData[shape];
  if (!sizes || Number.isNaN(hosuNum)) return null;
  const entry = sizes[hosuNum] || sizes[String(hosuNum)];
  return entry ? entry.width : null;
}

function getMatchCandidates(shape, widthVal) {
  const sizes = sizeData[shape];
  if (!sizes || widthVal === null || Number.isNaN(widthVal)) return [];

  const entries = Object.entries(sizes).map(([num, obj]) => ({
    num: Number(num),
    width: obj.width,
    height: obj.height,
    diff: Math.abs(widthVal - obj.width)
  }));

  const minDiff = Math.min(...entries.map((e) => e.diff));
  const EPS = 1e-6;
  return entries
    .filter((e) => Math.abs(e.diff - minDiff) <= EPS)
    .sort((a, b) => a.num - b.num);
}

function resolveConvertedMatch(side, fingerKey, rawHosu) {
  const hosuNum = parseHosuNumber(rawHosu);
  if (Number.isNaN(hosuNum)) return null;

  const sourceWidth = getSourceWidth(sourceShape, hosuNum);
  if (sourceWidth === null) {
    return { missingSource: true, hosuNum };
  }

  const candidates = getMatchCandidates(targetShape, sourceWidth);
  if (!candidates.length) return null;

  const isAmbiguous = candidates.length > 1;
  const defaultCandidate = candidates[candidates.length - 1];
  const slotKey = `${side}_${fingerKey}`;
  const pickedNum = selectedHosuOverride[slotKey];
  const chosen =
    (pickedNum !== undefined && candidates.find((c) => c.num === pickedNum)) ||
    defaultCandidate;
  const alternate = isAmbiguous
    ? candidates.find((c) => c.num !== chosen.num) || candidates[0]
    : null;

  return {
    missingSource: false,
    sourceNum: hosuNum,
    sourceWidth,
    isAmbiguous,
    chosen,
    alternate,
    hosuLabel: `${chosen.num}호`,
    hosuShort: String(chosen.num),
    width: chosen.width,
    height: chosen.height
  };
}

function getGroupedCategories() {
  const listed = new Set(SHAPE_CATEGORIES.flatMap((c) => c.shapes));
  const extras = Object.keys(sizeData).filter((s) => !listed.has(s));
  const categories = SHAPE_CATEGORIES.map((c) => ({
    ...c,
    shapes: c.shapes.filter((s) => Boolean(sizeData[s]))
  }));
  if (extras.length) categories.push({ key: "etc", label: "기타", shapes: extras });
  return categories;
}

function buildShapeSelector(containerId, badgeId, getter, setter) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const categories = getGroupedCategories();
  const allShapes = categories.flatMap((c) => c.shapes);
  if (!allShapes.includes(getter()) && allShapes.length) {
    setter(allShapes[0]);
  }

  container.className = "shape-groups";
  container.innerHTML = categories
    .map(
      (cat) => `
      <div class="shape-group">
        <div class="shape-group-label">${cat.label}</div>
        <div class="shape-grid">
          ${cat.shapes
            .map(
              (shape) => `
              <button type="button" class="shape-btn ${shape === getter() ? "active" : ""}" data-shape="${shape}">
                ${getShapeSVG(shape, 28, 28)}
                <span>${shape}</span>
              </button>
            `
            )
            .join("")}
        </div>
      </div>
    `
    )
    .join("");

  container.querySelectorAll(".shape-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      setter(btn.dataset.shape);
      container.querySelectorAll(".shape-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const badge = document.getElementById(badgeId);
      if (badge) badge.textContent = getter();
      renderHands();
    });
  });

  const badge = document.getElementById(badgeId);
  if (badge) badge.textContent = getter();
}

function buildFingerInputs(containerId, side) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = FINGERS.map(
    (f) => `
      <div class="finger-field">
        <label for="${side}_${f.key}">${f.label}</label>
        <input
          type="text"
          inputmode="numeric"
          id="${side}_${f.key}"
          data-side="${side}"
          data-finger="${f.key}"
          value=""
          placeholder="호"
        />
      </div>
    `
  ).join("");

  container.querySelectorAll("input").forEach((input) => {
    input.addEventListener("input", () => {
      if (side === "left" && sameHands) {
        const rightInput = document.getElementById(`right_${input.dataset.finger}`);
        if (rightInput) rightInput.value = input.value;
      }
      renderHands();
    });
  });
}

function syncRightHandState() {
  const rightPanel = document.getElementById("rightHandPanel");
  if (!rightPanel) return;

  rightPanel.classList.toggle("disabled", sameHands);
  FINGERS.forEach((f) => {
    const leftInput = document.getElementById(`left_${f.key}`);
    const rightInput = document.getElementById(`right_${f.key}`);
    if (!leftInput || !rightInput) return;

    if (sameHands) {
      rightInput.value = leftInput.value;
      rightInput.disabled = true;
    } else {
      rightInput.disabled = false;
    }
  });
}

function hasAnyHandInput() {
  return FINGERS.some((f) => {
    const lRaw = document.getElementById(`left_${f.key}`)?.value.trim();
    const rRaw = document.getElementById(`right_${f.key}`)?.value.trim();
    return Boolean(lRaw) || (!sameHands && Boolean(rRaw));
  });
}

function updatePreviewVisibility() {
  const previewSection = document.getElementById("previewSection");
  if (!previewSection) return;
  previewSection.classList.toggle("is-hidden", !hasAnyHandInput());
}

function updateBorderlineNotice() {
  const noticeEl = document.getElementById("ambiguousNotice");
  if (!noticeEl) return;

  const hasBorderline = FINGERS.some((f) => {
    const lRaw = document.getElementById(`left_${f.key}`)?.value.trim();
    const rRaw = document.getElementById(`right_${f.key}`)?.value.trim();
    const lMatch = resolveConvertedMatch("left", f.key, lRaw);
    const rMatch = resolveConvertedMatch("right", f.key, rRaw);
    return Boolean(lMatch?.isAmbiguous || (!sameHands && rMatch?.isAmbiguous));
  });

  noticeEl.classList.toggle("is-visible", hasBorderline);
  if (hasBorderline) {
    noticeEl.textContent =
      "가로폭 기준 동점 호수가 있어 여유 있는 큰 호수를 기본 추천했어요. 밀착 핏을 원하면 대안 칩을 눌러 바꿔보세요.";
  }
}

function renderSingleHand(side, visualId, summaryId) {
  const visualEl = document.getElementById(visualId);
  const summaryEl = document.getElementById(summaryId);
  if (!visualEl || !summaryEl) return;

  const resolvedList = FINGERS.map((f) => {
    const raw = document.getElementById(`${side}_${f.key}`)?.value.trim();
    return { finger: f, match: resolveConvertedMatch(side, f.key, raw) };
  });

  visualEl.innerHTML = resolvedList
    .map(({ finger: f, match }) => {
      if (!match) {
        return `
          <div class="nail-slot">
            <div class="nail-tip-wrap">${getShapeSVG(targetShape, 24, 40)}</div>
            <span class="nail-slot-label">${f.label}</span>
            <span class="nail-slot-hosu empty">-</span>
            <span class="nail-slot-spec">미입력</span>
          </div>
        `;
      }

      if (match.missingSource) {
        return `
          <div class="nail-slot">
            <div class="nail-tip-wrap">${getShapeSVG(targetShape, 24, 40)}</div>
            <span class="nail-slot-label">${f.label}</span>
            <span class="nail-slot-hosu empty">없음</span>
            <span class="nail-slot-spec">${match.hosuNum}호 미등록</span>
          </div>
        `;
      }

      const svgW = Math.max(18, Math.min(38, match.width * 2.5));
      const svgH = Math.max(30, Math.min(88, match.height * 2.5));
      const altChip =
        match.isAmbiguous && match.alternate
          ? `<button type="button" class="nail-alt-chip" data-side="${side}" data-finger="${f.key}" data-num="${match.alternate.num}">대안 ${match.alternate.num}호</button>`
          : "";

      return `
        <div class="nail-slot">
          <div class="nail-tip-wrap">${getShapeSVG(targetShape, svgW, svgH)}</div>
          <span class="nail-slot-label">${f.label}</span>
          <span class="nail-slot-hosu ${match.isAmbiguous ? "is-borderline" : ""}">${match.hosuLabel}</span>
          ${altChip}
          <span class="nail-slot-spec">${match.width}×${match.height}</span>
        </div>
      `;
    })
    .join("");

  summaryEl.textContent = resolvedList
    .map(({ match }) => (!match || match.missingSource ? "-" : match.hosuShort))
    .join(" - ");
}

function renderHands() {
  if (sameHands) syncRightHandState();
  updatePreviewVisibility();
  renderSingleHand("left", "leftVisual", "leftSummary");
  renderSingleHand("right", "rightVisual", "rightSummary");
  updateBorderlineNotice();
}

function copyResultText() {
  const leftText = document.getElementById("leftSummary")?.textContent || "";
  const rightText = document.getElementById("rightSummary")?.textContent || "";
  const isSame = sameHands || leftText === rightText;
  const prefix = `${sourceShape} → ${targetShape}`;
  const text = isSame
    ? `${prefix} | ${leftText} (왼오 동일)`
    : `${prefix} | 왼: ${leftText} / 오: ${rightText}`;

  navigator.clipboard.writeText(text).then(() => {
    const toast = document.getElementById("copyToast");
    if (!toast) return;
    toast.textContent = `복사됨: ${text}`;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 2000);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  buildShapeSelector("sourceShapeSelector", "sourceShapeBadge", () => sourceShape, (v) => (sourceShape = v));
  buildShapeSelector("targetShapeSelector", "targetShapeBadge", () => targetShape, (v) => (targetShape = v));
  buildFingerInputs("leftInputs", "left");
  buildFingerInputs("rightInputs", "right");
  syncRightHandState();
  renderHands();

  const toggle = document.getElementById("sameHandsToggle");
  if (toggle) {
    toggle.addEventListener("change", (e) => {
      sameHands = e.target.checked;
      syncRightHandState();
      renderHands();
    });
  }

  ["leftVisual", "rightVisual"].forEach((id) => {
    const stage = document.getElementById(id);
    if (!stage) return;
    stage.addEventListener("click", (e) => {
      const chip = e.target.closest(".nail-alt-chip");
      if (!chip) return;
      const side = chip.dataset.side;
      const finger = chip.dataset.finger;
      const nextNum = Number(chip.dataset.num);

      selectedHosuOverride[`${side}_${finger}`] = nextNum;
      if (sameHands) {
        selectedHosuOverride[`left_${finger}`] = nextNum;
        selectedHosuOverride[`right_${finger}`] = nextNum;
      }
      renderHands();
    });
  });

  const copyBtn = document.getElementById("copyBtn");
  if (copyBtn) copyBtn.addEventListener("click", copyResultText);
});