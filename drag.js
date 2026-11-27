const AUTO_SCROLL_ZONE = 64;
const AUTO_SCROLL_MAX_SPEED = 18;

function autoScrollSpeed(y) {
  const bottom = window.innerHeight;
  if (y < AUTO_SCROLL_ZONE) {
    return -AUTO_SCROLL_MAX_SPEED * Math.min(1, (AUTO_SCROLL_ZONE - y) / AUTO_SCROLL_ZONE);
  }
  if (y > bottom - AUTO_SCROLL_ZONE) {
    return AUTO_SCROLL_MAX_SPEED * Math.min(1, (y - (bottom - AUTO_SCROLL_ZONE)) / AUTO_SCROLL_ZONE);
  }
  return 0;
}

const rowsOf = (listEl) => [...listEl.querySelectorAll(":scope > li")];

function rowAfter(listEl, y) {
  let closest = { offset: Number.NEGATIVE_INFINITY, element: null };
  for (const row of rowsOf(listEl)) {
    const box = row.getBoundingClientRect();
    const offset = y - box.top - box.height / 2;
    if (offset < 0 && offset > closest.offset) closest = { offset, element: row };
  }
  return closest.element;
}

function showDropLine(listEl, line, after) {
  const rows = rowsOf(listEl);
  if (rows.length === 0) return;
  const last = rows[rows.length - 1];
  const y = after ? after.offsetTop : last.offsetTop + last.offsetHeight;
  line.style.top = `${y}px`;
  if (!line.isConnected) listEl.appendChild(line);
}

const keysOf = (listEl) => rowsOf(listEl).map((li) => li.dataset.key);

export function handle() {
  const h = document.createElement("span");
  h.className = "drag-handle";
  h.textContent = "⠿";
  h.title = "ドラッグして並べ替え";
  h.setAttribute("draggable", "true");
  return h;
}

export function enableDragReorder(listEl, onReorder) {
  let dragging = null;
  let dropBefore = null;
  let dropped = false;
  let pointerY = null;
  let lastDragoverAt = 0;
  let scrollFrame = 0;

  const line = document.createElement("div");
  line.className = "drop-line";

  function autoScrollStep() {
    scrollFrame = 0;
    if (!dragging) return;
    if (pointerY != null && performance.now() - lastDragoverAt < 200) {
      const speed = autoScrollSpeed(pointerY);
      const scroller = document.scrollingElement;
      const before = scroller.scrollTop;
      if (speed !== 0) scroller.scrollTop += speed;
      if (scroller.scrollTop !== before && line.isConnected) {
        dropBefore = rowAfter(listEl, pointerY);
        showDropLine(listEl, line, dropBefore);
      }
    }
    scrollFrame = requestAnimationFrame(autoScrollStep);
  }

  document.addEventListener("dragover", (event) => {
    if (!dragging) return;
    pointerY = event.clientY;
    lastDragoverAt = performance.now();
  });

  listEl.addEventListener("dragstart", (event) => {
    const h = event.target.closest?.(".drag-handle");
    if (!h) return;
    dragging = h.closest("li");
    dropBefore = dragging.nextElementSibling;
    dropped = false;
    pointerY = null;
    dragging.classList.add("dragging");
    if (!scrollFrame) scrollFrame = requestAnimationFrame(autoScrollStep);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", dragging.dataset.key);
  });

  listEl.addEventListener("dragover", (event) => {
    if (!dragging) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    dropBefore = rowAfter(listEl, event.clientY);
    showDropLine(listEl, line, dropBefore);
  });

  listEl.addEventListener("dragleave", (event) => {
    if (!dragging || listEl.contains(event.relatedTarget)) return;
    line.remove();
  });

  listEl.addEventListener("drop", (event) => {
    if (!dragging) return;
    event.preventDefault();
    dropped = true;
  });

  listEl.addEventListener("dragend", () => {
    if (!dragging) return;
    cancelAnimationFrame(scrollFrame);
    scrollFrame = 0;
    line.remove();
    dragging.classList.remove("dragging");
    const moved = dragging;
    dragging = null;
    if (!dropped || dropBefore === moved || dropBefore === moved.nextElementSibling) return;
    if (dropBefore == null) listEl.appendChild(moved);
    else listEl.insertBefore(moved, dropBefore);
    onReorder(keysOf(listEl));
  });
}
