import { DEFAULT_WALL_LENGTH, LEVEL } from "../shared/level";
import { OPTIONAL_OBJECT_TYPES, REQUIRED_OBJECT_TYPES, type LevelDesign, type LevelObject, type Rotation } from "../shared/level-design";
import { levelFootprints } from "../shared/level-geometry";
import { DESIGN_GRID_SIZE, snapToGrid } from "./designer-grid";
import { selectDesignerObject } from "./designer-selection";

type StoredLevel = { revision: number; design: LevelDesign };

export function canRemoveDesignerObject(object: LevelObject, objects: LevelObject[]) {
  if (object.type === "cage" || object.type === "cat") return false;
  return !(REQUIRED_OBJECT_TYPES as readonly string[]).includes(object.type) || objects.filter((item) => item.type === object.type).length > 1;
}

type PaletteItem = { type: Exclude<LevelObject["type"], "cage" | "cat">; label: string; length?: number };
export const DESIGNER_PALETTE = (["sofa", "fireplace", "milk-bowl", ...OPTIONAL_OBJECT_TYPES] as const).flatMap<PaletteItem>((type) =>
  type === "wall"
    ? [{ type, label: "wall", length: DEFAULT_WALL_LENGTH }, { type, label: "long wall", length: DEFAULT_WALL_LENGTH * 2 }]
    : [{ type, label: type }],
);

