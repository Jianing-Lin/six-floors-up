// -------------- 读取数据并填充 --------------
async function loadData() {
  const res = await fetch("./data/placeholder.json", { cache: "no-store" });
  if (!res.ok) return;
  const data = await res.json();
  const bj = data.beijing;

  // 文本数字填充
  setText("agePct", bj.aging.pct60plus, true);
  setText("ageCount", bj.aging.count60plus, false);
  setText("oldCount", bj.oldCommunities.count, false);
  setPlain("oldDist", bj.oldCommunities.distribution);
  setText("elevCount", bj.elevators.retrofitted, false);
  setPlain("elevNote", bj.elevators.note);
  setPlain("riskText", bj.riskText);

  // 台阶可视化（maxValue 只是占位上限，后面换成更真实的范围即可）
  makeStairs("stairsAging", bj.aging.pct60plus, 30);       // 60+占比通常<30%（占位）
  makeStairs("stairsOld", bj.oldCommunities.count, 8000);  // 老旧小区数量上限占位
  makeStairs("stairsElev", bj.elevators.retrofitted, 6000); // 电梯数量上限占位
}

function setText(id, n, isPercent) {
  const el = document.getElementById(id);
  if (!el) return;
  if (n === null || n === undefined) el.textContent = "--";
  else el.textContent = isPercent ? String(n) : Number(n).toLocaleString("zh-CN");
}
function setPlain(id, s) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = s ?? "--";
}

// -------------- 台阶可视化 --------------
function makeStairs(containerId, value, maxValue) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = "";

  const steps = 10;
  const ratio = Math.max(0, Math.min(1, value / maxValue));

  for (let i = 0; i < steps; i++) {
    const step = document.createElement("div");
    step.className = "step";
    step.style.left = `${i * 10}%`;

    const base = (i + 1) / steps; // 0~1
    const h = 14 + base * 105 * ratio; // px
    step.style.height = `${h}px`;
    step.style.opacity = String(0.16 + base * 0.30);

    el.appendChild(step);
  }
}

// -------------- 楼层指示（dots） + 当前楼层 --------------
const floors = Array.from(document.querySelectorAll(".floor"));
const dotsWrap = document.getElementById("dots");
const floorLabel = document.getElementById("floorLabel");

function buildDots() {
  floors.forEach(() => {
    const d = document.createElement("span");
    d.className = "dot";
    dotsWrap.appendChild(d);
  });
}

function setActiveFloor(index) {
  const dots = Array.from(document.querySelectorAll(".dot"));
  dots.forEach((d, i) => d.classList.toggle("active", i === index));
  floorLabel.textContent = `${index + 1}F`;

  // 同步入口建筑里“爬楼点”的位置（氛围用）
  const climber = document.getElementById("climber");
  const stairs = document.getElementById("stairs");
  if (climber && stairs) {
    const t = index / Math.max(1, (floors.length - 1));
    const y = (1 - t) * 78; // 百分比
    climber.style.top = `${y}%`;
    stairs.style.transform = `translateY(${t * 16}px)`;
  }
}

