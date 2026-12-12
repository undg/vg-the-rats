import { LEVEL } from "../shared/level";
import { OPTIONAL_OBJECT_TYPES, REQUIRED_OBJECT_TYPES, type LevelDesign, type LevelObject, type Rotation } from "../shared/level-design";
import { levelFootprints } from "../shared/level-geometry";

type StoredLevel = { revision: number; design: LevelDesign };

/** Open an isolated top-down editor; saving publishes the entire selected level. */
export async function openDesigner(slot: number) {
  const response = await fetch(`/api/levels/${slot}`);
  if (!response.ok) throw new Error("Could not load level");
  const stored = await response.json() as StoredLevel;
  const design = stored.design;
  const panel = document.createElement("div");
  panel.className = "designer";
  panel.innerHTML = `<div class="designer-toolbar"><strong>Level ${slot} designer</strong><button type="button" data-action="save">Save</button><button type="button" data-action="close">Close</button><span role="status"></span></div><div class="designer-body"><canvas width="960" height="768" aria-label="Level layout"></canvas><aside><p>Tap an object to select it; drag to move it.</p><p>Objects</p><div data-palette></div><hr><div data-selected>Select an object</div><button type="button" data-action="rotate" disabled>Rotate 90°</button><button type="button" data-action="delete" disabled>Remove</button></aside></div>`;
  document.body.append(panel);
  const canvas = panel.querySelector("canvas")!;
  const context = canvas.getContext("2d")!;
  const status = panel.querySelector<HTMLElement>("[role=status]")!;
  const selectedLabel = panel.querySelector<HTMLElement>("[data-selected]")!;
  const rotate = panel.querySelector<HTMLButtonElement>('[data-action="rotate"]')!;
  const remove = panel.querySelector<HTMLButtonElement>('[data-action="delete"]')!;
  const save = panel.querySelector<HTMLButtonElement>('[data-action="save"]')!;
  let selected: LevelObject | undefined;
  let dragging = false;
  let offsetX = 0, offsetZ = 0;
  const colors: Record<LevelObject["type"], string> = { cage: "#697789", cat: "#da9244", sofa: "#ad6869", fireplace: "#8d7b6a", "milk-bowl": "#65a2bb", "cat-bed": "#c99276", wall: "#76685b" };
  const toCanvas = (x: number, z: number) => ({ x: (x / LEVEL.width + .5) * canvas.width, y: (z / LEVEL.depth + .5) * canvas.height });
  function draw() {
    context.fillStyle = "#e8d3a8";
    context.fillRect(0, 0, canvas.width, canvas.height);
    const footprints = levelFootprints(design);
    for (const object of design.objects) {
      const box = footprints.find((item) => item.id === object.id);
      const point = toCanvas(object.x, object.z);
      const width = box ? (box.maxX - box.minX) / LEVEL.width * canvas.width : 25;
      const height = box ? (box.maxZ - box.minZ) / LEVEL.depth * canvas.height : 25;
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
      context.moveTo(0, 6); context.lineTo(0, 19); context.lineTo(-5, 13);
      context.moveTo(0, 19); context.lineTo(5, 13);
      context.strokeStyle = "#fff"; context.lineWidth = 3; context.stroke();
      context.restore();
    }
    selectedLabel.textContent = selected ? `Selected: ${selected.type}` : "Select an object";
    rotate.disabled = !selected;
    remove.disabled = !selected || (REQUIRED_OBJECT_TYPES as readonly string[]).includes(selected.type);
  }
  function position(event: PointerEvent) {
    const bounds = canvas.getBoundingClientRect();
    return { x: Math.max(-LEVEL.width / 2, Math.min(LEVEL.width / 2, ((event.clientX - bounds.left) / bounds.width - .5) * LEVEL.width)), z: Math.max(-LEVEL.depth / 2, Math.min(LEVEL.depth / 2, ((event.clientY - bounds.top) / bounds.height - .5) * LEVEL.depth)) };
  }
  canvas.addEventListener("pointerdown", (event) => {
    const point = position(event);
    const footprints = levelFootprints(design);
    const contains = (object: LevelObject) => {
      const box = footprints.find((item) => item.id === object.id);
      return box ? point.x >= box.minX && point.x <= box.maxX && point.z >= box.minZ && point.z <= box.maxZ : Math.hypot(point.x - object.x, point.z - object.z) < .8;
    };
    if (!selected || !contains(selected)) selected = [...design.objects].reverse().find(contains);
    if (selected) { dragging = true; offsetX = selected.x - point.x; offsetZ = selected.z - point.z; canvas.setPointerCapture(event.pointerId); }
    draw();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!dragging || !selected) return;
    const point = position(event);
    selected.x = Math.max(-LEVEL.width / 2, Math.min(LEVEL.width / 2, point.x + offsetX));
    selected.z = Math.max(-LEVEL.depth / 2, Math.min(LEVEL.depth / 2, point.z + offsetZ));
    draw();
  });
  canvas.addEventListener("pointerup", () => { dragging = false; });
  canvas.addEventListener("pointercancel", () => { dragging = false; });
  rotate.onclick = () => { if (selected) selected.rotation = ((selected.rotation + 90) % 360) as Rotation; draw(); };
  remove.onclick = () => { if (selected && !(REQUIRED_OBJECT_TYPES as readonly string[]).includes(selected.type)) { design.objects.splice(design.objects.indexOf(selected), 1); selected = undefined; draw(); } };
  for (const type of REQUIRED_OBJECT_TYPES) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `Select ${type}`;
    button.onclick = () => { selected = design.objects.find((object) => object.type === type); draw(); };
    panel.querySelector("[data-palette]")!.append(button);
  }
  for (const type of OPTIONAL_OBJECT_TYPES) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `Add ${type}`;
    button.onclick = () => {
      let index = 1;
      while (design.objects.some((object) => object.id === `item-${index}`)) index++;
      selected = { id: `item-${index}`, type, x: 0, z: 0, rotation: 0, ...(type === "wall" ? { length: 4 } : {}) };
      design.objects.push(selected);
      draw();
    };
    panel.querySelector("[data-palette]")!.append(button);
  }
  panel.querySelector<HTMLButtonElement>('[data-action="close"]')!.onclick = () => panel.remove();
  save.onclick = async () => {
    save.disabled = true;
    status.textContent = "Saving…";
    try {
      const result = await fetch(`/api/levels/${slot}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ revision: stored.revision, design }) });
      if (result.status === 409) throw new Error("Another designer saved this level. Close and reopen to see their version; your unsaved changes will be lost.");
      if (!result.ok) throw new Error("Could not save level");
      stored.revision = (await result.json() as StoredLevel).revision;
      status.textContent = "Saved. Players in this level were restarted.";
    } catch (error) { status.textContent = error instanceof Error ? error.message : "Could not save level"; }
    finally { save.disabled = false; }
  };
  draw();
}