/** Open an isolated top-down editor; saving publishes the entire selected level. */
export async function openDesigner(slot: number, name: string) {
  const url = `/api/levels/${slot}`;
  const editUrl = `${url}/edit`;
  const start = await fetch(editUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
  if (!start.ok) {
    const data = await start.json().catch(() => ({})) as { editor?: string };
    throw new Error(data.editor ? `${data.editor} is already editing level ${slot}.` : "Could not open level designer");
  }
  const { token } = await start.json() as { token: string };
  const editRequest = (method: string, keepalive = false) => fetch(editUrl, { method, keepalive, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
  let stored: StoredLevel;
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Could not load level");
    stored = await response.json() as StoredLevel;
  } catch (error) {
    await editRequest("DELETE").catch(() => {});
    throw error;
  }
  const design = stored.design;
  const panel = document.createElement("div");
  panel.className = "designer";
  panel.innerHTML = `<div class="designer-toolbar"><strong>Level ${slot} designer</strong><button type="button" data-action="close">Finish editing</button><span role="status"></span></div><div class="designer-body"><canvas width="960" height="768" aria-label="Level layout"></canvas><aside><p>Objects</p><div data-palette></div><hr><div data-selected>Select an object</div><button type="button" data-action="rotate" disabled>Rotate 90°</button><button type="button" data-action="delete" disabled>Remove</button></aside></div>`;
  document.body.append(panel);
  const canvas = panel.querySelector("canvas")!;
  const context = canvas.getContext("2d")!;
  const status = panel.querySelector<HTMLElement>("[role=status]")!;
  const selectedLabel = panel.querySelector<HTMLElement>("[data-selected]")!;
  const rotate = panel.querySelector<HTMLButtonElement>('[data-action="rotate"]')!;
  const remove = panel.querySelector<HTMLButtonElement>('[data-action="delete"]')!;
  const close = panel.querySelector<HTMLButtonElement>('[data-action="close"]')!;
  const retry = document.createElement("button");
  retry.type = "button"; retry.textContent = "Retry save"; retry.hidden = true;
  panel.querySelector(".designer-toolbar")!.append(retry);
  let version = 0, savedVersion = 0;
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  let saving: Promise<void> | undefined;
  let closing = false, leaseLost = false;
  status.textContent = "Changes save automatically.";
  const heartbeat = setInterval(() => {
    void editRequest("PATCH").then((response) => {
      if (response.status === 409) { leaseLost = true; status.textContent = "Editing session expired. Unsaved changes cannot be saved."; }
    }).catch(() => { status.textContent = "Connection problem. Your editing session may expire."; });
  }, 10_000);
  async function saveNow(): Promise<void> {
    clearTimeout(saveTimer);
    if (saving) { await saving; if (version !== savedVersion) return saveNow(); return; }
    if (version === savedVersion) return;
    if (leaseLost) throw new Error("Editing session expired. Unsaved changes cannot be saved.");
    const snapshot = JSON.stringify(design);
    const savingVersion = version;
    status.textContent = "Saving…";
    saving = (async () => {
      try {
        const result = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, revision: stored.revision, design: JSON.parse(snapshot) }) });
        if (!result.ok) throw new Error(result.status === 409 ? "Save conflict or editing session expired." : "Could not save level.");
        stored.revision = (await result.json() as StoredLevel).revision;
      } catch (error) {
        // The server may have committed a save whose response was lost.
        const latest = await fetch(url).then(async (response) => response.ok ? await response.json() as StoredLevel : undefined).catch(() => undefined);
        if (!latest || latest.revision !== stored.revision + 1 || JSON.stringify(latest.design) !== snapshot) throw error;
        stored.revision = latest.revision;
      }
      savedVersion = savingVersion;
      retry.hidden = true;
      status.textContent = "Saved.";
    })();
    try { await saving; } finally { saving = undefined; }
    if (version !== savedVersion && !closing) scheduleSave();
  }
  function reportSaveError(error: unknown) {
    status.textContent = error instanceof Error ? error.message : "Could not save level.";
    retry.hidden = version === savedVersion;
  }
  function scheduleSave() {
    clearTimeout(saveTimer);
    status.textContent = "Unsaved changes…";
    saveTimer = setTimeout(() => { void saveNow().catch(reportSaveError); }, 1000);
  }
  function changed() { version++; scheduleSave(); }
  retry.onclick = () => { void saveNow().catch(reportSaveError); };
  let selected: LevelObject | undefined;
  let activePointer: number | undefined;
  let startX = 0, startY = 0, dragThreshold = 0;
  let offsetX = 0, offsetZ = 0;
  const colors: Record<LevelObject["type"], string> = { cage: "#697789", cat: "#da9244", sofa: "#ad6869", fireplace: "#8d7b6a", "milk-bowl": "#65a2bb", "cat-bed": "#c99276", wall: "#76685b", table: "#9b6b40", chair: "#b68b58", "cardboard-box": "#c99454", "low-shelf": "#a67c52", "rat-tunnel": "#8c9b82" };
  const toCanvas = (x: number, z: number) => ({ x: (x / LEVEL.width + .5) * canvas.width, y: (z / LEVEL.depth + .5) * canvas.height });
  function draw() {
    context.fillStyle = "#e8d3a8";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.beginPath();
    for (let i = Math.ceil(-LEVEL.width / 2 / DESIGN_GRID_SIZE); i * DESIGN_GRID_SIZE <= LEVEL.width / 2; i++) {
      const { x } = toCanvas(i * DESIGN_GRID_SIZE, 0);
      context.moveTo(x, 0); context.lineTo(x, canvas.height);
    }
    for (let i = Math.ceil(-LEVEL.depth / 2 / DESIGN_GRID_SIZE); i * DESIGN_GRID_SIZE <= LEVEL.depth / 2; i++) {
      const { y } = toCanvas(0, i * DESIGN_GRID_SIZE);
      context.moveTo(0, y); context.lineTo(canvas.width, y);
    }
    context.strokeStyle = "#0002";
    context.lineWidth = 1;
    context.stroke();
    const footprints = levelFootprints(design);
    for (const object of design.objects) {
      const box = footprints.find((item) => item.id === object.id);
      const point = toCanvas(object.x, object.z);
      const width = (box ? box.maxX - box.minX : 1.2) / LEVEL.width * canvas.width;
      const height = (box ? box.maxZ - box.minZ : 1.2) / LEVEL.depth * canvas.height;
      context.fillStyle = colors[object.type];
      context.fillRect(point.x - width / 2, point.y - height / 2, width, height);
      context.strokeStyle = object === selected ? "#ffffff" : "#333333";
      context.lineWidth = object === selected ? 5 : 2;
      context.strokeRect(point.x - width / 2, point.y - height / 2, width, height);
      context.fillStyle = "#171717";
      context.font = "bold 16px sans-serif";
      context.fillText(object.type, point.x - width / 2 + 4, point.y + 5);
      context.save();
      context.translate(point.x, point.y);
      context.rotate(-object.rotation * Math.PI / 180);
      context.beginPath();
      if (object.type === "rat-tunnel") {
        context.moveTo(-24, 0); context.lineTo(24, 0);
        context.moveTo(-18, -5); context.lineTo(-24, 0); context.lineTo(-18, 5);
        context.moveTo(18, -5); context.lineTo(24, 0); context.lineTo(18, 5);
      } else {
        context.moveTo(0, 6); context.lineTo(0, 19); context.lineTo(-5, 13);
        context.moveTo(0, 19); context.lineTo(5, 13);
      }
      context.strokeStyle = "#fff"; context.lineWidth = 3; context.stroke();
      context.restore();
    }
    selectedLabel.textContent = selected ? `Selected: ${selected.type}` : "Select an object";
    rotate.disabled = !selected;
    remove.disabled = !selected || !canRemoveDesignerObject(selected, design.objects);
  }
  function position(event: PointerEvent) {
    const bounds = canvas.getBoundingClientRect();
    return { x: Math.max(-LEVEL.width / 2, Math.min(LEVEL.width / 2, ((event.clientX - bounds.left) / bounds.width - .5) * LEVEL.width)), z: Math.max(-LEVEL.depth / 2, Math.min(LEVEL.depth / 2, ((event.clientY - bounds.top) / bounds.height - .5) * LEVEL.depth)) };
  }
  canvas.addEventListener("pointerdown", (event) => {
    if (closing || activePointer !== undefined || (event.pointerType === "mouse" && event.button !== 0)) return;
    const point = position(event);
    const bounds = canvas.getBoundingClientRect();
    selected = selectDesignerObject(design.objects, levelFootprints(design), point,
      { x: bounds.width / LEVEL.width, z: bounds.height / LEVEL.depth }, event.pointerType === "touch", selected);
    if (selected) {
      activePointer = event.pointerId;
      startX = event.clientX; startY = event.clientY;
      dragThreshold = event.pointerType === "touch" ? 4 : 0;
      offsetX = selected.x - point.x; offsetZ = selected.z - point.z;
      canvas.setPointerCapture(event.pointerId);
    }
    draw();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (closing || event.pointerId !== activePointer || !selected) return;
    if (Math.hypot(event.clientX - startX, event.clientY - startY) < dragThreshold) return;
    dragThreshold = 0;
    const point = position(event);
    const x = snapToGrid(point.x + offsetX, LEVEL.width / 2);
    const z = snapToGrid(point.z + offsetZ, LEVEL.depth / 2);
    if (x !== selected.x || z !== selected.z) { selected.x = x; selected.z = z; changed(); }
    draw();
  });
  function stopDragging(event: PointerEvent) { if (event.pointerId === activePointer) activePointer = undefined; }
  canvas.addEventListener("pointerup", stopDragging);
  canvas.addEventListener("pointercancel", stopDragging);
  canvas.addEventListener("lostpointercapture", stopDragging);
  rotate.onclick = () => { if (!closing && selected) { selected.rotation = ((selected.rotation + 90) % 360) as Rotation; changed(); draw(); } };
  remove.onclick = () => { if (!closing && selected && !remove.disabled) { design.objects.splice(design.objects.indexOf(selected), 1); selected = undefined; changed(); draw(); } };
  for (const type of REQUIRED_OBJECT_TYPES) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `Select ${type}`;
    button.onclick = () => { selected = design.objects.find((object) => object.type === type); draw(); };
    panel.querySelector("[data-palette]")!.append(button);
  }
  for (const item of DESIGNER_PALETTE) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `Add ${item.label}`;
    button.onclick = () => {
      if (closing) return;
      let index = 1;
      while (design.objects.some((object) => object.id === `item-${index}`)) index++;
      selected = { id: `item-${index}`, type: item.type, x: 0, z: 0, rotation: 0, ...(item.length === undefined ? {} : { length: item.length }) };
      design.objects.push(selected);
      changed();
      draw();
    };
    panel.querySelector("[data-palette]")!.append(button);
  }
  close.onclick = async () => {
    closing = true; close.disabled = true;
    try {
      await saveNow();
      let finished = false;
      try { finished = (await editRequest("DELETE")).ok; } catch { /* Confirm whether the server received it. */ }
      if (!finished) {
        const check = await editRequest("PATCH");
        if (check.status !== 409) throw new Error("Could not finish editing. Try again.");
      }
      clearInterval(heartbeat);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("beforeunload", warnUnsaved);
      panel.remove();
    } catch (error) { reportSaveError(error); closing = false; close.disabled = false; }
  };
  // Best effort on navigation; the lease also expires if the browser disappears.
  const leave = () => { if (version === savedVersion && !saving) void editRequest("DELETE", true).catch(() => {}); };
  const warnUnsaved = (event: BeforeUnloadEvent) => {
    if (version !== savedVersion || saving) { event.preventDefault(); event.returnValue = ""; }
  };
  window.addEventListener("pagehide", leave);
  window.addEventListener("beforeunload", warnUnsaved);
  draw();
}