function observeFloors() {
  const io = new IntersectionObserver((entries) => {
    const visible = entries
      .filter(e => e.isIntersecting)
      .sort((a,b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (!visible) return;
    const idx = floors.indexOf(visible.target);
    if (idx >= 0) setActiveFloor(idx);
  }, { threshold: [0.35, 0.55, 0.75] });

  floors.forEach(sec => io.observe(sec));
}

// -------------- “爬楼阻力”轻微版（不改也行） --------------
let isThrottling = false;

function currentFloorIndex() {
  const mid = window.scrollY + window.innerHeight / 2;
  let bestIdx = 0;
  let bestDist = Infinity;
  floors.forEach((sec, i) => {
    const rect = sec.getBoundingClientRect();
    const top = window.scrollY + rect.top;
    const center = top + rect.height / 2;
    const dist = Math.abs(center - mid);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  });
  return bestIdx;
}

function resistanceFactor(idx) {
  // 1F:1.0 → 6F:0.55（很轻微）
  const t = idx / Math.max(1, floors.length - 1);
  return 1.0 - t * 0.45;
}

function onWheel(e) {
  if (e.ctrlKey) return;
  if (isThrottling) return;

  const idx = currentFloorIndex();

  // 从 4F 开始才让“累感”出现，更自然
  if (idx < 3) return;

  e.preventDefault();
  const delta = e.deltaY * resistanceFactor(idx);
  window.scrollBy({ top: delta, left: 0, behavior: "auto" });

  const pause = 6 + idx * 6;
  isThrottling = true;
  window.setTimeout(() => (isThrottling = false), pause);
}

function enableResistance() {
  window.addEventListener("wheel", onWheel, { passive: false });
}

// -------------- init --------------
buildDots();
setActiveFloor(0);
observeFloors();
loadData();
enableResistance();
// ==============================
// 2F - Beijing Aging Stair Chart
// ==============================

const agingBJ = [
  { year: 2015, pct: 15.7 },
  { year: 2016, pct: 16.0 },
  { year: 2017, pct: 16.5 },
  { year: 2018, pct: 16.9 },
  { year: 2019, pct: 17.2 },
  { year: 2020, pct: 19.6 },
  { year: 2021, pct: 20.18 },
  { year: 2022, pct: 21.3 },
  { year: 2023, pct: 22.6 },
  { year: 2024, pct: 23.5 }
];

function renderStairChart() {

  const container = document.getElementById("stairChart");
  if (!container) return;

  container.innerHTML = "";

  const width = 980;
  const height = 260;

  const padding = { top: 20, bottom: 40, left: 40, right: 20 };

  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;

  const maxPct = Math.max(...agingBJ.map(d => d.pct));
  const n = agingBJ.length;
  const gap = 10;
  const barW = (innerW - gap * (n - 1)) / n;

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

  const baseY = padding.top + innerH;

  // 地面线
  const baseLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
  baseLine.setAttribute("x1", padding.left);
  baseLine.setAttribute("x2", width - padding.right);
  baseLine.setAttribute("y1", baseY);
  baseLine.setAttribute("y2", baseY);
  baseLine.setAttribute("stroke", "rgba(255,255,255,0.3)");
  svg.appendChild(baseLine);

  const bars = [];
  const topPoints = [];

  agingBJ.forEach((d, i) => {

    const x = padding.left + i * (barW + gap);
    const h = (d.pct / maxPct) * innerH;
    const y = baseY - h;

    const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    rect.setAttribute("x", x);
    rect.setAttribute("y", baseY);
    rect.setAttribute("width", barW);
    rect.setAttribute("height", 0);
    rect.setAttribute("fill", "rgba(255,255,255,0.18)");
    rect.setAttribute("stroke", "rgba(255,255,255,0.4)");
    rect.style.transition = "all 700ms ease";
    svg.appendChild(rect);

    bars.push({ rect, y, h });

    // 年份标签
    const yearText = document.createElementNS("http://www.w3.org/2000/svg", "text");
    yearText.textContent = d.year;
    yearText.setAttribute("x", x + barW / 2);
    yearText.setAttribute("y", height - 12);
    yearText.setAttribute("text-anchor", "middle");
    yearText.setAttribute("class", "chart-label");
    svg.appendChild(yearText);

    // 百分比
    const pctText = document.createElementNS("http://www.w3.org/2000/svg", "text");
    pctText.textContent = d.pct + "%";
    pctText.setAttribute("x", x + barW / 2);
    pctText.setAttribute("y", y - 6);
    pctText.setAttribute("text-anchor", "middle");
    pctText.setAttribute("class", "chart-value");
    pctText.style.opacity = "0";
    pctText.style.transition = "opacity 300ms ease";
    svg.appendChild(pctText);

    topPoints.push({ x: x + barW, y, pctText });
  });

  // 楼梯折线
  let pathData = "";
  pathData += `M ${padding.left} ${topPoints[0].y} `;

  topPoints.forEach((p, i) => {
    pathData += `L ${p.x} ${p.y} `;
    if (i < topPoints.length - 1) {
      pathData += `L ${p.x} ${topPoints[i + 1].y} `;
    }
  });

  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", pathData);
  path.setAttribute("stroke", "white");
  path.setAttribute("stroke-width", "2");
  path.setAttribute("fill", "none");
  path.style.strokeDasharray = "2000";
  path.style.strokeDashoffset = "2000";
  path.style.transition = "stroke-dashoffset 1800ms ease";

  svg.appendChild(path);
  container.appendChild(svg);

  // 动画
  bars.forEach((b, i) => {
    setTimeout(() => {
      b.rect.setAttribute("y", b.y);
      b.rect.setAttribute("height", b.h);
      topPoints[i].pctText.style.opacity = "1";

      if (i === bars.length - 1) {
        setTimeout(() => {
          path.style.strokeDashoffset = "0";
        }, 300);
      }

    }, 180 * i);
  });
}

// 进入 2F 才触发动画
(function(){
  const section = document.getElementById("f2");
  let triggered = false;

  const observer = new IntersectionObserver((entries)=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting && !triggered){
        triggered = true;
        renderStairChart();
      }
    });
  }, { threshold: 0.6 });

  observer.observe(section);
})();
