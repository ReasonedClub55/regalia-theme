// A small stand-in for the Scriptable app's API, enough to run mobile/ios/scriptable/regalia-hud.js in Node.
// It records the widget the script builds as a tree, which tests/ios.test.mjs checks and
// scripts/render-ios.mjs draws for the preview screenshot. Only the parts of Scriptable that
// the widget uses are here; calling anything else fails, so the test notices new API use.
import vm from "node:vm";
import { readFileSync } from "node:fs";

export async function runWidget(source, { family = "medium", inWidget = true, battery = 0.62, charging = false, ip = "203.0.113.7", online = true, fileCache = new Map() } = {}) {
  const log = { requests: [], presented: null, setWidget: null, completed: false };

  class Color { constructor(hex, alpha = 1) { if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error("bad color " + hex); this.hex = hex.toLowerCase(); this.alpha = alpha; } }
  const font = (weight) => (size) => ({ family: "mono", weight, size });
  const Font = {
    regularMonospacedSystemFont: font("regular"),
    mediumMonospacedSystemFont: font("medium"),
    boldMonospacedSystemFont: font("bold"),
  };
  class Size { constructor(w, h) { this.width = w; this.height = h; } }
  class LinearGradient { constructor() { this.colors = []; this.locations = []; } }
  class Image { constructor(name) { this.name = name; } }

  class Element {
    constructor(type, props = {}) { this.type = type; Object.assign(this, props); }
  }
  class WidgetText extends Element {
    constructor(text) { super("text", { text }); }
    centerAlignText() { this.align = "center"; }
    leftAlignText() { this.align = "left"; }
    rightAlignText() { this.align = "right"; }
  }
  class WidgetDate extends Element {
    constructor(date) { super("date", { date }); }
    applyTimeStyle() { this.style = "time"; }
    applyDateStyle() { this.style = "date"; }
    centerAlignText() { this.align = "center"; }
  }
  class Container extends Element {
    constructor(type) { super(type, { children: [], layout: type === "widget" ? "vertical" : "horizontal" }); }
    add(el) { this.children.push(el); return el; }
    addText(t) { if (typeof t !== "string") throw new Error("addText needs a string"); return this.add(new WidgetText(t)); }
    addDate(d) { if (!(d instanceof Date)) throw new Error("addDate needs a Date"); return this.add(new WidgetDate(d)); }
    addImage(img) { if (!(img instanceof Image)) throw new Error("addImage needs an Image"); return this.add(new Element("image", { image: img })); }
    addSpacer(length) { return this.add(new Element("spacer", { length: length ?? null })); }
    addStack() { return this.add(new WidgetStack()); }
  }
  class WidgetStack extends Container {
    constructor() { super("stack"); }
    layoutVertically() { this.layout = "vertical"; }
    layoutHorizontally() { this.layout = "horizontal"; }
    centerAlignContent() { this.alignContent = "center"; }
    topAlignContent() { this.alignContent = "top"; }
    bottomAlignContent() { this.alignContent = "bottom"; }
  }
  class ListWidget extends Container {
    constructor() { super("widget"); }
    setPadding(top, leading, bottom, trailing) { this.padding = [top, leading, bottom, trailing]; }
    async presentSmall() { log.presented = "small"; }
    async presentMedium() { log.presented = "medium"; }
    async presentLarge() { log.presented = "large"; }
  }
  class DateFormatter {
    string(d) {
      if (this.dateFormat !== "EEE dd MMM") throw new Error("stub only knows EEE dd MMM");
      const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()];
      const mon = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()];
      return `${day} ${String(d.getDate()).padStart(2, "0")} ${mon}`;
    }
  }
  class Request {
    constructor(url) { this.url = url; }
    async loadJSON() { log.requests.push(this.url); if (!online) throw new Error("offline"); return { ip }; }
    async loadImage() { log.requests.push(this.url); if (!online) throw new Error("offline"); return new Image("skull"); }
  }
  const fm = {
    documentsDirectory: () => "/docs",
    joinPath: (a, b) => `${a}/${b}`,
    fileExists: (p) => fileCache.has(p),
    writeImage: (p, img) => { if (!(img instanceof Image)) throw new Error("writeImage needs an Image"); fileCache.set(p, img.name); },
    readImage: (p) => (fileCache.has(p) ? new Image(fileCache.get(p)) : null),
  };
  const context = vm.createContext({
    Color, Font, Size, LinearGradient, ListWidget, DateFormatter, Request, Image,
    FileManager: { local: () => fm },
    Device: { batteryLevel: () => battery, isCharging: () => charging },
    config: { widgetFamily: inWidget ? family : null, runsInWidget: inWidget },
    Script: { setWidget: (w) => { log.setWidget = w; }, complete: () => { log.completed = true; } },
    Date, Math, Promise, console,
  });
  await new vm.Script(`(async () => {\n${source}\n})()`, { filename: "regalia-hud.js" }).runInContext(context);
  return { widget: log.setWidget, log };
}

export const readWidgetSource = (root = ".") => readFileSync(`${root}/mobile/ios/scriptable/regalia-hud.js`, "utf8");

// Walk every element of a recorded widget tree.
export function* walk(node) {
  yield node;
  for (const c of node.children ?? []) yield* walk(c);
}
