"use strict";

const pane = document.querySelector("#window");
const wipes = document.querySelector("#wipes");
const entry = document.querySelector("#entry");
const count = document.querySelector("#count");
const opening = entry.textContent;
const places = [
  {
    id: "shop", name: "面馆", x: 305, y: 195, rx: 112, ry: 74,
    text: "隔着雨，我还是认出了那家面馆。老板正把洗好的碗一只只倒扣在窗边。"
  },
  {
    id: "stop", name: "站牌", x: 720, y: 180, rx: 49, ry: 66,
    text: "河岸站。小时候总要踮起脚才看得清的那块站牌，今天坐着就看见了。"
  }
];
const discovered = new Set();
const buttons = document.querySelectorAll("[data-place]");
let stroke = null;

// Keep both landmarks in view on a narrow screen.
const narrow = matchMedia("(max-width: 650px)");
function fitWindow() {
  pane.setAttribute("viewBox", narrow.matches ? "164 0 618 366" : "0 0 1000 366");
}
fitWindow();
narrow.addEventListener("change", fitWindow);

function updateTicket() {
  count.textContent = `已发现 ${discovered.size} / ${places.length}`;
  for (const button of buttons) {
    const place = places.find(item => item.id === button.dataset.place);
    button.textContent = (discovered.has(place.id) ? "重读" : "擦开") + place.name;
  }
}

function read(place) {
  discovered.add(place.id);
  entry.textContent = place.text;
  updateTicket();
}

function addMark(tag, attributes) {
  const mark = document.createElementNS(pane.namespaceURI, tag);
  for (const [key, value] of Object.entries(attributes)) mark.setAttribute(key, value);
  wipes.append(mark);
  return mark;
}

function pointOnGlass(event) {
  const local = new DOMPoint(event.clientX, event.clientY).matrixTransform(pane.getScreenCTM().inverse());
  return { x: Math.round(local.x), y: Math.round(local.y) };
}

// A quick swipe can cross a landmark between two pointer events.
function crosses(place, start, end) {
  const x = (start.x - place.x) / place.rx;
  const y = (start.y - place.y) / place.ry;
  const dx = (end.x - start.x) / place.rx;
  const dy = (end.y - start.y) / place.ry;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared ? Math.max(0, Math.min(1, -(x * dx + y * dy) / lengthSquared)) : 0;
  return (x + t * dx) ** 2 + (y + t * dy) ** 2 <= 1;
}

function discoverBetween(start, end) {
  for (const place of places) {
    if (!discovered.has(place.id) && crosses(place, start, end)) read(place);
  }
}

pane.addEventListener("pointerdown", event => {
  if (stroke || event.button !== 0) return;
  const point = pointOnGlass(event);
  const path = `M${point.x} ${point.y}l0 0`;
  stroke = { id: event.pointerId, last: point, path, mark: addMark("path", { d: path }) };
  pane.setPointerCapture(event.pointerId);
  discoverBetween(point, point);
});

function extendStroke(event) {
  if (stroke?.id !== event.pointerId) return;
  const point = pointOnGlass(event);
  if (point.x === stroke.last.x && point.y === stroke.last.y) return;
  stroke.path += `L${point.x} ${point.y}`;
  stroke.mark.setAttribute("d", stroke.path);
  discoverBetween(stroke.last, point);
  stroke.last = point;
}

pane.addEventListener("pointermove", extendStroke);
pane.addEventListener("pointerup", event => {
  extendStroke(event);
  if (stroke?.id === event.pointerId) stroke = null;
});
function endStroke(event) {
  if (stroke?.id === event.pointerId) stroke = null;
}
pane.addEventListener("pointercancel", endStroke);
pane.addEventListener("lostpointercapture", endStroke);

for (const button of buttons) {
  const place = places.find(item => item.id === button.dataset.place);
  button.addEventListener("click", () => {
    if (!discovered.has(place.id)) {
      addMark("ellipse", { cx: place.x, cy: place.y, rx: place.rx, ry: place.ry, fill: "black", stroke: "none" });
    }
    read(place);
  });
}

document.querySelector("#reset").addEventListener("click", () => {
  if (stroke && pane.hasPointerCapture(stroke.id)) pane.releasePointerCapture(stroke.id);
  stroke = null;
  wipes.replaceChildren();
  discovered.clear();
  entry.textContent = opening;
  updateTicket();
});
